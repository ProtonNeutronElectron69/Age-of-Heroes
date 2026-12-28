import { ball, both, gear, lathe, limb, mirror, place, spine, tube, type Section } from "../build";
import { band, byLook, cut, fine, hero, looks, paint, turns } from "../dress";
import { flightStand } from "../gear";
import type { Paint } from "../paint";
import type { Part, UnitModel, V3 } from "../types";

/**
 * The Wildlands Beasts' figures, made to match their cards: wild animals in their own colours, which
 * lean a little towards a player's in player colours. They are written close to world size, facing +z.
 * Each builder makes the painted figure; the classic model is the same shape without its paint or
 * fine detail. Tusks and horns are gear, like weapons, so an attack cannot aim at them.
 */

// ---------- Shared kit ----------

/** The section of a swept body at `z`, between the ones it is written with. */
function sectionAt(line: readonly Section[], z: number): Section {
  const i = Math.max(1, line.findIndex((s) => s[0] >= z));
  const [a, b] = [line[i - 1]!, line[i]!];
  const t = Math.max(0, Math.min(1, (z - a[0]) / (b[0] - a[0])));
  const mid = (j: 1 | 2 | 3) => a[j] + (b[j] - a[j]) * t;
  return [z, mid(1), mid(2), mid(3)];
}

/** A point on the skin of a swept body: `angle` is round from the top of its back (0) down its left side (90) to its belly (180). */
function onSkin(line: readonly Section[], z: number, angle: number, out = 0): V3 {
  const [, y, w, t] = sectionAt(line, z);
  const a = (angle * Math.PI) / 180;
  return [Math.sin(a) * (w + out), y + Math.cos(a) * (t + out), z];
}

/** A marking painted across a swept body, through points given as a place along it and an angle: thin at its ends. */
const marking = (line: readonly Section[], points: readonly (readonly [z: number, angle: number])[], r: number): Part =>
  tube(points.map(([z, a]) => onSkin(line, z, a)), points.map((_, i) => (i === points.length - 1 ? r * 0.15 : i ? r : r * 0.6)), 4);

/** A leg of an animal, as sections down from the body, at `x`. */
type Leg = readonly [line: Section[], x: number];
/** Legs, each rounded off at the top so that its haunch or shoulder melts into the body. */
const legParts = (legs: readonly Leg[], p: Paint, sides = 7): Part[] =>
  paint(legs.map(([line, x]) => { const [z, y, w, t] = line[0]!; return spine([[z, y + w, w * 0.35, t * 0.45], [z, y + w * 0.55, w * 0.75, t * 0.82], ...line], { sides, x }); }), p);

/** A soft paw on the ground under the end of each leg, `size` wide. */
const paws = (legs: readonly Leg[], size: number, p: Paint): Part[] =>
  paint(legs.map(([line, x]) => { const [z] = line[line.length - 1]!; return spine([[z - size * 0.55, size * 0.6, size * 0.55, size * 0.6], [z + size * 0.4, size * 0.55, size * 0.75, size * 0.55], [z + size * 1.25, size * 0.32, size * 0.55, size * 0.32]], { sides: 7, x }); }), p);

/** A cloven or solid hoof under the end of each leg. */
const hooves = (legs: readonly Leg[], size: number): Part[] =>
  paint(legs.map(([line, x]) => { const [z] = line[line.length - 1]!; return spine([[z, size * 1.15, size * 0.75, size * 0.75], [z + size * 0.2, 0, size, size * 1.05]], { sides: 7, x }); }), "hoof");

/** Three claws at the front of each paw. */
const clawsOn = (legs: readonly Leg[], size: number, p: Paint = "bone"): Part[] =>
  paint(legs.flatMap(([line, x]) => { const [z] = line[line.length - 1]!; return [-1, 0, 1].map((s) => lathe([x + s * size * 0.38, size * 0.35, z + size * 1.05], [x + s * size * 0.44, size * 0.08, z + size * 1.65], [[0, size * 0.16], [1, 0]], 4)); }), p);

// ---------- Hrimgar, the Pale Hunter ----------

