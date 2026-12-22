import { ball, block, both, gear, lathe, limb, place, skirt, spine, tube, type Level } from "../build";
import { band, between, byLook, cut, dressed, fine, hero, looks, paint, ragged, ring, slitEyes, turns } from "../dress";
import { flightStand } from "../gear";
import { human, type Human, type HumanPose } from "../human";
import type { Paint } from "../paint";
import type { Part, UnitModel, V3 } from "../types";

/**
 * Elemental Fracture's figures, made to match its redrawn cards: spirits of water, lava, ice and
 * swamp, their bodies made of their element. Their card colours are their own; in a player's
 * colours the robes, the shoulders or the limbs take the player's, so the army still reads. Each
 * builder makes the painted figure; the classic model is the same shape without its paint or fine detail.
 */

// ---------- Shared kit ----------

/** Feet for a pose that hides its legs: `human()` needs somewhere to put them. */
const HIDDEN_FEET: Pick<HumanPose, "footL" | "footR"> = { footL: [0.08, 0, 0], footR: [-0.08, 0, 0] };

/** The upper half of a spirit, of one element, on a neck, with narrow lit eyes. It rises from a robe that hides its legs. */
const spirit = (b: Human, p: Paint, eyes: Paint): Part[] => [...dressed(b, { hips: p, chest: p, sleeve: p, hand: p, skin: p }), ...b.onHead(slitEyes(eyes, 0.078))];

/** A point on the outside of a shape made of `levels`, at an angle (0 the front, 90 its left) and a height. */
function onLevels(levels: readonly Level[], degrees: number, y: number, out = 0): V3 {
  const i = Math.max(1, levels.findIndex((l) => l[0] <= y));
  const [a, b] = [levels[i - 1]!, levels[i]!];
  const t = Math.max(0, Math.min(1, (a[0] - y) / (a[0] - b[0])));
  const mid = (j: 1 | 2 | 3) => (a[j] ?? 0) + ((b[j] ?? 0) - (a[j] ?? 0)) * t;
  const r = (degrees * Math.PI) / 180;
  return [Math.sin(r) * (mid(1) + out), y, mid(3) + Math.cos(r) * (mid(2) + out)];
}

/** A crack or a ripple across a shape made of `levels`, through points given as an angle and a height. */
const crack = (levels: readonly Level[], points: readonly (readonly [number, number])[], r: number): Part =>
  tube(points.map(([a, y]) => onLevels(levels, a, y)), points.map((_, i) => (i === points.length - 1 ? r * 0.2 : i ? r : r * 0.5)), 4);

/** Hair like a breaking wave: up from the brow and curling over at the back. */
const waveHair = (b: Human): Part[] =>
  b.onHead([
    ...paint([spine([[0.086, 0.046, 0.05, 0.016], [0.07, 0.085, 0.076, 0.03], [0.0, 0.104, 0.086, 0.04], [-0.08, 0.082, 0.082, 0.05], [-0.13, 0.02, 0.06, 0.036], [-0.14, -0.04, 0.034, 0.022], [-0.175, -0.066, 0.006, 0.008]], { sides: 8 })], "foam"),
    ...fine(paint(both([tube([[0.03, 0.115, 0.074], [0.036, 0.146, 0.0], [0.034, 0.128, -0.09], [0.026, 0.05, -0.16]], [0.003, 0.009, 0.009, 0.002], 3)]), "water")),
  ]);

/** A curl of foam breaking from the hem of a robe, outward along the turned +z. */
const curl = (turn: number, r: number, size: number): Part[] =>
  place(paint([tube([[0, 0.02, -0.04], [0, 0.12, 0.03], [0, 0.22, 0.02], [0, 0.265, 0.075], [0, 0.225, 0.13], [0, 0.18, 0.105]], [0.05, 0.05, 0.042, 0.034, 0.024, 0.003], 6)], "foam"), { at: [0, 0, 0], scale: 1 }).flatMap((p) =>
    place(place([p], { scale: [1.5 * size, size, size], at: [0, 0, r] }), { turn: [0, turn, 0] }),
  );

/** Drops thrown up, or stones, or motes. */
const drops = (points: readonly V3[], r: number, p: Paint): Part[] => paint(points.map((at, i) => ball(at, r * (1 - (i % 3) * 0.22), 0)), p);

// ---------- Breakwater Surgers ----------

