import { HEX_SIZE, LEVEL_HEIGHT, hexToWorld, type HitShape } from "@aoh/rules";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  AdditiveBlending,
  CanvasTexture,
  DoubleSide,
  CubicBezierCurve3,
  TubeGeometry,
  Vector3,
  type Group,
  type Mesh,
  type MeshBasicMaterial,
  type Sprite,
  type SpriteMaterial,
} from "three";
import { useReducedMotion } from "../motion";
import { useBoardActivity } from "./activity";
import type { FigureView } from "./Figures";
import type { Bursts } from "./Particles";
import { ShotFx } from "./ShotFx";
import { ATTACK_RED, FRIENDLY_GOLD, canvasTexture, meleeTexture, nameTexture, rangedTexture, specialTexture } from "./fightIcons";
import { ARC_FADE, ARC_FAINT, ARC_FLIGHT, ARC_START, INTRO_SECONDS, SHOT_START, arcPoint, attackArc, type Arc, type FightEffect } from "./shots";
import { useWake } from "./wake";

/**
 * What the board shows of a fight (the play screen decides when):
 * - the attack intro: a red aura round each attacker and a blue one round each
 *   figure attacked, a red arrow arcing from attacker to target, and a bow (a shot
 *   from range) or crossed sword and shield (melee) over the pair,
 *   or a starburst with the ability's name in gold over it (a special attack);
 * - afterwards, a red number of wounds floating up from each figure hit.
 * Everything is drawn in board coordinates, inside `BoardScene`.
 */

export const DEFENSE_BLUE = "#2f8cff";

/** Where a figure stands, for the effects: the middle of its base, its feet and head heights, and how wide it is. */
export interface FigureAnchor {
  readonly x: number;
  readonly z: number;
  readonly base: number;
  readonly top: number;
  /** The top of its model, a raised weapon or a plume included. */
  readonly crown: number;
  /** The top of what stands over the middle of its base, without a weapon held at its side. */
  readonly brow: number;
  readonly radius: number;
}

/** How far from the middle of the base still counts as over it: about as wide as a head. */
const BROW_RADIUS = 0.22 * HEX_SIZE;
const brows = new WeakMap<HitShape, number>();
/** How high a figure reaches over its feet near the middle of its base, from points through its boxes. */
function browOf(shape: HitShape): number {
  const known = brows.get(shape);
  if (known !== undefined) return known;
  const steps = [-1, -0.5, 0, 0.5, 1];
  let high = 0;
  for (const { centre, half, axes } of shape) {
    for (const i of steps) for (const j of steps) for (const k of steps) {
      const [a, b, c] = [i * half.x, j * half.y, k * half.z];
      const at = (d: "x" | "y" | "z") => centre[d] + a * axes[0][d] + b * axes[1][d] + c * axes[2][d];
      if (Math.hypot(at("x"), at("z")) <= BROW_RADIUS) high = Math.max(high, at("y"));
    }
  }
  brows.set(shape, high);
  return high;
}

/** How high a figure's boxes reach over its feet. */
function tallest(shape: HitShape): number {
  return Math.max(0, ...shape.map((b) => b.centre.y + Math.abs(b.axes[0].y) * b.half.x + Math.abs(b.axes[1].y) * b.half.y + Math.abs(b.axes[2].y) * b.half.z));
}

export function anchorOf(f: Pick<FigureView, "spots" | "height" | "hitShape">): FigureAnchor {
  const at = f.spots.map((s) => hexToWorld(s.hex, HEX_SIZE));
  const x = at.reduce((n, p) => n + p.x, 0) / at.length;
  const z = at.reduce((n, p) => n + p.z, 0) / at.length;
  const base = Math.max(...f.spots.map((s) => s.elevation)) * LEVEL_HEIGHT;
  const spread = Math.max(0, ...at.map((p) => Math.hypot(p.x - x, p.z - z)));
  const top = base + f.height * LEVEL_HEIGHT;
  return { x, z, base, top, crown: Math.max(top, base + tallest(f.hitShape ?? [])), brow: Math.max(top, f.hitShape ? base + browOf(f.hitShape) : top), radius: spread + 0.62 * HEX_SIZE };
}