/** Hrimgar: a scarred polar bear reared up on his hind legs, roaring, one paw raised to strike and one reaching. */
const hrimgar = (): Part[] => {
  const body: Section[] = [[-0.1, 0.32, 0.24, 0.22], [-0.1, 0.52, 0.41, 0.39], [-0.06, 0.82, 0.43, 0.4], [-0.02, 1.12, 0.39, 0.35], [0.03, 1.38, 0.35, 0.29], [0.08, 1.55, 0.25, 0.22], [0.13, 1.72, 0.18, 0.18]];
  const arm = (shoulder: V3, elbow: V3, paw: V3): Part[] => {
    const d: V3 = [paw[0] - elbow[0], paw[1] - elbow[1], paw[2] - elbow[2]];
    const l = Math.hypot(...d);
    const u: V3 = [d[0] / l, d[1] / l, d[2] / l];
    // Claws spread across the end of the paw, square to the way it points.
    const side: V3 = Math.abs(u[1]) > 0.7 ? [1, 0, 0] : [1, 0, 0];
    return [
      ...paint([lathe(shoulder, elbow, [[-0.12, 0.14], [0.15, 0.2], [0.6, 0.175], [1.05, 0.13]], 8), lathe(elbow, paw, [[-0.1, 0.12], [0.2, 0.148], [0.75, 0.12], [1, 0.12]], 8), lathe(paw, [paw[0] + u[0] * 0.15, paw[1] + u[1] * 0.15, paw[2] + u[2] * 0.15], [[-0.5, 0.115], [0.2, 0.142], [1, 0.075]], 8)], "polar"),
      ...paint([-1.5, -0.5, 0.5, 1.5].map((k): Part => { const c: V3 = [paw[0] + u[0] * 0.1 + side[0] * k * 0.062, paw[1] + u[1] * 0.1, paw[2] + u[2] * 0.1 + 0.04]; return lathe(c, [c[0] + u[0] * 0.15, c[1] + u[1] * 0.12 - 0.02, c[2] + u[2] * 0.15 + 0.05], [[0, 0.026], [1, 0]], 4); }), "black"),
    ];
  };
  const legs: Leg[] = [
    [[[-0.04, 0.72, 0.2, 0.27], [0.08, 0.46, 0.2, 0.25], [0.06, 0.24, 0.135, 0.15], [-0.02, 0.1, 0.12, 0.13]], 0.27],
    [[[-0.04, 0.72, 0.2, 0.27], [0.0, 0.46, 0.2, 0.25], [-0.04, 0.24, 0.135, 0.15], [-0.12, 0.1, 0.12, 0.13]], -0.27],
  ];
  return [
    ...paint([spine(body, { sides: 12 }), ball([0, 0.46, -0.5], [0.08, 0.08, 0.07], 0)], "polar"),
    // A paler front, from the throat to the belly.
    ...paint([spine([[0.12, 0.36, 0.1, 0.08], [0.21, 0.5, 0.22, 0.11], [0.235, 0.82, 0.28, 0.13], [0.21, 1.12, 0.25, 0.13], [0.18, 1.4, 0.16, 0.11], [0.15, 1.56, 0.09, 0.08]], { sides: 10 })], "white"),
    ...legParts(legs, "polar", 9),
    ...paws(legs, 0.17, "polar"),
    ...clawsOn(legs, 0.17, "black"),
    ...arm([-0.29, 1.4, 0.02], [-0.6, 1.4, 0.16], [-0.62, 1.72, 0.32]),
    ...arm([0.29, 1.36, 0.02], [0.46, 1.1, 0.26], [0.36, 1.12, 0.58]),
    // The head: a long, low skull, a black nose and a roaring mouth.
    ...paint(
      [
        spine([[0.0, 1.72, 0.14, 0.15], [0.12, 1.81, 0.19, 0.175], [0.28, 1.83, 0.175, 0.15], [0.42, 1.81, 0.115, 0.1], [0.58, 1.795, 0.088, 0.072], [0.67, 1.79, 0.062, 0.05]], { sides: 9 }),
        spine([[0.16, 1.66, 0.14, 0.07], [0.36, 1.6, 0.095, 0.045], [0.54, 1.545, 0.062, 0.032], [0.6, 1.54, 0.03, 0.018]], { sides: 7 }),
        ...both([ball([0.145, 1.955, 0.1], [0.055, 0.06, 0.035], 0)]),
      ],
      "polar",
    ),
    ...paint([spine([[0.2, 1.735, 0.1, 0.05], [0.4, 1.68, 0.07, 0.035], [0.54, 1.64, 0.045, 0.025]], { sides: 6 })], "maw"),
    ...paint([ball([0, 1.815, 0.675], [0.048, 0.036, 0.034], 0), ...both([ball([0.108, 1.885, 0.4], [0.02, 0.022, 0.026], 0)])], "black"),
    ...paint(both([lathe([0.05, 1.745, 0.6], [0.05, 1.685, 0.605], [[0, 0.018], [1, 0]], 4), lathe([0.036, 1.565, 0.55], [0.036, 1.635, 0.555], [[0, 0.015], [1, 0]], 4)]), "bone"),
    ...fine([
      ...paint(both([ball([0.148, 1.957, 0.125], [0.034, 0.04, 0.02], 0)]), "hide"),
      // Old scars across one eye, and tufts of shaggy fur.
      ...paint([0, 0.045].map((dz) => tube([[0.055, 1.955, 0.29 + dz], [0.115, 1.915, 0.31 + dz], [0.158, 1.845, 0.31 + dz]], [0.002, 0.007, 0.002], 3)), "maw"),
      ...paint(both([[0.4, 0.95, -0.1], [0.36, 1.2, -0.12], [0.38, 0.7, -0.22]].map(([x, y, z]) => lathe([x! * 0.92, y!, z!], [x! * 1.06, y! - 0.15, z! - 0.04], [[0, 0.05], [1, 0]], 4))), "polar"),
      ...paint([[0.95, -0.42], [1.2, -0.33], [0.7, -0.44]].map(([y, z]) => lathe([0, y!, z!], [0, y! - 0.16, z! - 0.06], [[0, 0.06], [1, 0]], 4)), "polar"),
    ]),
  ];
};

// ---------- Tembara, the Matriarch ----------

