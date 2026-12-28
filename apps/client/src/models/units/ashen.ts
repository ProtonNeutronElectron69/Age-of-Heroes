import { ball, block, both, box, gear, lathe, limb, place, skirt, spine, tube, wrap } from "../build";
import {
  band,
  bellSleeve,
  belted,
  between,
  blade,
  bootTops,
  byLook,
  chestStrap,
  cut,
  dressed,
  features,
  fine,
  fletched,
  greaves,
  hero,
  hoodUp,
  longEars,
  looks,
  onForearm,
  paint,
  quiver,
  ragged,
  strideOf,
  strungBow,
  stud,
  turns,
} from "../dress";
import { human, type Human, type HumanPose } from "../human";
import type { Paint } from "../paint";
import { DRAWN, loosing } from "../poses";
import type { Part, UnitModel, V3 } from "../types";

/**
 * The Ashen Host's figures, made to match its redrawn cards: bleached bones in dark purple rags,
 * green orcs in leather, grey ghouls, and cold green fire. Each builder makes the painted figure;
 * the classic model is the same shape without its paint or fine detail.
 */

// ---------- Shared kit ----------

/** A skull, round the middle of a head: deep sockets, cheekbones and a row of teeth. `eyes` lights the sockets. */
const SKULL = (eyes = false): Part[] => [
  ...paint(
    [
      spine([[0.022, -0.052, 0.04, 0.052], [0.014, -0.02, 0.07, 0.072], [0, 0.024, 0.081, 0.088], [-0.006, 0.068, 0.066, 0.074], [-0.01, 0.1, 0.022, 0.028]], { sides: 10 }),
      spine([[0.036, -0.106, 0.03, 0.026], [0.032, -0.078, 0.046, 0.044], [0.024, -0.048, 0.046, 0.046]], { sides: 8 }),
    ],
    "bone",
  ),
  ...paint([...both([ball([0.034, 0.006, 0.072], [0.024, 0.025, 0.018], 0)]), cut([[-0.012, -0.036], [0.012, -0.036], [0, -0.008]], 0.012, "front", 0.086)], "black"),
  ...(eyes ? paint(both([ball([0.034, 0.006, 0.084], [0.013, 0.014, 0.01], 0)]), "glowGreen") : []),
  ...fine(paint([...[-0.022, -0.0075, 0.0075, 0.022].map((x) => box([0.004, 0.034, 0.008], [x, -0.072, 0.077 - Math.abs(x) * 0.25])), box([0.056, 0.004, 0.008], [0, -0.071, 0.076])], "black")),
];

const SKELETON = { shoulders: 0.15, bulk: 0.62 };

/** A skeleton of the Host, in the tatters of a purple tunic that hangs open over its ribs. */
function skeleton(pose: HumanPose): { body: Human; parts: Part[] } {
  const body = human(pose, SKELETON);
  const pelvis = pose.pelvis ?? [0, 0.5, 0];
  return {
    body,
    parts: [
      ...dressed(body, { hips: "bone", chest: "black", sleeve: "bone", hand: "bone", thigh: "bone", shin: "bone", foot: "bone", neck: "bone", skin: null }),
      ...body.onHead(SKULL()),
      ...body.onChest([
        // Ribs and a breastbone, and the tunic round them.
        ...paint([...[0.29, 0.25, 0.21, 0.17].map((y, i) => wrap(-78, 78, [[y + 0.011, 0.118 - i * 0.006, 0.09 - i * 0.004, 0.004], [y - 0.011, 0.12 - i * 0.006, 0.092 - i * 0.004, 0.004]], { cols: 5, thick: 0.02 })), limb([0, 0.31, 0.086], [0, 0.16, 0.08], 0.014, 0.012, 4)], "bone"),
        ...paint(
          [
            ragged(42, 318, [[0.36, 0.07, 0.056], [0.33, 0.135, 0.084], [0.24, 0.142, 0.1], [0.1, 0.108, 0.086]], 6, 0, 0.014),
            wrap(-44, 44, [[0.362, 0.072, 0.06], [0.325, 0.128, 0.094]], { cols: 4 }),
          ],
          "coatDark",
        ),
      ]),
      ...place(
        [
          ...paint([ragged(0, 360, [[0.13, 0.108, 0.086], [0.02, 0.118, 0.098], [-0.1, 0.142, 0.122, 0, 0.004]], 8, 0.065)], "coatDark"),
          ...fine(paint([skirt([[0.105, 0.115, 0.092], [0.08, 0.116, 0.093]], 12), ...[0.8, 2.6, 4.4].map((a) => limb([Math.sin(a) * 0.12, 0.09, Math.cos(a) * 0.096], [Math.sin(a) * 0.14, -0.02, Math.cos(a) * 0.118], 0.01, 0.007, 4))], "hide")),
        ],
        { at: pelvis, turn: [0, pose.hips ?? 0, 0] },
      ),
      // At high quality: knuckles down its backbone, collar bones, and knobs at the joints.
      ...fine([
        ...body.onChest(paint([...both([limb([0.02, 0.35, 0.055], [0.12, 0.335, 0.03], 0.012, 0.011, 4)])], "bone")),
        ...paint([...body.knees.flatMap((k) => [ball([k[0], k[1] + 0.012, k[2] + 0.026], 0.026, 0)]), ...body.elbows.map((e) => ball([e[0], e[1], e[2]], 0.033, 0))], "bone"),
      ]),
    ],
  };
}

