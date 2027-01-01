import { ball, block, both, box, gear, lathe, limb, mirror, place, plate, skirt, spine, tube, wrap } from "../build";
import { band, belted, byLook, cut, dressed, fine, hero, looks, onForearm, paint, ring, stud, turns } from "../dress";
import { flightStand } from "../gear";
import { human, type Human, type HumanPose } from "../human";
import type { Paint } from "../paint";
import type { Part, UnitModel, V3 } from "../types";

/**
 * The Nexus Collective's figures, made to match its redrawn cards: teal armour with paler shoulder
 * plates and greaves, dark round helmets with one lit slot, and grey metal limbs. Each builder makes
 * the painted figure; the classic model is the same shape without its paint or fine detail.
 */

// ---------- Shared kit ----------

/** A dark round helmet with a lit slot to see by. */
const helmet = (b: Human, size = 1): Part[] =>
  place(
    [
      ...paint([ball([0, 0.004, -0.004], [0.098, 0.106, 0.108], 1)], "coatDark"),
      ...paint([wrap(-68, 68, [[0.036, 0.103, 0.114, -0.004], [-0.02, 0.103, 0.114, -0.004]], { cols: 5, thick: 0.03 })], "black"),
      ...paint([wrap(-52, 52, [[0.024, 0.107, 0.118, -0.004], [-0.008, 0.107, 0.118, -0.004]], { cols: 5, thick: 0.03 })], "glowPale"),
      // At high quality: a seam round the crown, ear pieces and a vent at the chin.
      ...fine([
        ...paint([skirt([[0.052, 0.092, 0.1, -0.004], [0.045, 0.094, 0.102, -0.004]], 12)], "coat"),
        ...paint(both([limb([0.09, 0.0, -0.01], [0.112, 0.0, -0.01], 0.028, 0.022, 7)]), "alloy"),
        ...paint([-0.018, 0, 0.018].map((x) => box([0.007, 0.026, 0.01], [x, -0.058, 0.092])), "alloy"),
      ]),
    ],
    { scale: size },
  ).flatMap((p) => b.onHead([p]));

/** A blocky shoulder plate on each side, paler than the armour under it. */
const pauldrons = (b: Human, x: number, size = 1): Part[] =>
  b.onChest(
    both(
      place(
        [
          ...paint([block([[0.065, 0.055, 0.062], [0.045, 0.082, 0.088], [-0.075, 0.07, 0.084]], 0.35)], "coatLight"),
          ...fine([...paint([block([[-0.002, 0.081, 0.09], [-0.008, 0.0805, 0.0896]], 0.35)], "coatDark"), ...paint([stud([0.03, 0.025, 0.088], 0.012), stud([-0.03, 0.025, 0.088], 0.012)], "alloy")]),
        ],
        { at: [x, 0.325, 0], turn: [0, 0, -8], scale: size },
      ),
    ),
  );

/** The seams of a trooper's breastplate, and a line across his ribs. */
const seams = (b: Human): Part[] =>
  fine(b.onChest(paint([tube([[0, 0.34, 0.066], [0, 0.23, 0.116], [0, 0.11, 0.09]], [0.004, 0.005, 0.004], 3), skirt([[0.205, 0.156, 0.11, 0.005], [0.198, 0.154, 0.109, 0.005]], 10)], "coatDark")));

/** A metal pack on the back, with its lights. */
const backpack = (b: Human): Part[] =>
  b.onChest([
    ...paint([block([[0.375, 0.085, 0.045, -0.15], [0.345, 0.105, 0.062, -0.155], [0.12, 0.1, 0.056, -0.15]], 0.3)], "alloy"),
    ...fine([
      ...paint([block([[0.275, 0.107, 0.064, -0.155], [0.262, 0.107, 0.064, -0.155]], 0.3)], "ironDark"),
      ...paint([box([0.09, 0.028, 0.012], [0, 0.31, -0.216]), box([0.03, 0.03, 0.012], [0.04, 0.2, -0.21])], "glowPale"),
      ...paint([0.17, 0.145].map((y) => box([0.05, 0.01, 0.012], [-0.03, y, -0.208])), "ironDark"),
      ...paint([limb([0.07, 0.36, -0.17], [0.082, 0.5, -0.19], 0.009, 0.006, 4)], "ironDark"),
    ]),
  ]);

const TROOPER = { shoulders: 0.175, bulk: 1 };

/** A trooper of the Collective: plate over a dark suit, a metal belt and long greaves. */
function trooper(pose: HumanPose, build = TROOPER): { body: Human; parts: Part[] } {
  const body = human(pose, build);
  const pelvis = pose.pelvis ?? [0, 0.5, 0];
  return {
    body,
    parts: [
      ...dressed(body, { hips: "undersuit", chest: "coat", sleeve: "coat", hand: "alloy", thigh: "undersuit", shin: "coatLight", foot: "coatLight", neck: "undersuit", skin: null }),
      ...helmet(body),
      ...pauldrons(body, build.shoulders + 0.028),
      ...seams(body),
      ...place(belted([0, 0, 0], "alloy", [0.128 * build.bulk, 0.1 * build.bulk], 0.085), { at: pelvis, turn: [0, pose.hips ?? 0, 0] }),
      // At high quality: knee guards, a cuff at each wrist and pouches on the belt.
      ...fine([
        ...paint(body.knees.map((k) => ball([k[0], k[1] + 0.004, k[2] + 0.02], [0.05, 0.056, 0.05], 0)), "coatLight"),
        ...([0, 1] as const).flatMap((side) => onForearm(body, side, [[0.72, 0.046 * build.bulk], [0.88, 0.044 * build.bulk]], "alloy", 7)),
        ...place(paint(both([box([0.045, 0.06, 0.035], [0.1, 0.07, 0.076])]), "ironDark"), { at: pelvis, turn: [0, pose.hips ?? 0, 0] }),
      ]),
    ],
  };
}