/** A Surger: a body of water rising out of a breaking wave, one fist thrown forward. */
function surger(lean: number): Part[] {
  const pelvis: V3 = [0, 0.52, 0];
  const body = human({ pelvis, lean, handL: [0.1, 0.8, 0.4 + lean * 0.004], handR: [-0.22, 0.6, -0.04], elbowR: [-1, -0.5, -0.6], ...HIDDEN_FEET }, { shoulders: 0.18, bulk: 1.05 });
  const wave: Level[] = [[0.62, 0.11, 0.086], [0.5, 0.138, 0.112, 0, 0.004], [0.3, 0.172, 0.15, -0.01, 0.012], [0.12, 0.226, 0.21, -0.03, 0.018], [0.035, 0.28, 0.275, -0.045, 0.02], [0, 0.285, 0.28, -0.045, 0.014]];
  const chest: Level[] = [[0.345, 0.12, 0.076], [0.3, 0.172, 0.1], [0.23, 0.165, 0.115, 0.006], [0.08, 0.115, 0.086]];
  return [
    ...spirit(body, "water", "glowIce"),
    ...waveHair(body),
    ...paint([skirt(wave, 18, 9)], "deep"),
    // White water at the hem: one great curl ahead, and lesser ones beside and behind.
    ...curl(18, 0.2, 1),
    ...curl(-72, 0.2, 0.72),
    ...curl(150, 0.24, 0.66),
    ...fine([
      ...body.onChest(paint([crack(chest, [[-42, 0.27], [0, 0.245], [30, 0.26]], 0.008), crack(chest, [[-30, 0.17], [6, 0.15], [42, 0.17]], 0.008)], "foam")),
      ...paint([crack(wave, [[-28, 0.46], [-22, 0.3], [-30, 0.12]], 0.011), crack(wave, [[52, 0.42], [58, 0.26], [54, 0.1]], 0.011), crack(wave, [[-120, 0.44], [-116, 0.26], [-122, 0.1]], 0.011)], "water"),
      ...drops([[0.16, 0.34, 0.24], [0.02, 0.38, 0.32], [-0.26, 0.28, 0.1], [0.24, 0.24, 0.2], [-0.17, 0.33, 0.12]], 0.024, "foam"),
      ...drops([[body.handL[0] + 0.03, body.handL[1] + 0.07, body.handL[2] + 0.05], [body.handL[0] - 0.05, body.handL[1] + 0.05, body.handL[2] + 0.08]], 0.018, "foam"),
    ]),
  ];
}

// ---------- Nerith, the Deep Current ----------

/** Nerith, the Deep Current: a tall spirit in a robe of dark water, holding a ring of foam overhead. */
const nerith = (): Part[] => {
  const pelvis: V3 = [0, 0.54, 0];
  const body = human({ pelvis, handL: [0.2, 1.12, 0.05], handR: [-0.2, 1.12, 0.05], elbowL: [1, -0.2, 0], elbowR: [-1, -0.2, 0], ...HIDDEN_FEET }, { shoulders: 0.165, bulk: 0.92 });
  const robe: Level[] = [[0.65, 0.106, 0.08], [0.54, 0.126, 0.1, 0, 0.003], [0.3, 0.172, 0.146, 0, 0.012], [0.05, 0.244, 0.215, -0.01, 0.02]];
  return [
    ...spirit(body, "water", "glowIce"),
    ...waveHair(body),
    ...paint([skirt(robe, 18, 9)], "deep"),
    // A hem of foam, in scallops, and the light at her heart.
    ...paint([ragged(0, 360, [[0.085, 0.226, 0.198, -0.01], [0.055, 0.262, 0.232, -0.01, 0.006], [0.022, 0.268, 0.238, -0.01, 0.006]], 9, 0.02, 0.05)], "foam"),
    ...body.onChest([...paint([ball([0, 0.24, 0.106], [0.032, 0.032, 0.016], 0)], "glowCyan"), ...fine(place(paint([ring(0.036, 0.007, 10)], "deep"), { at: [0, 0.24, 0.108] }))]),
    ...gear([
      ...place(paint([ring(0.215, 0.026, 20)], "foam"), { at: [0, 1.16, 0.05], turn: [62, 0, 0] }),
      ...fine([
        ...place(paint([0, 2.1, 4.2].map((a) => tube([0, 0.4, 0.8, 1.2].map((t): V3 => [Math.cos(a + t) * 0.215, Math.sin(a + t) * 0.215, 0.028 - t * 0.02]), [0.003, 0.012, 0.012, 0.003], 4)), "water"), { at: [0, 1.16, 0.05], turn: [62, 0, 0] }),
        ...drops([[0.1, 1.06, 0.25], [-0.12, 1.02, 0.23], [0.02, 0.96, 0.26], [0.17, 1.04, -0.1]], 0.018, "water"),
      ]),
    ]),
    ...fine([
      ...paint([-60, -22, 20, 58, 120, 180, 240].map((a) => crack(robe, [[a, 0.52], [a + 3, 0.32], [a - 2, 0.1]], 0.009)), "water"),
      ...place(paint([skirt([[0.108, 0.114, 0.088], [0.085, 0.119, 0.093]], 14)], "foam"), { at: pelvis }),
    ]),
  ];
};

