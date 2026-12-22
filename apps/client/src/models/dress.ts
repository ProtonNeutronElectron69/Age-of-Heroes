import { ball, both, box, figure, hoop, lathe, limb, place, plate, shell, skirt, spine, squad, tube, wrap, type Level } from "./build";
import type { Human, HumanPose } from "./human";
import type { Paint } from "./paint";
import type { FigureModel, Part, UnitModel, V3 } from "./types";

/**
 * Faces, clothes, armour and gear for figures built on a posable body (`human.ts`), made to match the
 * card art. A builder makes the painted, detailed figure; `bare` takes the paint and the
 * fine detail off again for the classic model.
 */

export const paint = (parts: readonly Part[], p: Paint): Part[] => parts.map((x) => ({ ...x, paint: p }));

/** The classic model of a painted figure: the same shape, without its paint and its high-only detail. */
export const bare = (parts: readonly Part[]): Part[] => parts.filter((p) => !p.high).map(({ paint: _, ...rest }) => rest);

/**
 * Detail only High draws (`Part.high`). It counts as gear, so it never changes a figure's Height,
 * its fit or its hit shape.
 */
export const fine = (parts: readonly Part[]): Part[] => parts.map((p) => ({ ...p, high: true, role: p.role === "body" ? ("gear" as const) : p.role }));

interface Looks {
  readonly classic: UnitModel;
  readonly detailed: UnitModel;
}

/** A unit's poses in each look: the classic one plain, the detailed one painted. */
export function looks(poses: Part[][], finish: (poses: Part[][]) => FigureModel[]): Looks {
  return { classic: { figures: finish(poses.map(bare)) }, detailed: { figures: finish(poses) } };
}
/** Finish a hero of this Height. */
export const hero = (height: number) => (poses: Part[][]) => [figure(poses[0]!, height)];
/** Finish a squad of this Height. */
export const band = (height: number) => (poses: Part[][]) => squad(poses, height);

/** A faction's units, sorted into its classic and its detailed models. */
export function byLook(units: Record<string, Looks>): { classic: Record<string, UnitModel>; detailed: Record<string, UnitModel> } {
  const pick = (look: keyof Looks) => Object.fromEntries(Object.entries(units).map(([id, u]) => [id, u[look]]));
  return { classic: pick("classic"), detailed: pick("detailed") };
}

/** How far apart a pose's feet are, front to back, from the hips: a skirt gives the legs that much room. */
export const strideOf = ({ footL, footR }: HumanPose): number => Math.max(Math.abs(footL[2]), Math.abs(footR[2]));

export const between = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** `count` angles evenly round a circle, in radians. */
export const turns = (count: number): number[] => Array.from({ length: count }, (_, i) => (i / count) * Math.PI * 2);

/** A thin ring facing +z, round the origin. */
export const ring = (radius: number, thick: number, count: number): Part =>
  hoop(
    turns(count).map((a) =>
      turns(3).map((t): V3 => {
        const r = radius + Math.cos(t) * thick;
        return [Math.cos(a) * r, Math.sin(a) * r, Math.sin(t) * thick];
      }),
    ),
  );

/** A small stud: a rivet or a button. */
export const stud = (at: V3, size: number): Part => box([size, size, size], at);

/** The paints of a body's parts; an arm is a sleeve and a forearm, a leg a thigh and a shin. Parts without a paint are left out: those a robe or a helm hides. */
export interface BodyLook {
  hips?: Paint;
  chest: Paint;
  sleeve: Paint;
  forearm?: Paint;
  hand: Paint;
  thigh?: Paint;
  shin?: Paint;
  foot?: Paint;
  neck?: Paint;
  /** The head's paint, and the neck's unless that has its own. */
  skin?: Paint | null;
}

