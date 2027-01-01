import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Line,
  LineBasicMaterial,
  Vector3,
  type Group,
  type Mesh,
  type MeshBasicMaterial,
} from "three";
import type { FigureAnchor } from "./FightFx";
import { screenScale } from "./FightFx";
import type { Bursts } from "./Particles";
import {
  BLAST_SECONDS,
  BREATH_SECONDS,
  SHOT_SECONDS,
  SHOT_START,
  STOMP_SECONDS,
  shotPath,
  shotPoint,
  type FightEffect,
  type LobKind,
} from "./shots";

/**
 * The battle effects in an attack's intro (`shots.ts` says what and when): the shot that flies
 * under the red arc to the target and arrives with a small neutral puff, a blast's flash and ring, Fire
 * Breath's flames along its row and Quake Stomp's ring of dust. Drawn inside `FightIntro`, which
 * keeps the board drawing for the intro's two seconds. Only at high quality with Battle effects on.
 */

export interface ShotFxProps {
  readonly effect: FightEffect;
  readonly from: FigureAnchor;
  readonly to: FigureAnchor;
  /** Other figures the attack hits (Arc Lightning's second arcs). */
  readonly others: readonly FigureAnchor[];
  /** When the intro began (performance.now()). */
  readonly born: number;
  readonly bursts: Bursts;
  readonly center: { x: number; z: number };
}

const Z = new Vector3(0, 0, 1);
const LOB_COLORS: Record<LobKind, { ball: string; debris: readonly string[]; glow: readonly string[] }> = {
  grenade: { ball: "#3a3a3a", debris: ["#8c7a62", "#6e604c", "#a08b6c"], glow: ["#ffd27a", "#ff8f3a", "#fff1b8"] },
  spore: { ball: "#8fb03a", debris: ["#9cba52", "#6f8f2e", "#b5d66a"], glow: ["#d6f07a", "#9fd04a"] },
  shell: { ball: "#5a5a5a", debris: ["#7e766b", "#5c564d", "#9a9285"], glow: ["#ffe3a0", "#ff9d4a", "#fff1b8"] },
  ember: { ball: "#ff7a1a", debris: ["#7e6a4f", "#5f513c"], glow: ["#ffd27a", "#ff7a1a", "#e8481c"] },
};
const hex = (c: Color) => `#${c.getHexString()}`;