/** Tembara: an old elephant striding, great ears spread, her trunk raised over the tusks to seize. */
const tembara = (): Part[] => {
  const body: Section[] = [[-1.2, 1.5, 0.16, 0.2], [-1.08, 1.56, 0.42, 0.46], [-0.72, 1.64, 0.62, 0.64], [-0.2, 1.68, 0.68, 0.7], [0.28, 1.74, 0.6, 0.64], [0.6, 1.82, 0.4, 0.48]];
  const column = (hip: V3, knee: V3, foot: V3, r: number): Part[] => [
    ...paint([lathe(hip, knee, [[-0.48, r * 0.4], [-0.26, r * 1.02], [0.1, r * 1.2], [0.5, r * 1.12], [1, r]], 8), lathe(knee, foot, [[-0.05, r], [0.5, r * 0.94], [0.9, r * 1.06], [1, r * 1.1]], 8)], "elephant"),
    ...paint([-32, 0, 32].map((a) => { const t = (a * Math.PI) / 180; return ball([foot[0] + Math.sin(t) * r * 1.04, 0.055, foot[2] + Math.cos(t) * r * 1.04], [0.055, 0.055, 0.03], 0); }), "bone"),
  ];
  // An ear, hung from its front edge and swept back: `torn` notches its rim.
  const ear = (torn: boolean) =>
    place(
      [
        ...paint([cut(torn ? [[0, 0.34], [-0.22, 0.46], [-0.54, 0.4], [-0.76, 0.18], [-0.64, 0.08], [-0.8, -0.04], [-0.7, -0.36], [-0.46, -0.62], [-0.3, -0.74], [-0.16, -0.5], [-0.02, -0.26]] : [[0, 0.34], [-0.22, 0.46], [-0.54, 0.4], [-0.76, 0.18], [-0.8, -0.08], [-0.7, -0.36], [-0.46, -0.62], [-0.3, -0.74], [-0.16, -0.5], [-0.02, -0.26]], 0.05)], "elephantPale"),
        ...fine(paint([tube([[0.03, 0.22, -0.1], [0.032, 0.24, -0.36], [0.03, 0.06, -0.58]], [0.004, 0.016, 0.003], 4), tube([[0.03, 0.02, -0.08], [0.032, -0.08, -0.32], [0.03, -0.34, -0.46]], [0.004, 0.016, 0.003], 4)], "elephant")),
      ],
      { at: [0.34, 2.04, 0.92], turn: [0, -38, 0] },
    );
  const trunk: V3[] = [[0, 1.86, 1.2], [0, 1.68, 1.44], [0, 1.72, 1.7], [0, 1.94, 1.86], [0, 2.2, 1.88], [0, 2.4, 1.8], [0, 2.5, 1.66], [0, 2.48, 1.54]];
  return [
    ...paint([spine(body, { sides: 12 })], "elephant"),
    ...column([0.36, 1.4, 0.36], [0.38, 0.72, 0.48], [0.38, 0, 0.52], 0.21),
    ...column([-0.36, 1.4, 0.36], [-0.38, 0.72, 0.32], [-0.38, 0, 0.22], 0.21),
    ...column([0.36, 1.4, -0.82], [0.38, 0.7, -0.86], [0.38, 0, -1.0], 0.22),
    ...column([-0.36, 1.4, -0.82], [-0.38, 0.7, -0.7], [-0.38, 0, -0.66], 0.22),
    // The domed head, the trunk and the tusks.
    ...paint(
      [
        spine([[0.44, 1.98, 0.32, 0.4], [0.7, 2.12, 0.4, 0.46], [0.96, 2.1, 0.41, 0.44], [1.14, 1.98, 0.33, 0.36], [1.26, 1.82, 0.22, 0.25]], { sides: 11 }),
        ...both([ball([0.13, 2.42, 0.86], [0.2, 0.15, 0.24], 0)]),
        spine([[0.8, 1.72, 0.2, 0.14], [1.06, 1.56, 0.13, 0.1], [1.16, 1.46, 0.06, 0.05]], { sides: 7 }),
        tube(trunk, [0.25, 0.195, 0.16, 0.135, 0.115, 0.098, 0.082, 0.066], 9),
        tube([[0, 1.7, -1.18], [0, 1.4, -1.34], [0, 1.02, -1.36]], [0.05, 0.036, 0.024], 5),
      ],
      "elephant",
    ),
    ...gear(paint(both([tube([[0.2, 1.66, 1.12], [0.28, 1.38, 1.34], [0.29, 1.24, 1.6], [0.24, 1.3, 1.86]], [0.075, 0.066, 0.05, 0.004], 7)]), "bone")),
    ...paint(both([ball([0.375, 2.08, 1.08], [0.03, 0.036, 0.042], 0)]), "black"),
    ...paint([lathe([0, 1.05, -1.36], [0, 0.8, -1.35], [[0, 0.026], [0.35, 0.06], [1, 0]], 5)], "black"),
    ...ear(false),
    ...mirror(ear(true)),
    // At high quality: wrinkles round the trunk and the knees, and folds of skin.
    ...fine([
      ...paint(
        [1, 2, 3, 4].flatMap((i) => {
          const [a, b] = [trunk[i - 1]!, trunk[i]!];
          const r = [0.22, 0.177, 0.148, 0.125][i - 1]!;
          return [0.4, 0.85].map((t) => lathe(a, b, [[t, r * (1.03 - (t - 0.5) * 0.1)], [t + 0.07, r * (1.03 - (t - 0.5) * 0.1)]], 9));
        }),
        "elephant",
      ),
      ...paint(both([marking(body, [[-0.6, 60], [-0.5, 90], [-0.62, 118]], 0.02), marking(body, [[-0.2, 54], [-0.06, 84], [-0.16, 116]], 0.02), marking(body, [[0.2, 62], [0.28, 86], [0.18, 108]], 0.018)]), "elephantPale"),
      ...paint(both([lathe([0.36, 2.2, 1.06], [0.37, 2.17, 1.17], [[0, 0.02], [0.5, 0.034], [1, 0.014]], 4)]), "elephant"),
    ]),
  ];
};

// ---------- Quillara, Shadow of the Canopy ----------