/** Three hooked metal fingers opening from the wrist, along +z. */
const grapple = (at: V3, turn: V3, size: number): Part[] =>
  place(
    [
      ...paint([ball([0, 0, 0], 0.05, 0)], "alloy"),
      ...paint([90, 210, 330].map((a) => place([tube([[0, 0.02, 0.02], [0, 0.085, 0.085], [0, 0.07, 0.16], [0, 0.015, 0.215]], [0.022, 0.024, 0.018, 0.002], 4)], { turn: [0, 0, a - 90] })[0]!), "steel"),
    ],
    { at, turn, scale: size },
  );

// ---------- Nexus Reclaimers ----------

/** A Reclaimer's long rifle, held at the grip and pointing along +z. */
const rifle = (at: V3, turn: V3): Part[] =>
  gear(
    place(
      [
        ...paint([spine([[-0.26, 0.012, 0.022, 0.045], [-0.1, 0.032, 0.024, 0.034], [0.02, 0.036, 0.03, 0.042], [0.24, 0.04, 0.03, 0.038], [0.3, 0.044, 0.02, 0.022]], { sides: 6 })], "alloy"),
        ...paint([limb([0, 0.045, 0.28], [0, 0.045, 0.56], 0.017, 0.015, 6), limb([0, 0.0, 0.0], [0, -0.075, -0.03], 0.02, 0.018, 5)], "ironDark"),
        ...paint([box([0.066, 0.02, 0.15], [0, 0.044, 0.12])], "glowPale"),
        ...fine([
          ...paint([limb([0, 0.045, 0.52], [0, 0.045, 0.585], 0.024, 0.024, 6), box([0.03, 0.07, 0.05], [0, -0.03, 0.12]), limb([0, 0.098, 0.0], [0, 0.098, 0.13], 0.016, 0.016, 6)], "ironDark"),
          ...paint([limb([0, 0.098, 0.13], [0, 0.098, 0.136], 0.012, 0.012, 6)], "glowPale"),
          ...paint([0.02, 0.09].map((z) => box([0.014, 0.03, 0.014], [0, 0.08, z])), "alloy"),
        ]),
      ],
      { at, turn },
    ),
  );

/** A Reclaimer taking aim. */
const reclaimerAiming = () => {
  const { body, parts } = trooper({ hips: -20, twist: -32, look: 28, handR: [-0.1, 0.76, 0.14], handL: [0.04, 0.76, 0.36], footL: [0.08, 0, 0.16], footR: [-0.1, 0, -0.12] });
  return [...parts, ...backpack(body), ...rifle(body.handR, [0, 32, 0])];
};

/** A Reclaimer advancing, rifle low and a salvage claw for a hand. */
const reclaimerAdvancing = () => {
  const { body, parts } = trooper({ lean: 8, twist: 10, handR: [-0.23, 0.56, 0.16], handL: [0.22, 0.66, 0.32], footL: [0.09, 0, 0.2], footR: [-0.09, 0, -0.16] });
  return [...parts, ...backpack(body), ...onForearm(body, 0, [[-0.1, 0.05], [0.25, 0.058], [0.8, 0.05], [0.94, 0.056]], "alloy", 7), ...grapple(body.handL, [-10, 6, 0], 0.95), ...rifle(body.handR, [14, 0, 0])];
};

// ---------- Skyhook Raiders ----------

/** A Raider's jets: a tall tank behind each shoulder, burning. */
const jets = (b: Human): Part[] => [
  ...b.onChest([
    ...paint([block([[0.33, 0.06, 0.035, -0.135], [0.15, 0.06, 0.035, -0.135]], 0.2)], "ironDark"),
    ...both([
      ...paint([lathe([0.13, 0.1, -0.175], [0.13, 0.46, -0.175], [[0, 0.05], [0.08, 0.068], [0.85, 0.068], [0.97, 0.05], [1, 0.02]], 8)], "alloy"),
      ...paint([lathe([0.13, 0.11, -0.175], [0.13, 0.03, -0.175], [[0, 0.036], [1, 0.056]], 8)], "ironDark"),
      ...fine(paint([lathe([0.13, 0.045, -0.175], [0.13, -0.15, -0.185], [[0, 0.044], [0.4, 0.034], [1, 0]], 5)], "glowPale")),
      ...fine([
        ...paint([0.34, 0.17].map((y) => limb([0.13, y, -0.175], [0.13, y + 0.02, -0.175], 0.072, 0.072, 8)), "coatLight"),
        ...paint([lathe([0.155, 0.04, -0.17], [0.165, -0.08, -0.165], [[0, 0.02], [1, 0]], 4), lathe([0.105, 0.04, -0.19], [0.095, -0.09, -0.2], [[0, 0.02], [1, 0]], 4)], "shard"),
      ]),
    ]),
  ]),
];

/** A pistol pointing along +z from the hand. */
const pistol = (at: V3, turn: V3): Part[] =>
  gear(
    place(
      [
        ...paint([block([[0.06, 0.016, 0.1, 0.085], [0.01, 0.02, 0.105, 0.08]], 0.3), limb([0, 0.036, 0.17], [0, 0.036, 0.25], 0.014, 0.014, 6)], "alloy"),
        ...paint([limb([0, 0.02, 0.0], [0, -0.065, -0.02], 0.02, 0.018, 5)], "ironDark"),
        ...fine(paint([box([0.044, 0.014, 0.07], [0, 0.036, 0.09]), box([0.01, 0.014, 0.02], [0, 0.066, 0.16])], "glowPale")),
      ],
      { at, turn },
    ),
  );