/** An orc's face round the middle of its head: a heavy jaw with tusks, a flat nose, small eyes and long ears. */
const orcFace = (b: Human): Part[] => [
  ...features(b, "hair", "orc"),
  ...longEars(b, "orc", 1.1),
  ...b.onHead([
    ...paint([spine([[0.034, -0.108, 0.036, 0.034], [0.034, -0.08, 0.068, 0.056], [0.022, -0.044, 0.07, 0.062]], { sides: 8 }), lathe([-0.05, 0.036, 0.074], [0.05, 0.036, 0.074], [[0, 0.01], [0.5, 0.017], [1, 0.01]], 5)], "orc"),
    ...gear(paint(both([tube([[0.036, -0.07, 0.082], [0.042, -0.035, 0.102], [0.04, 0.0, 0.1]], [0.015, 0.012, 0.001], 5)]), "bone")),
    ...paint([box([0.056, 0.012, 0.012], [0, -0.058, 0.09])], "black"),
  ]),
];

/** The lines of a bare, heavy chest. */
const muscles = (b: Human, k: number, p: Paint): Part[] =>
  fine(b.onChest(paint([tube([[0, 0.31, 0.092 * k], [0, 0.22, 0.111 * k], [0, 0.1, 0.086 * k]], [0.004, 0.006, 0.004], 3), ...both([tube([[0.012, 0.215, 0.11 * k], [0.07, 0.205, 0.103 * k], [0.13, 0.235, 0.075 * k]], [0.006, 0.006, 0.002], 3), tube([[0.01, 0.155, 0.1 * k], [0.06, 0.15, 0.09 * k]], [0.005, 0.003], 3)])], p)));

/** A ball of cold green fire with sparks round it. */
const graveLight = (at: V3, r: number): Part[] =>
  gear([
    ...paint([ball(at, r, 1)], "glowGreen"),
    ...paint(([[-1.5, 1.2, 0.2], [1.5, 1.3, -0.1], [1.7, -0.3, 0.4]] as const).map(([x, y, z]) => ball([at[0] + x * r, at[1] + y * r, at[2] + z * r], r * 0.26, 0)), "glowGreen"),
    ...fine(paint([tube([[at[0], at[1] + r * 0.7, at[2]], [at[0] + r * 0.3, at[1] + r * 1.5, at[2]], [at[0] - r * 0.1, at[1] + r * 2.4, at[2]]], [r * 0.6, r * 0.34, 0.001], 5), ball([at[0] - r * 1.5, at[1] - r * 0.5, at[2] + r * 0.6], r * 0.18, 0)], "glowGreen")),
  ]);

// ---------- Barrow Legion ----------

/** A long spear with a leaf-shaped head, from its butt to its point. */
function pike(butt: V3, tip: V3): Part[] {
  const neck = between(tip, butt, 0.12);
  return gear([
    ...paint([limb(butt, neck, 0.015, 0.014, 6)], "timber"),
    ...paint([lathe(neck, tip, [[-0.1, 0.018], [0.1, 0.022], [0.3, 0.042], [1, 0]], 4)], "steel"),
    ...fine(paint([limb(between(tip, butt, 0.15), between(tip, butt, 0.13), 0.021, 0.021, 6), limb(between(tip, butt, 0.45), between(tip, butt, 0.54), 0.02, 0.02, 6)], "leather")),
  ]);
}

/** A battered wooden shield with an iron boss, facing +z. */
const oldShield = (at: V3, turn: V3): Part[] =>
  gear(
    place(
      [
        ...paint([cut([[-0.16, 0.2], [0, 0.225], [0.16, 0.2], [0.175, -0.05], [0.11, -0.18], [0, -0.225], [-0.11, -0.18], [-0.175, -0.05]], 0.03, "front")], "hide"),
        ...paint([ball([0, 0, 0.014], [0.05, 0.05, 0.036], 0)], "rust"),
        ...fine([
          ...paint([cut([[-0.172, 0.212], [0, 0.238], [0.172, 0.212], [0.187, -0.054], [0.118, -0.192], [0, -0.24], [-0.118, -0.192], [-0.187, -0.054]], 0.016, "front")], "rust"),
          ...paint([-0.058, 0.058].map((x) => box([0.005, 0.36, 0.008], [x, 0, 0.013])), "breeches"),
          ...paint([tube([[0.04, 0.2, 0.016], [0.07, 0.15, 0.016], [0.045, 0.11, 0.016], [0.08, 0.06, 0.016]], [0.006, 0.006, 0.005, 0.001], 3)], "black"),
          ...paint([[-0.13, 0.15], [0.13, 0.15], [-0.13, -0.08], [0.13, -0.08]].map(([x, y]) => stud([x!, y!, 0.018], 0.016)), "rust"),
        ]),
      ],
      { at, turn },
    ),
  );

/** A Barrow Legion skeleton: a round iron cap over the skull, and a strip of cloak. */
function legionary(pose: HumanPose, held: Part[]): Part[] {
  const { body, parts } = skeleton(pose);
  return [
    ...parts,
    ...body.onHead([
      ...paint([skirt([[0.128, 0.02, 0.022, -0.006], [0.108, 0.062, 0.068, -0.006], [0.064, 0.09, 0.098, -0.006], [0.03, 0.094, 0.103, -0.006]], 12)], "rust"),
      ...fine([...paint([skirt([[0.046, 0.097, 0.106, -0.006], [0.026, 0.0975, 0.1065, -0.006]], 12)], "breeches"), ...paint(turns(6).map((a) => stud([Math.sin(a) * 0.098, 0.036, Math.cos(a) * 0.107 - 0.006], 0.011)), "bone")]),
    ]),
    ...body.onChest(paint([ragged(128, 232, [[0.345, 0.11, 0.07], [0.15, 0.16, 0.125, -0.02], [-0.06, 0.18, 0.15, -0.05, 0.01]], 4, 0.08)], "coatDark")),
    ...held,
  ];
}