// ---------- Creatures of rock ----------

/** A rough limb of rock from `a` to `b`, thick in the middle like a boulder. */
const crag = (a: V3, b: V3, from: number, to: number, p: Paint): Part[] => paint([lathe(a, b, [[-0.12, from * 0.62], [0.12, from], [0.6, (from + to) * 0.54], [1.06, to * 0.7]], 6)], p);

/** A rough stone, tipped so that no two lie alike. */
const stone = (at: V3, size: V3, tilt: V3, p: Paint): Part[] => place(paint([ball([0, 0, 0], size, 0)], p), { at, turn: tilt });

/**
 * A Cinderhurler: a hunched boulder split by glowing cracks, on stumpy legs, with a small head sunk
 * between its shoulders and horns of flame. Its right arm raises a lump of magma to throw.
 */
function cinderhurler(low: number): Part[] {
  const hand: V3 = [-0.31, 1.02 - low, -0.06 + low * 0.4];
  const elbow: V3 = [-0.38, 0.84 - low * 0.5, -0.05];
  const hull: Level[] = [[0.8, 0.1, 0.09, -0.02], [0.735, 0.22, 0.165, -0.02], [0.56, 0.275, 0.21], [0.42, 0.235, 0.19, 0.01], [0.29, 0.13, 0.12]];
  const leg = (x: number, z: number): Part[] => [
    ...paint([place([block([[0.35, 0.082, 0.08], [0.2, 0.094, 0.092], [0.06, 0.1, 0.105, 0.005], [0, 0.108, 0.12, 0.012]], 0.4)], { at: [x, 0, z] })[0]!], "basalt"),
    ...fine(paint([limb([x + 0.02, 0.27, z + 0.09], [x - 0.01, 0.1, z + 0.105], 0.011, 0.004, 4)], "magma")),
  ];
  return [
    ...paint([skirt(hull, 7)], "basalt"),
    ...leg(0.125, 0.02),
    ...leg(-0.125, -0.02),
    ...stone([0.255, 0.725, -0.01], [0.13, 0.095, 0.13], [0, 30, -14], "cinder"),
    ...stone([-0.255, 0.735, -0.02], [0.13, 0.095, 0.13], [10, -20, 14], "cinder"),
    // A head like a small stone, flames for horns.
    ...place([...paint([block([[0.075, 0.05, 0.055], [0.03, 0.078, 0.082, 0.004], [-0.05, 0.072, 0.078, 0.006], [-0.085, 0.052, 0.06]], 0.4)], "basalt"), ...slitEyes("magma", 0.082)], { at: [0, 0.845, 0.075] }),
    ...paint(both([lathe([0.03, 0.9, 0.06], [0.05, 1.06, 0.045], [[0, 0.03], [0.35, 0.026], [1, 0]], 5)]), "glow"),
    ...crag([0.29, 0.68, 0], [0.36, 0.47, 0.07], 0.09, 0.08, "basalt"),
    ...crag([0.36, 0.47, 0.07], [0.33, 0.31, 0.16], 0.08, 0.075, "basalt"),
    ...stone([0.325, 0.255, 0.18], [0.105, 0.1, 0.1], [20, 10, 0], "cinder"),
    ...crag([-0.28, 0.72, -0.02], elbow, 0.09, 0.08, "basalt"),
    ...crag(elbow, hand, 0.08, 0.07, "basalt"),
    ...stone(hand, [0.092, 0.085, 0.092], [0, 25, 10], "cinder"),
    ...gear(paint([place([ball([0, 0, 0], [0.098, 0.09, 0.098], 0)], { at: [hand[0], hand[1] + 0.13, hand[2]], turn: [30, 10, 0] })[0]!], "magma")),
    // The cracks that glow between its stones.
    ...paint([crack(hull, [[-34, 0.68], [-10, 0.6], [-16, 0.47]], 0.015), crack(hull, [[34, 0.7], [24, 0.6]], 0.013), crack(hull, [[8, 0.5], [32, 0.45]], 0.013), crack(hull, [[-160, 0.68], [178, 0.56], [-168, 0.44]], 0.015)], "magma"),
    ...fine([
      ...paint([crack(hull, [[-10, 0.6], [6, 0.57]], 0.009), crack(hull, [[-52, 0.52], [-40, 0.42]], 0.011), crack(hull, [[96, 0.62], [84, 0.5]], 0.011), crack(hull, [[-100, 0.6], [-92, 0.48]], 0.011), limb([0.41, 0.53, 0.09], [0.405, 0.43, 0.13], 0.011, 0.004, 4)], "magma"),
      ...stone([0.12, 0.79, -0.13], [0.07, 0.055, 0.06], [20, 0, 0], "cinder"),
      ...stone([-0.09, 0.8, -0.14], [0.06, 0.05, 0.06], [0, 40, 0], "basalt"),
      ...stone([0.02, 0.62, -0.22], [0.08, 0.06, 0.05], [0, 10, 30], "cinder"),
      ...drops([[hand[0] + 0.1, hand[1] + 0.22, hand[2]], [hand[0] - 0.09, hand[1] + 0.25, hand[2] + 0.03], [hand[0] + 0.02, hand[1] + 0.3, hand[2] - 0.04]], 0.02, "glow"),
    ]),
  ];
}