/** Tall boots that flare to the sole. */
const flaredBoots = (b: Human, { footL, footR }: HumanPose): Part[] =>
  [footL, footR].flatMap((foot, i) => {
    const knee = b.knees[i]!;
    const [end, down]: [V3, V3] = [[foot[0], foot[1] + 0.045, foot[2]], [foot[0] - knee[0], foot[1] + 0.045 - knee[1], foot[2] - knee[2]]];
    const sole: V3 = [end[0] + down[0] * 0.1, end[1] + down[1] * 0.1, end[2] + down[2] * 0.1];
    return [...paint([lathe(knee, sole, [[0.3, 0.064], [0.5, 0.062], [1, 0.088]], 8)], "coatLight"), ...fine(paint([lathe(knee, sole, [[0.3, 0.069], [0.38, 0.068]], 8), lathe(knee, sole, [[0.94, 0.09], [1.01, 0.092]], 8)], "coat"))];
  });

function raider(pose: HumanPose, aim: V3, stand: V3): Part[] {
  const { body, parts } = trooper(pose);
  return [...parts, ...jets(body), ...flaredBoots(body, pose), ...pistol(body.handR, aim), ...paint(flightStand(stand), "stand")];
}

/** A Skyhook Raider holding station on his jets, legs tucked, pistol out. */
const raiderHovering = () => raider({ twist: -14, look: 10, handR: [-0.2, 0.72, 0.26], handL: [0.26, 0.6, 0.1], footL: [0.1, 0.2, 0.1], footR: [-0.1, 0.27, -0.05] }, [0, 0, 0], [0, 0.43, -0.03]);

/** A Skyhook Raider swooping, pistol levelled. */
const raiderSwooping = () =>
  raider(
    { pelvis: [0, 0.5, -0.05], lean: 50, handR: [-0.14, 0.6, 0.48], handL: [0.26, 0.62, 0], footL: [0.08, 0.35, -0.42], footR: [-0.08, 0.42, -0.38], kneeL: [0, -1, 0], kneeR: [0, -1, 0] },
    [20, 0, 0],
    [0, 0.42, -0.05],
  );

// ---------- Nexus Breachers ----------

/** A shock gauntlet: a great metal fist from the middle of the forearm to past the hand, with a lit cuff. */
function gauntlet(b: Human, side: 0 | 1): Part[] {
  return [
    ...onForearm(b, side, [[0.3, 0.06], [0.42, 0.08], [0.66, 0.08]], "coatLight", 8),
    ...onForearm(b, side, [[0.64, 0.082], [0.74, 0.1], [1.08, 0.104], [1.3, 0.09], [1.36, 0.06]], "alloy", 8),
    ...onForearm(b, side, [[1.3, 0.066], [1.4, 0.062]], "glowPale", 8),
    ...fine([...onForearm(b, side, [[0.86, 0.106], [0.93, 0.108]], "ironDark", 8), ...onForearm(b, side, [[1.12, 0.108], [1.18, 0.106]], "ironDark", 8), ...onForearm(b, side, [[0.5, 0.084], [0.56, 0.084]], "coatDark", 8)]),
  ];
}

const BREACHER = { shoulders: 0.19, bulk: 1.1 };

function breacher(pose: HumanPose): { body: Human; parts: Part[] } {
  const { body, parts } = trooper(pose, BREACHER);
  return {
    body,
    parts: [
      ...parts,
      ...backpack(body),
      ...gauntlet(body, 0),
      ...gauntlet(body, 1),
      // The light at the breast that powers them.
      ...body.onChest([...paint([ball([0, 0.27, 0.112], [0.036, 0.036, 0.016], 0)], "glowPale"), ...fine([...place(paint([ring(0.036, 0.009, 9)], "alloy"), { at: [0, 0.27, 0.118] }), ...paint(both([tube([[0.1, 0.36, -0.14], [0.16, 0.42, -0.06], [0.2, 0.36, 0.06]], [0.013, 0.013, 0.013], 5)]), "ironDark")])]),
    ],
  };
}

/** A Breacher closing in, fists up. */
const breacherClosing = () =>
  breacher({ pelvis: [0, 0.47, 0], lean: 12, twist: -18, look: 14, handL: [0.12, 0.84, 0.32], handR: [-0.15, 0.78, 0.22], elbowL: [1, -1, 0], elbowR: [-1, -1, 0], footL: [0.1, 0, 0.2], footR: [-0.11, 0, -0.16] }).parts;

/** A Breacher standing ready, one gauntlet raised and charged. */
const breacherCharged = () => {
  const { body, parts } = breacher({ handR: [-0.32, 1.0, 0.08], elbowR: [-1, -0.4, -0.3], handL: [0.24, 0.56, 0.1], footL: [0.11, 0, 0.04], footR: [-0.11, 0, -0.03] });
  // The charge: sparks leaping from the raised fist.
  const spark = (points: V3[]) => tube(points, [0.013, 0.011, 0.001], 3);
  return [
    ...parts,
    ...gear(
      place(paint([spark([[0.02, 0.09, 0], [0.05, 0.16, 0.01], [0.02, 0.27, 0]]), spark([[0.08, 0.05, 0], [0.13, 0.08, 0.03], [0.2, 0.17, 0.01]]), spark([[-0.08, 0.05, 0], [-0.11, 0.11, 0.03], [-0.2, 0.15, 0]]), spark([[0, 0.05, 0.08], [0.03, 0.1, 0.12], [0, 0.15, 0.2]])], "glowPale"), { at: body.handR }),
    ),
  ];
};