/** Paint the parts of a `human()`, in the order it makes them. */
export function dressed(b: Human, look: BodyLook): Part[] {
  const skin = look.skin === undefined ? "skin" : look.skin;
  const order: (Paint | null | undefined)[] = [look.hips, look.chest, look.neck ?? skin, skin];
  for (let s = 0; s < 2; s++) order.push(look.sleeve, look.sleeve, look.forearm ?? look.sleeve, look.forearm ?? look.sleeve, look.hand);
  for (let s = 0; s < 2; s++) order.push(look.thigh, look.thigh, look.shin, look.foot);
  return b.parts.flatMap((p, i) => {
    const as = order[i];
    return as ? [{ ...p, paint: as }] : [];
  });
}

/** Eyes and a nose, with brows, ears and a mouth at high quality. `singing` opens the mouth. */
export function features(b: Human, brow: Paint, skin: Paint = "skin", singing = false): Part[] {
  return b.onHead([
    ...paint([lathe([0, 0.022, 0.08], [0, -0.022, 0.094], [[0, 0.008], [0.8, 0.014], [1, 0.006]], 5)], skin),
    ...paint(both([ball([0.031, 0.008, 0.077], [0.011, 0.009, 0.007], 0)]), "eye"),
    ...fine([
      ...paint(both([limb([0.016, 0.034, 0.082], [0.052, 0.027, 0.068], 0.0055, 0.004, 4)]), brow),
      ...paint(both([ball([0.076, -0.004, -0.004], [0.012, 0.022, 0.014], 0)]), skin),
      ...paint([singing ? ball([0, -0.046, 0.075], [0.011, 0.013, 0.008], 0) : box([0.034, 0.006, 0.008], [0, -0.046, 0.078])], singing ? "eye" : "lip"),
    ]),
  ]);
}

/** A head of short hair: over the crown and down the back to the nape. `hat` leaves out the crown, which a hat hides. */
export const shortHair = (b: Human, p: Paint, hat = false): Part[] =>
  b.onHead(
    paint(
      [
        ...(hat ? [] : [skirt([[0.104, 0.03, 0.034, -0.012], [0.086, 0.064, 0.07, -0.01], [0.052, 0.082, 0.089, -0.006]], 10)]),
        wrap(78, 282, [[0.056, 0.084, 0.09, -0.006], [0, 0.087, 0.092, -0.008], [-0.05, 0.07, 0.078, -0.012]], { cols: 5, thick: 0.02 }),
      ],
      p,
    ),
  );

/** A belt round the hips with its buckle. `size` is half its width and half its depth. */
export const belted = (pelvis: V3, p: Paint, [w, d]: readonly [number, number], y = 0.1): Part[] =>
  place(
    [
      ...paint([skirt([[y + 0.02, w * 0.98, d * 0.98], [y - 0.02, w, d]], 14)], p),
      ...paint([box([0.046, 0.05, 0.014], [0, y, d])], "steel"),
      ...fine(paint([box([0.024, 0.028, 0.008], [0, y, d + 0.006])], "ironDark")),
    ],
    { at: pelvis },
  );

/** Something worn on a forearm, from `from` to `to` along it (0 the elbow, 1 the wrist): a cuff, a bracer, a sleeve. */
export function onForearm(b: Human, side: 0 | 1, stops: readonly (readonly [number, number])[], p: Paint, sides = 8): Part[] {
  return paint([lathe(b.elbows[side], side === 0 ? b.handL : b.handR, stops, sides)], p);
}

/** Bands of a second colour round a forearm: the straps of a bracer. */
export const straps = (b: Human, side: 0 | 1, at: readonly number[], r: number, p: Paint): Part[] =>
  at.flatMap((t) => onForearm(b, side, [[t, r], [t + 0.07, r]], p, 6));

