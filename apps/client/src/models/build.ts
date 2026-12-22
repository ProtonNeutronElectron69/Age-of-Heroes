import { LEVEL_HEIGHT } from "@aoh/rules";
import { Euler, IcosahedronGeometry, Matrix4, Quaternion, ShapeUtils, Vector2, Vector3 } from "three";
import type { FigureModel, Part, Role, V3 } from "./types";

/**
 * Helpers for building low-polygon figure models out of a few solid shapes.
 * A model is written in whatever units suit it (a standing human is 1 tall in
 * `human.ts`), facing +z with its feet on y = 0; `figure` then sizes it to the
 * card's Height.
 */

type Tri = readonly [V3, V3, V3];

function signedVolume(tris: readonly number[]): number {
  let v = 0;
  for (let i = 0; i < tris.length; i += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = tris.slice(i, i + 9) as [number, number, number, number, number, number, number, number, number];
    v += ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx);
  }
  return v / 6;
}

function flip(tris: readonly number[]): number[] {
  const out: number[] = [];
  for (let i = 0; i < tris.length; i += 9) {
    out.push(tris[i]!, tris[i + 1]!, tris[i + 2]!, tris[i + 6]!, tris[i + 7]!, tris[i + 8]!, tris[i + 3]!, tris[i + 4]!, tris[i + 5]!);
  }
  return out;
}

/** A part from loose triangles: drops the ones with no area and makes the faces point outwards. */
function solid(list: readonly Tri[], role: Role): Part {
  const tris: number[] = [];
  for (const [a, b, c] of list) {
    const ux = b[0] - a[0];
    const uy = b[1] - a[1];
    const uz = b[2] - a[2];
    const vx = c[0] - a[0];
    const vy = c[1] - a[1];
    const vz = c[2] - a[2];
    const area = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
    if (area > 1e-9) tris.push(...a, ...b, ...c);
  }
  return { role, tris: signedVolume(tris) < 0 ? flip(tris) : tris };
}

/** Join two rings of the same length with a band of triangles. */
function band(out: Tri[], a: readonly V3[], b: readonly V3[]): void {
  for (let i = 0; i < a.length; i++) {
    const j = (i + 1) % a.length;
    out.push([a[i]!, a[j]!, b[j]!], [a[i]!, b[j]!, b[i]!]);
  }
}

/** Close a ring with a fan to its middle. */
function cap(out: Tri[], ring: readonly V3[], reverse: boolean): void {
  const n = ring.length;
  const mid: V3 = [
    ring.reduce((s, p) => s + p[0], 0) / n,
    ring.reduce((s, p) => s + p[1], 0) / n,
    ring.reduce((s, p) => s + p[2], 0) / n,
  ];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    out.push(reverse ? [mid, ring[j]!, ring[i]!] : [mid, ring[i]!, ring[j]!]);
  }
}

/** A closed ring: outlines with the same number of corners, joined each to the next and the last to the first. */
export function hoop(outlines: readonly (readonly V3[])[], role: Role = "body"): Part {
  const out: Tri[] = [];
  outlines.forEach((ring, i) => band(out, ring, outlines[(i + 1) % outlines.length]!));
  return solid(out, role);
}

/** A box of the given size, centred on `at`. */
export function box(size: V3, at: V3 = [0, 0, 0], role: Role = "body"): Part {
  const [w, h, d] = [size[0] / 2, size[1] / 2, size[2] / 2];
  const lower: V3[] = [
    [at[0] - w, at[1] - h, at[2] - d],
    [at[0] + w, at[1] - h, at[2] - d],
    [at[0] + w, at[1] - h, at[2] + d],
    [at[0] - w, at[1] - h, at[2] + d],
  ];
  const upper = lower.map((p): V3 => [p[0], p[1] + size[1], p[2]]);
  const out: Tri[] = [];
  band(out, lower, upper);
  cap(out, lower, true);
  cap(out, upper, false);
  return solid(out, role);
}

/** Rings of `sides` corners square to the line from `a` to `b`, one for each stop. */
function ringsAlong(a: V3, b: V3, stops: readonly Stop[], sides: number): V3[][] {
  const from = new Vector3(...a);
  const axis = new Vector3(...b).sub(from);
  const dir = axis.clone().normalize();
  const side = Math.abs(dir.y) < 0.9 ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0);
  const u = new Vector3().crossVectors(dir, side).normalize();
  const v = new Vector3().crossVectors(dir, u);
  return stops.map(([along, r]) => {
    const centre = from.clone().addScaledVector(axis, along);
    return Array.from({ length: sides }, (_, i): V3 => {
      const t = (i / sides) * Math.PI * 2;
      const p = centre.clone().addScaledVector(u, Math.cos(t) * r).addScaledVector(v, Math.sin(t) * r);
      return [p.x, p.y, p.z];
    });
  });
}