// ---------- Machines with a crest: Hollowsteel Hunters and Proxima ----------

/** A crest that sweeps up and back from the helmet, like a blade. */
const crest = (b: Human, size: number): Part[] =>
  b.onHead(place(paint([tube([[0, 0.05, 0.02], [0, 0.13, -0.05], [0, 0.165, -0.14], [0, 0.15, -0.24], [0, 0.17, -0.31]], [0.05, 0.05, 0.038, 0.02, 0.001], 6)], "coatLight"), { scale: [0.55 * size, size, size] }));

/** Rings at a machine's elbows and knees. */
const jointsOf = (b: Human, p: Paint, r: number): Part[] => paint([...b.elbows, ...b.knees].map((at) => ball(at, r, 0)), p);

/** A Hollowsteel Hunter's forearm blade, from the elbow side of the wrist along +z. */
const forearmBlade = (at: V3, turn: V3): Part[] =>
  gear(
    place(
      [
        ...paint([cut([[-0.16, 0.045], [0.02, 0.07], [0.3, 0.055], [0.58, 0.0], [0.24, -0.03], [-0.02, -0.035], [-0.16, -0.025]], 0.03)], "steel"),
        ...paint([box([0.05, 0.06, 0.07], [0, 0.015, -0.1])], "coatLight"),
        ...fine(paint([cut([[-0.02, 0.03], [0.26, 0.026], [0.42, 0.012], [0.22, 0.002], [-0.02, 0.0]], 0.036)], "glowPale")),
      ],
      { at, turn },
    ),
  );

/**
 * A Hollowsteel Hunter: a lean frame of metal limbs round a narrow chest with a lit core, and a
 * blade for each forearm. `raise` lifts the leading blade and `crouch` drops it into a stalk.
 */
function hunter(raise: number, crouch: number): Part[] {
  const body = human(
    { pelvis: [0, 0.46 - crouch, 0], lean: 14 + crouch * 120, twist: -18, look: 14, handL: [0.1, 0.7 - crouch + raise, 0.32], elbowL: [1, -0.6, -0.2], handR: [-0.26, 0.54 - crouch * 0.5, 0.12 + crouch * 2], elbowR: [-1, -0.2, -1], footL: [0.1, 0, 0.24], footR: [-0.11, 0, -0.22] },
    { shoulders: 0.165, bulk: 0.6 },
  );
  return [
    ...dressed(body, { hips: "alloy", chest: "undersuit", sleeve: "alloy", hand: "alloy", thigh: "alloy", shin: "alloy", foot: "coat", neck: "alloy", skin: null }),
    ...helmet(body, 1.02),
    ...crest(body, 0.9),
    ...pauldrons(body, 0.185, 0.88),
    ...jointsOf(body, "alloy", 0.046),
    ...body.onChest([
      // A tapering breastplate, and the core in its dark socket.
      ...paint([spine([[0, 0.02, 0.05, 0.05], [0, 0.1, 0.078, 0.066], [0.004, 0.24, 0.138, 0.094], [0, 0.32, 0.125, 0.075], [0, 0.345, 0.07, 0.055]], { sides: 8 })], "coat"),
      ...paint([box([0.09, 0.1, 0.03], [0, 0.24, 0.094])], "black"),
      ...paint([ball([0, 0.24, 0.11], [0.03, 0.03, 0.016], 0)], "glowPale"),
      ...fine([
        ...place(paint([ring(0.034, 0.007, 9)], "alloy"), { at: [0, 0.24, 0.112] }),
        ...paint([skirt([[0.146, 0.1, 0.078, 0.002], [0.14, 0.098, 0.077, 0.002]], 8)], "coatDark"),
        // Its backbone, joint by joint.
        ...paint([0.06, 0.12, 0.18, 0.24, 0.3].map((y, i) => box([0.044, 0.034, 0.04], [0, y, -0.062 - Math.sin((i / 4) * Math.PI) * 0.028])), "alloy"),
        ...paint(both([limb([0.03, 0.05, 0.01], [0.05, -0.04, 0.02], 0.01, 0.01, 4)]), "ironDark"),
      ]),
    ]),
    ...fine([
      ...paint([...body.knees, ...body.elbows].flatMap((k) => [limb([k[0] - 0.05, k[1], k[2]], [k[0] + 0.05, k[1], k[2]], 0.016, 0.016, 6)]), "ironDark"),
    ]),
    ...forearmBlade(body.handL, [-18 - raise * 110, -8, 0]),
    ...forearmBlade(body.handR, [12 - crouch * 120, 10, 0]),
  ];
}