/** A shoulder plate: a dome over the shoulder with a second plate below it. Written on the chest, for the figure's left. */
function shoulderPlate(x: number, size: number, p: Paint, trim: Paint): Part[] {
  const s = size;
  const [top, end]: [V3, V3] = [[x - 0.04 * s, 0.37, 0], [x + 0.08 * s, 0.235, 0]];
  return [
    ...paint(
      [
        lathe(top, end, [[-0.1, 0.034 * s], [0.12, 0.078 * s], [0.62, 0.096 * s]], 8),
        lathe(top, end, [[0.6, 0.084 * s], [1, 0.086 * s]], 8),
      ],
      p,
    ),
    ...fine(paint([lathe(top, end, [[0.58, 0.1 * s], [0.66, 0.101 * s]], 8)], trim)),
  ];
}
export const shoulderPlates = (b: Human, x: number, size: number, p: Paint = "plate", trim: Paint = "gold"): Part[] => b.onChest(both(shoulderPlate(x, size, p, trim)));

/** Plate over a body's joints and hands: elbow and knee guards, and gauntlets with flared cuffs. */
export function plateLimbs(b: Human, p: Paint, trim: Paint): Part[] {
  return [
    ...paint(
      [
        ...b.elbows.map((e) => ball(e, 0.057, 0)),
        ...b.knees.map((k) => ball([k[0], k[1], k[2] + 0.012], [0.066, 0.072, 0.066], 0)),
      ],
      p,
    ),
    ...([0, 1] as const).flatMap((side) => onForearm(b, side, [[0.46, 0.066], [0.86, 0.042]], "steel", 7)),
    // At high quality: a trimmed edge to the cuffs, and a band below each knee.
    ...fine([
      ...([0, 1] as const).flatMap((side) => onForearm(b, side, [[0.44, 0.07], [0.5, 0.069]], trim, 7)),
      ...paint(b.knees.map((k) => skirtAt([k[0], k[1] - 0.075, k[2]], 0.062, 0.018)), trim),
    ]),
  ];
}
const skirtAt = (at: V3, r: number, tall: number): Part => place([skirt([[tall / 2, r, r], [-tall / 2, r, r]], 6)], { at })[0]!;

/** Overlapping plates below the belt, each stepping out over the next. */
export function tassets(pelvis: V3, p: Paint, trim: Paint, steps = 3, flare = 1, stride = 0): Part[] {
  const levels: Level[] = [[0.1, 0.126, 0.096]];
  for (let i = 0; i < steps; i++) {
    const w = 0.15 + i * 0.022 * flare;
    const d = w * 0.8 + stride * 0.12 * i;
    levels.push([0.035 - i * 0.065, w, d], [0.035 - i * 0.065, w - 0.012, d - 0.012]);
  }
  const last = levels[levels.length - 2]!;
  return place([...paint([skirt(levels.slice(0, -1), 10)], p), ...fine(paint([skirt([[last[0] + 0.016, last[1] + 0.003, last[2] + 0.003], [last[0] - 0.004, last[1] + 0.006, last[2] + 0.006]], 10)], trim))], { at: pelvis });
}

/** A `plate` whose outline may be given either way round. */
export function cut(outline: readonly (readonly [number, number])[], ...rest: DropFirst<Parameters<typeof plate>>): Part {
  const area = outline.reduce((sum, [x, y], i) => {
    const [nx, ny] = outline[(i + 1) % outline.length]!;
    return sum + x * ny - nx * y;
  }, 0);
  return plate(area < 0 ? [...outline].reverse() : outline, ...rest);
}
type DropFirst<T extends readonly unknown[]> = T extends readonly [unknown, ...infer R] ? R : never;

/** A star of `points` rays, facing +z: a sun's rays. */
export const star = (points: number, inner: number, outer: number, thick: number): Part =>
  cut(
    turns(points * 2).map((a, i): [number, number] => {
      const r = i % 2 ? inner : outer;
      return [Math.sin(a) * r, Math.cos(a) * r];
    }),
    thick,
    "front",
  );

/** The Covenant's sun: a disc with rays round it, facing +z. */
export const sunBadge = (at: V3, r: number, p: Paint = "amber", disc: Paint = "gold", rays = 8): Part[] =>
  place([...paint([star(rays, r * 1.05, r * 1.9, r * 0.3)], p), ...paint([ball([0, 0, r * 0.12], [r, r, r * 0.45], 0)], disc)], { at });