/** Close a row of rings into one solid. */
function stacked(rings: readonly (readonly V3[])[], role: Role): Part {
  const out: Tri[] = [];
  for (let i = 0; i + 1 < rings.length; i++) band(out, rings[i]!, rings[i + 1]!);
  cap(out, rings[0]!, true);
  cap(out, rings[rings.length - 1]!, false);
  return solid(out, role);
}

/** A straight, round limb from `a` to `b`, `ra` thick at the start and `rb` at the end. */
export function limb(a: V3, b: V3, ra: number, rb = ra, sides = 6, role: Role = "body"): Part {
  return lathe(a, b, [[0, ra], [1, rb]], sides, role);
}

/** A ring of a `lathe`: how far along its line (0 at the start, 1 at the end; past either end is allowed) and its radius. */
export type Stop = readonly [along: number, radius: number];

/** A round shape turned about the line from `a` to `b`: a limb that swells, a helmet, a shoulder plate, a blade when squashed flat. */
export function lathe(a: V3, b: V3, stops: readonly Stop[], sides = 8, role: Role = "body"): Part {
  return stacked(ringsAlong(a, b, stops, sides), role);
}

/** A round tube bent along a row of points, `radii` thick at each: a bow, a horn, a braid. */
export function tube(points: readonly V3[], radii: readonly number[], sides = 5, role: Role = "body"): Part {
  const at = points.map((p) => new Vector3(...p));
  const last = at.length - 1;
  // Each ring leans on the one before it, so the tube does not twist where it bends.
  let u = new Vector3();
  const rings = at.map((p, i) => {
    const dir = at[Math.min(last, i + 1)]!.clone().sub(at[Math.max(0, i - 1)]!).normalize();
    if (i === 0) u.crossVectors(dir, Math.abs(dir.y) < 0.9 ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0));
    u = u.addScaledVector(dir, -u.dot(dir)).normalize();
    const v = new Vector3().crossVectors(dir, u);
    return Array.from({ length: sides }, (_, k): V3 => {
      const t = (k / sides) * Math.PI * 2;
      const q = p.clone().addScaledVector(u, Math.cos(t) * radii[i]!).addScaledVector(v, Math.sin(t) * radii[i]!);
      return [q.x, q.y, q.z];
    });
  });
  return stacked(rings, role);
}

/** One level of a `skirt` or a `wrap`: its height, how far it reaches to the side and to the front, how far its middle is forward, and how deep its folds are. */
export type Level = readonly [y: number, halfWidth: number, halfDepth: number, z?: number, fold?: number];

const onLevel = ([y, w, d, z = 0, fold = 0]: Level, angle: number, wave: number, inset = 0): V3 => {
  const out = 1 + (fold * wave - inset) / Math.max(w, d);
  return [Math.sin(angle) * w * out, y, z + Math.cos(angle) * d * out];
};

/** A closed shape of level rings round the figure, with folds: a skirt, a robe, a fur collar, a stack of armour plates. */
export function skirt(levels: readonly Level[], sides = 12, folds = 0, role: Role = "body"): Part {
  const rings = levels.map((level) =>
    Array.from({ length: sides }, (_, i) => {
      const t = i / sides;
      return onLevel(level, t * Math.PI * 2, Math.cos(t * Math.PI * 2 * folds));
    }),
  );
  return stacked(rings, role);
}

/** Like a `skirt`, but with flat sides and cut corners: machines, crates, boxy armour. `corner` is how much of each side its corners take. */
export function block(levels: readonly Level[], corner = 0.25, role: Role = "body"): Part {
  const rings = levels.map(([y, w, d, z = 0]) => {
    const c = Math.min(w, d) * corner;
    const quarter: [number, number][] = [[w - c, d], [w, d - c], [w, c - d], [w - c, -d], [c - w, -d], [-w, c - d], [-w, d - c], [c - w, d]];
    return quarter.map(([x, deep]): V3 => [x, y, z + deep]);
  });
  return stacked(rings, role);
}