/** A Barrow Legion skeleton standing guard: spear upright, a shield on its arm. */
const legionGuarding = () =>
  legionary({ handR: [-0.27, 0.66, 0.1], handL: [0.2, 0.62, 0.2], footL: [0.09, 0, 0.04], footR: [-0.09, 0, -0.02] }, [...pike([-0.27, 0, 0.1], [-0.27, 1.5, 0.1]), ...oldShield([0.22, 0.6, 0.27], [0, 20, 0])]);

/** A Barrow Legion skeleton lunging with its spear. */
const legionLunging = () =>
  legionary({ pelvis: [0, 0.4, 0.04], lean: 22, twist: -25, look: 20, handR: [-0.14, 0.6, 0.26], handL: [0.2, 0.56, 0.34], footL: [0.08, 0, 0.3], footR: [-0.08, 0, -0.26] }, [
    ...pike([-0.17, 0.5, -0.4], [-0.1, 0.7, 0.74]),
    ...oldShield([0.22, 0.55, 0.4], [0, 15, 0]),
  ]);

// ---------- Bonebow Archers ----------

/** A Bonebow Archer: a skeleton under a rotted hood, a quiver at its back. */
function bonebow(pose: HumanPose, held: (b: Human) => Part[]): Part[] {
  const { body, parts } = skeleton(pose);
  return [
    ...parts,
    ...hoodUp(body, "coatDark"),
    ...body.onHead(paint([ragged(132, 228, [[-0.08, 0.09, 0.098, -0.014], [-0.16, 0.1, 0.1, -0.03], [-0.24, 0.11, 0.09, -0.05]], 3, 0.06)], "coatDark")),
    ...quiver(body, "leather", "rust"),
    ...gear(held(body)),
  ];
}

/** A Bonebow Archer loosing. */
const bonebowLoosing = () => bonebow(loosing(), (b) => [...strungBow(b.handL, 0.09, [0, 0, 0], 1.2, DRAWN[0]), ...fletched(...DRAWN)]);

/** A Bonebow Archer nocking the next arrow, bow held low. */
const bonebowNocking = () =>
  bonebow({ lean: 6, twist: -20, look: 16, handL: [0.2, 0.58, 0.2], handR: [0.02, 0.62, 0.16], footL: [0.09, 0, 0.08], footR: [-0.09, 0, -0.05] }, (b) => [
    ...strungBow(b.handL, 0, [0, 0, 35], 1.2),
    ...fletched([b.handR[0] - 0.08, b.handR[1] + 0.02, b.handR[2] - 0.02], [b.handL[0] + 0.1, b.handL[1] - 0.01, b.handL[2] + 0.06]),
  ]);

// ---------- Vorhal, the Unburied Lord ----------

/** Vorhal, the Unburied Lord: a crowned skull in old plate, both hands on a grounded greatsword. */
const vorhal = (): Part[] => {
  const pelvis: V3 = [0, 0.5, 0];
  const pose: HumanPose = { pelvis, handL: [0.03, 0.8, 0.21], handR: [-0.03, 0.74, 0.21], footL: [0.12, 0, 0.02], footR: [-0.12, 0, -0.02] };
  const body = human(pose, { shoulders: 0.19, bulk: 1.1 });
  const pauldron = [
    ...place(
      [
        ...paint([block([[0.075, 0.07, 0.08], [0.05, 0.1, 0.112], [-0.02, 0.098, 0.11]], 0.35), block([[-0.026, 0.088, 0.1], [-0.095, 0.078, 0.092]], 0.35)], "coatLight"),
        ...fine([...paint([block([[-0.012, 0.102, 0.114], [-0.024, 0.101, 0.113]], 0.35)], "coatDark"), ...paint([stud([0.05, 0.02, 0.112], 0.016), stud([-0.05, 0.02, 0.112], 0.016)], "bone")]),
      ],
      { at: [0.23, 0.335, 0], turn: [0, 0, -8] },
    ),
    // A bone spike from the top of each.
    ...paint([lathe([0.26, 0.38, 0], [0.4, 0.62, -0.02], [[0, 0.042], [0.4, 0.03], [1, 0]], 5)], "bone"),
  ];
  return [
    ...dressed(body, { hips: "coat", chest: "coat", sleeve: "coat", forearm: "coatLight", hand: "coat", thigh: "coat", shin: "coat", foot: "coatLight", neck: "bone", skin: null }),
    ...body.onHead([
      ...SKULL(true),
      // The crown, on a dark band.
      ...paint([skirt([[0.082, 0.082, 0.088, -0.006], [0.036, 0.092, 0.1, -0.006]], 12), wrap(70, 290, [[0.04, 0.09, 0.098, -0.008], [-0.07, 0.086, 0.092, -0.014]], { cols: 6, thick: 0.02 })], "coatDark"),
      ...paint([skirt([[0.12, 0.098, 0.104, -0.006], [0.068, 0.09, 0.096, -0.006]], 10), ...turns(5).map((a) => { const [s, c] = [Math.sin(a), Math.cos(a)]; return lathe([s * 0.082, 0.1, c * 0.088 - 0.006], [s * 0.112, 0.235, c * 0.118 - 0.006], [[0, 0.036], [0.4, 0.024], [1, 0]], 4); })], "bone"),
      ...fine(paint([ball([0, 0.094, 0.1], [0.016, 0.02, 0.01], 0), ...both([ball([0.092, 0.094, 0.024], [0.01, 0.018, 0.014], 0)])], "glowGreen")),
    ]),
    ...body.onChest([
      ...both(pauldron),
      // A ragged cape, and a gorget at his throat.
      ...paint([ragged(98, 262, [[0.365, 0.12, 0.08, -0.01], [0.2, 0.22, 0.15, -0.04, 0.006], [-0.1, 0.28, 0.19, -0.07, 0.014], [-0.31, 0.32, 0.21, -0.1, 0.02]], 7, 0.11)], "coatDark"),
      ...paint([skirt([[0.4, 0.062, 0.06], [0.345, 0.13, 0.098]], 10)], "coatLight"),
      ...fine([
        ...paint([tube([[0, 0.34, 0.082], [0, 0.23, 0.126], [0, 0.11, 0.1]], [0.005, 0.008, 0.005], 3), skirt([[0.19, 0.162, 0.118, 0.005], [0.18, 0.159, 0.117, 0.005]], 10)], "coatDark"),
      ]),
    ]),
    ...greaves(body, pose, "coatLight", 0.074),
    ...paint(body.knees.map((k) => ball([k[0], k[1] + 0.006, k[2] + 0.018], [0.07, 0.076, 0.066], 0)), "coatLight"),
    ...place(
      [
        // Plates at the hips, dark cloth between them, and a belt of bone.
        ...paint([ragged(0, 360, [[0.1, 0.135, 0.105], [-0.08, 0.165, 0.13], [-0.16, 0.175, 0.14]], 8, 0.05)], "coatDark"),
        ...paint(both([wrap(14, 118, [[0.09, 0.143, 0.112], [-0.05, 0.178, 0.145], [-0.14, 0.192, 0.158]], { cols: 4, thick: 0.02 })]), "coatLight"),
        ...belted([0, 0, 0], "bone", [0.146, 0.116], 0.095),
      ],
      { at: pelvis },
    ),
    ...([0, 1] as const).flatMap((side) => onForearm(body, side, [[0.4, 0.07], [0.88, 0.05]], "coatLight", 7)),
    // The greatsword stands point down in front of him, a green gem in its pommel.
    ...gear([
      ...place(paint([blade(-0.66, 0, 0.046, 0.34)], "steel"), { at: [0, 0, 0.21], turn: [180, 0, 0] }).flatMap((p) => place([p], { turn: [0, 90, 0], at: [-0.21, 0, 0.21] })),
      ...paint([block([[0.697, 0.15, 0.022], [0.655, 0.13, 0.026]], 0.3), ...both([ball([0.152, 0.676, 0], 0.028, 0)])], "alloy").flatMap((p) => place([p], { at: [0, 0, 0.21] })),
      ...paint([limb([0, 0.69, 0.21], [0, 0.87, 0.21], 0.019, 0.017, 6)], "leather"),
      ...paint([ball([0, 0.9, 0.21], 0.037, 1)], "glowGreen"),
      ...fine([...paint([box([0.014, 0.44, 0.04], [0, 0.42, 0.21])], "alloy"), ...paint([limb([0, 0.84, 0.21], [0, 0.855, 0.21], 0.026, 0.026, 6)], "bone")]),
    ]),
  ];
};