/** A feather that rises from `at` and curls over backwards, in the figure's middle plane. */
export function feather(at: V3, tall: number, p: Paint, lean = 0): Part[] {
  const s = tall;
  return place(
    paint(
      [
        spine(
          [
            [0, -0.02, 0.012, 0.014],
            [-0.02 * s, 0.4 * s, 0.028, 0.055 * s + 0.02],
            [-0.17 * s, 0.82 * s, 0.03, 0.09 * s + 0.02],
            [-0.5 * s, 0.98 * s, 0.024, 0.07 * s + 0.018],
            [-0.82 * s, 0.8 * s, 0.006, 0.012],
          ],
          { sides: 5 },
        ),
      ],
      p,
    ),
    { at, turn: [0, 0, lean] },
  );
}

/** A flag with a swallow tail, flying from a pole at `at`: `length` out along the turned +x, `tall` down the pole. */
export function flag(at: V3, length: number, tall: number, turn: V3, p: Paint, trim: Paint): Part[] {
  const wave = (t: number) => Math.sin(t * Math.PI * 1.7) * 0.03;
  const grid = (z: number, grow = 0): V3[][] =>
    [0, 0.5, 1].map((down, row) =>
      [0, 0.25, 0.5, 0.75, 1].map((t): V3 => {
        const out = row === 1 ? t * 0.72 : t;
        const narrow = (0.5 - down) * (1 - 0.25 * out);
        return [out * length, (narrow + (grow ? Math.sign(narrow) * grow : 0)) * tall, wave(out) + z];
      }),
    );
  const edge = (row: number) => tube([0, 0.33, 0.66, 1].map((t): V3 => [t * length, (row ? -0.5 : 0.5) * (1 - 0.25 * t) * tall, wave(t)]), [0.009, 0.009, 0.009, 0.005], 3);
  return place([...paint([shell(grid(0.006), grid(-0.006))], p), ...fine(paint([edge(0), edge(1)], trim))], { at, turn });
}

/** A blade that stands along +y with a sharp edge to each side along z, from `from` up to its point. */
export const blade = (from: number, to: number, half: number, thick = 0.3): Part =>
  place([lathe([0, from, 0], [0, to, 0], [[0, half], [0.8, half * 0.86], [1, 0]], 4)], { scale: [thick, 1, 1] })[0]!;

/** A bow with curved limbs and its string, held at `at`. Its back is along +z; `nock` is where the string is drawn to, in the same frame as `at`. */
export function strungBow(at: V3, draw: number, turn: V3, size: number, nock?: V3): Part[] {
  const curve: [number, number][] = [[0.42, -0.075 - draw], [0.4, -0.1 - draw], [0.28, -0.045 - draw * 0.55], [0.14, -0.002 - draw * 0.1], [0, 0]];
  const upper = curve.map(([y, z]): V3 => [0, y * size, z]);
  const lower = [...upper].reverse().slice(1).map(([x, y, z]): V3 => [x, -y, z]);
  const tips = place([limb([0, 0.4 * size, -0.1 - draw], [0, -0.4 * size, -0.1 - draw], 0.004, 0.004, 3)], { at, turn })[0]!;
  const end = (y: number): V3 => {
    const p = place([box([0.001, 0.001, 0.001], [0, y * size, -0.1 - draw])], { at, turn })[0]!.tris;
    return [p[0]!, p[1]!, p[2]!];
  };
  return [
    ...place(
      [
        ...paint([tube([...upper, ...lower], [0.006, 0.011, 0.017, 0.021, 0.02, 0.021, 0.017, 0.011, 0.006], 5)], "wood"),
        ...paint([limb([0, -0.055, 0], [0, 0.055, 0], 0.026, 0.026, 6)], "leather"),
        ...fine(paint([upper[2]!, upper[3]!, lower[0]!, lower[1]!].map(([x, y, z]) => limb([x, y - 0.01, z], [x, y + 0.01, z], 0.024, 0.024, 5)), "gold")),
      ],
      { at, turn },
    ),
    ...paint(nock ? [limb(end(0.4), nock, 0.004, 0.004, 3), limb(end(-0.4), nock, 0.004, 0.004, 3)] : [tips], "white"),
  ];
}