/** Proxima, the Shard Duelist: a slim machine in a full lunge, a long blade leading and a cape of shards behind. */
const proxima = (): Part[] => {
  const pose: HumanPose = { pelvis: [0, 0.38, 0.05], hips: -35, lean: 8, twist: -50, look: 45, handL: [0.05, 0.7, 0.52], handR: [-0.1, 0.8, -0.38], elbowR: [-0.5, -1, 0], footL: [0.03, 0, 0.42], footR: [-0.04, 0, -0.32], kneeL: [0, 0.3, 1] };
  const body = human(pose, { shoulders: 0.16, bulk: 0.8 });
  // A shard: a flat, faceted sliver from `root` to `tip`.
  const shard = (root: V3, tip: V3, wide: number): Part => lathe(root, tip, [[0, wide * 0.4], [0.35, wide], [1, 0]], 4);
  return [
    ...dressed(body, { hips: "alloy", chest: "coat", sleeve: "alloy", hand: "alloy", thigh: "alloy", shin: "coat", foot: "coat", neck: "alloy", skin: null }),
    ...helmet(body, 1.1),
    ...crest(body, 1.1),
    ...pauldrons(body, 0.175, 0.95),
    ...jointsOf(body, "alloy", 0.05),
    ...place(paint([block([[0.12, 0.112, 0.086], [0.05, 0.128, 0.1], [0.02, 0.1, 0.08]], 0.4)], "alloy"), { at: pose.pelvis!, turn: [0, -35, 0] }),
    ...body.onChest([
      ...place(paint([spine([[0, 0.08, 0.072, 0.066], [0.006, 0.22, 0.14, 0.098], [0.004, 0.31, 0.135, 0.084], [0, 0.35, 0.07, 0.055]], { sides: 8 })], "coat"), { at: [0, 0, 0.004] }),
      ...paint([shard([0.1, 0.33, -0.07], [0.3, 0.32, -0.42], 0.045), shard([0.04, 0.32, -0.08], [0.16, 0.12, -0.52], 0.055), shard([-0.04, 0.32, -0.08], [-0.06, 0.2, -0.54], 0.055), shard([-0.1, 0.33, -0.07], [-0.2, 0.0, -0.4], 0.045), shard([0, 0.28, -0.08], [0.05, -0.08, -0.38], 0.05)], "shard"),
      ...fine([
        ...paint([shard([0.07, 0.36, -0.06], [0.22, 0.46, -0.36], 0.026), shard([-0.07, 0.36, -0.06], [-0.17, 0.34, -0.46], 0.026), shard([-0.06, 0.24, -0.08], [-0.13, -0.1, -0.3], 0.03)], "shard"),
        ...paint([tube([[0, 0.34, 0.068], [0, 0.22, 0.108], [0, 0.1, 0.076]], [0.004, 0.005, 0.004], 3), skirt([[0.2, 0.133, 0.1, 0.01], [0.193, 0.131, 0.099, 0.01]], 8)], "coatDark"),
        ...paint([ball([0, 0.27, 0.104], [0.022, 0.03, 0.012], 0)], "glowPale"),
      ]),
    ]),
    // Three hooked fingers on the trailing hand.
    ...grapple(body.handR, [-62, -160, 0], 0.72),
    ...gear(
      place(
        [
          ...paint([lathe([0, 0.02, 0], [0, 0.065, 0], [[0, 0.03], [0.4, 0.06], [1, 0.034]], 7)], "alloy"),
          ...place(paint([lathe([0, 0.06, 0], [0, 0.78, 0], [[0, 0.032], [0.08, 0.04], [0.7, 0.03], [1, 0]], 4)], "steel"), { scale: [0.42, 1, 1] }),
          ...fine(place(paint([lathe([0, 0.08, 0], [0, 0.72, 0], [[0, 0.018], [0.7, 0.014], [1, 0]], 4)], "glowPale"), { scale: [1, 1, 0.8] })),
        ],
        { at: body.handL, turn: [84, 0, 0] },
      ),
    ),
    ...fine([
      ...paint([...body.knees].map((k) => ball([k[0], k[1] + 0.006, k[2] + 0.016], [0.056, 0.062, 0.056], 0)), "coatLight"),
      ...([0, 1] as const).flatMap((side) => onForearm(body, side, [[0.3, 0.048], [0.7, 0.044]], "coatLight", 7)),
    ]),
  ];
};

// ---------- Sentinel K-7 ----------