/** Effects keep about the same size on screen however far the camera is (like pings). */
const SCALE_DISTANCE = 14;
export function screenScale(camera: { position: Vector3 }, at: Vector3, center: { x: number; z: number }): number {
  const eye = scratchEye.copy(camera.position);
  eye.x += center.x;
  eye.z += center.z;
  return Math.min(4, Math.max(1, eye.distanceTo(at) / SCALE_DISTANCE));
}
const scratchEye = new Vector3();

// ---------------------------------------------------------------------------
// Textures, drawn once

/** A vertical fade for the auras: bright at the base, gone at the top. */
let auraFade: CanvasTexture | null = null;
function auraTexture(): CanvasTexture {
  auraFade ??= canvasTexture(64, (g, n) => {
    // An alpha map reads the green channel: white shows, black hides.
    const grad = g.createLinearGradient(0, n, 0, 0);
    grad.addColorStop(0, "#f2f2f2");
    grad.addColorStop(0.55, "#595959");
    grad.addColorStop(1, "#000000");
    g.fillStyle = grad;
    g.fillRect(0, 0, n, n);
  });
  return auraFade;
}

const numberTextures = new Map<number, CanvasTexture>();
/** A wound count in red, outlined so it reads over any ground. */
function numberTexture(wounds: number): CanvasTexture {
  let t = numberTextures.get(wounds);
  if (!t) {
    t = canvasTexture(128, (g, n) => {
      g.font = `bold ${n * 0.72}px system-ui, sans-serif`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.lineJoin = "round";
      g.lineWidth = n * 0.09;
      g.strokeStyle = "rgba(20, 0, 0, 0.9)";
      g.strokeText(String(wounds), n / 2, n * 0.54);
      g.fillStyle = "#ff3b30";
      g.fillText(String(wounds), n / 2, n * 0.54);
    });
    numberTextures.set(wounds, t);
  }
  return t;
}

// ---------------------------------------------------------------------------
// The attack intro

/** How the intro unfolds, in seconds: the auras rise, then the arrow arcs over, then the icon pops up. */
const AURA_RISE = 0.35;
const ARROW_START = ARC_START;
const ARROW_FLIGHT = ARC_FLIGHT;
const ICON_START = 0.5;
const ICON_POP = 0.25;
/** How tall a special attack's name is against its icon, and how long its flash takes to cool. */
const NAME_SIZE = 0.72;
const NAME_FLASH = 0.5;
/** The top of the screen kept clear for the fight's title, in pixels (`.fight-title`). */
const TITLE_ROOM = 112;
/** Rings that climb each aura, one every this many seconds. */
const RING_PERIOD = 0.7;