/** Pyroth, the Walking Caldera: a round colossus of rock in mid stride, fire in its chest and its crown a crater. */
const pyroth = (): Part[] => {
  const hull: Level[] = [[0.93, 0.13, 0.12, 0.05], [0.86, 0.22, 0.18, 0.045], [0.68, 0.295, 0.25, 0.03], [0.5, 0.28, 0.25, 0.02], [0.37, 0.19, 0.18, 0.01], [0.3, 0.1, 0.1]];
  const leg = (side: 1 | -1, knee: V3, foot: V3): Part[] => [
    ...crag([side * 0.14, 0.42, knee[2] * 0.3], knee, 0.125, 0.115, "basalt"),
    ...crag(knee, [foot[0], 0.08, foot[2]], 0.115, 0.12, "basalt"),
    ...place(paint([block([[0.08, 0.1, 0.12, 0.01], [0.05, 0.13, 0.17, 0.03], [0, 0.138, 0.18, 0.03]], 0.4)], "cinder"), { at: foot }),
  ];
  const arm = (side: 1 | -1, elbow: V3, fist: V3): Part[] => [
    ...stone([side * 0.265, 0.82, 0.03], [0.15, 0.125, 0.16], [0, side * 24, side * -16], "cinder"),
    ...crag([side * 0.3, 0.77, 0.03], elbow, 0.105, 0.1, "basalt"),
    ...crag(elbow, fist, 0.1, 0.095, "basalt"),
    ...stone(fist, [0.115, 0.11, 0.115], [15, side * 20, 0], "basalt"),
  ];
  return [
    ...paint([skirt(hull, 12)], "basalt"),
    ...leg(1, [0.18, 0.26, 0.2], [0.16, 0, 0.28]),
    ...leg(-1, [-0.18, 0.25, -0.1], [-0.16, 0, -0.3]),
    ...arm(1, [0.375, 0.6, 0.02], [0.33, 0.39, 0.16]),
    ...arm(-1, [-0.375, 0.6, -0.02], [-0.34, 0.38, 0.08]),
    // Its head: a small volcano, brimming.
    ...place([...paint([skirt([[0.12, 0.07, 0.072], [0.05, 0.108, 0.108], [-0.06, 0.12, 0.122], [-0.1, 0.1, 0.1]], 9)], "basalt"), ...slitEyes("magma", 0.112, 1.15), ...paint([skirt([[0.135, 0.02, 0.02], [0.124, 0.062, 0.064], [0.1, 0.055, 0.055]], 9), tube([[0.02, 0.124, 0.056], [0.028, 0.095, 0.086], [0.02, 0.06, 0.106]], [0.02, 0.018, 0.004], 4)], "magma")], { at: [0, 0.98, 0.09], turn: [8, 0, 0] }),
    // The fire in its chest.
    ...place(paint([cut([[0, 0.15], [0.075, 0.035], [0, -0.15], [-0.075, 0.035]], 0.05, "front")], "magma"), { at: [0, 0.69, 0.272], turn: [-6, 0, 0] }),
    ...paint([crack(hull, [[44, 0.74], [38, 0.62], [44, 0.52]], 0.014), crack(hull, [[-44, 0.72], [-36, 0.61], [-42, 0.5]], 0.014)], "magma"),
    ...fine([
      ...paint([crack(hull, [[150, 0.8], [170, 0.66], [160, 0.48]], 0.014), crack(hull, [[-150, 0.76], [-166, 0.62]], 0.012), crack(hull, [[100, 0.66], [92, 0.5]], 0.012), crack(hull, [[-98, 0.62], [-90, 0.48]], 0.012), crack(hull, [[14, 0.5], [30, 0.44], [26, 0.38]], 0.01), crack(hull, [[-16, 0.49], [-28, 0.42]], 0.01), limb([0.2, 0.2, 0.34], [0.17, 0.09, 0.4], 0.012, 0.004, 4), limb([-0.2, 0.2, -0.02], [-0.17, 0.1, -0.11], 0.012, 0.004, 4)], "magma"),
      ...stone([0.1, 0.86, -0.15], [0.1, 0.08, 0.08], [20, 30, 0], "cinder"),
      ...stone([-0.12, 0.8, -0.18], [0.09, 0.09, 0.07], [0, 0, 30], "basalt"),
      ...stone([0.02, 0.68, -0.22], [0.1, 0.08, 0.06], [0, 20, 0], "cinder"),
      ...drops([[0.05, 1.17, 0.07], [-0.04, 1.21, 0.04], [0.01, 1.27, 0.09]], 0.022, "glow"),
    ]),
  ];
};