/** Quillara: a harpy eagle stooping, wings spread wide, double crest raised and talons thrown forward. */
const quillara = (): Part[] => {
  const body: Section[] = [[-0.34, 0.42, 0.07, 0.05], [-0.2, 0.48, 0.13, 0.115], [-0.02, 0.56, 0.165, 0.15], [0.13, 0.65, 0.135, 0.135], [0.21, 0.73, 0.095, 0.1]];
  /** One feather lying flat, from its root to its tip in x and z, at height `y`. */
  const quill = (root: readonly [number, number], angle: number, long: number, half: number, y: number): Part => {
    const a = (angle * Math.PI) / 180;
    const [ux, uz] = [Math.cos(a), Math.sin(a)];
    const at = (t: number, s: number): [number, number] => [root[0] + ux * long * t - uz * half * s, root[1] + uz * long * t + ux * half * s];
    return cut([at(0, 0.6), at(0.75, 1), at(0.95, 0.6), at(1, -0.1), at(0.8, -0.95), at(0, -0.6)], 0.014, "top", y);
  };
  const row = (n: number, from: readonly [number, number], to: readonly [number, number], a0: number, a1: number, l0: number, l1: number, half: number, y: number) =>
    Array.from({ length: n }, (_, i) => { const t = i / (n - 1); return quill([from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t], a0 + (a1 - a0) * t, l0 + (l1 - l0) * t, half, y + (i % 2) * 0.007); });
  const wing = place(
    [
      ...paint(row(9, [0.62, 0.08], [0.1, -0.02], 8, -92, 0.42, 0.36, 0.062, -0.012), "eagle"),
      ...paint(row(6, [0.5, 0.08], [0.1, 0.02], -8, -90, 0.28, 0.22, 0.062, 0.01), "eagleDark"),
      ...paint([tube([[0.04, 0, 0.02], [0.24, 0.02, 0.12], [0.46, 0.02, 0.13], [0.7, 0.005, 0.06]], [0.055, 0.05, 0.038, 0.01], 6)], "eagleDark"),
      ...fine(paint(row(5, [0.44, 0.1], [0.12, 0.06], -30, -90, 0.15, 0.13, 0.05, 0.028), "eagle")),
    ],
    { at: [0.07, 0.62, 0.06], turn: [6, 0, 15] },
  );
  const foot = (x: number, z: number, y: number): Part[] => [
    ...paint([lathe([x * 0.8, 0.5, 0.02], [x, y + 0.13, z - 0.06], [[0, 0.07], [0.5, 0.06], [1, 0.034]], 7)], "white"),
    ...paint([limb([x, y + 0.14, z - 0.065], [x, y + 0.03, z], 0.026, 0.024, 6), ...[-34, 0, 34, 180].map((a) => { const t = (a * Math.PI) / 180; return limb([x, y + 0.03, z], [x + Math.sin(t) * 0.085, y + 0.012, z + Math.cos(t) * 0.085], 0.022, 0.016, 5); })], "talon"),
    ...paint([-34, 0, 34, 180].map((a) => { const t = (a * Math.PI) / 180; const at: V3 = [x + Math.sin(t) * 0.08, y + 0.016, z + Math.cos(t) * 0.08]; return tube([at, [at[0] + Math.sin(t) * 0.04, at[1] - 0.004, at[2] + Math.cos(t) * 0.04], [at[0] + Math.sin(t) * 0.058, at[1] - 0.05, at[2] + Math.cos(t) * 0.058]], [0.017, 0.014, 0.001], 4); }), "black"),
  ];
  return [
    ...paint(flightStand([0, 0.46, -0.08]), "stand"),
    ...paint([spine(body, { sides: 9 })], "eagleDark"),
    ...paint([spine([[-0.2, 0.42, 0.08, 0.07], [-0.0, 0.48, 0.13, 0.11], [0.14, 0.58, 0.115, 0.1]], { sides: 8 })], "white"),
    // A black collar under a grey head with two crests, a hooked beak and amber eyes.
    ...paint([lathe([0, 0.66, 0.15], [0, 0.76, 0.225], [[0, 0.145], [0.5, 0.135], [1, 0.1]], 9)], "black"),
    ...paint(
      [
        ball([0, 0.815, 0.27], [0.1, 0.1, 0.112], 1),
        ...both([-10, 26, 58].map((a, i) => { const t = (a * Math.PI) / 180; const tall = [0.15, 0.17, 0.12][i]!; const at: V3 = [0.03 + i * 0.022, 0.868 - i * 0.016, 0.19]; return lathe(at, [at[0] + Math.sin(t) * tall * 0.7, Math.min(0.99, at[1] + Math.cos(t) * tall), at[2] - 0.085], [[0, 0.022], [0.55, 0.03], [1, 0]], 4); })),
      ],
      "eagleGrey",
    ),
    ...paint([tube([[0, 0.82, 0.355], [0, 0.822, 0.42], [0, 0.79, 0.462], [0, 0.735, 0.462]], [0.052, 0.042, 0.027, 0.002], 6)], "black"),
    ...paint(both([ball([0.077, 0.838, 0.335], [0.017, 0.019, 0.02], 0)]), "glow"),
    // The tail, fanned and barred.
    ...place(paint([-26, -13, 0, 13, 26].map((a, i) => quill([0, 0], -90 + a, 0.36, 0.05, (i % 2) * 0.008)), "eagle"), { at: [0, 0.43, -0.27], turn: [10, 0, 0] }),
    ...wing,
    ...mirror(wing),
    ...foot(0.12, 0.27, 0.22),
    ...foot(-0.12, 0.2, 0.18),
    ...fine([
      ...paint(both([lathe([0.045, 0.875, 0.3], [0.07, 0.862, 0.37], [[0, 0.01], [0.5, 0.018], [1, 0.006]], 4)]), "eagleDark"),
      ...place(paint([-26, -13, 0, 13, 26].flatMap((a, i) => [0.2, 0.29].map((r) => { const t = ((-90 + a) * Math.PI) / 180; const [ux, uz] = [Math.cos(t), Math.sin(t)]; const y = (i % 2) * 0.008 + 0.009; return limb([ux * r - uz * 0.043, y, uz * r + ux * 0.043], [ux * r + uz * 0.043, y, uz * r - ux * 0.043], 0.011, 0.011, 3); })), "eagleDark"), { at: [0, 0.43, -0.27], turn: [10, 0, 0] }),
      ...paint([[0.05, 0.52, 0.13], [-0.05, 0.5, 0.11], [0.0, 0.46, 0.09], [0.06, 0.44, 0.04], [-0.06, 0.43, 0.03]].map(([x, y, z]) => ball([x!, y! - 0.045, z! + 0.05], [0.014, 0.02, 0.012], 0)), "eagleGrey"),
    ]),
  ];
};

// ---------- Silentstripe Tigers ----------

