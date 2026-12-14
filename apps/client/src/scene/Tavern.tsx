import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  AdditiveBlending,
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  CapsuleGeometry,
  ConeGeometry,
  CylinderGeometry,
  Euler,
  Float32BufferAttribute,
  LatheGeometry,
  Matrix4,
  Quaternion,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  PointLight,
  Points,
  PointsMaterial,
  RepeatWrapping,
  SRGBColorSpace,
  Sprite,
  SpriteMaterial,
  TorusGeometry,
  Vector2,
  Vector3,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { useReducedMotion } from "../motion";
import { furthestCamera } from "./BoardScene";
import { TAVERN_DECOR, placeDecor, type DecorSpot, type TableLayout } from "./tableLayout";

/**
 * The Tavern oak table at High graphics quality: a thick oak top with a rounded lip, a carved
 * apron and turned legs; the decorations the layout finds room for (`placeDecor`: the rulebook
 * always, then a dice tray, a candle, a tankard, a score pad and spare dice); and the tavern round
 * it: floorboards and a rug, stone walls with timber posts, a fireplace with a fire, a night
 * window, barrels, a shelf of tankards and bottles, and iron lanterns along the walls. Nothing
 * hangs over the table, so nothing comes between the camera and the board, and the room is as
 * big as the camera may pull back (`furthestCamera`), its ceiling above the highest view.
 *
 * The fire, the candle and the lanterns flicker, so while this is shown the board draws about 20 frames a
 * second (`FLICKER_FRAME_MS`), like moving water; under reduced motion they keep still and a
 * resting board draws nothing. Low quality, other table styles and browser tests (test mode)
 * never draw it. The room's parts are merged into a few meshes by material, and none of it casts
 * or takes shadows, so it adds few draw calls.
 */

/** How far the floor is below the table top (as `TABLE_HEIGHT` in Table.tsx). */
const FLOOR = -20;
/** The flicker's frame rate: slow enough to cost little, quick enough to look alive. */
const FLICKER_FRAME_MS = 50;
/** Lanterns along the walls: about one for each so much wall, and their height over the floor. */
const LANTERN_SPACING = 55;
const LANTERN_HEIGHT = 54;
/** How wide a lantern's halo is, in board units. */
const LANTERN_GLOW = 19;
/** How much slower a lantern's flame flickers than the open fire's. */
const LANTERN_FLICKER_PACE = 0.7;
/** How strongly a lantern's glow rises and falls, against the open fire's. */
const LANTERN_FLICKER_DEPTH = 1.5;
/** The fire's light (one for its five flames). */
const FIRE_LIGHT = 1100;

// ---- Painted surfaces ----------------------------------------------------------------------