// ---------- Rimehulks ----------

/** A Rimehulk: a slab of pale ice on thick blue limbs, spikes jutting from its shoulders. */
function rimehulk(hunch: number): Part[] {
  const pose: HumanPose = { lean: 10 + hunch, handL: [0.29, 0.38 - hunch * 0.004, 0.14], handR: [-0.29, 0.4, 0.08], elbowL: [1, -0.4, -0.2], elbowR: [-1, -0.4, -0.2], footL: [0.13, 0, 0.05], footR: [-0.13, 0, -0.05] };
  const body = human(pose, { shoulders: 0.235, bulk: 1.4 });
  const slab: Level[] = [[0.4, 0.1, 0.075], [0.37, 0.215, 0.135], [0.3, 0.235, 0.16, 0.006], [0.14, 0.18, 0.14], [0.02, 0.145, 0.115]];
  const spike = (from: V3, to: V3, r: number) => lathe(from, to, [[0, r], [0.3, r * 0.86], [1, 0]], 5);
  const fist = (hand: V3, elbow: V3) => lathe(between(elbow, hand, 0.8), between(elbow, hand, 1.42), [[0, 0.06], [0.3, 0.086], [0.75, 0.08], [1, 0.045]], 6);
  return [
    ...dressed(body, { hips: "iceDeep", chest: "ice", sleeve: "iceDeep", hand: "ice", thigh: "iceDeep", shin: "iceDeep", foot: "iceDeep", neck: "ice", skin: null }),
    ...body.onChest([
      ...paint([block(slab, 0.35)], "ice"),
      ...paint(both([spike([0.15, 0.34, -0.03], [0.2, 0.62, -0.06], 0.055), spike([0.21, 0.32, 0.0], [0.36, 0.53, -0.02], 0.05)]), "frost"),
    ]),
    ...paint([fist(body.handL, body.elbows[0]), fist(body.handR, body.elbows[1])], "ice"),
    ...[pose.footL, pose.footR].flatMap((at) => place(paint([block([[0.09, 0.066, 0.075], [0.05, 0.086, 0.12, 0.03], [0, 0.094, 0.135, 0.035]], 0.4)], "ice"), { at })),
    // A head like a cut stone.
    ...body.onHead([...paint([block([[0.125, 0.014, 0.014], [0.065, 0.068, 0.07], [-0.05, 0.08, 0.086, 0.004], [-0.1, 0.066, 0.076, 0.004]], 0.45)], "ice"), ...slitEyes("glowIce", 0.084)]),
    ...fine([
      ...body.onChest([
        ...paint(both([spike([0.1, 0.35, -0.08], [0.12, 0.5, -0.14], 0.036), spike([0.25, 0.28, 0.04], [0.38, 0.38, 0.05], 0.034)]), "frost"),
        ...paint([spike([0, 0.33, -0.1], [0, 0.46, -0.24], 0.045), spike([0.06, 0.22, -0.12], [0.08, 0.3, -0.25], 0.038), spike([-0.06, 0.2, -0.12], [-0.09, 0.27, -0.24], 0.036)], "frost"),
        ...paint([tube([[-0.17, 0.3, 0.15], [-0.02, 0.28, 0.168], [0.17, 0.31, 0.148]], [0.004, 0.007, 0.004], 4), tube([[-0.03, 0.37, 0.137], [-0.02, 0.28, 0.168], [-0.045, 0.14, 0.143], [-0.03, 0.05, 0.123]], [0.004, 0.007, 0.006, 0.003], 4), tube([[0.03, 0.2, 0.152], [0.12, 0.11, 0.134]], [0.007, 0.002], 4)], "glowIce"),
      ]),
      ...paint([...body.knees.map((k) => ball([k[0], k[1] + 0.01, k[2] + 0.03], [0.07, 0.076, 0.06], 0)), ...body.elbows.map((e) => ball(e, 0.07, 0))], "ice"),
    ]),
  ];
}

// ---------- Vashka the Hoarfrost ----------