// ---------- Morvane the Gravecaller ----------

/** Morvane the Gravecaller: hooded and robed, a skull-topped staff in one hand, grave-light over the other. */
const morvane = (): Part[] => {
  const pelvis: V3 = [0, 0.49, 0];
  const body = human({ pelvis, lean: 8, twist: -8, handR: [-0.28, 0.8, 0.16], handL: [0.25, 0.8, 0.24], elbowL: [1, -0.8, -0.2], footL: [0.08, 0, 0.06], footR: [-0.09, 0, -0.03] }, { shoulders: 0.16, bulk: 0.9 });
  const top: V3 = [-0.245, 1.32, 0.21];
  return [
    ...dressed(body, { chest: "coat", sleeve: "coat", hand: "skin", foot: "boot" }),
    ...features(body, "powder"),
    // A long grey beard.
    ...body.onHead(paint([spine([[0.066, -0.03, 0.05, 0.026], [0.076, -0.08, 0.048, 0.034], [0.084, -0.15, 0.034, 0.026], [0.088, -0.235, 0.004, 0.004]], { sides: 7 })], "powder")),
    ...hoodUp(body, "coatDark"),
    ...place(
      [
        ...paint([ragged(0, 360, [[0.12, 0.108, 0.082], [0.02, 0.13, 0.1, 0, 0.003], [-0.2, 0.172, 0.14, 0, 0.012], [-0.4, 0.222, 0.188, -0.01, 0.02]], 10, 0.055, 0.018)], "coat"),
        ...belted([0, 0, 0], "bone", [0.124, 0.098], 0.09),
        ...fine([
          ...paint([skirt([[-0.05, 0.146, 0.116, 0, 0.004], [-0.075, 0.151, 0.121, 0, 0.005]], 20, 10)], "coatDark"),
          // Charms of bone hanging from his belt.
          ...paint(([[0.09, 0.1], [-0.1, 0.095], [-0.06, 0.112]] as const).flatMap(([x, z]) => [limb([x, 0.08, z], [x * 1.1, -0.03, z + 0.026], 0.006, 0.006, 4), ball([x * 1.1, -0.045, z + 0.028], [0.018, 0.022, 0.016], 0)]), "bone"),
        ]),
      ],
      { at: pelvis },
    ),
    ...body.onChest([
      // The mantle, cut into points, and its clasp.
      ...paint([ragged(0, 360, [[0.4, 0.074, 0.07], [0.35, 0.15, 0.106], [0.25, 0.21, 0.146, -0.004, 0.004]], 9, 0.06, 0.018)], "coatDark"),
      ...paint([ball([0, 0.29, 0.142], [0.024, 0.024, 0.014], 0)], "bone"),
      ...paint([wrap(112, 248, [[0.26, 0.19, 0.12, -0.02], [0.0, 0.2, 0.15, -0.05, 0.008], [-0.42, 0.25, 0.19, -0.09, 0.02]], { cols: 8, folds: 4 })], "coatDark"),
    ]),
    ...bellSleeve(body, 0, "coat", "coatDark"),
    ...bellSleeve(body, 1, "coat", "coatDark"),
    ...gear([
      ...paint([tube([[-0.31, 0, 0.12], [-0.285, 0.5, 0.14], [-0.275, 0.85, 0.17], [-0.25, 1.24, 0.2]], [0.021, 0.02, 0.02, 0.018], 6)], "timber"),
      ...place(SKULL(true), { at: top, turn: [0, 0, 0], scale: 0.9 }),
      ...fine([...paint([limb([-0.256, 1.17, 0.195], [-0.252, 1.21, 0.198], 0.03, 0.034, 7)], "rust"), ...paint([tube([[-0.24, 1.18, 0.21], [-0.2, 1.1, 0.23], [-0.215, 1.0, 0.24]], [0.014, 0.012, 0.001], 3)], "coatDark")]),
    ]),
    ...graveLight([body.handL[0], body.handL[1] + 0.13, body.handL[2] + 0.01], 0.06),
  ];
};