function noise(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function painted(size: number, paint: (g: CanvasRenderingContext2D, size: number) => void, wrap = true): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  paint(canvas.getContext("2d")!, size);
  const t = new CanvasTexture(canvas);
  t.colorSpace = SRGBColorSpace;
  if (wrap) t.wrapS = t.wrapT = RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

/** Boards running up the picture, with grain, seams, joints and the odd knot. */
function boards(base: string, seam: string, count: number, grain: number, seed: number) {
  return (g: CanvasRenderingContext2D, s: number) => {
    const random = noise(seed);
    g.fillStyle = base;
    g.fillRect(0, 0, s, s);
    const w = s / count;
    for (let b = 0; b < count; b++) {
      g.fillStyle = `rgba(0,0,0,${random() * 0.12})`;
      g.fillRect(b * w, 0, w, s);
      for (let k = 0; k < 40; k++) {
        const x = b * w + random() * w;
        const phase = random() * 6;
        const f = 0.01 + random() * 0.02;
        g.strokeStyle = `rgba(30,15,5,${grain * random()})`;
        g.lineWidth = 0.6 + random() * 1.4;
        g.beginPath();
        for (let y = 0; y <= s; y += 8) g.lineTo(x + Math.sin(y * f + phase) * 3, y);
        g.stroke();
      }
      g.fillStyle = seam;
      g.fillRect(b * w, 0, 2, s);
      g.fillRect(b * w, random() * s, w, 1.5);
      if (random() < 0.6) {
        const x = b * w + w * (0.3 + random() * 0.4);
        const y = random() * s;
        const knot = g.createRadialGradient(x, y, 0, x, y, 9);
        knot.addColorStop(0, "rgba(40,20,5,.6)");
        knot.addColorStop(1, "rgba(40,20,5,0)");
        g.fillStyle = knot;
        g.beginPath();
        g.ellipse(x, y, 6, 12, 0, 0, Math.PI * 2);
        g.fill();
      }
    }
  };
}

function stone(g: CanvasRenderingContext2D, s: number): void {
  const random = noise(23);
  g.fillStyle = "#211b16";
  g.fillRect(0, 0, s, s);
  const rows = 8;
  const h = s / rows;
  for (let r = 0; r < rows; r++) {
    let x = r % 2 ? -h * 0.8 : 0;
    while (x < s) {
      const w = h * (1.2 + random() * 1.1);
      const v = 55 + random() * 30;
      g.fillStyle = `rgb(${v + 8},${v + 2},${v - 6})`;
      g.beginPath();
      g.roundRect(x + 2, r * h + 2, w - 4, h - 4, 6);
      g.fill();
      g.fillStyle = "rgba(255,255,255,.05)";
      g.fillRect(x + 4, r * h + 3, w - 8, 3);
      g.fillStyle = "rgba(0,0,0,.25)";
      g.fillRect(x + 4, r * h + h - 7, w - 8, 4);
      x += w;
    }
  }
  for (let k = 0; k < 9000; k++) {
    g.fillStyle = `rgba(${random() < 0.5 ? "0,0,0" : "255,240,220"},${random() * 0.08})`;
    g.fillRect(random() * s, random() * s, 2, 2);
  }
}

function rug(g: CanvasRenderingContext2D, s: number): void {
  const random = noise(31);
  g.fillStyle = "#5a1b14";
  g.fillRect(0, 0, s, s);
  g.strokeStyle = "#b8873a";
  g.lineWidth = 10;
  g.strokeRect(24, 24, s - 48, s - 48);
  g.strokeStyle = "#2a120c";
  g.lineWidth = 18;
  g.strokeRect(48, 48, s - 96, s - 96);
  g.strokeStyle = "#c99a4a";
  g.lineWidth = 3;
  g.strokeRect(62, 62, s - 124, s - 124);
  for (let i = 0; i < 6; i++) {
    for (let j = 0; j < 6; j++) {
      const x = 110 + (i * (s - 220)) / 5;
      const y = 110 + (j * (s - 220)) / 5;
      g.fillStyle = (i + j) % 2 ? "#8a2c1e" : "#3b140e";
      g.beginPath();
      g.moveTo(x, y - 26);
      g.lineTo(x + 26, y);
      g.lineTo(x, y + 26);
      g.lineTo(x - 26, y);
      g.fill();
    }
  }
  for (let k = 0; k < 20000; k++) {
    g.fillStyle = `rgba(0,0,0,${random() * 0.1})`;
    g.fillRect(random() * s, random() * s, 1, 3);
  }
}

/** The six faces of a die side by side, three across and two down, for one material. */
function diceFaces(g: CanvasRenderingContext2D, s: number): void {
  const pips: Record<number, [number, number][]> = {
    1: [[0.5, 0.5]],
    2: [[0.25, 0.25], [0.75, 0.75]],
    3: [[0.25, 0.25], [0.5, 0.5], [0.75, 0.75]],
    4: [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]],
    5: [[0.25, 0.25], [0.75, 0.25], [0.5, 0.5], [0.25, 0.75], [0.75, 0.75]],
    6: [[0.25, 0.25], [0.75, 0.25], [0.25, 0.5], [0.75, 0.5], [0.25, 0.75], [0.75, 0.75]],
  };
  const cell = s / 3;
  DIE_FACES.forEach((n, f) => {
    const x0 = (f % 3) * cell;
    const y0 = Math.floor(f / 3) * cell;
    g.fillStyle = "#f2ead7";
    g.fillRect(x0, y0, cell, cell);
    g.fillStyle = "#7a1d17";
    for (const [px, py] of pips[n]!) {
      g.beginPath();
      g.arc(x0 + px * cell, y0 + py * cell, cell * 0.09, 0, Math.PI * 2);
      g.fill();
    }
  });
}
/** The number on each face of a box, in three's face order (+x, -x, +y, -y, +z, -z): opposite faces add up to 7. */
const DIE_FACES = [1, 6, 2, 5, 3, 4] as const;

function cover(g: CanvasRenderingContext2D, s: number): void {
  g.fillStyle = "#3a1d12";
  g.fillRect(0, 0, s, s);
  g.strokeStyle = "#c99a4a";
  g.lineWidth = 6;
  g.strokeRect(14, 14, s - 28, s - 28);
  g.fillStyle = "#e8c77a";
  g.font = "700 30px Cinzel, Georgia, serif";
  g.textAlign = "center";
  g.fillText("AGE OF", s / 2, s / 2 - 8);
  g.fillText("HEROES", s / 2, s / 2 + 30);
  g.font = "16px Cinzel, Georgia, serif";
  g.fillText("Rules of Play", s / 2, s - 40);
}

function scorePad(g: CanvasRenderingContext2D, s: number): void {
  g.fillStyle = "#f4ecd8";
  g.fillRect(0, 0, s, s);
  g.strokeStyle = "rgba(60,90,140,.35)";
  for (let y = 30; y < s; y += 16) {
    g.beginPath();
    g.moveTo(10, y);
    g.lineTo(s - 10, y);
    g.stroke();
  }
  g.fillStyle = "#3a2c1c";
  g.font = "italic 18px Georgia, serif";
  g.fillText("Round 3", 20, 58);
  g.fillText("Red  43", 20, 90);
  g.fillText("Blue 28", 20, 122);
}

function flameArt(g: CanvasRenderingContext2D, s: number): void {
  const r = g.createRadialGradient(s / 2, s * 0.68, 2, s / 2, s * 0.6, s * 0.48);
  r.addColorStop(0, "rgba(255,250,215,1)");
  r.addColorStop(0.3, "rgba(255,196,90,.95)");
  r.addColorStop(0.65, "rgba(255,110,30,.55)");
  r.addColorStop(1, "rgba(200,40,10,0)");
  g.fillStyle = r;
  g.beginPath();
  g.moveTo(s / 2, 4);
  g.bezierCurveTo(s * 0.95, s * 0.5, s * 0.85, s * 0.98, s / 2, s * 0.98);
  g.bezierCurveTo(s * 0.15, s * 0.98, s * 0.05, s * 0.5, s / 2, 4);
  g.fill();
}