/** Sentinel K-7: a heavy guardian machine with a deflector on one arm and a cannon for the other. */
const sentinelK7 = (): Part[] => {
  const pelvis: V3 = [0, 0.48, 0];
  const pose: HumanPose = { pelvis, twist: -10, handL: [0.3, 0.7, 0.3], handR: [-0.32, 0.7, 0.1], elbowR: [-1, -0.6, -0.6], footL: [0.17, 0, 0.1], footR: [-0.17, 0, -0.06] };
  const body = human(pose, { shoulders: 0.27, bulk: 1.35 });
  const shoulder = place(
    [
      ...paint([block([[0.075, 0.095, 0.115], [0.055, 0.115, 0.135], [-0.005, 0.112, 0.133]], 0.25), block([[-0.012, 0.102, 0.124], [-0.1, 0.082, 0.112]], 0.25)], "coatLight"),
      ...fine(paint([[-0.07, 0.03], [0.07, 0.03]].map(([x, y]) => stud([x!, y!, 0.136], 0.018)), "alloy")),
    ],
    { at: [0.3, 0.33, 0], turn: [0, 0, -5] },
  );
  // A boxy boot: its shin guard and its great foot.
  const boot = (foot: V3, knee: V3) => [
    ...paint([lathe(knee, [foot[0], 0.07, foot[2]], [[0.05, 0.075], [0.3, 0.096], [1, 0.092]], 8), ...place([block([[0.1, 0.07, 0.085, 0], [0.05, 0.088, 0.14, 0.035], [0, 0.095, 0.155, 0.04]], 0.3)], { at: foot })], "coat"),
    ...fine([...paint([lathe(knee, [foot[0], 0.07, foot[2]], [[0.86, 0.1], [0.96, 0.1]], 8)], "alloy"), ...place(paint([block([[0.042, 0.092, 0.05, 0.142], [0, 0.099, 0.054, 0.145]], 0.3)], "alloy"), { at: foot })]),
  ];
  const [x, y, z] = body.handL;
  const hex = (r: number, thick: number, p: Paint) => paint([place([limb([0, 0, -thick], [0, 0, thick], r, r, 6)], { turn: [0, 0, 30] })[0]!], p);
  return [
    ...dressed(body, { sleeve: "coat", chest: "coat", forearm: "alloy", hand: "alloy", thigh: "alloy", foot: "coat", neck: "alloy", skin: null }),
    ...place(paint([block([[0.1, 0.17, 0.12], [-0.02, 0.16, 0.12], [-0.08, 0.11, 0.09]], 0.3)], "alloy"), { at: pelvis }),
    ...boot(pose.footL, body.knees[0]),
    ...boot(pose.footR, body.knees[1]),
    ...body.onChest([
      ...paint([block([[0.4, 0.15, 0.1], [0.37, 0.215, 0.15, 0.005], [0.24, 0.225, 0.168, 0.01], [0.09, 0.18, 0.135]], 0.25)], "coat"),
      ...both(shoulder),
      // The light in its chest, in a metal ring.
      ...place([...paint([ball([0, 0, 0], [0.058, 0.058, 0.026], 1)], "glowPale"), ...paint([ring(0.066, 0.016, 12)], "alloy")], { at: [0, 0.27, 0.172] }),
      ...paint([block([[0.37, 0.13, 0.05, -0.19], [0.34, 0.15, 0.07, -0.2], [0.14, 0.14, 0.065, -0.195]], 0.3)], "alloy"),
      ...fine([
        ...paint([block([[0.165, 0.206, 0.155, 0.006], [0.155, 0.203, 0.1535, 0.006]], 0.25), ...both([box([0.007, 0.13, 0.01], [0.11, 0.29, 0.17])])], "coatDark"),
        ...paint([stud([0.17, 0.125, 0.145], 0.018), stud([-0.17, 0.125, 0.145], 0.018)], "alloy"),
        ...paint([-0.08, -0.03, 0.03, 0.08].map((dx) => box([0.022, 0.15, 0.012], [dx, 0.24, -0.268])), "ironDark"),
        ...paint([box([0.16, 0.018, 0.014], [0, 0.335, -0.266])], "glowPale"),
      ]),
    ]),
    // A head like an upturned bucket, with a wide slot.
    ...body.onHead([
      ...paint([block([[0.115, 0.092, 0.09], [0.095, 0.104, 0.105], [-0.06, 0.122, 0.122], [-0.085, 0.112, 0.112]], 0.25)], "coatDark"),
      ...paint([box([0.176, 0.062, 0.03], [0, 0.022, 0.108])], "black"),
      ...paint([box([0.15, 0.036, 0.03], [0, 0.022, 0.114])], "glowPale"),
      ...paint([limb([0.07, 0.1, -0.05], [0.098, 0.225, -0.07], 0.011, 0.008, 5), ball([0.1, 0.235, -0.072], 0.02, 0)], "alloy"),
      ...fine([...paint([block([[-0.05, 0.124, 0.124], [-0.066, 0.1245, 0.1245]], 0.25)], "alloy"), ...paint(both([limb([0.11, 0, 0], [0.138, 0, 0], 0.034, 0.028, 8)]), "alloy")]),
    ]),
    // The cannon is its right forearm.
    ...place(
      [
        ...paint([lathe([0, 0, -0.14], [0, 0, 0.27], [[0, 0.08], [0.1, 0.105], [0.62, 0.1], [0.64, 0.088], [0.98, 0.088], [1, 0.1]], 10)], "alloy"),
        ...paint([limb([0, 0, 0.27], [0, 0, 0.315], 0.1, 0.092, 10)], "steel"),
        ...paint([limb([0, 0, 0.3], [0, 0, 0.32], 0.066, 0.066, 10)], "glowPale"),
        ...fine(paint([0.0, 0.17].map((d) => limb([0, 0, d], [0, 0, d + 0.022], 0.107 - d * 0.08, 0.107 - d * 0.08, 10)), "coat")),
      ],
      { at: body.handR },
    ),
    // The deflector: a hexagon of light in a metal frame, gripped at its middle by the left hand.
    ...gear(
      place([...paint([lathe([0, 0, -0.075], [0, 0, 0], [[0, 0.062], [0.5, 0.07], [1, 0.1]], 8)], "alloy"), ...hex(0.25, 0.012, "steel"), ...hex(0.215, 0.02, "glowPale"), ...fine(hex(0.14, 0.026, "shard")), ...fine(paint(turns(6).map((a) => stud([Math.sin(a) * 0.232, Math.cos(a) * 0.232, 0.014], 0.022)), "alloy"))], {
        at: [x + 0.03, y, z + 0.075],
        turn: [0, 20, 0],
      }),
    ),
  ];
};

// ---------- Siege Walker Atlas ----------

/**
 * One of Atlas's legs, bent like a spider's: up from the hull to a high knee, then down and out to a
 * clawed foot. It is written pointing forwards, and turned to its side of the hull by `turn`.
 * `reach` is how far out the foot stands.
 */