/** An arrow from its nock to the point of its head, with feathers. */
export function fletched(from: V3, to: V3): Part[] {
  const vanes = [0, 1, 2].map((i) => {
    const a = (i / 3) * Math.PI * 2;
    const off = (t: number, r: number): V3 => {
      const p = between(from, to, t);
      return [p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r, p[2]];
    };
    return limb(off(0.02, 0.018), off(0.16, 0.012), 0.012, 0.004, 3);
  });
  return [
    ...paint([limb(from, between(from, to, 0.92), 0.009, 0.009, 4)], "wood"),
    ...paint([lathe(between(from, to, 0.88), to, [[0, 0.012], [0.25, 0.026], [1, 0]], 4)], "steel"),
    ...paint(vanes, "white"),
  ];
}

/** The outline of a chest at a height: half its width, half its depth and how far its middle is forward. */
function chestAt(y: number, shoulders: number, bulk: number): [w: number, d: number, z: number] {
  const levels: Level[] = [
    [0.02, 0.13 * bulk, 0.094 * bulk, 0],
    [0.08, 0.112 * bulk, 0.082 * bulk, 0],
    [0.23, shoulders * 0.9, 0.108 * bulk, 0.006],
    [0.3, shoulders * 0.94, 0.094 * bulk, 0],
    [0.345, shoulders * 0.62, 0.07 * bulk, -0.004],
    [0.4, 0.05, 0.05, -0.004],
  ];
  const i = Math.max(1, levels.findIndex((l) => l[0] >= y));
  const [a, b] = [levels[i - 1]!, levels[i]!];
  const t = Math.max(0, Math.min(1, (y - a[0]) / (b[0] - a[0])));
  return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3]! + (b[3]! - a[3]!) * t];
}

/** A strap lying on the chest from one point to another, `wide` across. Points are x and y from the hips; `back` lays it over the back. */
export function chestStrap(b: Human, from: readonly [number, number], to: readonly [number, number], wide: number, p: Paint, { shoulders = 0.175, bulk = 1, back = false, out = 0.012 }: { shoulders?: number; bulk?: number; back?: boolean; out?: number } = {}): Part[] {
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  const length = Math.hypot(dx, dy);
  const [nx, ny] = [(-dy / length) * (wide / 2), (dx / length) * (wide / 2)];
  const grid = (lift: number): V3[][] =>
    [-1, 1].map((side) =>
      [0, 0.25, 0.5, 0.75, 1].map((t): V3 => {
        const x = from[0] + dx * t + nx * side;
        const y = from[1] + dy * t + ny * side;
        const [w, d, z] = chestAt(y, shoulders, bulk);
        const deep = d * Math.sqrt(Math.max(0.05, 1 - (x / w) ** 2)) + lift;
        return [x, y, z + (back ? -deep : deep)];
      }),
    );
  return b.onChest(paint([shell(grid(out), grid(-0.012))], p));
}

/** Two straps crossed on the chest, and on the back at high quality. */
export const crossbelts = (b: Human, p: Paint): Part[] => [
  ...chestStrap(b, [0.1, 0.335], [-0.105, 0.1], 0.032, p),
  ...chestStrap(b, [-0.1, 0.335], [0.105, 0.1], 0.032, p, { out: 0.015 }),
  ...fine([...chestStrap(b, [0.1, 0.335], [-0.105, 0.1], 0.032, p, { back: true }), ...chestStrap(b, [-0.1, 0.335], [0.105, 0.1], 0.032, p, { back: true, out: 0.015 })]),
];