/** A snowflake facing +z: six branched arms round a ring. */
const snowflake = (r: number, p: Paint): Part[] =>
  paint(
    turns(6).flatMap((a) =>
      place([limb([0, r * 0.16, 0], [0, r, 0], r * 0.1, r * 0.075, 4), ...both([limb([0, r * 0.5, 0], [r * 0.24, r * 0.74, 0], r * 0.08, r * 0.05, 4)])], { turn: [0, 0, (a * 180) / Math.PI] }),
    ),
    p,
  );

/** Vashka the Hoarfrost: a slender frost spirit crowned with ice, a long spear in one hand and a snowflake over the other. */
const vashka = (): Part[] => {
  const pelvis: V3 = [0, 0.52, 0];
  const body = human({ pelvis, handL: [0.24, 0.66, 0.12], handR: [-0.27, 0.76, 0.18], elbowL: [1, -0.6, -0.2], ...HIDDEN_FEET }, { shoulders: 0.155, bulk: 0.84 });
  const gown: Level[] = [[0.63, 0.098, 0.074], [0.52, 0.12, 0.094, 0, 0.003], [0.3, 0.162, 0.136, 0, 0.012], [0.05, 0.226, 0.198, -0.01, 0.02]];
  const [x, y, z] = body.handR;
  return [
    ...spirit(body, "ice", "glowIce"),
    // Hair of frost down her back, under a crown of tall crystals.
    ...body.onHead([
      ...paint([skirt([[0.1, 0.03, 0.034, -0.012], [0.082, 0.068, 0.074, -0.01], [0.046, 0.084, 0.09, -0.006]], 10), spine([[-0.06, 0.05, 0.078, 0.04], [-0.085, -0.04, 0.084, 0.034], [-0.1, -0.15, 0.07, 0.028], [-0.12, -0.27, 0.01, 0.008]], { sides: 7 })], "frost"),
      ...paint([-68, -34, 0, 34, 68, 180].map((a, i) => { const r = (a * Math.PI) / 180; const tall = [0.12, 0.17, 0.225, 0.17, 0.12, 0.1][i]!; return lathe([Math.sin(r) * 0.072, 0.066, Math.cos(r) * 0.078 - 0.006], [Math.sin(r) * 0.1, 0.066 + tall, Math.cos(r) * 0.104 - 0.006], [[0, 0.022], [0.3, 0.024], [1, 0]], 4); }), "glowIce"),
    ]),
    ...paint([skirt(gown, 18, 9)], "rime"),
    // A hem of white points, and a bodice edged with frost.
    ...paint([ragged(0, 360, [[0.12, 0.216, 0.188, -0.01], [0.075, 0.232, 0.204, -0.01], [0.055, 0.242, 0.212, -0.01]], 12, 0.045, 0.02)], "frost"),
    ...place(paint([ragged(0, 360, [[0.12, 0.104, 0.08], [0.06, 0.122, 0.096]], 9, 0.04, 0.014)], "ice"), { at: pelvis }),
    ...body.onChest(paint([ragged(0, 360, [[0.385, 0.054, 0.052], [0.35, 0.096, 0.07], [0.315, 0.134, 0.09]], 9, 0.03, 0.014)], "frost")),
    ...gear([
      ...paint([limb([0.25, 0.01, 0.12], [0.24, 1.12, 0.12], 0.016, 0.014, 6)], "iceDeep"),
      ...paint([lathe([0.24, 1.08, 0.12], [0.24, 1.4, 0.12], [[0, 0.016], [0.22, 0.046], [1, 0]], 4)], "frost"),
      ...place(snowflake(0.125, "glowIce"), { at: [x, y + 0.17, z + 0.02], turn: [0, 14, 0] }),
      ...fine([
        ...place(paint([ring(0.036, 0.007, 6)], "frost"), { at: [x, y + 0.17, z + 0.02], turn: [0, 14, 0] }),
        ...paint(both([lathe([0, 1.1, 0], [0.055, 1.19, 0], [[0, 0.016], [1, 0]], 4)]).flatMap((p) => place([p], { at: [0.24, 0, 0.12] })), "glowIce"),
        ...drops([[x - 0.1, y + 0.32, z], [x + 0.08, y + 0.34, z + 0.03], [x - 0.15, y + 0.1, z + 0.06]], 0.013, "frost"),
      ]),
    ]),
    ...fine([
      ...paint([-58, -20, 20, 58, 130, 180, 230].map((a) => crack(gown, [[a, 0.5], [a + 3, 0.32], [a - 2, 0.12]], 0.008)), "ice"),
      ...body.onChest(paint(both([0.0, 0.05].map((dx) => lathe([0.15 + dx * 0.6, 0.32, 0], [0.19 + dx * 1.4, 0.42 - dx, -0.01], [[0, 0.02], [1, 0]], 4))), "frost")),
      ...body.onChest(paint([ball([0, 0.3, 0.098], [0.017, 0.026, 0.012], 0)], "glowIce")),
    ]),
  ];
};