/** A Silentstripe Tiger, prowling. `low` sinks it into a crouch with its head down; `lift` raises its tail. */
function tiger(low: number, lift: number): Part[] {
  const d = low * 0.1;
  const back: Section[] = [[-0.92, 0.72 - d, 0.09, 0.12], [-0.8, 0.75 - d, 0.2, 0.23], [-0.5, 0.75 - d, 0.23, 0.245], [-0.1, 0.71 - d, 0.225, 0.225], [0.28, 0.75 - d, 0.25, 0.265], [0.54, 0.79 - d, 0.21, 0.23], [0.72, 0.83 - d * 1.4, 0.15, 0.17]];
  const h = d * 2;
  const legs: Leg[] = [
    [[[0.42, 0.72 - d, 0.1, 0.18], [0.5, 0.5 - d, 0.09, 0.115], [0.6, 0.3 - d * 0.6, 0.066, 0.075], [0.66, 0.1, 0.062, 0.066]], 0.165],
    [[[0.42, 0.72 - d, 0.1, 0.18], [0.4, 0.5 - d, 0.09, 0.115], [0.33, 0.3 - d * 0.6, 0.066, 0.075], [0.3, 0.1, 0.062, 0.066]], -0.165],
    [[[-0.68, 0.74 - d, 0.115, 0.2], [-0.6, 0.5 - d, 0.105, 0.15], [-0.62, 0.32 - d * 0.5, 0.066, 0.08], [-0.74, 0.18, 0.054, 0.06], [-0.7, 0.09, 0.058, 0.062]], 0.165],
    [[[-0.68, 0.74 - d, 0.115, 0.2], [-0.74, 0.5 - d, 0.105, 0.15], [-0.84, 0.34 - d * 0.5, 0.066, 0.08], [-1.0, 0.18, 0.054, 0.06], [-0.96, 0.09, 0.058, 0.062]], -0.165],
  ];
  const tail: V3[] = [[0, 0.76 - d, -0.86], [0, 0.68 - d, -1.08], [0.05, 0.46 + lift * 0.18, -1.28], [0.08, 0.42 + lift * 0.4, -1.5], [0.05, 0.52 + lift * 0.5, -1.66], [0, 0.64 + lift * 0.46, -1.7]];
  const at = (y: number) => y - h;
  return [
    ...paint([spine(back, { sides: 10 }), spine([[0.52, 0.86 - d, 0.17, 0.19], [0.74, at(0.94), 0.15, 0.17], [0.88, at(0.97), 0.14, 0.15]], { sides: 9 })], "tiger"),
    ...paint([spine([[-0.62, 0.6 - d, 0.13, 0.11], [-0.1, 0.55 - d, 0.16, 0.1], [0.34, 0.57 - d, 0.17, 0.12]], { sides: 7 })], "tigerPale"),
    ...legParts(legs, "tiger"),
    ...paws(legs, 0.088, "tigerPale"),
    // The head: broad cheeks, a short white muzzle, a pink nose and small round ears.
    ...paint([spine([[0.76, at(0.99), 0.12, 0.13], [0.88, at(1.0), 0.19, 0.17], [1.0, at(0.985), 0.185, 0.155], [1.1, at(0.95), 0.12, 0.105], [1.2, at(0.925), 0.075, 0.062]], { sides: 9 }), ...both([ball([0.135, at(1.14), 0.88], [0.056, 0.062, 0.032], 0)])], "tiger"),
    ...paint([...both([ball([0.055, at(0.885), 1.16], [0.068, 0.055, 0.075], 0), ball([0.15, at(0.9), 1.0], [0.062, 0.085, 0.07], 0)]), spine([[0.96, at(0.86), 0.1, 0.05], [1.12, at(0.82), 0.062, 0.036], [1.18, at(0.82), 0.03, 0.02]], { sides: 6 })], "tigerPale"),
    ...paint([ball([0, at(0.955), 1.215], [0.036, 0.026, 0.024], 0)], "maw"),
    ...paint(both([ball([0.088, at(1.03), 1.09], [0.02, 0.018, 0.022], 0)]), "glowGreen"),
    ...paint(both([lathe([0.042, at(0.86), 1.19], [0.042, at(0.775), 1.195], [[0, 0.015], [1, 0]], 4)]), "bone"),
    ...paint([tube(tail, [0.055, 0.058, 0.054, 0.05, 0.05, 0.03], 7)], "tiger"),
    // Black stripes over the back, the haunches and the brow, and a ringed tail.
    ...paint(
      [
        ...both([-0.74, -0.58, -0.42, -0.26, -0.1, 0.06, 0.22, 0.38].map((z, i) => marking(back, [[z, 4], [z + 0.03, 44], [z - 0.02, 80], [z + 0.02, i % 2 ? 98 : 122]], 0.026))),
        lathe(tail[4]!, tail[5]!, [[0.1, 0.05], [0.9, 0.042], [1.12, 0.014]], 7),
        ...[[1, 0.5], [2, 0.3], [3, 0.2], [3, 0.85]].map(([i, t]) => lathe(tail[i!]!, tail[i! + 1]!, [[t! - 0.13, 0.057], [t! + 0.13, 0.057]], 7)),
      ],
      "black",
    ),
    ...fine([
      ...paint(both([...[0.0, 0.055].map((k) => tube([[0.02 + k * 0.4, at(1.166 - k * 0.1), 0.9 + k], [0.09 + k * 0.4, at(1.13 - k * 0.2), 0.96 + k]], [0.012, 0.002], 3)), tube([[0.185, at(1.03), 0.92], [0.18, at(0.96), 1.0]], [0.013, 0.002], 3), tube([[0.19, at(0.94), 0.88], [0.178, at(0.88), 0.96]], [0.013, 0.002], 3)]), "black"),
      ...paint(legs.flatMap(([line, x], i) => [0.3, 0.62].map((t) => { const [z, y, w, k] = line[1]!; const [z2, y2, w2, k2] = line[2]!; const m = (a: number, b: number) => a + (b - a) * t; const s = Math.sign(x); return tube([[x + s * m(w, w2) * 0.2, m(y, y2), m(z, z2) + m(k, k2)], [x + s * m(w, w2) * 1.0, m(y, y2) - 0.01, m(z, z2)], [x + s * m(w, w2) * 0.3, m(y, y2) - 0.01, m(z, z2) - m(k, k2) * 0.95]], [0.003, 0.018, i < 2 ? 0.012 : 0.003], 3); })), "black"),
      ...paint(both([ball([0.137, at(1.142), 0.905], [0.034, 0.04, 0.018], 0)]), "black"),
      ...clawsOn(legs, 0.088),
    ]),
  ];
}

// ---------- Saltjaw Crocodiles ----------