/** The turned-over tops of high boots, under the knees. */
export const bootTops = (b: Human, p: Paint, r = 0.066): Part[] => paint(b.knees.map((k) => lathe(k, [k[0], k[1] - 0.1, k[2]], [[0.25, r], [0.8, r * 0.94]], 6)), p);

/** A hat's brim: at each angle (0 the front) how far out its edge is and how high it turns up, from a crown `inner` across at height `y`. */
export function brim(inner: number, y: number, edge: (angle: number) => readonly [out: number, up: number], sides = 12, thick = 0.014, role?: Part["role"]): Part {
  return hoop(
    turns(sides).map((a) => {
      const [out, up] = edge(a);
      const at = (r: number, h: number): V3 => [Math.sin(a) * r, h, Math.cos(a) * r];
      return [at(inner, y), at(out, y + up), at(out, y + up + thick), at(inner, y + thick)];
    }),
    role,
  );
}

/** A cord along the edge of a `brim` with the same edge. */
export const brimEdge = (y: number, edge: (angle: number) => readonly [out: number, up: number], sides = 12, r = 0.009): Part =>
  hoop(
    turns(sides).map((a) => {
      const [out, up] = edge(a);
      return turns(3).map((t): V3 => [Math.sin(a) * (out + Math.cos(t) * r), y + up + Math.sin(t) * r, Math.cos(a) * (out + Math.cos(t) * r)]);
    }),
  );

/** A long robe with folds, from the waist to the ground. */
export const robe = (pelvis: V3, hem: number): Part =>
  place([skirt([[0.13, 0.112, 0.084], [0.02, 0.132, 0.102, 0, 0.004], [-0.2, 0.17, 0.138, 0, 0.012], [-pelvis[1] + 0.025, hem, hem * 0.84, -0.01, 0.022]], 16, 8)], { at: pelvis })[0]!;

/** A bell sleeve over a forearm: close at the elbow, wide and dark inside at the wrist. */
export const bellSleeve = (b: Human, side: 0 | 1, p: Paint, hem: Paint): Part[] => [
  ...onForearm(b, side, [[-0.12, 0.05], [0.25, 0.066], [0.84, 0.094]], p, 8),
  ...fine([...onForearm(b, side, [[0.72, 0.092], [0.8, 0.098]], hem, 8), ...onForearm(b, side, [[0.8, 0.08], [0.85, 0.08]], "coatDark", 8)]),
];

/** Guards over the shins, from under the knee to the ankle. */
export const greaves = (b: Human, { footL, footR }: HumanPose, p: Paint, r = 0.066): Part[] =>
  paint(
    [footL, footR].map((sole, i) => {
      const [knee, ankle] = [b.knees[i]!, [sole[0], sole[1] + 0.045, sole[2]] as V3];
      return lathe(knee, ankle, [[0.1, r * 0.92], [0.35, r * 1.04], [0.92, r * 0.74]], 7);
    }),
    p,
  );

/** A pointed hat worn level on the head: a straw hat or a flat war hat. Its brim is at height `y`. */
export const cone = (b: Human, r: number, tall: number, p: Paint, y = 0.03): Part[] =>
  b.onHead(paint([skirt([[y + tall, 0.014, 0.014], [y + tall * 0.55, r * 0.5, r * 0.5], [y, r, r], [y - 0.008, r * 0.97, r * 0.97], [y + tall * 0.4, 0.07, 0.07]], 12)], p));

/** Cloth like a `wrap`'s, its hem cut into points that hang `drop` lower: petals, or a robe in tatters. */
export function ragged(from: number, to: number, levels: readonly Level[], points: number, drop: number, thick = 0.014, role?: Part["role"]): Part {
  const cols = points * 2;
  const grid = (inset: number): V3[][] =>
    levels.map(([y, w, d, z = 0, fold = 0], row) =>
      Array.from({ length: cols + 1 }, (_, j): V3 => {
        const a = ((from + ((to - from) * j) / cols) * Math.PI) / 180;
        const [point, last] = [j % 2, row === levels.length - 1];
        const out = 1 + (fold * (point ? 1 : -1) - inset) / Math.max(w, d);
        return [Math.sin(a) * w * out, y - (last && point ? drop : 0), z + Math.cos(a) * d * out];
      }),
    );
  return shell(grid(0), grid(thick), role);
}