function glowArt(g: CanvasRenderingContext2D, s: number): void {
  const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  r.addColorStop(0, "rgba(255,190,110,.9)");
  r.addColorStop(1, "rgba(255,120,40,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, s, s);
}

function nightSky(g: CanvasRenderingContext2D, s: number): void {
  const random = noise(5);
  const sky = g.createLinearGradient(0, 0, 0, s);
  sky.addColorStop(0, "#0d1a33");
  sky.addColorStop(1, "#2a3d5c");
  g.fillStyle = sky;
  g.fillRect(0, 0, s, s);
  for (let i = 0; i < 40; i++) {
    g.fillStyle = `rgba(255,255,240,${random()})`;
    g.fillRect(random() * s, random() * s * 0.6, 1.5, 1.5);
  }
  g.fillStyle = "#f0ecd8";
  g.beginPath();
  g.arc(s * 0.7, s * 0.25, 14, 0, Math.PI * 2);
  g.fill();
}

/** The tavern's textures, painted once and kept. */
let painting: ReturnType<typeof paintAll> | null = null;
function paintAll() {
  return {
    oak: painted(1024, boards("#8f5f33", "rgba(28,14,4,.8)", 6, 0.22, 11)),
    floor: painted(1024, boards("#4b3322", "rgba(10,5,2,.85)", 8, 0.25, 13)),
    ceiling: painted(512, boards("#2f2016", "rgba(0,0,0,.8)", 6, 0.18, 17)),
    stone: painted(512, stone),
    rug: painted(1024, rug, false),
    dice: painted(384, diceFaces, false),
    cover: painted(256, cover, false),
    pad: painted(256, scorePad, false),
    flame: painted(128, flameArt, false),
    glow: painted(128, glowArt, false),
    night: painted(256, nightSky, false),
    apron: painted(512, (g, s) => {
      g.fillStyle = "#5a3a1d";
      g.fillRect(0, 0, s, s);
      g.fillStyle = "#3e2712";
      g.fillRect(0, 0, s, 18);
      g.fillRect(0, s - 18, s, 18);
      for (let i = 0; i < 6; i++) {
        const x = ((i + 0.5) * s) / 6;
        g.strokeStyle = "#7a5230";
        g.lineWidth = 8;
        g.beginPath();
        g.arc(x, s / 2, 26, 0, Math.PI * 2);
        g.stroke();
        g.fillStyle = "#3e2712";
        g.beginPath();
        g.arc(x, s / 2, 9, 0, Math.PI * 2);
        g.fill();
      }
    }),
  };
}
const art = () => (painting ??= paintAll());

// ---- Building merged meshes ---------------------------------------------------------------

const lathe = (profile: readonly (readonly [number, number])[], segments: number) => new LatheGeometry(profile.map(([r, y]) => new Vector2(r, y)), segments);

/** Scale a geometry's texture coordinates, so a shared texture repeats at the same size on every part. */
function repeatUv(g: BufferGeometry, u: number, v: number): BufferGeometry {
  const uv = g.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * u, uv.getY(i) * v);
  return g;
}

/** Parts collected by material, then merged: one mesh (one draw call) for each material. */
class Parts {
  private readonly byKey = new Map<string, BufferGeometry[]>();
  add(key: string, g: BufferGeometry, at: readonly [number, number, number], turn: readonly [number, number, number] = [0, 0, 0], scale: readonly [number, number, number] = [1, 1, 1]): void {
    const m = new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(...turn)), new Vector3(...scale));
    g.applyMatrix4(m);
    const list = this.byKey.get(key) ?? [];
    list.push(g);
    this.byKey.set(key, list);
  }
  merged(): Map<string, BufferGeometry> {
    const out = new Map<string, BufferGeometry>();
    for (const [key, list] of this.byKey) {
      out.set(key, mergeGeometries(list)!);
      for (const g of list) g.dispose();
    }
    return out;
  }
}

/** A box whose six faces show the six faces of a die from the `dice` picture. */
function dieGeometry(size: number): BufferGeometry {
  const g = new BoxGeometry(size, size, size);
  const uv = g.getAttribute("uv");
  for (let face = 0; face < 6; face++) {
    const col = face % 3;
    const row = Math.floor(face / 3);
    for (let k = 0; k < 4; k++) {
      const i = face * 4 + k;
      uv.setXY(i, (col + uv.getX(i)) / 3, 1 - (row + 1 - uv.getY(i)) / 3);
    }
  }
  return g;
}

// ---- Flames ---------------------------------------------------------------------------------

interface Flame {
  readonly sprite?: Sprite;
  readonly glow?: Sprite;
  readonly light: PointLight | null;
  readonly size: number;
  readonly base: number;
  readonly phase: number;
}

/** A flame: a sprite of fire, a soft glow round it and, if `power` is given, a light. */
function makeFlame(size: number, power: number, distance: number, phase: number): { flame: Flame; parts: (Sprite | PointLight)[] } {
  const a = art();
  const sprite = new Sprite(new SpriteMaterial({ map: a.flame, blending: AdditiveBlending, depthWrite: false, transparent: true }));
  sprite.scale.set(size * 0.6, size, 1);
  const glow = new Sprite(new SpriteMaterial({ map: a.glow, blending: AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.5 }));
  glow.scale.set(size * 4, size * 4, 1);
  const light = power > 0 ? new PointLight("#ffb768", power, distance, 1.6) : null;
  return { flame: { sprite, glow, light, size, base: power, phase }, parts: light ? [sprite, glow, light] : [sprite, glow] };
}