// ---------- Ruinmaw Raiders ----------

/** A heavy axe held near the foot of its haft, head up and edge along +z. */
const hatchet = (at: V3, turn: V3): Part[] =>
  gear(
    place(
      [
        ...paint([limb([0, -0.1, 0], [0, 0.3, 0], 0.017, 0.02, 6)], "timber"),
        ...paint([cut([[0.0, 0.27], [0.07, 0.275], [0.14, 0.34], [0.18, 0.28], [0.192, 0.215], [0.18, 0.15], [0.14, 0.09], [0.07, 0.165], [0.0, 0.17]], 0.024)], "steel"),
        ...paint([lathe([0, 0.22, -0.01], [0, 0.22, -0.075], [[0, 0.03], [1, 0]], 4)], "ironDark"),
        ...fine([...paint([cut([[0.012, 0.262], [0.075, 0.262], [0.1, 0.22], [0.075, 0.176], [0.012, 0.178]], 0.032)], "ironDark"), ...paint([-0.07, -0.02, 0.03].map((y) => limb([0, y, 0], [0, y + 0.026, 0], 0.023, 0.023, 6)), "leather")]),
      ],
      { at, turn },
    ),
  );

/** A kilt of brown hide in points, with a belt of bone. */
const hideKilt = (pelvis: V3, k: number, stride: number): Part[] =>
  place([...paint([ragged(0, 360, [[0.11, 0.128 * k, 0.1 * k], [0, 0.148 * k, 0.12 * k + stride * 0.2], [-0.12, 0.172 * k, 0.145 * k + stride * 0.36, 0, 0.005]], 7, 0.07, 0.018)], "rag"), ...paint([skirt([[0.118, 0.128 * k, 0.1 * k], [0.075, 0.137 * k, 0.108 * k]], 12)], "bone")], { at: pelvis });

const RAIDER = { shoulders: 0.215, bulk: 1.25 };

/** A Ruinmaw Raider: a green orc with a crest of black hair, a hide pad on one shoulder and a spare axe in the belt. */
function raider(pose: HumanPose & { pelvis: V3 }, held: (b: Human) => Part[]): Part[] {
  const body = human(pose, RAIDER);
  return [
    ...dressed(body, { hips: "breeches", chest: "orc", sleeve: "orc", hand: "orc", thigh: "breeches", shin: "leather", foot: "leather", skin: "orc" }),
    ...orcFace(body),
    ...muscles(body, 1.25, "moss"),
    // A crest of stiff black hair.
    ...body.onHead(paint([[0.045, 0.076, 0.17, 0.03], [0.0, 0.086, 0.21, -0.03], [-0.045, 0.074, 0.19, -0.09], [-0.075, 0.036, 0.12, -0.14]].map(([z, y, top, back]) => lathe([0, y!, z!], [0, top!, back!], [[0, 0.03], [0.4, 0.024], [1, 0]], 4)), "black")),
    ...chestStrap(body, [0.13, 0.33], [-0.11, 0.11], 0.036, "leather", RAIDER),
    ...fine(chestStrap(body, [0.13, 0.33], [-0.11, 0.11], 0.036, "leather", { ...RAIDER, back: true })),
    ...body.onChest(
      place(
        [
          ...paint([block([[0.075, 0.07, 0.085], [0.055, 0.105, 0.12], [-0.055, 0.1, 0.118], [-0.085, 0.085, 0.105]], 0.35)], "leather"),
          ...fine([...paint([[-0.05, 0.02], [0.05, 0.02], [-0.05, -0.04], [0.05, -0.04]].map(([x, y]) => stud([x!, y!, 0.12], 0.018)), "rust"), ...paint([lathe([0.03, 0.06, 0], [0.09, 0.17, 0], [[0, 0.026], [1, 0]], 5)], "bone")]),
        ],
        { at: [0.235, 0.335, 0], turn: [0, 0, -10] },
      ),
    ),
    ...hideKilt(pose.pelvis, 1.18, strideOf(pose)),
    ...bootTops(body, "leather", 0.078),
    ...onForearm(body, 1, [[0.45, 0.062], [0.9, 0.052]], "leather", 7),
    ...fine([
      ...onForearm(body, 0, [[0.55, 0.061], [0.86, 0.054]], "leather", 7),
      ...paint(body.knees.map((k) => lathe(k, [k[0], k[1] - 0.1, k[2]], [[0.62, 0.082], [0.86, 0.08]], 6)), "rag"),
      ...body.onHead(paint([place([limb([0, 0, -0.008], [0, 0, 0.008], 0.017, 0.017, 6)], { at: [0.118, 0.018, -0.028], turn: [0, 30, 0] })[0]!], "gold")),
    ]),
    ...place(hatchet([-0.215, 0.12, -0.04], [165, 0, 0]), { at: pose.pelvis }),
    ...held(body),
  ];
}