// ---------- Marsh Glimmers ----------

/** A Marsh Glimmer: a drifting flame of marsh light, shaped like a leaf with eyes in its heart. `sway` bends its tip. */
function glimmer(sway: number): Part[] {
  const s = sway * 0.006;
  const flame = place([tube([[0, 0.3, 0], [0, 0.37, 0], [0, 0.48, 0], [0, 0.6, 0], [s * 0.2, 0.76, 0], [s * 0.7, 0.92, 0], [s * 1.6, 1.08, 0]], [0.03, 0.13, 0.215, 0.232, 0.17, 0.08, 0.002], 8)], { scale: [1, 1, 0.72] });
  const heart = place([tube([[0, 0.36, 0], [0, 0.4, 0], [0, 0.47, 0], [0, 0.58, 0], [s * 0.1, 0.72, 0], [s * 0.3, 0.85, 0], [s * 0.5, 0.94, 0]], [0.01, 0.15, 0.212, 0.236, 0.196, 0.11, 0.002], 8)], { scale: [0.5, 1, 0.78] });
  return [
    ...paint(flightStand([0, 0.32, 0]), "stand"),
    ...paint(flame, "glowLime"),
    // The darker leaf within, holding its eyes.
    ...paint(heart, "leaf"),
    ...paint(both(place([cut([[-0.026, 0.0], [0, -0.022], [0.03, 0.0], [0.034, 0.024], [0, 0.008]], 0.03, "front")], { at: [0.044, 0.59, 0.162], turn: [0, 18, 12] })), "black"),
    // A stem that trails behind.
    ...paint([tube([[0, 0.36, -0.02], [0, 0.27, -0.05], [s * 0.6, 0.21, -0.14], [s * 1.2, 0.2, -0.25]], [0.06, 0.048, 0.03, 0.002], 6)], "bog"),
    ...fine([
      ...paint(both([tube([[0.1, 0.42, 0.115], [0.165, 0.56, 0.105], [0.13, 0.74, 0.09], [0.04 + s, 0.93, 0.045]], [0.003, 0.01, 0.009, 0.002], 4)]), "lime"),
      ...paint([tube([[0, 0.4, -0.13], [0, 0.6, -0.168], [s * 0.3, 0.8, -0.115], [s, 0.97, -0.045]], [0.003, 0.011, 0.01, 0.002], 4)], "lime"),
      ...paint([lathe([0.12, 0.68, 0], [0.24, 0.9, -0.02], [[0, 0.05], [1, 0]], 5), lathe([-0.14, 0.62, 0], [-0.27, 0.8, 0.02], [[0, 0.05], [1, 0]], 5)], "glowLime"),
      ...drops([[0.31, 0.72, 0.04], [-0.3, 0.5, 0.08], [0.12, 1.02, -0.12], [-0.17, 0.96, 0.05]], 0.022, "glowLime"),
    ]),
  ];
}

// ---------- The Rot Mother ----------