/** How bright a flame burns at a moment: a little unsteady, never dark. */
function flicker(t: number, phase: number): number {
  return 0.82 + 0.1 * Math.sin(t * 9.1 + phase) + 0.08 * Math.sin(t * 23.7 + phase * 2);
}

// ---- The table ------------------------------------------------------------------------------

function OakTable({ layout }: { layout: TableLayout }) {
  const t = layout.table;
  const W = t.maxX - t.minX;
  const D = t.maxZ - t.minZ;
  const made = useMemo(() => {
    const a = art();
    const parts = new Parts();
    // The top, in two parts: its oak face and its edges.
    parts.add("oak", repeatUv(new PlaneGeometry(W, D), W / 22, D / 22), [0, -0.03, 0], [-Math.PI / 2, 0, 0]);
    parts.add("edge", new BoxGeometry(W, 1.2, D), [0, -0.66, 0]);
    // A rounded lip round the top.
    for (const [len, x, z, ry] of [[W + 1.2, 0, D / 2, 0], [W + 1.2, 0, -D / 2, 0], [D, W / 2, 0, Math.PI / 2], [D, -W / 2, 0, Math.PI / 2]] as const) {
      parts.add("lip", new CapsuleGeometry(0.62, len, 4, 12), [x, -0.63, z], [0, ry, Math.PI / 2]);
    }
    // The carved apron under the top.
    for (const [w, x, z, ry] of [[W - 6, 0, D / 2 - 3, 0], [W - 6, 0, -D / 2 + 3, Math.PI], [D - 6, W / 2 - 3, 0, Math.PI / 2], [D - 6, -W / 2 + 3, 0, -Math.PI / 2]] as const) {
      parts.add("apron", repeatUv(new PlaneGeometry(w, 3), Math.max(2, Math.round(w / 16)), 1), [x, -2.7, z], [0, ry, 0]);
    }
    parts.add("legs", new BoxGeometry(W - 6.2, 3, D - 6.2), [0, -2.7, 0]);
    // Turned legs, joined low down.
    const profile = [[0, 0], [1.6, 0], [1.6, 1.4], [1.1, 2], [1.05, 4], [1.5, 5.2], [1.0, 6.5], [0.9, 10], [1.25, 11.2], [0.85, 12.4], [1.0, 14.5], [1.5, 15.4], [1.5, 18.6], [0, 18.6]] as const;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.add("legs", lathe(profile, 20), [sx * (W / 2 - 4.2), FLOOR, sz * (D / 2 - 4.2)]);
    parts.add("legs", new BoxGeometry(W - 8.4, 1.2, 1.2), [0, FLOOR + 4, 0]);
    for (const sx of [-1, 1]) parts.add("legs", new BoxGeometry(1.2, 1.2, D - 8.4), [sx * (W / 2 - 4.2), FLOOR + 4, 0]);
    const materials = {
      oak: new MeshStandardMaterial({ map: a.oak, roughness: 0.62 }),
      edge: new MeshStandardMaterial({ color: "#5e3d1f", roughness: 0.7 }),
      lip: new MeshStandardMaterial({ color: "#6b4524", roughness: 0.55 }),
      apron: new MeshStandardMaterial({ map: a.apron, roughness: 0.75 }),
      legs: new MeshStandardMaterial({ color: "#4b2f17", roughness: 0.6 }),
    };
    return { geometries: parts.merged(), materials };
  }, [W, D]);
  useEffect(() => () => disposeAll(made), [made]);
  return (
    <group position={[(t.minX + t.maxX) / 2, 0, (t.minZ + t.maxZ) / 2]}>
      {[...made.geometries].map(([key, g]) => (
        <mesh key={key} geometry={g} material={made.materials[key as keyof typeof made.materials]} raycast={() => null} />
      ))}
    </group>
  );
}

function disposeAll(made: { geometries: Map<string, BufferGeometry>; materials: Record<string, { dispose(): void }> }): void {
  for (const g of made.geometries.values()) g.dispose();
  for (const m of Object.values(made.materials)) m.dispose();
}

// ---- Decorations ----------------------------------------------------------------------------