function spiderLeg(turn: number, reach: number): Part[] {
  const hip: V3 = [0, 1.66, 0.45];
  const knee: V3 = [0, 2.12, reach - 0.4];
  const ankle: V3 = [0, 0.26, reach];
  return place(
    [
      ...paint([limb(hip, knee, 0.25, 0.17, 6), limb([-0.24, knee[1], knee[2]], [0.24, knee[1], knee[2]], 0.24, 0.24, 9)], "alloy"),
      // The shin: broad armour under the knee, tapering to the ankle.
      ...paint([lathe(knee, ankle, [[0.06, 0.18], [0.2, 0.27], [0.42, 0.25], [1, 0.12]], 6)], "coat"),
      // The foot: a hub with two claws ahead and two behind.
      ...paint([lathe([0, 0, reach], [0, 0.34, reach], [[0, 0.24], [0.4, 0.23], [1, 0.12]], 7)], "alloy"),
      ...[-35, 35, -130, 130].flatMap((a) =>
        place(paint([plate([[0.1, 0], [0.5, 0], [0.47, 0.07], [0.27, 0.22], [0.1, 0.22]], 0.17)], "ironDark"), { at: [0, 0, reach], turn: [0, a, 0] }),
      ),
      ...fine([
        ...paint([limb([0, 1.5, 0.45], [0, 1.74, reach - 0.36], 0.05, 0.05, 4)], "steel"),
        ...paint([lathe(knee, ankle, [[0.25, 0.278], [0.31, 0.272]], 6)], "coatLight"),
        ...paint([limb([-0.3, knee[1], knee[2]], [0.3, knee[1], knee[2]], 0.12, 0.12, 6)], "ironDark"),
      ]),
    ],
    { turn: [0, turn, 0] },
  );
}

/** Siege Walker Atlas: a four-legged gun platform, a foot on each hex of its base, its cannon tilted skyward, a triple gun on each flank. */
const siegeWalkerAtlas = (): Part[] => {
  // A triple gun on its flank.
  const pod = [
    ...paint([place([block([[0.24, 0.16, 0.48], [0.17, 0.2, 0.56], [-0.17, 0.2, 0.56], [-0.24, 0.16, 0.48]], 0.3)], { at: [1.14, 2.08, 0.12] })[0]!], "alloy"),
    ...paint([2.23, 2.08, 1.93].map((y) => lathe([1.16, y, 0.6], [1.16, y, 1.2], [[0, 0.062], [0.7, 0.05], [1, 0.072]], 6)), "ironDark"),
    ...fine([...paint([place([block([[0.05, 0.206, 0.566], [-0.05, 0.206, 0.566]], 0.3)], { at: [1.14, 2.08, 0.12] })[0]!], "coatLight")]),
  ];
  const muzzle: [V3, V3] = [[0, 2.62, -0.34], [0, 3.3, 0.16]];
  const hull = [
    // The hull: widest across the middle, under a paler roof.
    ...paint([block([[2.56, 0.74, 0.78], [2.4, 0.86, 0.94], [1.92, 0.98, 1.12], [1.42, 0.7, 0.8], [1.34, 0.56, 0.64]], 0.35)], "coat"),
    ...paint([block([[2.72, 0.6, 0.62], [2.55, 0.8, 0.84], [2.51, 0.8, 0.84]], 0.35)], "coatLight"),
    // The window across its brow.
    ...place([...paint([block([[0.17, 0.56, 0.04], [-0.17, 0.51, 0.04]], 0.3)], "black"), ...paint([-0.31, 0, 0.31].map((x) => box([0.28, 0.17, 0.05], [x, 0.005, 0.025])), "glowPale")], { at: [0, 2.18, 1.04], turn: [-20, 0, 0] }),
    ...both(place(pod, { at: [-0.08, 0.18, 0] })),
    // The great cannon in its turning ring.
    ...paint([lathe([0, 2.68, -0.24], [0, 2.86, -0.24], [[0, 0.5], [0.6, 0.48], [1, 0.36]], 10)], "alloy"),
    ...paint([lathe(...muzzle, [[0, 0.24], [0.5, 0.25], [0.8, 0.24]], 10)], "alloy"),
    ...paint([lathe(...muzzle, [[0.74, 0.29], [0.96, 0.33], [1, 0.3]], 10)], "coatLight"),
    ...paint([lathe(...muzzle, [[0.9, 0.23], [1.012, 0.23]], 10)], "black"),
    // Exhausts, one of them smoking.
    ...paint(both([lathe([0.44, 2.45, -0.72], [0.5, 3.0, -0.86], [[0, 0.1], [0.85, 0.09], [1, 0.12]], 7)]), "ironDark"),
    ...fine(paint([ball([0.52, 3.12, -0.9], [0.18, 0.14, 0.17], 0), ball([0.64, 3.22, -0.96], 0.11, 0), ball([0.4, 3.22, -0.98], 0.1, 0)], "white")),
    // At high quality: panel seams, rivets, a hatch, lamps, warning stripes and an aerial.
    ...fine([
      ...paint([block([[1.945, 0.982, 1.122], [1.915, 0.982, 1.122]], 0.35), ...both([tube([[0.32, 1.92, 1.125], [0.24, 1.44, 0.82]], [0.012, 0.012], 3), tube([[0.99, 1.9, 0.5], [0.71, 1.42, 0.38]], [0.012, 0.012], 3)])], "coatDark"),
      ...paint([-0.5, 0.5].map((x) => stud([x, 1.98, 1.11], 0.05)), "alloy"),
      ...paint([limb([-0.52, 2.64, 0.36], [-0.52, 2.7, 0.36], 0.17, 0.15, 9)], "coat"),
      ...paint(both([ball([0.6, 2.62, 0.72], [0.08, 0.07, 0.06], 0)]), "glowPale"),
      ...paint([limb([-0.62, 2.62, -0.5], [-0.68, 3.28, -0.6], 0.018, 0.008, 4)], "ironDark"),
      ...paint([lathe(...muzzle, [[0.46, 0.258], [0.54, 0.258]], 10)], "ironDark"),
      ...paint([-0.36, 0, 0.36].map((x) => box([0.24, 0.26, 0.04], [x, 2.16, -1.03])), "ironDark"),
    ]),
  ];
  return [
    ...spiderLeg(0, 2.12),
    ...spiderLeg(180, 2.12),
    ...both(spiderLeg(90, 1.6)),
    // Its badge, on the armour of the front shin.
    ...place(paint([cut([[-0.13, 0.18], [0.13, 0.18], [0.13, -0.06], [0, -0.2], [-0.13, -0.06]], 0.05, "front")], "shard"), { at: [0, 1.3, 2.155], turn: [-12, 0, 0] }),
    // The turning ring the legs meet under.
    ...paint([lathe([0, 1.46, 0], [0, 1.74, 0], [[0, 0.36], [0.3, 0.52], [1, 0.56]], 10)], "alloy"),
    ...place(hull, { at: [0, 0.3, 0] }),
  ];
};