/** A sheet between two grids of points with the same rows and columns: `front` its outer face and `back` its inner one. */
export function shell(front: readonly (readonly V3[])[], back: readonly (readonly V3[])[], role: Role = "body"): Part {
  const out: Tri[] = [];
  const rows = front.length - 1;
  const cols = front[0]!.length - 1;
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      const face = (g: readonly (readonly V3[])[]) => [g[i]![j]!, g[i + 1]![j]!, g[i + 1]![j + 1]!, g[i]![j + 1]!] as const;
      const [a, b, c, d] = face(front);
      const [e, f, g, h] = face(back);
      out.push([a, b, c], [a, c, d], [e, g, f], [e, h, g]);
    }
  }
  // Its edges, once round.
  const edge: [number, number][] = [];
  for (let j = 0; j < cols; j++) edge.push([0, j]);
  for (let i = 0; i < rows; i++) edge.push([i, cols]);
  for (let j = cols; j > 0; j--) edge.push([rows, j]);
  for (let i = rows; i > 0; i--) edge.push([i, 0]);
  edge.forEach(([i, j], k) => {
    const [m, n] = edge[(k + 1) % edge.length]!;
    out.push([front[i]![j]!, front[m]![n]!, back[m]![n]!], [front[i]![j]!, back[m]![n]!, back[i]![j]!]);
  });
  return solid(out, role);
}

/**
 * Cloth or plate wrapped part of the way round the figure, from one angle to another (0 is the
 * front, 90 its left and 180 its back): a cape, a tabard, long hair, the open side of a helmet.
 */
export function wrap(from: number, to: number, levels: readonly Level[], { cols = 6, thick = 0.014, folds = 0 }: { cols?: number; thick?: number; folds?: number } = {}, role: Role = "body"): Part {
  const grid = (inset: number) =>
    levels.map((level) =>
      Array.from({ length: cols + 1 }, (_, j) => {
        const t = j / cols;
        return onLevel(level, ((from + (to - from) * t) * Math.PI) / 180, Math.cos(t * Math.PI * 2 * folds), inset);
      }),
    );
  return shell(grid(0), grid(thick), role);
}

/** A ball, or an egg when given three radii. `detail` 0 has 20 faces and 1 has 80. */
export function ball(at: V3, radius: number | V3, detail = 1, role: Role = "body"): Part {
  const r: V3 = typeof radius === "number" ? [radius, radius, radius] : radius;
  const geo = new IcosahedronGeometry(1, detail);
  const p = geo.getAttribute("position");
  const out: Tri[] = [];
  const point = (i: number): V3 => [at[0] + p.getX(i) * r[0], at[1] + p.getY(i) * r[1], at[2] + p.getZ(i) * r[2]];
  for (let i = 0; i < p.count; i += 3) out.push([point(i), point(i + 1), point(i + 2)]);
  geo.dispose();
  return solid(out, role);
}

/** A cross-section of a `spine`: where it is along z and y, half its width, and half its thickness. */
export type Section = readonly [z: number, y: number, halfWidth: number, halfThickness: number];

interface SpineOptions {
  /** Corners in each cross-section. */
  sides?: number;
  /** Sideways shift, for a limb that is not on the centre line. */
  x?: number;
  role?: Role;
}

/**
 * A body swept along a line in the figure's middle plane: a torso, a neck, a
 * horse's barrel, a bent leg. Each section is an oval across the line, as wide
 * as `halfWidth` to each side.
 */
export function spine(sections: readonly Section[], options: SpineOptions = {}): Part {
  const { sides = 8, x = 0, role = "body" } = options;
  const rings = sections.map(([z, y, rx, rn], i) => {
    const prev = sections[Math.max(0, i - 1)]!;
    const next = sections[Math.min(sections.length - 1, i + 1)]!;
    const len = Math.hypot(next[0] - prev[0], next[1] - prev[1]) || 1;
    const tz = (next[0] - prev[0]) / len;
    const ty = (next[1] - prev[1]) / len;
    // The oval's second axis is square to the line, in the middle plane.
    return Array.from({ length: sides }, (_, k): V3 => {
      const t = ((k + 0.5) / sides) * Math.PI * 2;
      const n = Math.sin(t) * rn;
      return [x + Math.cos(t) * rx, y + n * tz, z - n * ty];
    });
  });
  const out: Tri[] = [];
  for (let i = 0; i + 1 < rings.length; i++) band(out, rings[i]!, rings[i + 1]!);
  cap(out, rings[0]!, true);
  cap(out, rings[rings.length - 1]!, false);
  return solid(out, role);
}

/**
 * A flat plate cut to an outline, `thickness` thick. Give the outline counter-clockwise: the other
 * way round, its sides face out but its flat faces do not (`cut` in `dress.ts` takes either).
 * - `side`: the outline is drawn in z and y, as seen from the figure's side.
 * - `front`: in x and y, as seen from the front.
 * - `top`: in x and z, as seen from above.
 */