/** One decoration's parts, built in its own frame (x across, z deep, on the table top), then scaled, turned and stood at its spot. */
function decorParts(spot: DecorSpot, parts: Parts, flames: { at: [number, number, number]; size: number; power: number }[]): void {
  const frame = new Matrix4().compose(new Vector3(spot.x, 0, spot.z), new Quaternion().setFromEuler(new Euler(0, spot.turned ? Math.PI / 2 : 0, 0)), new Vector3(spot.scale, spot.scale, spot.scale));
  const add = (key: string, g: BufferGeometry, at: readonly [number, number, number], turn: readonly [number, number, number] = [0, 0, 0]) => {
    g.applyMatrix4(new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(...turn)), new Vector3(1, 1, 1)));
    g.applyMatrix4(frame);
    parts.add(key, g, [0, 0, 0]);
  };
  switch (spot.id) {
    case "rulebook":
      add("bookPages", new BoxGeometry(5.2, 0.7, 7), [0, 0.35, 0]);
      add("bookCover", new PlaneGeometry(5.2, 7), [0, 0.71, 0], [-Math.PI / 2, 0, 0]);
      break;
    case "diceTray":
      add("walnut", new BoxGeometry(7.2, 0.3, 5.2), [0, 0.15, 0]);
      for (const [w, d, x, z] of [[7.2, 0.35, 0, 2.43], [7.2, 0.35, 0, -2.43], [0.35, 5.2, 3.43, 0], [0.35, 5.2, -3.43, 0]] as const) add("walnut", new BoxGeometry(w, 1.1, d), [x, 0.55, z]);
      add("felt", new BoxGeometry(6.6, 0.08, 4.6), [0, 0.34, 0]);
      for (const [x, z, r] of [[-1.6, -0.7, 0.4], [0.4, 0.8, 1.1], [1.8, -1.0, 2.3]] as const) add("dice", dieGeometry(0.85), [x, 0.8, z], [0, r, 0]);
      break;
    case "candle": {
      add("brass", lathe([[0, 0], [1.9, 0], [1.9, 0.25], [0.5, 0.6], [0.4, 1.6], [0.9, 1.8], [0.9, 2.0], [0, 2.0]], 24), [0, 0, 0]);
      add("wax", new CylinderGeometry(0.55, 0.6, 3.5, 16), [0, 3.75, 0]);
      const tip = new Vector3(0, 5.9, 0).applyMatrix4(frame);
      flames.push({ at: [tip.x, tip.y, tip.z], size: 0.7 * spot.scale, power: 70 });
      break;
    }
    case "tankard":
      add("pewter", lathe([[0, 0], [1.6, 0], [1.55, 0.3], [1.45, 3.4], [1.55, 3.6], [1.48, 3.7], [0, 3.7]], 24), [-0.5, 0, 0]);
      add("pewter", new TorusGeometry(0.9, 0.18, 8, 16, Math.PI), [1.0, 1.9, 0], [0, 0, -Math.PI / 2]);
      add("ale", new CylinderGeometry(1.4, 1.4, 0.05, 24), [-0.5, 3.4, 0]);
      break;
    case "scorePad":
      add("pad", new BoxGeometry(4.2, 0.25, 6), [-0.2, 0.12, 0]);
      add("pencil", new CylinderGeometry(0.15, 0.15, 5.6, 6), [2.0, 0.2, 0], [Math.PI / 2, 0, 0]);
      break;
    case "dice":
      for (const [x, z, r] of [[-0.6, -0.3, 0.3], [0.6, 0.4, 1.4]] as const) add("dice", dieGeometry(0.85), [x, 0.43, z], [0, r, 0]);
      break;
  }
}

function Decor({ layout, flames }: { layout: TableLayout; flames: React.MutableRefObject<Flame[]> }) {
  const made = useMemo(() => {
    const a = art();
    const parts = new Parts();
    const lit: { at: [number, number, number]; size: number; power: number }[] = [];
    for (const spot of placeDecor(layout, TAVERN_DECOR)) decorParts(spot, parts, lit);
    const materials = {
      bookPages: new MeshStandardMaterial({ color: "#e8dcc0", roughness: 0.9 }),
      bookCover: new MeshStandardMaterial({ map: a.cover, roughness: 0.6 }),
      walnut: new MeshStandardMaterial({ color: "#4a2c16", roughness: 0.5 }),
      felt: new MeshStandardMaterial({ color: "#1f5a3f", roughness: 1 }),
      dice: new MeshStandardMaterial({ map: a.dice, roughness: 0.35 }),
      brass: new MeshStandardMaterial({ color: "#b08a3e", metalness: 0.8, roughness: 0.35 }),
      wax: new MeshStandardMaterial({ color: "#efe2c4", roughness: 0.7 }),
      pewter: new MeshStandardMaterial({ color: "#8d8f92", metalness: 0.85, roughness: 0.35 }),
      ale: new MeshStandardMaterial({ color: "#5a3410", roughness: 0.2 }),
      pad: new MeshStandardMaterial({ map: a.pad, roughness: 0.9 }),
      pencil: new MeshStandardMaterial({ color: "#d9a520", roughness: 0.6 }),
    };
    const candles = lit.map((f, k) => ({ ...makeFlame(f.size, f.power, 24, k * 1.7), at: f.at }));
    return { geometries: parts.merged(), materials, candles };
  }, [layout]);
  useEffect(() => {
    const list = made.candles.map((c) => c.flame);
    flames.current.push(...list);
    return () => {
      flames.current = flames.current.filter((f) => !list.includes(f));
      disposeAll(made);
    };
  }, [made, flames]);
  return (
    <>
      {[...made.geometries].map(([key, g]) => (
        <mesh key={key} geometry={g} material={made.materials[key as keyof typeof made.materials]} raycast={() => null} />
      ))}
      {made.candles.map((c, k) => (
        <group key={k} position={c.at}>
          {c.parts.map((p, i) => (
            <primitive key={i} object={p} />
          ))}
        </group>
      ))}
    </>
  );
}

// ---- The room -------------------------------------------------------------------------------

/**
 * Lantern spots along a wall `length` long, clear of its ends and of the stretches `clear` rules out:
 * one fewer than fit at LANTERN_SPACING, spread evenly, each moved to the nearest free spot if it
 * landed on a ruled-out one.
 */