/** A Saltjaw Crocodile, its long jaws agape. `gape` is how wide, in degrees; `sway` bends its tail aside. */
function crocodile(gape: number, sway: number): Part[] {
  const body: Section[] = [[-0.86, 0.32, 0.2, 0.2], [-0.6, 0.35, 0.29, 0.24], [-0.2, 0.36, 0.36, 0.26], [0.2, 0.37, 0.35, 0.265], [0.52, 0.4, 0.27, 0.23], [0.78, 0.44, 0.22, 0.18]];
  const tail: V3[] = [[0, 0.32, -0.78], [sway * 0.05, 0.25, -1.1], [sway * 0.18, 0.17, -1.4], [sway * 0.4, 0.11, -1.66], [sway * 0.68, 0.07, -1.84]];
  const hinge: V3 = [0, 0.47, 0.88];
  const leg = (x: number, z: number, ahead: number): Part[] => [
    ...paint([lathe([x * 0.5, 0.34, z], [x, 0.24, z - ahead * 0.3], [[0, 0.13], [0.5, 0.12], [1.1, 0.075]], 7), lathe([x, 0.26, z - ahead * 0.3], [x * 1.06, 0.05, z + ahead * 0.6], [[-0.1, 0.075], [0.4, 0.08], [1, 0.055]], 7), spine([[z + ahead * 0.6 - 0.05, 0.045, 0.055, 0.042], [z + ahead * 0.6 + 0.07, 0.035, 0.085, 0.03]], { sides: 6, x: x * 1.06 })], "croc"),
    ...paint([-1, 0, 1].map((s) => lathe([x * 1.06 + s * 0.05, 0.03, z + ahead * 0.6 + 0.05], [x * 1.06 + s * 0.075, 0.012, z + ahead * 0.6 + 0.16], [[0, 0.02], [1, 0]], 4)), "bone"),
  ];
  const teeth = (zs: readonly number[], up: boolean, y: number, wide: (z: number) => number) => both(zs.map((z) => lathe([wide(z), y, z], [wide(z) * 1.04, y + (up ? 0.07 : -0.08), z + 0.01], [[0, 0.017], [1, 0]], 4)));
  // Jaws are written lying level, forward from the hinge.
  const snout = (z: number) => 0.135 - z * 0.075;
  const upper = place(
    [
      ...paint([spine([[-0.16, 0.0, 0.2, 0.15], [0.02, 0.03, 0.215, 0.13], [0.2, 0.02, 0.17, 0.09], [0.45, 0.0, 0.115, 0.062], [0.7, 0.0, 0.098, 0.052], [0.82, 0.004, 0.105, 0.058], [0.89, 0.0, 0.06, 0.038]], { sides: 9 }), ...both([ball([0.115, 0.145, 0.06], [0.062, 0.062, 0.08], 0), ball([0.045, 0.055, 0.82], [0.03, 0.024, 0.034], 0)])], "croc"),
      ...paint([cut([[0.0, 0.17], [0.7, 0.085], [0.82, 0.06], [0.82, -0.06], [0.7, -0.085], [0.0, -0.17]].map(([z, x]) => [x!, z!] as const), 0.02, "top", -0.05)], "maw"),
      ...paint(both([ball([0.157, 0.165, 0.085], [0.026, 0.028, 0.036], 0)]), "glow"),
      ...paint(teeth([0.2, 0.34, 0.48, 0.62, 0.77], false, -0.035, snout), "bone"),
      ...fine(paint([...both([0.16, 0.3, 0.44, 0.58].map((z) => ball([0.05, 0.075 - z * 0.04, z], [0.022, 0.016, 0.034], 0))), ...both([ball([0.18, 0.166, 0.09], [0.008, 0.022, 0.009], 0)])], "scute")),
    ],
    { at: hinge, turn: [-gape * 0.62, 0, 0] },
  );
  const lower = place(
    [
      ...paint([spine([[-0.14, -0.08, 0.17, 0.08], [0.06, -0.09, 0.17, 0.06], [0.4, -0.07, 0.105, 0.045], [0.72, -0.055, 0.08, 0.04], [0.83, -0.05, 0.05, 0.028]], { sides: 7 })], "crocPale"),
      ...paint([spine([[0.0, -0.045, 0.12, 0.025], [0.3, -0.03, 0.08, 0.022], [0.6, -0.022, 0.045, 0.014]], { sides: 6 })], "maw"),
      ...paint(teeth([0.27, 0.41, 0.55, 0.7], true, -0.04, (z) => snout(z) * 0.86), "bone"),
    ],
    { at: hinge, turn: [gape * 0.38, 0, 0] },
  );
  const ridge = (z: number, tall: number, x: number) => { const p = onSkin(body, z, (Math.asin(Math.min(0.95, x / sectionAt(body, z)[2])) * 180) / Math.PI); return lathe([p[0], p[1] - 0.025, p[2] + 0.02], [p[0] * 1.04, p[1] + tall, p[2] - 0.05], [[0, 0.062], [1, 0.004]], 4); };
  return [
    ...paint([spine(body, { sides: 11 }), tube(tail, [0.2, 0.155, 0.108, 0.064, 0.008], 9)], "croc"),
    ...paint([spine([[-0.7, 0.22, 0.16, 0.12], [-0.2, 0.2, 0.26, 0.13], [0.3, 0.22, 0.25, 0.14], [0.8, 0.34, 0.16, 0.12]], { sides: 8 })], "crocPale"),
    ...upper,
    ...lower,
    ...leg(0.46, 0.42, 0.22),
    ...leg(-0.46, 0.42, 0.02),
    ...leg(0.44, -0.56, 0.04),
    ...leg(-0.44, -0.56, 0.24),
    // Two rows of ridges down the back, which meet in one along the tail.
    ...paint([
      ...both([-0.66, -0.46, -0.26, -0.06, 0.14, 0.34, 0.54].map((z) => ridge(z, 0.055, 0.1))),
      ...[0.15, 0.6].flatMap((t) => [0, 1, 2].map((i) => { const [a, b] = [tail[i]!, tail[i + 1]!]; const r = [0.185, 0.14, 0.09][i]! - t * 0.04; const p: V3 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + r, a[2] + (b[2] - a[2]) * t]; return lathe([p[0], p[1] - 0.04, p[2] + 0.02], [p[0], p[1] + 0.085, p[2] - 0.07], [[0, 0.055], [1, 0.003]], 4); })),
    ], "scute"),
    ...fine(paint(both([-0.56, -0.36, -0.16, 0.04, 0.24, 0.44].map((z) => ridge(z, 0.03, 0.22))), "scute")),
  ];
}

// ---------- Thornwood Boars ----------