/** A Ruinmaw Raider winding up to hurl an axe. */
const raiderHurling = () =>
  raider({ pelvis: [0, 0.47, 0], lean: 6, twist: -38, look: 32, handR: [-0.3, 0.98, -0.26], elbowR: [-1, 0, -0.5], handL: [0.2, 0.8, 0.36], footL: [0.12, 0, 0.24], footR: [-0.14, 0, -0.2] }, (b) => hatchet(b.handR, [-40, 0, 0]));

/** A Ruinmaw Raider bellowing, an axe in each fist. */
const raiderBellowing = () =>
  raider({ pelvis: [0, 0.48, 0], lean: -8, handR: [-0.34, 0.62, 0.14], elbowR: [-1, -0.3, -0.5], handL: [0.34, 0.66, 0.14], elbowL: [1, -0.3, -0.5], footL: [0.15, 0, 0.06], footR: [-0.15, 0, -0.02] }, (b) => [
    ...hatchet(b.handR, [0, -65, 24]),
    ...hatchet(b.handL, [0, 65, -24]),
  ]);

// ---------- Grubnak Skullcaller ----------

/** Grubnak Skullcaller: a hulking orc shaman under a horned skull, a war drum at his hip and grave-light in his fist. */
const grubnak = (): Part[] => {
  const pelvis: V3 = [0, 0.47, 0];
  const build = { shoulders: 0.23, bulk: 1.35 };
  const body = human({ pelvis, lean: 8, twist: 10, handR: [-0.36, 1.02, 0.1], elbowR: [-1, -0.3, -0.4], handL: [0.27, 0.56, 0.24], footL: [0.15, 0, 0.1], footR: [-0.15, 0, -0.08] }, build);
  const [x, y, z] = body.handL;
  const drum: [V3, V3] = [[0.17, 0.4, 0.13], [0.31, 0.57, 0.19]];
  return [
    ...dressed(body, { hips: "breeches", chest: "orc", sleeve: "orc", hand: "orc", thigh: "breeches", shin: "leather", foot: "leather", skin: "orc" }),
    ...orcFace(body),
    ...muscles(body, 1.35, "moss"),
    // The skull of a horned beast for a helm.
    ...body.onHead([
      ...paint(
        [
          skirt([[0.142, 0.024, 0.028, -0.006], [0.12, 0.072, 0.08, -0.004], [0.075, 0.1, 0.108, -0.002], [0.036, 0.104, 0.112]], 12),
          ...[-0.04, 0, 0.04].map((dx) => lathe([dx, 0.05, 0.104 - Math.abs(dx) * 0.3], [dx, 0.008, 0.108 - Math.abs(dx) * 0.3], [[0, 0.015], [1, 0]], 4)),
        ],
        "bone",
      ),
      ...gear(paint(both([tube([[0.08, 0.09, 0], [0.16, 0.13, -0.01], [0.21, 0.22, -0.01], [0.22, 0.31, 0.01]], [0.036, 0.03, 0.02, 0.001], 6)]), "bone")),
      ...paint(both([ball([0.042, 0.088, 0.09], [0.02, 0.016, 0.014], 0)]), "black"),
      ...fine([...paint(both([0.45].map((t) => lathe([0.08, 0.09, 0], [0.21, 0.22, -0.01], [[t, 0.035], [t + 0.07, 0.034]], 6))), "leather"), ...paint([tube([[0, 0.144, 0.0], [0.006, 0.12, 0.07], [-0.004, 0.09, 0.106]], [0.004, 0.005, 0.002], 3)], "black")]),
    ]),
    // A fur mantle in points, with a string of teeth.
    ...body.onChest([
      ...paint([ragged(0, 360, [[0.4, 0.09, 0.085], [0.35, 0.2, 0.13], [0.28, 0.27, 0.165, -0.005, 0.006], [0.23, 0.285, 0.175, -0.008, 0.008]], 10, 0.075, 0.022)], "leather"),
      ...fine([
        ...paint([-0.09, -0.045, 0, 0.045, 0.09].map((dx) => lathe([dx, 0.29 + dx * dx * 4, 0.172 - Math.abs(dx) * 0.12], [dx, 0.235 + dx * dx * 4, 0.186 - Math.abs(dx) * 0.12], [[0, 0.013], [1, 0]], 4)), "bone"),
      ]),
    ]),
    ...hideKilt(pelvis, 1.3, 0.1),
    ...bootTops(body, "leather", 0.084),
    ...onForearm(body, 1, [[0.45, 0.068], [0.9, 0.057]], "leather", 7),
    ...fine(paint(body.knees.map((k) => lathe(k, [k[0], k[1] - 0.1, k[2]], [[0.62, 0.088], [0.86, 0.086]], 6)), "rag")),
    // The war drum, slung at his left hip.
    ...paint([lathe(...drum, [[0, 0.115], [0.5, 0.138], [1, 0.125]], 10)], "timber"),
    ...paint([lathe(...drum, [[0.94, 0.132], [1.04, 0.13], [1.06, 0.115]], 10)], "bone"),
    ...fine([...paint([lathe(...drum, [[0.02, 0.121], [0.12, 0.128]], 10)], "rag"), ...body.onChest(paint([tube([[0.2, 0.34, 0.14], [0.21, 0.2, 0.2], [0.2, 0.06, 0.2]], [0.012, 0.012, 0.012], 4)], "leather"))]),
    // A drumstick of bone.
    ...gear(paint([limb([x + 0.03, y + 0.08, z - 0.02], [x - 0.05, y - 0.09, z + 0.12], 0.013, 0.017, 6), ball([x - 0.058, y - 0.105, z + 0.133], 0.034, 0)], "bone")),
    ...graveLight([body.handR[0], body.handR[1] + 0.13, body.handR[2]], 0.075),
  ];
};