export function plate(
  outline: readonly (readonly [number, number])[],
  thickness: number,
  plane: "side" | "front" | "top" = "side",
  offset = 0,
  role: Role = "body",
): Part {
  const to = (p: readonly [number, number], d: number): V3 =>
    plane === "side" ? [d, p[1], p[0]] : plane === "front" ? [p[0], p[1], d] : [p[0], d, p[1]];
  const near = outline.map((p) => to(p, offset - thickness / 2));
  const far = outline.map((p) => to(p, offset + thickness / 2));
  const out: Tri[] = [];
  band(out, near, far);
  const faces = ShapeUtils.triangulateShape(outline.map((p) => new Vector2(p[0], p[1])), []);
  for (const [a, b, c] of faces as [number, number, number][]) {
    out.push([near[a]!, near[c]!, near[b]!], [far[a]!, far[b]!, far[c]!]);
  }
  return solid(out, role);
}

interface Placement {
  /** Move by this much, after turning. */
  at?: V3;
  /** Turn about x, then y, then z, in degrees. */
  turn?: V3;
  scale?: number | V3;
}

/** Turn, scale and move parts. */
export function place(parts: readonly Part[], { at = [0, 0, 0], turn = [0, 0, 0], scale = 1 }: Placement): Part[] {
  const s: V3 = typeof scale === "number" ? [scale, scale, scale] : scale;
  const rad = Math.PI / 180;
  const m = new Matrix4().compose(
    new Vector3(...at),
    new Quaternion().setFromEuler(new Euler(turn[0] * rad, turn[1] * rad, turn[2] * rad, "ZYX")),
    new Vector3(...s),
  );
  const v = new Vector3();
  return parts.map((part) => {
    const tris: number[] = [];
    for (let i = 0; i < part.tris.length; i += 3) {
      v.set(part.tris[i]!, part.tris[i + 1]!, part.tris[i + 2]!).applyMatrix4(m);
      tris.push(v.x, v.y, v.z);
    }
    // Everything else about the part (its role, its paint) comes with it.
    return { ...part, tris: s[0] * s[1] * s[2] < 0 ? flip(tris) : tris };
  });
}

/** The same parts on the figure's other side. */
export function mirror(parts: readonly Part[]): Part[] {
  return place(parts, { scale: [-1, 1, 1] });
}

/** Parts and their mirror image: a pair of legs from one. */
export function both(parts: readonly Part[]): Part[] {
  return [...parts, ...mirror(parts)];
}

/** Mark parts as something the figure holds. */
export function gear(parts: readonly Part[]): Part[] {
  return parts.map((p) => ({ ...p, role: "gear" as const }));
}

function top(parts: readonly Part[], role: Role): number {
  let y = 0;
  for (const part of parts) {
    if (part.role !== role) continue;
    for (let i = 1; i < part.tris.length; i += 3) y = Math.max(y, part.tris[i]!);
  }
  return y;
}

/** How thick a figure's base is, in world units. The base counts towards the figure's Height. */
export const BASE_HEIGHT = 0.07;

/** Move parts up or down so that their lowest point is on the ground. */
function grounded(parts: readonly Part[]): readonly Part[] {
  let lowest = Infinity;
  for (const part of parts) for (let i = 1; i < part.tris.length; i += 3) lowest = Math.min(lowest, part.tris[i]!);
  return lowest === 0 || lowest === Infinity ? parts : place(parts, { at: [0, -lowest, 0] });
}

/**
 * Finish a figure: stand it on its base and size it so that base and body
 * together are as tall as the card's Height (in terrain levels), which is the
 * height line of sight uses. `tall` is the body height, in the model's own
 * units, that should come out at that Height; it defaults to this figure's.
 */
export function figure(parts: readonly Part[], height: number, tall?: number): FigureModel {
  const standing = grounded(parts);
  const scale = (height * LEVEL_HEIGHT - BASE_HEIGHT) / (tall ?? top(standing, "body"));
  return { parts: place(standing, { scale, at: [0, BASE_HEIGHT, 0] }) };
}

/**
 * Finish a squad's poses to one scale: the tallest pose stands the card's
 * Height, and a crouching or kneeling one comes out shorter.
 */
export function squad(poses: readonly (readonly Part[])[], height: number): FigureModel[] {
  const standing = poses.map(grounded);
  const tall = Math.max(...standing.map((parts) => top(parts, "body")));
  return standing.map((parts) => figure(parts, height, tall));
}