/** A Thornwood Boar, bristling. `low` drops its head to gore; `step` moves its legs into a charge. */
function boar(low: number, step: number): Part[] {
  const body: Section[] = [[-0.5, 0.5, 0.08, 0.1], [-0.42, 0.5, 0.17, 0.18], [-0.2, 0.49, 0.205, 0.205], [0.06, 0.52, 0.225, 0.24], [0.26, 0.55, 0.205, 0.24], [0.4, 0.53, 0.15, 0.18]];
  const legs: Leg[] = [
    [[[0.22, 0.46, 0.08, 0.12], [0.24 + step * 0.06, 0.3, 0.06, 0.07], [0.24 + step * 0.12, 0.16, 0.038, 0.042], [0.25 + step * 0.14, 0.07, 0.036, 0.04]], 0.12],
    [[[0.22, 0.46, 0.08, 0.12], [0.2 - step * 0.02, 0.3, 0.06, 0.07], [0.16 - step * 0.04, 0.16, 0.038, 0.042], [0.15 - step * 0.05, 0.07, 0.036, 0.04]], -0.12],
    [[[-0.34, 0.46, 0.09, 0.14], [-0.3 + step * 0.05, 0.31, 0.066, 0.085], [-0.36 + step * 0.04, 0.18, 0.036, 0.042], [-0.34 + step * 0.06, 0.07, 0.036, 0.04]], 0.12],
    [[[-0.34, 0.46, 0.09, 0.14], [-0.36 - step * 0.03, 0.31, 0.066, 0.085], [-0.44 - step * 0.06, 0.18, 0.036, 0.042], [-0.42 - step * 0.07, 0.07, 0.036, 0.04]], -0.12],
  ];
  const head = place(
    [
      ...paint([spine([[-0.08, 0.02, 0.13, 0.16], [0.06, 0.0, 0.135, 0.145], [0.17, -0.04, 0.108, 0.112], [0.28, -0.085, 0.08, 0.082], [0.35, -0.105, 0.07, 0.07]], { sides: 9 }), spine([[0.06, -0.12, 0.09, 0.05], [0.2, -0.165, 0.062, 0.04], [0.29, -0.18, 0.04, 0.024]], { sides: 6 }), ...both([place([cut([[0, 0], [0.07, 0.02], [0.02, 0.17], [-0.03, 0.06]], 0.026)], { at: [0.085, 0.1, -0.03], turn: [-14, 24, -18] })[0]!])], "boar"),
      ...paint([limb([0, -0.107, 0.34], [0, -0.114, 0.38], 0.072, 0.066, 8)], "snout"),
      ...gear(paint(both([tube([[0.05, -0.14, 0.24], [0.112, -0.13, 0.27], [0.14, -0.055, 0.285], [0.116, 0.025, 0.275]], [0.022, 0.022, 0.016, 0.001], 6)]), "bone")),
      ...paint(both([ball([0.103, 0.03, 0.15], [0.014, 0.016, 0.02], 0)]), "glow"),
      ...fine([
        ...paint(both([ball([0.026, -0.108, 0.382], [0.012, 0.018, 0.006], 0)]), "black"),
        ...paint(both([lathe([0.08, 0.068, 0.1], [0.095, 0.045, 0.2], [[0, 0.012], [0.5, 0.02], [1, 0.006]], 4), tube([[0.055, -0.11, 0.28], [0.096, -0.08, 0.3], [0.09, -0.035, 0.305]], [0.014, 0.011, 0.001], 4)]), "boar"),
      ]),
    ],
    { at: [0, 0.55 - low * 0.07, 0.42], turn: [low * 11, 0, 0] },
  );
  const bristle = (z: number, tall: number) => { const [, y, , t] = sectionAt(body, z); return cut([[z + 0.05, y + t - 0.05], [z - 0.02, y + t + tall], [z - 0.075, y + t - 0.05]], 0.05); };
  return [
    ...paint([spine(body, { sides: 10 })], "boar"),
    ...legParts(legs, "boar", 6),
    ...hooves(legs, 0.05),
    ...head,
    // The mane: a ridge of dark bristles from the brow to the rump.
    ...paint([bristle(0.36, 0.075), bristle(0.27, 0.095), bristle(0.18, 0.1), bristle(0.09, 0.095), bristle(0, 0.08), bristle(-0.09, 0.07), bristle(-0.18, 0.055), bristle(-0.27, 0.04)], "bristle"),
    ...paint([tube([[0, 0.55, -0.48], [0, 0.53, -0.57], [0.02, 0.4, -0.61]], [0.02, 0.016, 0.012], 5), lathe([0.02, 0.42, -0.61], [0.02, 0.29, -0.61], [[0, 0.013], [0.4, 0.03], [1, 0]], 5)], "bristle"),
    ...fine([
      ...paint(both([[0.2, 48], [0.08, 62], [-0.06, 50], [-0.2, 64], [-0.32, 52], [0.14, 88], [-0.12, 90], [0.26, 76]].map(([z, a]) => { const p = onSkin(body, z!, a!, -0.01); const q = onSkin(body, z! - 0.085, a! + 8, 0.022); return lathe(p, q, [[0, 0.018], [1, 0]], 3); })), "bristle"),
      ...paint([0.3, 0.2, 0.1, 0.0, -0.1].flatMap((z, i) => { const [, y, , t] = sectionAt(body, z); return both([lathe([0.035, y + t - 0.03, z], [0.07, y + t + 0.05 - i * 0.005, z - 0.05], [[0, 0.022], [1, 0]], 3)]); }), "bristle"),
    ]),
  ];
}

// ---------- Thunderplain Bison ----------

/** A Thunderplain Bison at a charge. `low` drops its head; `step` spreads its legs. */
function bison(low: number, step: number): Part[] {
  const body: Section[] = [[-1.02, 0.98, 0.12, 0.15], [-0.9, 1.0, 0.27, 0.3], [-0.55, 1.0, 0.33, 0.36], [-0.1, 1.04, 0.35, 0.42], [0.3, 1.14, 0.35, 0.49], [0.56, 1.1, 0.28, 0.4], [0.72, 1.04, 0.2, 0.28]];
  const legs: Leg[] = [
    [[[0.4, 0.9, 0.13, 0.22], [0.46 + step * 0.1, 0.58, 0.1, 0.12], [0.44 + step * 0.22, 0.32, 0.06, 0.07], [0.42 + step * 0.26, 0.11, 0.056, 0.064]], 0.2],
    [[[0.4, 0.9, 0.13, 0.22], [0.38 - step * 0.04, 0.58, 0.1, 0.12], [0.28 - step * 0.08, 0.32, 0.06, 0.07], [0.24 - step * 0.12, 0.11, 0.056, 0.064]], -0.2],
    [[[-0.74, 0.94, 0.15, 0.27], [-0.64 + step * 0.08, 0.62, 0.115, 0.16], [-0.74 + step * 0.06, 0.38, 0.06, 0.075], [-0.7 + step * 0.1, 0.11, 0.056, 0.064]], 0.2],
    [[[-0.74, 0.94, 0.15, 0.27], [-0.78 - step * 0.04, 0.62, 0.115, 0.16], [-0.94 - step * 0.08, 0.38, 0.06, 0.075], [-0.94 - step * 0.12, 0.11, 0.056, 0.064]], -0.2],
  ];
  // The cape of wool over the hump and shoulders, and the locks that hang from it.
  const cape: Section[] = [[-0.16, 1.06, 0.355, 0.43], [0.04, 1.1, 0.4, 0.485], [0.3, 1.14, 0.41, 0.53], [0.56, 1.1, 0.34, 0.45], [0.76, 1.02, 0.24, 0.32]];
  const lock = (z: number, x: number, y: number, long: number) => lathe([x, y, z], [x * 0.92, y - long, z - 0.03], [[-0.2, 0.05], [0.25, 0.085], [1, 0]], 5);
  const head = place(
    [
      ...paint([spine([[-0.1, 0.08, 0.22, 0.26], [0.08, 0.02, 0.235, 0.24], [0.22, -0.1, 0.2, 0.2], [0.34, -0.23, 0.155, 0.155], [0.4, -0.31, 0.135, 0.125]], { sides: 9 })], "shag"),
      ...paint([spine([[0.37, -0.28, 0.142, 0.125], [0.45, -0.37, 0.125, 0.105], [0.485, -0.42, 0.078, 0.065]], { sides: 8 }), ...both([ball([0.196, -0.05, 0.22], [0.024, 0.028, 0.032], 0)])], "black"),
      // A woolly crown and a beard.
      ...paint([ball([0, 0.2, 0.06], [0.23, 0.15, 0.2], 1), lathe([0, -0.22, 0.14], [0, -0.62, 0.1], [[-0.1, 0.1], [0.25, 0.13], [0.65, 0.085], [1, 0]], 7)], "wool"),
      ...gear(paint(both([tube([[0.19, 0.14, 0.06], [0.34, 0.12, 0.08], [0.42, 0.22, 0.09], [0.38, 0.38, 0.08]], [0.072, 0.062, 0.042, 0.002], 7)]), "bone")),
      ...paint(both([lathe([0.21, 0.06, -0.02], [0.35, 0.0, -0.08], [[0, 0.03], [0.5, 0.05], [1, 0.006]], 5)]), "shag"),
      ...fine([
        ...paint([[0, 0.16], [0.1, 0.13], [-0.1, 0.13], [0.05, 0.2], [-0.05, 0.2]].map(([x, z]) => lathe([x!, 0.2, z!], [x! * 1.2, 0.0, z! + 0.1], [[0, 0.05], [1, 0]], 4)), "wool"),
        ...paint(both([ball([0.055, -0.36, 0.53], [0.018, 0.022, 0.016], 0)]), "shag"),
      ]),
    ],
    { at: [0, 1.02 - low * 0.12, 0.88], turn: [low * 14, 0, 0] },
  );
  return [
    ...paint([spine(body, { sides: 11 })], "bison"),
    ...legParts(legs.slice(2), "bison"),
    ...legParts(legs.slice(0, 2), "wool"),
    ...hooves(legs, 0.078),
    ...paint([spine(cape, { sides: 12 })], "wool"),
    ...paint(both([lock(-0.08, 0.3, 0.92, 0.36), lock(0.1, 0.34, 0.86, 0.42), lock(0.28, 0.35, 0.84, 0.46), lock(0.46, 0.31, 0.86, 0.44), lock(0.62, 0.24, 0.86, 0.38)]), "wool"),
    ...paint([lock(0.5, 0, 0.72, 0.28), lock(0.7, 0, 0.84, 0.34)], "wool"),
    ...head,
    ...paint([tube([[0, 1.08, -0.98], [0, 1.02, -1.14], [0, 0.78, -1.2]], [0.04, 0.032, 0.022], 5)], "bison"),
    ...paint([lathe([0, 0.8, -1.2], [0, 0.52, -1.2], [[0, 0.024], [0.4, 0.055], [1, 0]], 5)], "wool"),
    // At high quality: tufts of wool over the hump.
    ...fine(paint([-0.06, 0.14, 0.34, 0.54].flatMap((z, i) => both([30, 62, 92].map((a) => { const p = onSkin(cape, z, a + (i % 2) * 14, -0.02); const q = onSkin(cape, z - 0.05, a + 26 + (i % 2) * 14, 0.035); return lathe(p, q, [[0, 0.05], [1, 0]], 4); }))), "wool")),
  ];
}