export function ShotFx({ effect, from, to, others, born, bursts, center }: ShotFxProps) {
  const camera = useThree((s) => s.camera);
  const path = useMemo(() => shotPath(from, to, effect.kind === "shot" && effect.over === true), [from, to, effect]);
  // Shots keep about the same size on screen however far back the camera is, as the red arc does.
  const scale = useMemo(() => Math.min(2.5, screenScale(camera, new Vector3((from.x + to.x) / 2, Math.max(from.top, to.top), (from.z + to.z) / 2), center)), []);
  const body = useRef<Group>(null);
  const ring = useRef<Mesh>(null);
  const spent = useRef({ launched: false, arrived: false, blasted: false, reach: -1, stomped: false });
  const tmp = useMemo(() => ({ dir: new Vector3() }), []);
  const shot = effect.kind === "shot" ? effect : null;
  const kind = shot?.look.kind;
  const flight = shot ? SHOT_SECONDS[shot.look.kind] : 0;
  const tint = useMemo(() => new Color(shot?.color ?? "#ffffff"), [shot?.color]);
  const trail = useMemo(() => [hex(tint), hex(tint.clone().multiplyScalar(0.7)), hex(tint.clone().lerp(new Color("#ffffff"), 0.35))], [tint]);
  const lob = LOB_COLORS[shot?.look.lob ?? "grenade"];
  // Arc Lightning: jagged lines to the target and on to the figures beside it.
  const bolts = useMemo(() => {
    if (kind !== "lightning") return [];
    return [null, ...others].map(() => {
      const geometry = new BufferGeometry();
      geometry.setAttribute("position", new BufferAttribute(new Float32Array(13 * 3), 3));
      const line = new Line(geometry, new LineBasicMaterial({ color: "#cfe8ff", transparent: true, blending: AdditiveBlending, depthWrite: false }));
      line.frustumCulled = false;
      line.raycast = () => {};
      line.visible = false;
      return line;
    });
  }, [kind]);
  useEffect(
    () => () => {
      for (const l of bolts) {
        l.geometry.dispose();
        (l.material as LineBasicMaterial).dispose();
      }
    },
    [bolts],
  );

  useFrame(() => {
    const t = (performance.now() - born) / 1000 - SHOT_START;
    const s = spent.current;
    if (t < 0) return;
    if (effect.kind === "breath") return breath(t);
    if (effect.kind === "stomp") return stomp(t);
    const u = Math.min(1, t / flight);
    const g = body.current;
    // Set off: a gun flashes and smokes at the muzzle.
    if (!s.launched) {
      s.launched = true;
      if (kind === "gun") {
        tmp.dir.set(path.end.x - path.start.x, path.end.y - path.start.y, path.end.z - path.start.z).normalize();
        const muzzle = { x: path.start.x + tmp.dir.x * 0.35, y: path.start.y + tmp.dir.y * 0.35, z: path.start.z + tmp.dir.z * 0.35 };
        bursts.spawn("muzzle", muzzle, { toward: { x: tmp.dir.x, z: tmp.dir.z } });
        bursts.spawn("smoke", muzzle, { toward: { x: tmp.dir.x * 0.4, z: tmp.dir.z * 0.4 } });
      }
    }
    if (g && u < 1) {
      const p = shotPoint(path, u);
      const ahead = shotPoint(path, Math.min(1, u + 0.03));
      g.visible = kind !== "lightning";
      g.position.set(p.x, p.y, p.z);
      tmp.dir.set(ahead.x - p.x, ahead.y - p.y, ahead.z - p.z);
      if (tmp.dir.lengthSq() > 1e-9) g.quaternion.setFromUnitVectors(Z, tmp.dir.normalize());
      if (kind === "blades") g.children.forEach((c) => (c.rotation.z = u * 26));
      if (kind === "beam") {
        // The beam reaches out from the attacker, holds, then fades.
        g.position.set(path.start.x, path.start.y, path.start.z);
        tmp.dir.set(path.end.x - path.start.x, path.end.y - path.start.y, path.end.z - path.start.z);
        const length = tmp.dir.length();
        g.quaternion.setFromUnitVectors(Z, tmp.dir.normalize());
        g.scale.set(1, 1, Math.max(0.001, length * Math.min(1, u / 0.3)));
        const m = (g.children[0] as Mesh).material as MeshBasicMaterial;
        m.opacity = u < 0.6 ? 0.95 : 0.95 * (1 - (u - 0.6) / 0.4);
      }
      if (kind === "spell") bursts.spawn("trail", p, { colors: trail });
      if (kind === "lob" && shot?.look.lob === "ember") bursts.spawn("trail", p, { colors: ["#ffb03a", "#ff7a1a", "#e8481c"] });
    }
    if (kind === "lightning") {
      bolts.forEach((line, i) => {
        const delay = i === 0 ? 0 : 0.35;
        const grow = Math.min(1, Math.max(0, (u - delay) / 0.25));
        line.visible = u < 1 && grow > 0;
        if (!line.visible) return;
        const a = i === 0 ? path.start : path.end;
        const o = i === 0 ? to : others[i - 1]!;
        const b = i === 0 ? path.end : { x: o.x, y: o.base + (o.top - o.base) * 0.6, z: o.z };
        const pos = line.geometry.getAttribute("position") as BufferAttribute;
        const n = 12;
        const jag = 0.14 * scale;
        for (let k = 0; k <= n; k++) {
          const f = Math.min(k / n, grow);
          const wob = k > 0 && k < n ? 1 : 0;
          pos.setXYZ(k, a.x + (b.x - a.x) * f + wob * (Math.random() - 0.5) * jag, a.y + (b.y - a.y) * f + wob * (Math.random() - 0.5) * jag, a.z + (b.z - a.z) * f + wob * (Math.random() - 0.5) * jag);
        }
        pos.needsUpdate = true;
        (line.material as LineBasicMaterial).opacity = 0.6 + Math.random() * 0.4;
      });
    }
    if (u >= 1 && !s.arrived) {
      s.arrived = true;
      if (g) g.visible = false;
      arrive();
    }
    if (shot?.blast && s.arrived) blastRing(t - flight);
  });

  /** The shot reaches the target: a neutral puff (and a lobbed shot's burst), but nothing that tells the result. */
  function arrive() {
    const end = path.end;
    if (kind === "lob") {
      // The burst sits on the thrower's side of the target, so the target's base never hides it.
      const dx = path.start.x - end.x;
      const dz = path.start.z - end.z;
      const d = Math.hypot(dx, dz) || 1;
      const at = { x: end.x + (dx / d) * 0.5, y: end.y, z: end.z + (dz / d) * 0.5 };
      bursts.spawn("blast", at, { colors: lob.glow, scale: shot?.blast ? 1.2 : 0.8 });
      bursts.spawn("debris", { x: at.x, y: to.base + 0.1, z: at.z }, { colors: lob.debris });
    } else bursts.spawn("puff", end);
    if (kind === "lightning") for (const o of others) bursts.spawn("puff", { x: o.x, y: o.base + (o.top - o.base) * 0.6, z: o.z });
  }

  /** A blast's ring spreading over the ground where it lands. */
  function blastRing(t: number) {
    const r = ring.current;
    if (!r) return;
    const u = t / BLAST_SECONDS;
    r.visible = u < 1;
    if (u >= 1) return;
    r.position.set(to.x, to.base + 0.04, to.z);
    const grow = 0.3 + (1 - (1 - u) * (1 - u)) * 1.6;
    r.scale.set(grow, grow, 1);
    (r.material as MeshBasicMaterial).opacity = 0.75 * (1 - u);
  }

  /** Fire Breath: flames rolling out along the row toward the target, then dying away. */
  function breath(t: number) {
    const s = spent.current;
    if (t > BREATH_SECONDS * 0.8) return;
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const d = Math.hypot(dx, dz) || 1;
    const length = Math.max(2, d + 0.6);
    const reach = 0.5 + (t / (BREATH_SECONDS * 0.8)) * length;
    if (reach - s.reach < 0.25) return;
    s.reach = reach;
    const y = from.base + (to.base - from.base) * Math.min(1, reach / d) + 0.25;
    bursts.spawn("flame", { x: from.x + (dx / d) * reach, y, z: from.z + (dz / d) * reach });
    bursts.spawn("embers", { x: from.x + (dx / d) * reach, y, z: from.z + (dz / d) * reach }, { scale: 0.6 });
  }

  /** Quake Stomp: a ring of dust running out across the hexes round the attacker. */
  function stomp(t: number) {
    const s = spent.current;
    const r = ring.current;
    if (!s.stomped) {
      s.stomped = true;
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * Math.PI * 2;
        bursts.spawn("dust", { x: from.x + Math.cos(a) * 0.7, y: from.base + 0.08, z: from.z + Math.sin(a) * 0.7 }, { toward: { x: Math.cos(a), z: Math.sin(a) }, scale: 1.3 });
      }
    }
    if (!r) return;
    const u = t / STOMP_SECONDS;
    r.visible = u < 1;
    if (u >= 1) return;
    r.position.set(from.x, from.base + 0.04, from.z);
    const grow = 0.5 + (1 - (1 - u) * (1 - u)) * 1.9;
    r.scale.set(grow, grow, 1);
    (r.material as MeshBasicMaterial).opacity = 0.6 * (1 - u);
  }

  const w = scale;
  return (
    <>
      {shot && kind !== "lightning" && (
        <group ref={body} visible={false}>
          {kind === "arrow" && <Arrow length={0.8 * w} thick={0.022 * w} wood="#a0703e" />}
          {kind === "bolt" && <Arrow length={0.55 * w} thick={0.03 * w} wood="#6b4a2b" />}
          {kind === "blades" &&
            [-0.14, 0, 0.14].map((x) => (
              <group key={x} position={[x * w, 0, -Math.abs(x) * 2 * w]}>
                <mesh raycast={() => null}>
                  <boxGeometry args={[0.24 * w, 0.045 * w, 0.016 * w]} />
                  <meshStandardMaterial color="#c9ccd2" metalness={0.6} roughness={0.3} />
                </mesh>
                <mesh raycast={() => null} rotation={[0, 0, Math.PI / 2]}>
                  <boxGeometry args={[0.24 * w, 0.045 * w, 0.016 * w]} />
                  <meshStandardMaterial color="#c9ccd2" metalness={0.6} roughness={0.3} />
                </mesh>
              </group>
            ))}
          {kind === "spell" && (
            <>
              <mesh raycast={() => null}>
                <sphereGeometry args={[0.1 * w, 16, 12]} />
                <meshBasicMaterial color={trail[0]} toneMapped={false} />
              </mesh>
              <mesh raycast={() => null}>
                <sphereGeometry args={[0.16 * w, 16, 12]} />
                <meshBasicMaterial color={trail[2]} transparent opacity={0.35} depthWrite={false} toneMapped={false} />
              </mesh>
            </>
          )}
          {kind === "lob" && (
            <mesh raycast={() => null}>
              <sphereGeometry args={[(shot.look.lob === "shell" ? 0.11 : 0.09) * w, 14, 10]} />
              {shot.look.lob === "ember" ? <meshBasicMaterial color={lob.ball} toneMapped={false} /> : <meshStandardMaterial color={lob.ball} roughness={0.5} />}
            </mesh>
          )}
          {kind === "gun" && (
            <mesh raycast={() => null} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.016 * w, 0.016 * w, 0.9 * w, 5]} />
              <meshBasicMaterial color="#fff1b8" transparent opacity={0.95} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
            </mesh>
          )}
          {kind === "beam" && (
            // A unit-long beam along +z from the attacker, stretched to the target as it reaches out.
            <mesh raycast={() => null} position={[0, 0, 0.5]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.03 * w, 0.03 * w, 1, 6]} />
              <meshBasicMaterial color="#7ff3ee" transparent opacity={0.95} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
            </mesh>
          )}
        </group>
      )}
      {bolts.map((line, i) => (
        <primitive key={i} object={line} />
      ))}
      {(effect.kind === "stomp" || shot?.blast) && (
        <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null} visible={false}>
          <ringGeometry args={[0.85, 1, 48]} />
          <meshBasicMaterial
            color={effect.kind === "stomp" ? "#d8c29a" : "#ffcf7a"}
            transparent
            side={DoubleSide}
            depthWrite={false}
            blending={effect.kind === "stomp" ? undefined : AdditiveBlending}
            toneMapped={false}
          />
        </mesh>
      )}
    </>
  );
}

/** An arrow or a bolt, built along +z: a shaft, a dark head and pale fletching. */
function Arrow({ length, thick, wood }: { length: number; thick: number; wood: string }) {
  return (
    <>
      <mesh raycast={() => null} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[thick, thick, length, 6]} />
        <meshStandardMaterial color={wood} roughness={0.6} />
      </mesh>
      <mesh raycast={() => null} rotation={[Math.PI / 2, 0, 0]} position={[0, 0, length / 2]}>
        <coneGeometry args={[thick * 2.6, length * 0.18, 6]} />
        <meshStandardMaterial color="#4f4f4f" roughness={0.4} />
      </mesh>
      <mesh raycast={() => null} rotation={[Math.PI / 2, 0, 0]} position={[0, 0, -length * 0.4]}>
        <planeGeometry args={[thick * 5, length * 0.2]} />
        <meshStandardMaterial color="#efe2c2" side={DoubleSide} />
      </mesh>
    </>
  );
}