function along(length: number, clear: (at: number) => boolean): number[] {
  const free = (v: number) => Math.abs(v) < length / 2 - 14 && !clear(v);
  const n = Math.max(2, Math.round(length / LANTERN_SPACING));
  const count = Array.from({ length: n }, (_, k) => -length / 2 + (length * (k + 0.5)) / n).filter(free).length - 1;
  const spots: number[] = [];
  for (let k = 0; k < count; k++) {
    const even = -length / 2 + (length * (k + 0.5)) / count;
    const fits = (v: number) => free(v) && (spots.length === 0 || v - spots[spots.length - 1]! >= 20);
    for (let d = 0; d < length; d += 0.5) {
      const v = fits(even + d) ? even + d : fits(even - d) ? even - d : null;
      if (v !== null) {
        spots.push(v);
        break;
      }
    }
  }
  return spots;
}

function Room({ layout, flames }: { layout: TableLayout; flames: React.MutableRefObject<Flame[]> }) {
  const t = layout.table;
  const cx = (t.minX + t.maxX) / 2;
  const cz = (t.minZ + t.maxZ) / 2;
  const tw = t.maxX - t.minX;
  const td = t.maxZ - t.minZ;
  // The board's span, from the mat round it, sets how far the camera may pull back: the room holds it.
  const span = Math.max(layout.mat.maxX - layout.mat.minX, layout.mat.maxZ - layout.mat.minZ) - 4;
  const reach = furthestCamera(span);
  const made = useMemo(() => {
    const a = art();
    const RX = Math.max(tw / 2 + 95, reach + 15);
    const RZ = Math.max(td / 2 + 75, reach + 15);
    const CEIL = Math.max(92, reach + 12);
    const H = CEIL - FLOOR;
    const parts = new Parts();
    parts.add("floor", repeatUv(new PlaneGeometry(RX * 2, RZ * 2), RX / 20, RZ / 20), [0, FLOOR, 0], [-Math.PI / 2, 0, 0]);
    parts.add("rug", new PlaneGeometry(tw + 34, td + 28), [0, FLOOR + 0.05, 0], [-Math.PI / 2, 0, 0]);
    const wall = (w: number, x: number, z: number, ry: number) => parts.add("stone", repeatUv(new PlaneGeometry(w, H), w / 60, H / 60), [x, (CEIL + FLOOR) / 2, z], [0, ry, 0]);
    wall(RX * 2, 0, -RZ, 0);
    wall(RX * 2, 0, RZ, Math.PI);
    wall(RZ * 2, -RX, 0, Math.PI / 2);
    wall(RZ * 2, RX, 0, -Math.PI / 2);
    parts.add("ceiling", repeatUv(new PlaneGeometry(RX * 2, RZ * 2), 6, 4), [0, CEIL, 0], [Math.PI / 2, 0, 0]);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.add("timber", new BoxGeometry(7, H, 7), [sx * (RX - 3.5), (CEIL + FLOOR) / 2, sz * (RZ - 3.5)]);
    // The fireplace, on the far wall.
    const fx = -RX * 0.15;
    const fz = -RZ;
    // A chimney breast with an open firebox: two stone sides and a lintel, sooty inside.
    for (const side of [-1, 1]) parts.add("hearthStone", repeatUv(new BoxGeometry(13, 40, 10), 0.35, 1.2), [fx + side * 21.5, FLOOR + 20, fz + 5]);
    parts.add("hearthStone", repeatUv(new BoxGeometry(30, 16, 10), 0.8, 0.48), [fx, FLOOR + 32, fz + 5]);
    parts.add("soot", new BoxGeometry(30, 24, 1), [fx, FLOOR + 12, fz + 0.5]);
    for (const side of [-1, 1]) parts.add("soot", new BoxGeometry(1, 24, 10), [fx + side * 14.5, FLOOR + 12, fz + 5]);
    parts.add("soot", new BoxGeometry(30, 1, 10), [fx, FLOOR + 23.5, fz + 5]);
    parts.add("timber", new BoxGeometry(62, 4, 14), [fx, FLOOR + 40, fz + 6]);
    parts.add("hearth", new BoxGeometry(44, 1.5, 12), [fx, FLOOR + 0.75, fz + 14]);
    for (const [x, rz] of [[-3, 0.3], [3, -0.4], [0, 1.3]] as const) parts.add("logs", new CylinderGeometry(1.4, 1.6, 16, 10), [fx + x, FLOOR + 2.6, fz + 6], [Math.PI / 2, 0, rz]);
    // A night window on the right-hand wall.
    parts.add("window", new PlaneGeometry(30, 36), [RX - 0.5, FLOOR + 50, 30], [0, -Math.PI / 2, 0]);
    for (const [w, h, x, y] of [[32, 2, 0, 18], [32, 2, 0, -18], [2, 38, 15, 0], [2, 38, -15, 0], [1, 36, 0, 0], [30, 1, 0, 0]] as const) parts.add("timber", new BoxGeometry(2, h, w), [RX - 1, FLOOR + 50 + y, 30 + x]);
    // Barrels in the far corner.
    for (const [x, z, y] of [[-RX + 22, -RZ + 22, 0], [-RX + 40, -RZ + 18, 0], [-RX + 31, -RZ + 21, 20]] as const) {
      parts.add("barrel", lathe([[0, 0], [7, 0], [8.4, 5], [8.8, 10], [8.4, 15], [7, 20], [0, 20]], 24), [x, FLOOR + y, z]);
      for (const hy of [4, 16]) parts.add("iron", new TorusGeometry(8.6, 0.35, 6, 32), [x, FLOOR + y + hy, z], [Math.PI / 2, 0, 0]);
    }
    // A shelf of tankards and bottles on the left-hand wall.
    const random = noise(99);
    for (const y of [18, 34]) {
      parts.add("timber", new BoxGeometry(7, 1.5, 50), [-RX + 4, FLOOR + y, 20]);
      for (let i = 0; i < 7; i++) {
        const z = 20 - 21 + i * 7;
        if (random() < 0.5) parts.add("bottle", lathe([[0, 0], [1.3, 0], [1.3, 4], [0.5, 5.5], [0.45, 7], [0, 7]], 12), [-RX + 4, FLOOR + y + 0.75, z]);
        else parts.add("pewter", new CylinderGeometry(1.3, 1.5, 3.6, 14), [-RX + 4, FLOOR + y + 2.55, z]);
      }
    }
    // Iron lanterns along every wall, clear of the corners, the fireplace, the shelf and the window.
    const lanterns: [number, number, number][] = [];
    for (const x of along(RX * 2, (v) => Math.abs(v - fx) < 40)) lanterns.push([x, -RZ + 1.5, 0]);
    for (const x of along(RX * 2, () => false)) lanterns.push([x, RZ - 1.5, Math.PI]);
    for (const z of along(RZ * 2, (v) => Math.abs(v - 20) < 30)) lanterns.push([-RX + 1.5, z, Math.PI / 2]);
    for (const z of along(RZ * 2, (v) => Math.abs(v - 30) < 26)) lanterns.push([RX - 1.5, z, -Math.PI / 2]);
    const glows: number[] = [];
    for (const [x, z, ry] of lanterns) {
      // The lantern's frame of reference: out from the wall along its own z.
      const out = (d: number): [number, number] => [x + Math.sin(ry) * d, z + Math.cos(ry) * d];
      const y = FLOOR + LANTERN_HEIGHT;
      parts.add("iron", new BoxGeometry(0.6, 0.6, 5), [...withY(out(2.5), y + 4.5)], [0, ry, 0]);
      parts.add("lantern", new BoxGeometry(4, 5.5, 4), [...withY(out(5), y + 1.5)], [0, ry, 0]);
      for (const sx of [-2, 2]) for (const sz of [3, 7]) {
        const [px, pz] = [x + Math.cos(ry) * sx + Math.sin(ry) * sz, z - Math.sin(ry) * sx + Math.cos(ry) * sz];
        parts.add("iron", new BoxGeometry(0.35, 6, 0.35), [px, y + 1.5, pz]);
      }
      parts.add("iron", new ConeGeometry(3.4, 2.4, 4), [...withY(out(5), y + 5.2)], [0, ry + Math.PI / 4, 0]);
      // A halo just in front of the glass, and a pool of its light on the stone behind.
      const [gx, gz] = out(7.5);
      glows.push(gx, y + 1.5, gz);
      parts.add("wallGlow", lit(new PlaneGeometry(38, 43)), [...withY(out(0.3), y + 2)], [0, ry, 0]);
    }
    const glowGeometry = new BufferGeometry();
    glowGeometry.setAttribute("position", new Float32BufferAttribute(glows, 3));
    lit(glowGeometry);
    const glowPoints = new Points(glowGeometry, new PointsMaterial({ map: a.glow, size: LANTERN_GLOW, transparent: true, depthWrite: false, blending: AdditiveBlending, opacity: 0.6, vertexColors: true }));
    const materials = {
      floor: new MeshStandardMaterial({ map: a.floor, roughness: 0.8 }),
      rug: new MeshStandardMaterial({ map: a.rug, roughness: 1 }),
      stone: new MeshStandardMaterial({ map: a.stone, color: "#a39a90", roughness: 0.95 }),
      ceiling: new MeshStandardMaterial({ map: a.ceiling, roughness: 0.9 }),
      timber: new MeshStandardMaterial({ color: "#3a2615", roughness: 0.85 }),
      hearthStone: new MeshStandardMaterial({ map: a.stone, roughness: 0.9 }),
      soot: new MeshStandardMaterial({ color: "#0d0907", roughness: 1 }),
      hearth: new MeshStandardMaterial({ color: "#5a4a3c", roughness: 0.9 }),
      logs: new MeshStandardMaterial({ color: "#3b2414", roughness: 0.9 }),
      window: new MeshBasicMaterial({ map: a.night }),
      barrel: new MeshStandardMaterial({ color: "#6a4524", roughness: 0.8 }),
      iron: new MeshStandardMaterial({ color: "#1d1a18", metalness: 0.6, roughness: 0.5 }),
      bottle: new MeshStandardMaterial({ color: "#2f5d34", roughness: 0.15 }),
      pewter: new MeshStandardMaterial({ color: "#8d8f92", metalness: 0.85, roughness: 0.35 }),
      lantern: new MeshStandardMaterial({ color: "#ffcf8a", emissive: "#ffb050", emissiveIntensity: 1.3 }),
      wallGlow: new MeshBasicMaterial({ map: a.glow, transparent: true, opacity: 0.4, depthWrite: false, blending: AdditiveBlending, vertexColors: true }),
    };
    // The fire: five flames on the logs (one light between them) and embers rising.
    const fire = [[-4, 7], [0, 10], [4, 7.5], [-1.5, 5.5], [2, 6]].map(([x, size], k) => ({ ...makeFlame(size!, 0, 0, k * 2.1), at: [fx + x!, FLOOR + 3 + size! * 0.45, fz + 6] as [number, number, number] }));
    const fireLight = new PointLight("#ff8a3a", FIRE_LIGHT, 260, 1.5);
    fireLight.position.set(fx, FLOOR + 12, fz + 18);
    const emberCount = 60;
    const emberGeometry = new BufferGeometry();
    emberGeometry.setAttribute("position", new Float32BufferAttribute(new Float32Array(emberCount * 3), 3));
    const embers = new Points(emberGeometry, new PointsMaterial({ color: "#ffb15a", size: 0.7, transparent: true, opacity: 0.9, blending: AdditiveBlending, depthWrite: false }));
    embers.position.set(fx, FLOOR, fz + 6);
    const emberLife = Array.from({ length: emberCount }, () => random());
    return { geometries: parts.merged(), materials, glowPoints, lanternCount: lanterns.length, fire, fireLight, embers, emberLife };
  }, [tw, td, reach]);
  useEffect(() => {
    const list: Flame[] = [...made.fire.map((f) => f.flame), { light: made.fireLight, size: 0, base: FIRE_LIGHT, phase: 3 }];
    flames.current.push(...list);
    return () => {
      flames.current = flames.current.filter((f) => !list.includes(f));
      disposeAll(made);
      made.glowPoints.geometry.dispose();
      (made.glowPoints.material as PointsMaterial).dispose();
      made.embers.geometry.dispose();
      (made.embers.material as PointsMaterial).dispose();
    };
  }, [made, flames]);
  // A point's size is measured against the view's height, not in world units: this makes the
  // lantern halos LANTERN_GLOW wide whatever the camera's angle of view.
  const camera = useThree((s) => s.camera);
  // Embers drift up from the fire while it flickers.
  const reduced = useReducedMotion();
  useFrame((_, delta) => {
    const view = (camera as { fov?: number }).fov;
    if (view) (made.glowPoints.material as PointsMaterial).size = LANTERN_GLOW / Math.tan((view * Math.PI) / 360);
    if (reduced) return;
    // Each lantern's halo and the light it throws on the wall flicker together, out of step with the others.
    const halos = made.glowPoints.geometry.getAttribute("color");
    const pools = made.geometries.get("wallGlow")?.getAttribute("color");
    const now = performance.now() / 1000;
    for (let i = 0; i < made.lanternCount; i++) {
      const b = 1 + LANTERN_FLICKER_DEPTH * (flicker(now * LANTERN_FLICKER_PACE, 1.9 + i * 2.3) / 0.82 - 1);
      halos.setXYZ(i, b, b, b);
      for (let v = 0; v < 4; v++) pools?.setXYZ(i * 4 + v, b, b, b);
    }
    halos.needsUpdate = true;
    if (pools) pools.needsUpdate = true;
    const pos = made.embers.geometry.getAttribute("position");
    const t = performance.now() / 1000;
    for (let i = 0; i < made.emberLife.length; i++) {
      made.emberLife[i] = (made.emberLife[i]! + Math.min(delta, 0.1) * 0.35) % 1;
      const l = made.emberLife[i]!;
      const a = i * 2.39;
      pos.setXYZ(i, Math.sin(a) * 8 * (1 - l) + Math.sin(t + a) * 2 * l, 4 + l * 19, Math.cos(a) * 3);
    }
    pos.needsUpdate = true;
  });
  return (
    <group position={[cx, 0, cz]}>
      {[...made.geometries].map(([key, g]) => (
        <mesh key={key} geometry={g} material={made.materials[key as keyof typeof made.materials]} raycast={() => null} userData={{ noShadow: true }} />
      ))}
      <primitive object={made.glowPoints} />
      <primitive object={made.fireLight} />
      <primitive object={made.embers} />
      {made.fire.map((f, k) => (
        <group key={k} position={f.at}>
          {f.parts.map((p, i) => (
            <primitive key={i} object={p} />
          ))}
        </group>
      ))}
    </group>
  );
}