// ---------- Emperor Penguins ----------

/** An Emperor Penguin, upright. `look` turns its head, in degrees; `out` lifts its flippers; `bow` tips its beak. */
function penguin(look: number, out: number, bow: number): Part[] {
  const body: Section[] = [[-0.03, 0.05, 0.13, 0.13], [-0.03, 0.14, 0.205, 0.19], [-0.02, 0.32, 0.23, 0.205], [-0.01, 0.52, 0.205, 0.18], [0, 0.68, 0.14, 0.13], [0.01, 0.76, 0.1, 0.1]];
  const front: Section[] = [[0.03, 0.08, 0.12, 0.11], [0.05, 0.2, 0.17, 0.145], [0.055, 0.36, 0.18, 0.148], [0.05, 0.52, 0.16, 0.135], [0.035, 0.67, 0.105, 0.11]];
  const flipper = place([...paint([cut([[-0.045, 0], [0.045, 0], [0.066, -0.18], [0.04, -0.36], [0, -0.43], [-0.045, -0.34], [-0.062, -0.16]], 0.034)], "penguin")], { at: [0.165, 0.63, -0.01], turn: [8, 0, 12 + out] });
  return [
    ...paint([spine(body, { sides: 12 }), lathe([0, 0.12, -0.16], [0, 0.01, -0.29], [[0, 0.09], [0.5, 0.06], [1, 0.012]], 6)], "penguin"),
    ...paint([spine(front, { sides: 12 })], "white"),
    ...paint([spine([[0.06, 0.56, 0.135, 0.115], [0.052, 0.63, 0.122, 0.118], [0.04, 0.69, 0.092, 0.102]], { sides: 12 })], "straw"),
    ...flipper,
    ...mirror(flipper),
    ...paint(both([spine([[-0.05, 0.03, 0.04, 0.03], [0.1, 0.03, 0.065, 0.028], [0.2, 0.016, 0.05, 0.014]], { sides: 6, x: 0.09 })]), "black"),
    // The head: black, with a golden patch on each side and a slim beak with an orange stripe.
    ...place(
      [
        ...paint([ball([0, 0.05, 0], [0.105, 0.11, 0.12], 1)], "penguin"),
        ...paint(both([ball([0.077, 0.02, -0.022], [0.036, 0.074, 0.052], 0)]), "saffron"),
        ...paint([tube([[0, 0.055, 0.09], [0, 0.05, 0.17], [0, 0.03, 0.25]], [0.036, 0.022, 0.002], 6)], "black"),
        ...paint(both([lathe([0.018, 0.034, 0.1], [0.006, 0.026, 0.215], [[0, 0.013], [0.5, 0.012], [1, 0.001]], 4)]), "snout"),
        ...fine(paint(both([ball([0.075, 0.082, 0.078], [0.012, 0.013, 0.012], 0)]), "white")),
        ...fine(paint(both([ball([0.081, 0.083, 0.086], [0.007, 0.008, 0.007], 0)]), "black")),
      ],
      { at: [0, 0.79, 0.02], turn: [bow, look, 0] },
    ),
    ...fine(paint(both(turns(3).map((_, i) => lathe([0.06 + i * 0.03, 0.022, 0.18], [0.058 + i * 0.034, 0.008, 0.235], [[0, 0.01], [1, 0]], 3))), "hoof")),
  ];
}

// ---------- The units ----------

const UNITS = byLook({
  hrimgar: looks([hrimgar()], hero(7)),
  tembara: looks([tembara()], hero(9)),
  quillara: looks([quillara()], hero(3)),
  "silentstripe-tigers": looks([tiger(0, 1), tiger(1, 0)], band(4)),
  "saltjaw-crocodiles": looks([crocodile(46, 1), crocodile(24, -1)], band(3)),
  "thornwood-boars": looks([boar(0, 0), boar(1, 1), boar(0.5, -0.6)], band(3)),
  "thunderplain-bison": looks([bison(0, 0.2), bison(1, 1)], band(6)),
  "emperor-penguins": looks([penguin(0, 0, 0), penguin(38, 6, 4), penguin(-30, 30, -10), penguin(14, 0, 26)], band(3)),
});

/** The classic models. */
export const WILDLANDS: Record<string, UnitModel> = UNITS.classic;

/** The detailed, painted models. */
export const WILDLANDS_DETAILED: Record<string, UnitModel> = UNITS.detailed;