function Aura({ anchor, color, born, reduced }: { anchor: FigureAnchor; color: string; born: number; reduced: boolean }) {
  const column = useRef<Group>(null);
  const glow = useRef<MeshBasicMaterial>(null);
  const rings = useRef<Group>(null);
  const height = Math.max(0.3, anchor.top - anchor.base);
  useFrame(() => {
    const t = (performance.now() - born) / 1000;
    const rise = reduced ? 1 : Math.min(1, t / AURA_RISE);
    if (column.current) {
      column.current.scale.y = Math.max(0.001, rise);
    }
    // A slow breath, so the aura feels alive.
    if (glow.current) glow.current.opacity = reduced ? 0.75 : 0.6 + 0.2 * Math.sin(t * 6);
    const g = rings.current;
    if (g) {
      g.children.forEach((ring, i) => {
        const phase = reduced ? (i + 0.5) / g.children.length : (t / RING_PERIOD + i / g.children.length) % 1;
        ring.position.y = phase * height * rise;
        ring.scale.setScalar(1 - 0.25 * phase);
        ((ring as Mesh).material as MeshBasicMaterial).opacity = 0.85 * (1 - phase);
      });
    }
  });
  return (
    <group position={[anchor.x, anchor.base + 0.02, anchor.z]}>
      {/* The column: open, lit from the base, fading out at the figure's height. */}
      <group ref={column}>
        <mesh raycast={() => null} position={[0, height / 2, 0]}>
          <cylinderGeometry args={[anchor.radius, anchor.radius * 1.05, height, 40, 1, true]} />
          <meshBasicMaterial
            ref={glow}
            color={color}
            alphaMap={auraTexture()}
            transparent
            opacity={0.7}
            side={DoubleSide}
            depthWrite={false}
            blending={AdditiveBlending}
            toneMapped={false} fog={false}
          />
        </mesh>
      </group>
      {/* A glow on the ground under the figure. */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
        <ringGeometry args={[anchor.radius * 0.6, anchor.radius * 1.15, 40]} />
        <meshBasicMaterial color={color} transparent opacity={0.6} side={DoubleSide} depthWrite={false} blending={AdditiveBlending} toneMapped={false} fog={false} />
      </mesh>
      <group ref={rings}>
        {[0, 1, 2].map((i) => (
          <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
            <ringGeometry args={[anchor.radius * 0.94, anchor.radius * 1.04, 40]} />
            <meshBasicMaterial color={color} transparent opacity={0.8} side={DoubleSide} depthWrite={false} blending={AdditiveBlending} toneMapped={false} fog={false} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

const TUBE_SEGMENTS = 48;
const TUBE_SIDES = 8;
/** The arrow's head against the width of its line: how wide at the back, and how long. */
const HEAD_WIDE = 3.2;
const HEAD_LONG = 8;
/** The space between the arrow's ends and the models under them. */
const ARROW_GAP = 0.18 * HEX_SIZE;

/** The arrow's path and the width of its line: thicker from further away, so it reads at any zoom. */
function arrowArc(from: FigureAnchor, to: FigureAnchor, camera: { position: Vector3 }, center: { x: number; z: number }): { arc: Arc; width: number } {
  const over = new Vector3((from.x + to.x) / 2, Math.max(from.crown, to.crown), (from.z + to.z) / 2);
  const width = 0.06 * HEX_SIZE * screenScale(camera, over, center);
  return { arc: attackArc(from, to, ARROW_GAP + width), width };
}

/**
 * An arrow (red, or gold to a friend) arcing from over the attacker and down onto the target's head, clear of
 * both models, drawn out along its path. With battle effects, `fadeAt` (seconds into the intro) is
 * when the shot sets off under it: the arrow then fades to a faint line, so the shot is easy to
 * see, and is back as the dice are thrown.
 */
function AttackArrow({ color, from, to, born, reduced, center, fadeAt }: { color: string; from: FigureAnchor; to: FigureAnchor; born: number; reduced: boolean; center: { x: number; z: number }; fadeAt?: number }) {
  const camera = useThree((s) => s.camera);
  const head = useRef<Mesh>(null);
  const tube = useRef<Mesh>(null);
  const paint = useRef<MeshBasicMaterial>(null);
  const headPaint = useRef<MeshBasicMaterial>(null);
  const { curve, geometry, width, headShare } = useMemo(() => {
    const { arc, width: w } = arrowArc(from, to, camera, center);
    const c = new CubicBezierCurve3(...([arc.start, arc.rise, arc.fall, arc.end].map((p) => new Vector3(p.x, p.y, p.z)) as [Vector3, Vector3, Vector3, Vector3]));
    return { curve: c, geometry: new TubeGeometry(c, TUBE_SEGMENTS, w, TUBE_SIDES, false), width: w, headShare: (w * HEAD_LONG) / c.getLength() };
    // Fixed when the intro starts.
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const at = useMemo(() => new Vector3(), []);
  const tangent = useMemo(() => new Vector3(), []);
  useFrame(() => {
    const t = (performance.now() - born) / 1000;
    const u = reduced ? 1 : Math.min(1, Math.max(0, (t - ARROW_START) / ARROW_FLIGHT));
    // Ease out: the arrow slows as it reaches the target.
    const eased = 1 - (1 - u) * (1 - u);
    // The tip leads, and the line stops inside the head behind it.
    geometry.setDrawRange(0, Math.floor(Math.max(0, eased - headShare / 2) * TUBE_SEGMENTS) * TUBE_SIDES * 6);
    if (tube.current) tube.current.visible = eased > 0.01;
    const h = head.current;
    if (h) {
      h.visible = eased > 0.01;
      curve.getPointAt(Math.max(0.01, eased), at);
      curve.getTangentAt(Math.max(0.01, eased), tangent).normalize();
      // The cone's middle sits half its length behind the tip.
      h.position.copy(at).addScaledVector(tangent, (-width * HEAD_LONG) / 2);
      h.quaternion.setFromUnitVectors(UP, tangent);
      // Once it lands the head beats, like a pulse.
      const beat = u >= 1 && !reduced && (fadeAt === undefined || t > INTRO_SECONDS) ? 1 + 0.18 * Math.max(0, Math.sin((t - ARROW_START - ARROW_FLIGHT) * 9)) : 1;
      h.scale.setScalar(beat);
    }
    if (fadeAt !== undefined) {
      const faint = Math.max(ARC_FAINT, 1 - ((t - fadeAt) / ARC_FADE) * (1 - ARC_FAINT));
      const opacity = t < fadeAt ? 1 : Math.min(1, faint + Math.max(0, (t - INTRO_SECONDS) / ARC_FADE));
      for (const m of [paint.current, headPaint.current]) if (m) m.opacity = opacity;
    }
  });
  return (
    <>
      <mesh ref={tube} geometry={geometry} raycast={() => null} visible={false}>
        <meshBasicMaterial ref={paint} color={color} transparent={fadeAt !== undefined} toneMapped={false} fog={false} />
      </mesh>
      <mesh ref={head} raycast={() => null} visible={false}>
        <coneGeometry args={[width * HEAD_WIDE, width * HEAD_LONG, 16]} />
        <meshBasicMaterial ref={headPaint} color={color} transparent={fadeAt !== undefined} toneMapped={false} fog={false} />
      </mesh>
    </>
  );
}
const UP = new Vector3(0, 1, 0);

/**
 * The bow, the sword and shield, or a special attack's starburst and its name (`special`),
 * floating over the middle of a fight, above the arrow (when there is one: a special may be aimed
 * at nobody), so it never hides it. A special's name stays clear of the title at the top of the screen.
 */
function FightIcon({ from, to, ranged, born, reduced, center, special }: { from: FigureAnchor; to: FigureAnchor; ranged: boolean; special?: string | undefined; born: number; reduced: boolean; center: { x: number; z: number } }) {
  const camera = useThree((s) => s.camera);
  const height = useThree((s) => s.size.height);
  const onScreen = useMemo(() => new Vector3(), []);
  const sprite = useRef<Sprite>(null);
  const label = useRef<Sprite>(null);
  const flash = useRef<Sprite>(null);
  const name = useMemo(() => (special ? nameTexture(special) : null), [special]);
  const spot = useMemo(
    () => new Vector3((from.x + to.x) / 2, Math.max(from.top, to.top) + 0.9 * HEX_SIZE, (from.z + to.z) / 2),
    [from, to],
  );
  const clear = useMemo(() => {
    if (from === to) return -Infinity;
    const { arc, width } = arrowArc(from, to, camera, center);
    return Math.max(...[0.3, 0.4, 0.5, 0.6, 0.7].map((u) => arcPoint(arc, u).y)) + width;
    // Fixed when the intro starts, as the arrow is.
  }, []);
  useFrame(() => {
    const s = sprite.current;
    if (!s) return;
    const t = (performance.now() - born) / 1000;
    const pop = reduced ? 1 : Math.min(1, Math.max(0, (t - ICON_START) / ICON_POP));
    // A small overshoot as it pops up.
    const grow = pop < 1 ? pop * (1.25 - 0.25 * pop) : 1;
    const size = 1.1 * HEX_SIZE * screenScale(camera, spot, center) * grow;
    s.scale.set(size, size, 1);
    s.position.set(spot.x, Math.max(spot.y, clear + size * 0.65) + (reduced ? 0 : 0.08 * Math.sin(t * 4)), spot.z);
    s.visible = pop > 0;
    if (!name) return;
    const tall = NAME_SIZE * size;
    // How far the two must come down the screen for the name to clear the title at its top.
    onScreen.set(s.position.x - center.x, s.position.y, s.position.z - center.z).applyMatrix4(camera.matrixWorldInverse);
    const pixels = (camera.projectionMatrix.elements[5]! * height) / 2 / -onScreen.z;
    const top = ((1 - onScreen.applyMatrix4(camera.projectionMatrix).y) * height) / 2 - (size / 2 + tall) * pixels;
    const drop = Math.max(0, TITLE_ROOM - top) / pixels;
    if (size > 0) s.center.y = 0.5 + drop / size;
    // The name stands on the icon on screen, whatever the camera's tilt: they share one place, each shifted from it by its centre.
    for (const n of [label.current, flash.current]) {
      if (!n) continue;
      n.position.copy(s.position);
      n.scale.set(tall * name.aspect, tall, 1);
      if (tall > 0) n.center.set(0.5, -0.5 / NAME_SIZE + drop / tall);
      n.visible = pop > 0;
    }
    // It flashes once, as the game's name does on the loading screen, and cools to gold.
    if (flash.current) {
      const heat = reduced ? 0 : 1 - (t - ICON_START - ICON_POP) / NAME_FLASH;
      flash.current.material.opacity = Math.min(1, Math.max(0, heat));
      flash.current.visible = pop > 0 && heat > 0;
    }
  });
  return (
    <>
      <sprite ref={sprite} raycast={() => null} renderOrder={20} visible={false}>
        <spriteMaterial map={special ? specialTexture() : ranged ? rangedTexture() : meleeTexture()} depthTest={false} transparent toneMapped={false} fog={false} />
      </sprite>
      {name && (
        <>
          <sprite ref={label} raycast={() => null} renderOrder={21} visible={false}>
            <spriteMaterial map={name.gold} depthTest={false} transparent toneMapped={false} fog={false} />
          </sprite>
          <sprite ref={flash} raycast={() => null} renderOrder={22} visible={false}>
            <spriteMaterial map={name.flash} depthTest={false} transparent toneMapped={false} fog={false} />
          </sprite>
        </>
      )}
    </>
  );
}

export interface FightIntroProps {
  readonly pairs: readonly { readonly from: FigureAnchor; readonly to: FigureAnchor; readonly ranged: boolean}[];
  /** The name of the special attack or action used, if any. */
  readonly special?: string | undefined;
  /** Hold still: at Low, once the dice are thrown under it, so nothing slows them. */
  readonly still?: boolean;
  /** Used on a friend: gold in place of red and blue. */
  readonly friendly?: boolean;
  readonly attackers: readonly FigureAnchor[];
  readonly targets: readonly FigureAnchor[];
  /** Where the board's centre sits in the scene: the scene is moved by minus this. */
  readonly center: { x: number; z: number };
  /**
   * Battle effects: what plays after the red arc (a shot under it, a blast, flames, a stomp),
   * for the first pair, and the other figures it hits. Left out at low quality or with them off.
   */
  readonly effect?: { readonly effect: FightEffect; readonly others: readonly FigureAnchor[]; readonly bursts: Bursts } | null;
}

/** The attack intro. It plays for as long as it is drawn, through the dice until the wounds float up; the play screen times it. */
export function FightIntro({ pairs, special, friendly = false, attackers, targets, center, effect = null, still = false }: FightIntroProps) {
  const reduced = useReducedMotion();
  const invalidate = useThree((s) => s.invalidate);
  const wake = useWake();
  const born = useMemo(() => performance.now(), []);
  useEffect(() => wake(), [wake]);
  // A special with nobody to point at (Quake Stomp, Bonecall) has its icon over the figure that uses it.
  const user = attackers[0];
  const first = pairs[0] ?? (user && { from: user, to: user, ranged: false });
  // Animated throughout (the rings climb and the icon bobs), until the dice below it have been read.
  useFrame(() => {
    if (still) return;
    if (!reduced || performance.now() - born < 100) invalidate();
  });
  return (
    <>
      {attackers.map((a, i) => (
        <Aura key={`a${i}`} anchor={a} color={friendly ? FRIENDLY_GOLD : ATTACK_RED} born={born} reduced={reduced} />
      ))}
      {targets.map((a, i) => (
        <Aura key={`t${i}`} anchor={a} color={friendly ? FRIENDLY_GOLD : DEFENSE_BLUE} born={born} reduced={reduced} />
      ))}
      {pairs.map((p, i) => (
        <AttackArrow key={`r${i}`} color={friendly ? FRIENDLY_GOLD : ATTACK_RED} from={p.from} to={p.to} born={born} reduced={reduced} center={center} {...(effect && i === 0 ? { fadeAt: SHOT_START } : {})} />
      ))}
      {effect && first && (
        <ShotFx effect={effect.effect} from={first.from} to={first.to} others={effect.others} born={born} bursts={effect.bursts} center={center} />
      )}
      {(pairs.length > 0 ? pairs : first ? [first] : []).map((p, i) => (
        <FightIcon key={`i${i}`} from={p.from} to={p.to} ranged={p.ranged} special={special} born={born} reduced={reduced} center={center} />
      ))}
    </>
  );
}

// ---------------------------------------------------------------------------
// Wound numbers

/** How long a wound number floats, and how far it rises (in hexes). */
export const WOUND_SECONDS = 1.6;
const WOUND_RISE = 1.1 * HEX_SIZE;
/** How long the numbers wait for figures still hopping along a move, at most. */
const HOP_WAIT_SECONDS = 3;

export interface WoundNumber {
  readonly figureId: string;
  readonly wounds: number;
  /** The top of the figure's head, in board coordinates. */
  readonly at: { readonly x: number; readonly y: number; readonly z: number };
}

/**
 * One command's wound numbers: once no figure is hopping, `onStart` (the sparks and recoils at
 * high quality) and each floats up from its figure's head and fades. Then `onFloated` (the
 * destroyed figures shake or topple), and after `then` more seconds, `onDone`.
 */
export function WoundNumbers({
  numbers,
  center,
  then,
  onStart,
  onFloated,
  onDone,
}: {
  numbers: readonly WoundNumber[];
  center: { x: number; z: number };
  /** Seconds between the numbers fading and `onDone`. */
  then: number;
  onStart?: () => void;
  onFloated: () => void;
  onDone: () => void;
}) {
  const camera = useThree((s) => s.camera);
  const invalidate = useThree((s) => s.invalidate);
  const wake = useWake();
  const activity = useBoardActivity();
  const reduced = useReducedMotion();
  const sprites = useRef<(Sprite | null)[]>([]);
  const clock = useRef({ waited: 0, started: -1, floated: false, done: false });
  const report = useRef({ onStart, onFloated, onDone });
  report.current = { onStart, onFloated, onDone };
  const spot = useMemo(() => new Vector3(), []);
  // With no number to show (a figure lost to lava), go straight on to what comes next.
  const floatFor = numbers.length > 0 ? WOUND_SECONDS : 0;
  const counted = useRef(numbers.length);
  useEffect(() => {
    wake();
    activity.woundsShown += counted.current;
  }, []);
  useFrame((_, delta) => {
    const c = clock.current;
    if (c.done) return;
    invalidate();
    if (c.started < 0) {
      // Wait for a figure that moved (and fell, or was struck as it left) to land first.
      if (activity.hopping.size > 0 && c.waited < HOP_WAIT_SECONDS) {
        c.waited += Math.min(delta, 0.1);
        return;
      }
      c.started = performance.now();
      report.current.onStart?.();
    }
    const t = (performance.now() - c.started) / 1000;
    numbers.forEach((n, i) => {
      const s = sprites.current[i];
      if (!s) return;
      const u = Math.min(1, t / WOUND_SECONDS);
      spot.set(n.at.x, n.at.y + 0.6 * HEX_SIZE + (reduced ? 0.3 : u * WOUND_RISE), n.at.z);
      const size = 1.0 * HEX_SIZE * screenScale(camera, spot, center) * (reduced ? 1 : 1 + 0.25 * Math.max(0, 1 - u * 5));
      s.position.copy(spot);
      s.scale.set(size, size, 1);
      (s.material as SpriteMaterial).opacity = u < 0.6 ? 1 : Math.max(0, 1 - (u - 0.6) / 0.4);
      s.visible = u < 1;
    });
    if (!c.floated && t >= floatFor) {
      c.floated = true;
      report.current.onFloated();
    }
    if (t >= floatFor + then) {
      c.done = true;
      report.current.onDone();
    }
  });
  return (
    <>
      {numbers.map((n, i) => (
        <sprite
          key={n.figureId}
          ref={(s) => void (sprites.current[i] = s)}
          raycast={() => null}
          renderOrder={21}
          visible={false}
        >
          <spriteMaterial map={numberTexture(n.wounds)} depthTest={false} transparent toneMapped={false} fog={false} />
        </sprite>
      ))}
    </>
  );
}