const withY = ([x, z]: [number, number], y: number): [number, number, number] => [x, y, z];

/** Gives a geometry a white colour on every corner, for the lanterns' flicker to change. */
function lit<G extends BufferGeometry>(g: G): G {
  const count = g.getAttribute("position").count;
  g.setAttribute("color", new Float32BufferAttribute(new Float32Array(count * 3).fill(1), 3));
  return g;
}

// ---- The whole tavern -----------------------------------------------------------------------

/** The tavern: its table, the decorations and the room, with the fire, the candle and the lanterns flickering. */
export function Tavern({ layout }: { layout: TableLayout }) {
  const flames = useRef<Flame[]>([]);
  const invalidate = useThree((s) => s.invalidate);
  const reduced = useReducedMotion();
  // While the flames flicker the board draws about 20 frames a second; under reduced motion they keep still.
  useEffect(() => {
    if (reduced) {
      invalidate();
      return;
    }
    const timer = window.setInterval(() => invalidate(), FLICKER_FRAME_MS);
    return () => window.clearInterval(timer);
  }, [reduced, invalidate]);
  useFrame(() => {
    const t = performance.now() / 1000;
    for (const f of flames.current) {
      const w = reduced ? 1 : flicker(t, f.phase);
      if (f.light) f.light.intensity = f.base * w;
      f.sprite?.scale.set(f.size * 0.6 * (2 - w), f.size * w * 1.05, 1);
      if (f.glow) (f.glow.material as SpriteMaterial).opacity = 0.35 + 0.2 * w;
    }
  });
  return (
    <>
      <OakTable layout={layout} />
      <Decor layout={layout} flames={flames} />
      <Room layout={layout} flames={flames} />
    </>
  );
}