// ---------- Ghoul Pack ----------

/** Three hooked claws on a ghoul's hand, reaching along +z. */
const claws = (at: V3, turn: V3): Part[] =>
  place(paint([-0.028, 0, 0.028].map((x) => tube([[x * 0.7, 0.008, 0.02], [x * 1.5, 0.018, 0.09], [x * 2, -0.028, 0.155]], [0.014, 0.014, 0.001], 4)), "bone"), { at, turn });

/** A Ghoul: starved and grey, its jaw hanging, with a rag round its hips. */
function ghoul(pose: HumanPose & { pelvis: V3 }, reach: readonly [V3, V3]): Part[] {
  const body = human(pose, { shoulders: 0.16, bulk: 0.78 });
  return [
    ...dressed(body, { hips: "ghoul", chest: "ghoul", sleeve: "ghoul", hand: "ghoul", thigh: "ghoul", shin: "ghoul", foot: "ghoul", neck: "ghoul", skin: null }),
    // A bald head, a brow over sunken eyes, and a gaping mouth.
    ...body.onHead([
      ...paint(
        [
          spine([[0.02, -0.04, 0.05, 0.056], [0.01, -0.012, 0.072, 0.076], [-0.002, 0.03, 0.078, 0.086], [-0.01, 0.07, 0.06, 0.07], [-0.014, 0.098, 0.02, 0.026]], { sides: 10 }),
          spine([[0.05, -0.124, 0.03, 0.022], [0.034, -0.106, 0.048, 0.044], [-0.006, -0.05, 0.06, 0.03]], { sides: 7 }),
          lathe([-0.058, 0.03, 0.07], [0.058, 0.03, 0.07], [[0, 0.01], [0.5, 0.016], [1, 0.01]], 5),
        ],
        "ghoul",
      ),
      ...paint([ball([0, -0.068, 0.054], [0.038, 0.034, 0.026], 0), ...both([ball([0.032, 0.008, 0.074], [0.02, 0.018, 0.012], 0)])], "black"),
      ...paint(both([ball([0.032, 0.008, 0.084], [0.01, 0.01, 0.006], 0)]), "glowGreen"),
      ...paint([-0.018, 0.018].map((x) => lathe([x, -0.038, 0.076], [x, -0.066, 0.08], [[0, 0.008], [1, 0]], 3)), "bone"),
      ...fine(paint([-0.024, 0, 0.024].map((x) => lathe([x, -0.106, 0.08], [x, -0.078, 0.084], [[0, 0.008], [1, 0]], 3)), "bone")),
    ]),
    ...body.onChest([
      // Ribs standing out through the skin, and the knuckles of its spine.
      ...paint([0.28, 0.235, 0.19, 0.145].map((y, i) => wrap(-72, 72, [[y + 0.01, 0.142 - i * 0.013, 0.091 - i * 0.005, 0.004], [y - 0.01, 0.143 - i * 0.013, 0.092 - i * 0.005, 0.004]], { cols: 5, thick: 0.02 })), "ghoul"),
      ...paint([[0.33, 0.055], [0.25, 0.075], [0.17, 0.07], [0.09, 0.062]].map(([y, z]) => lathe([0, y!, -z!], [0, y! + 0.03, -z! - 0.07], [[0, 0.034], [1, 0]], 4)), "bone"),
      ...fine(paint([tube([[0, 0.31, 0.074], [0, 0.22, 0.097], [0, 0.1, 0.07]], [0.004, 0.005, 0.003], 3)], "shroud")),
    ]),
    ...place([...paint([ragged(0, 360, [[0.105, 0.098, 0.074], [0, 0.118, 0.092], [-0.08, 0.142, 0.118, 0, 0.005]], 7, 0.08)], "shroud"), ...fine(paint([skirt([[0.1, 0.101, 0.077], [0.075, 0.106, 0.081]], 10)], "hide"))], { at: pose.pelvis }),
    ...claws(body.handL, reach[0]),
    ...claws(body.handR, reach[1]),
    ...fine([
      ...paint([...body.elbows, ...body.knees].map((k) => ball(k, 0.046, 0)), "ghoul"),
      ...paint([pose.footL, pose.footR].flatMap((f) => [-0.024, 0.0, 0.024].map((dx) => limb([f[0] + dx, 0.02, f[2] + 0.115], [f[0] + dx * 1.3, 0.006, f[2] + 0.16], 0.009, 0, 3))), "bone"),
      // A shackle, its chain long broken.
      ...onForearm(body, 0, [[0.76, 0.045], [0.9, 0.044]], "rust", 7),
    ]),
  ];
}

/** A Ghoul loping forward, arms reaching. */
const ghoulLoping = () => ghoul({ pelvis: [0, 0.36, 0], lean: 45, handL: [0.17, 0.3, 0.42], handR: [-0.15, 0.36, 0.38], footL: [0.1, 0, 0.1], footR: [-0.1, 0, -0.25] }, [[20, 0, 0], [20, 0, 0]]);

/** A Ghoul reared up and shrieking, claws spread. */
const ghoulShrieking = () =>
  ghoul({ pelvis: [0, 0.42, 0], lean: -8, handL: [0.37, 0.78, 0.12], handR: [-0.37, 0.74, 0.14], elbowL: [1, -0.6, -0.3], elbowR: [-1, -0.6, -0.3], footL: [0.13, 0, 0.05], footR: [-0.12, 0, -0.06] }, [[-50, 30, 0], [-50, -30, 0]]);

// ---------- Marrowcoil, the Bone Wyrm ----------