/** The Rot Mother: a stooped thing of bog mud in a rotting gown, reeds growing from her hood, long arms reaching. */
const rotMother = (): Part[] => {
  const pelvis: V3 = [0, 0.48, 0];
  const body = human({ pelvis, lean: 28, look: -6, handL: [0.24, 0.42, 0.34], handR: [-0.27, 0.48, 0.24], elbowL: [1, -0.2, -0.4], elbowR: [-1, -0.2, -0.4], ...HIDDEN_FEET }, { shoulders: 0.17, bulk: 0.98 });
  const gown: Level[] = [[0.6, 0.112, 0.086, 0.02], [0.47, 0.142, 0.118, 0.01, 0.004], [0.26, 0.194, 0.17, 0, 0.014], [0.06, 0.262, 0.235, -0.01, 0.022]];
  const mouthOf = (at: V3, size: number) => ball(at, [size, size, size * 0.5], 0);
  const claws = (hand: V3, elbow: V3) => [-1, 0, 1].map((k) => { const tip = between(elbow, hand, 1.5); return lathe(between(elbow, hand, 1.15), [tip[0] + k * 0.035, tip[1] - 0.02, tip[2] + 0.02], [[0, 0.018], [1, 0]], 4); });
  return [
    ...spirit(body, "mud", "glowLime"),
    // A hood of moss that falls into a shawl, with reeds growing from it.
    ...body.onHead([
      ...paint([skirt([[0.128, 0.02, 0.024, -0.014], [0.106, 0.068, 0.072, -0.01], [0.05, 0.096, 0.104, -0.006], [0.03, 0.096, 0.106, -0.004]], 11), spine([[-0.05, 0.05, 0.09, 0.05], [-0.09, -0.04, 0.09, 0.045], [-0.1, -0.13, 0.11, 0.05]], { sides: 8 })], "bog"),
      ...gear(paint([[-0.045, 14, 0.24], [0.0, -3, 0.29], [0.045, -17, 0.25]].map(([x, tilt, tall]) => place([limb([0, 0, 0], [0, tall!, 0], 0.012, 0.008, 5)], { at: [x!, 0.09, -0.02], turn: [-10, 0, tilt!] })[0]!), "timber")),
      ...fine([
        ...paint([[-0.045, 14, 0.24], [0.045, -17, 0.25]].map(([x, tilt, tall]) => place([lathe([0, tall! - 0.08, 0], [0, tall! + 0.01, 0], [[0, 0.012], [0.2, 0.024], [0.8, 0.024], [1, 0.008]], 6)], { at: [x!, 0.09, -0.02], turn: [-10, 0, tilt!] })[0]!), "leather"),
        ...paint(both([tube([[0.05, 0.03, 0.09], [0.066, -0.05, 0.085], [0.06, -0.14, 0.09]], [0.014, 0.012, 0.002], 4)]), "bog"),
      ]),
    ]),
    ...body.onChest([
      ...paint([ragged(0, 360, [[0.4, 0.078, 0.072], [0.35, 0.16, 0.11], [0.27, 0.205, 0.145, -0.004, 0.006]], 9, 0.06, 0.02)], "bog"),
      // Pale spots of marsh light in her mud.
      ...paint([mouthOf([-0.045, 0.19, 0.108], 0.022), mouthOf([0.05, 0.14, 0.1], 0.018), mouthOf([0.0, 0.115, 0.093], 0.014)], "glowLime"),
    ]),
    ...paint([ragged(0, 360, gown, 9, 0.045, 0.02)], "bogCloth"),
    ...paint([...claws(body.handL, body.elbows[0]), ...claws(body.handR, body.elbows[1])], "bone"),
    ...fine([
      ...paint([ragged(20, 380, [[0.12, 0.248, 0.22, -0.008, 0.018], [0.07, 0.268, 0.24, -0.01, 0.02]], 9, 0.05, 0.02)], "bog"),
      ...paint([-50, -12, 26, 62, 140, 215].map((a) => crack(gown, [[a, 0.44], [a + 4, 0.28], [a - 2, 0.12]], 0.008)), "bog"),
      // Toadstools on her back, and drips from her sleeves.
      ...body.onChest([
        ...paint([limb([0.06, 0.3, -0.12], [0.07, 0.35, -0.2], 0.012, 0.012, 5), limb([-0.06, 0.24, -0.13], [-0.075, 0.29, -0.21], 0.011, 0.011, 5)], "shell"),
        ...paint([lathe([0.068, 0.34, -0.185], [0.077, 0.385, -0.24], [[0, 0.05], [0.4, 0.046], [1, 0.01]], 7), lathe([-0.073, 0.28, -0.195], [-0.083, 0.32, -0.245], [[0, 0.042], [0.4, 0.038], [1, 0.01]], 7)], "coral"),
      ]),
      ...paint([body.elbows[0], body.elbows[1]].flatMap((e) => [lathe([e[0], e[1] - 0.02, e[2]], [e[0], e[1] - 0.15, e[2]], [[0, 0.022], [1, 0]], 4), lathe([e[0] * 0.92, e[1], e[2] + 0.04], [e[0] * 0.92, e[1] - 0.1, e[2] + 0.04], [[0, 0.018], [1, 0]], 4)]), "bog"),
    ]),
  ];
};

// ---------- The units ----------

const UNITS = byLook({
  "breakwater-surgers": looks([surger(8), surger(20)], band(5)),
  nerith: looks([nerith()], hero(6)),
  cinderhurlers: looks([cinderhurler(0), cinderhurler(0.12)], band(4)),
  pyroth: looks([place(pyroth(), { scale: [0.78, 1, 0.92] })], hero(9)),
  rimehulks: looks([rimehulk(0), rimehulk(8)], band(6)),
  vashka: looks([vashka()], hero(5)),
  "marsh-glimmers": looks([glimmer(10), glimmer(-12)], band(3)),
  "rot-mother": looks([rotMother()], hero(6)),
});

/** The classic models. */
export const ELEMENTALS: Record<string, UnitModel> = UNITS.classic;

/** The detailed, painted models. */
export const ELEMENTALS_DETAILED: Record<string, UnitModel> = UNITS.detailed;