// ---------- Swarmling Drones ----------

/** A Swarmling Drone: a round machine with one eye, slung under two rotors, on a flight stand. `bank` tips it into a turn and `lift` raises it. */
function drone(bank: number, lift: number): Part[] {
  const rotor = (spin: number) => [
    ...paint([limb([0.13, 0.14, 0], [0.35, 0.27, 0], 0.032, 0.026, 6), lathe([0.35, 0.22, 0], [0.35, 0.33, 0], [[0, 0.03], [0.3, 0.044], [0.8, 0.044], [1, 0.02]], 7)], "alloy"),
    ...place(paint([cut([[-0.24, 0], [-0.13, 0.04], [0, 0.026], [0.13, 0.04], [0.24, 0], [0.13, -0.04], [0, -0.026], [-0.13, -0.04]], 0.014, "top")], "shard"), { at: [0.35, 0.315, 0], turn: [0, spin, 0] }),
    ...fine(paint([place([ring(0.235, 0.006, 16)], { at: [0.35, 0.312, 0], turn: [90, 0, 0] })[0]!], "alloy")),
  ];
  const claw = (at: V3, knee: V3, tip: V3) => paint([tube([at, knee, tip], [0.026, 0.024, 0.02], 5), ball(knee, 0.03, 0), lathe(tip, [tip[0] * 0.72, tip[1] - 0.075, tip[2] * 0.8], [[0, 0.022], [1, 0]], 4)], "alloy");
  const front: V3[] = [[0.1, -0.16, 0.08], [0.2, -0.27, 0.15], [0.19, -0.36, 0.17]];
  const machine = [
    ...paint([ball([0, 0, 0], [0.225, 0.215, 0.225], 1)], "coat"),
    ...paint([skirt([[0.222, 0.02, 0.02], [0.19, 0.11, 0.11], [0.12, 0.196, 0.196], [0.085, 0.216, 0.216]], 12)], "coatLight"),
    ...paint([skirt([[0.085, 0.219, 0.219], [0.05, 0.226, 0.226]], 12)], "coatDark"),
    // Its one eye, in a metal ring.
    ...place([...paint([lathe([0, 0, 0.16], [0, 0, 0.245], [[0, 0.1], [0.8, 0.098], [1, 0.08]], 10)], "alloy"), ...paint([ball([0, 0, 0.24], [0.066, 0.066, 0.034], 1)], "glowPale")], { at: [0, -0.02, 0], turn: [4, 0, 0] }),
    ...rotor(24),
    ...mirror(rotor(-10)),
    ...paint([limb([0.02, 0.2, -0.05], [0.035, 0.34, -0.07], 0.01, 0.008, 4), ball([0.036, 0.35, -0.071], 0.022, 0)], "alloy"),
    ...both(claw(front[0]!, front[1]!, front[2]!)),
    ...claw([0, -0.16, -0.1], [0, -0.26, -0.19], [0, -0.35, -0.19]),
    ...fine([
      ...paint([skirt([[-0.085, 0.206, 0.206], [-0.095, 0.203, 0.203]], 12)], "coatDark"),
      ...paint(turns(6).map((a) => stud([Math.sin(a + 0.52) * 0.21, 0.103, Math.cos(a + 0.52) * 0.21], 0.016)), "alloy"),
      ...paint([box([0.12, 0.018, 0.02], [0, 0.02, -0.222]), box([0.12, 0.018, 0.02], [0, -0.02, -0.22])], "glowPale"),
    ]),
  ];
  const height = 0.5 + lift;
  return [...paint(flightStand([0, height, 0]), "stand"), ...place(machine, { at: [0, height, 0], turn: [bank * 0.5, bank, bank] })];
}

// ---------- The units ----------

const UNITS = byLook({
  "siege-walker-atlas": looks([siegeWalkerAtlas()], hero(10)),
  "nexus-reclaimers": looks([reclaimerAiming(), reclaimerAdvancing()], band(5)),
  "sentinel-k7": looks([sentinelK7()], hero(7)),
  "swarmling-drones": looks([drone(0, 0.04), drone(18, 0), drone(-14, -0.06)], band(3)),
  "skyhook-raiders": looks([raiderHovering(), raiderSwooping()], band(5)),
  proxima: looks([proxima()], hero(5)),
  "nexus-breachers": looks([breacherClosing(), breacherCharged()], band(5)),
  "hollowsteel-hunters": looks([hunter(0.2, 0), hunter(0, 0.08)], band(5)),
});

/** The classic models. */
export const NEXUS: Record<string, UnitModel> = UNITS.classic;

/** The detailed, painted models. */
export const NEXUS_DETAILED: Record<string, UnitModel> = UNITS.detailed;