/** Marrowcoil, the Bone Wyrm: a serpent of vertebrae, reared to strike with a horned skull. */
const marrowcoil = (): Part[] => {
  // The backbone, tail first: where each joint is and how thick. It winds along the ground, then rears.
  const bones: (readonly [x: number, y: number, z: number, r: number])[] = [];
  const along = 13;
  for (let i = 0; i <= along; i++) {
    const t = i / along;
    const r = 0.07 + 0.27 * t ** 0.7;
    bones.push([0.46 * Math.sin(t * Math.PI * 2.6) * (0.35 + 0.65 * t), r * 1.1 + 0.22 * t * (0.5 + 0.5 * Math.sin(t * 9 + 1)), -3.05 + 4.5 * t, r]);
  }
  bones.push([0.2, 0.92, 1.74, 0.34], [0.07, 1.34, 1.85, 0.3], [0, 1.72, 2.07, 0.25]);
  const parts: Part[] = [];
  bones.forEach(([x, y, z, r], i) => {
    const at: V3 = [x, y, z];
    const next = bones[i + 1];
    if (next) {
      const to: V3 = [next[0], next[1], next[2]];
      const s = next[3];
      // A barrel of bone, and a ring where it meets the next.
      parts.push(...paint([lathe(at, to, [[0.05, r * 0.76], [0.5, (r + s) * 0.51], [0.95, s * 0.76]], 7), lathe(at, to, [[-0.1, r * 0.98], [0, r * 1.12], [0.12, r]], 7)], "bone"));
    }
    // A purple spine over each, raked back.
    const rears = i > along;
    const back: V3 = rears ? [x, y + r * 1.2, z - r * 2] : [x, y + r * 2.3, z - r * 0.9];
    parts.push(...paint([lathe([x, y + r * (rears ? 0.3 : 0.75), z - (rears ? r * 0.7 : 0)], back, [[0, r * 0.5], [1, 0]], 4)], "coat"));
    // Ribs along the thick of the body.
    if (i >= 5 && i <= along + 1) parts.push(...paint([1, -1].map((side) => tube([[x + side * r * 0.8, y + r * 0.3, z], [x + side * r * 1.55, y, z + r * 0.15], [x + side * r * 1.75, y - r * 0.8, z + r * 0.4]], [r * 0.2, r * 0.17, 0.004], 4)), "bone"));
  });
  const skull = place(
    [
      ...paint(
        [
          spine([[-0.3, 0.02, 0.13, 0.13], [-0.16, 0.05, 0.22, 0.2], [0.04, 0.07, 0.235, 0.2], [0.26, 0.02, 0.16, 0.14], [0.52, -0.03, 0.115, 0.095], [0.66, -0.05, 0.075, 0.06]], { sides: 8 }),
          spine([[-0.12, -0.15, 0.17, 0.06], [0.2, -0.25, 0.13, 0.05], [0.5, -0.33, 0.085, 0.036], [0.6, -0.35, 0.05, 0.02]], { sides: 6 }),
          ...both([
            // Fangs above and below.
            lathe([0.09, -0.08, 0.56], [0.09, -0.22, 0.58], [[0, 0.03], [1, 0]], 4),
            lathe([0.075, -0.31, 0.52], [0.08, -0.19, 0.52], [[0, 0.022], [1, 0]], 4),
            // The brow over each socket.
            lathe([0.17, 0.17, -0.02], [0.13, 0.12, 0.27], [[0, 0.03], [0.5, 0.05], [1, 0.015]], 5),
          ]),
        ],
        "bone",
      ),
      ...gear(
        paint(
          both([
            tube([[0.13, 0.18, -0.08], [0.2, 0.34, -0.2], [0.25, 0.48, -0.44], [0.25, 0.54, -0.68]], [0.075, 0.06, 0.04, 0.002], 6),
            lathe([0.2, 0.02, -0.06], [0.33, 0.0, -0.3], [[0, 0.06], [1, 0]], 5),
          ]),
          "bone",
        ),
      ),
      ...paint(both([ball([0.188, 0.07, 0.13], [0.05, 0.062, 0.075], 0), ball([0.055, 0.01, 0.62], [0.025, 0.024, 0.04], 0)]), "black"),
      ...paint(both([ball([0.212, 0.074, 0.14], [0.034, 0.042, 0.046], 0)]), "glowGreen"),
      ...fine([
        ...paint(both([0.2, 0.32, 0.44].map((z) => lathe([0.135 - z * 0.08, -0.05, z], [0.13 - z * 0.08, -0.15, z], [[0, 0.02], [1, 0]], 3))), "bone"),
        ...paint([tube([[0.02, 0.27, -0.06], [-0.015, 0.25, 0.1], [0.02, 0.16, 0.24], [0, 0.11, 0.36]], [0.006, 0.01, 0.008, 0.002], 3)], "shroud"),
      ]),
    ],
    { at: [0, 1.82, 2.28], turn: [16, 0, 0], scale: 1.15 },
  );
  return [...parts, ...skull];
};

// ---------- The units ----------

const UNITS = byLook({
  marrowcoil: looks([marrowcoil()], hero(6)),
  "barrow-legion": looks([legionGuarding(), legionLunging()], band(5)),
  vorhal: looks([vorhal()], hero(6)),
  "ghoul-pack": looks([ghoulLoping(), ghoulShrieking()], band(4)),
  grubnak: looks([grubnak()], hero(6)),
  morvane: looks([morvane()], hero(5)),
  "bonebow-archers": looks([bonebowLoosing(), bonebowNocking()], band(5)),
  "ruinmaw-raiders": looks([raiderHurling(), raiderBellowing()], band(6)),
});

/** The classic models. */
export const ASHEN: Record<string, UnitModel> = UNITS.classic;

/** The detailed, painted models. */
export const ASHEN_DETAILED: Record<string, UnitModel> = UNITS.detailed;