/** Long, pointed ears that sweep up and back. */
export const longEars = (b: Human, skin: Paint, reach = 1): Part[] =>
  b.onHead(paint(both([lathe([0.066, -0.012, 0], [0.066 + 0.085 * reach, 0.08 * reach, -0.07 * reach], [[0, 0.018], [0.25, 0.028], [1, 0]], 5)]), skin));

/** Long hair, from the crown down behind the shoulders to `long` below the middle of the head. */
export const longHair = (b: Human, p: Paint, long: number, wide = 1): Part[] =>
  b.onHead(
    paint(
      [
        skirt([[0.104, 0.03, 0.034, -0.012], [0.086, 0.064, 0.07, -0.01], [0.05, 0.083, 0.09, -0.006]], 10),
        wrap(80, 280, [[0.055, 0.09, 0.096, -0.006], [-0.06, 0.1 * wide, 0.1, -0.014], [-0.06 - long * 0.5, 0.112 * wide, 0.09, -0.05], [-long, 0.07 * wide, 0.05, -0.09]], { cols: 6, thick: 0.028, folds: 3 }),
      ],
      p,
    ),
  );

/** A hood, up: close round the face and drawn to a point behind. */
export const hoodUp = (b: Human, p: Paint): Part[] =>
  b.onHead(
    paint(
      [
        skirt([[0.128, 0.012, 0.014, -0.03], [0.108, 0.058, 0.064, -0.018], [0.06, 0.094, 0.1, -0.01]], 10),
        wrap(46, 314, [[0.064, 0.096, 0.102, -0.01], [-0.03, 0.098, 0.106, -0.012], [-0.11, 0.09, 0.098, -0.014]], { cols: 8, thick: 0.018 }),
        lathe([0, 0.07, -0.07], [0, 0.0, -0.18], [[0, 0.06], [0.5, 0.036], [1, 0]], 6),
      ],
      p,
    ),
  );

/** A quiver of arrows slung across the back. */
export const quiver = (b: Human, p: Paint, trim: Paint): Part[] => {
  const [foot, mouth]: [V3, V3] = [[-0.08, 0.1, -0.16], [0.07, 0.4, -0.15]];
  return b.onChest([
    ...paint([lathe(foot, mouth, [[0, 0.034], [1, 0.048]], 7)], p),
    ...paint([[-0.02, 0.01], [0.012, 0.016], [0.004, -0.016]].map(([x, z]) => limb([0.066 + x!, 0.38, -0.15 + z!], [0.098 + x! * 1.3, 0.485, -0.148 + z! * 1.3], 0.012, 0.018, 4, "gear")), "white"),
    ...fine(paint([[0.1, 0.04], [0.86, 0.05]].map(([t, r]) => lathe(foot, mouth, [[t!, r!], [t! + 0.05, r!]], 7)), trim)),
  ]);
};

/** Narrow, slanted eyes that glow, written round the middle of a head whose face is `z` ahead of it. */
export function slitEyes(glow: Paint, z: number, wide = 1): Part[] {
  const eye = (grow: number, ahead: number) =>
    both(place([cut([[-0.018 - grow, 0], [0, -0.009 - grow * 0.7], [0.02 + grow, -0.002 - grow * 0.2], [0.022 + grow * 1.2, 0.011 + grow * 0.9], [0, 0.005 + grow * 0.5]], 0.02, "front")], { at: [0.034 * wide, 0.006, z + ahead], turn: [-24, 24, 14], scale: wide }));
  return [...paint(eye(0.01, 0), "black"), ...paint(eye(0, 0.005), glow)];
}
