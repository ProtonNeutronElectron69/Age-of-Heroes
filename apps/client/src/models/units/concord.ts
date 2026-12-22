import { ball, both, box, gear, lathe, limb, place, shell, skirt, spine, tube, wrap, type Level } from "../build";
import {
  band,
  belted,
  bootTops,
  brim,
  brimEdge,
  byLook,
  chestStrap,
  crossbelts,
  cut,
  dressed,
  feather,
  features,
  fine,
  hero,
  looks,
  onForearm,
  paint,
  shortHair,
  strideOf,
  stud,
} from "../dress";
import { pointing } from "../gear";
import { GALLOP, TROT, horse, type HorsePose } from "../horse";
import { human, type Human, type HumanPose } from "../human";
import type { Paint } from "../paint";
import { AIM_TURN, aiming } from "../poses";
import type { Part, UnitModel, V3 } from "../types";

/**
 * The Iron Concord's figures, made to match its redrawn cards: blue coats, dark blue hats, white
 * crossbelts and breeches, amber trim and high black boots. Each builder makes the painted figure;
 * the classic model is the same shape without its paint or fine detail.
 */

type Stance = HumanPose & { pelvis: V3 };
interface Face {
  hair: Paint;
  skin: Paint;
}

// ---------- Shared by the Concord ----------

/** A soldier's painted body: blue coat, white breeches and black boots, with a face and short hair. */
const soldier = (b: Human, { hair, skin }: Face): Part[] => [
  ...dressed(b, { hips: "white", chest: "coat", sleeve: "coat", hand: skin, thigh: "white", shin: "boot", foot: "boot", neck: skin, skin }),
  ...features(b, hair, skin),
  ...shortHair(b, hair, true),
  ...bootTops(b, "boot"),
];

/** Turned-back cuffs, and a collar with its edge. */
const coatTrim = (b: Human, collar: Paint = "coatDark"): Part[] => [
  ...([0, 1] as const).flatMap((side) => onForearm(b, side, [[0.66, 0.052], [0.9, 0.05]], "coatDark", 7)),
  ...b.onChest([
    ...paint([skirt([[0.388, 0.062, 0.058], [0.335, 0.09, 0.076]], 9)], collar),
    // At high quality: the coat's seam and its buttons.
    ...fine([...paint([tube([[0, 0.33, 0.082], [0, 0.23, 0.116], [0, 0.11, 0.09]], [0.004, 0.004, 0.004], 3)], "coatDark"), ...paint([0.29, 0.245, 0.2, 0.155].map((y) => stud([0.022, y, 0.113 - Math.abs(y - 0.23) * 0.25], 0.013)), "gold")]),
  ]),
];

/** The short tails of a coat, below the belt and open in front. */
const coatTails = (pelvis: V3, stride: number, hem = -0.13, turn = 0): Part[] => {
  const at = (y: number, grow = 0): Level => [y, 0.138 + (0.1 - y) * 0.24 + grow, 0.108 + (0.1 - y) * (0.2 + stride * 0.6) + grow, -0.004, (0.1 - y) * 0.05];
  const tails = (rows: Level[]) => wrap(38, 322, rows, { cols: 10, thick: 0.014, folds: 5 });
  return place([...paint([tails([at(0.1), at(-0.02), at(hem)])], "coat"), ...fine(paint([tails([at(hem + 0.02, 0.003), at(hem - 0.002, 0.004)])], "coatDark"))], { at: pelvis, turn: [0, turn, 0] });
};

/** A shako with its peak, amber bands, a badge and a feather. */
const shako = (b: Human): Part[] =>
  b.onHead([
    ...paint([lathe([0, 0.035, -0.004], [0, 0.185, -0.008], [[0, 0.094], [0.5, 0.093], [1, 0.106]], 10)], "coatDark"),
    ...paint([wrap(-62, 62, [[0.05, 0.096, 0.102], [0.034, 0.12, 0.16]], { cols: 5, thick: 0.012 })], "boot"),
    ...paint([lathe([0, 0.05, -0.004], [0, 0.068, -0.004], [[0, 0.098], [1, 0.098]], 10), ball([0, 0.12, 0.092], [0.024, 0.028, 0.012], 0)], "amber"),
    ...gear(feather([0, 0.17, 0.072], 0.1, "amber")),
    ...fine(paint([lathe([0, 0.168, -0.008], [0, 0.189, -0.008], [[0, 0.108], [1, 0.109]], 10), ...both([tube([[0.096, 0.15, 0.02], [0.074, 0.105, 0.072], [0.02, 0.09, 0.1]], [0.006, 0.006, 0.006], 3)])], "gold")),
  ]);

/** A knapsack on the back with a rolled blanket over it. */
const knapsack = (b: Human): Part[] =>
  b.onChest([
    ...paint([box([0.19, 0.17, 0.085], [0, 0.225, -0.15])], "leather"),
    ...paint([lathe([-0.13, 0.335, -0.15], [0.13, 0.335, -0.15], [[0, 0.036], [0.1, 0.044], [0.9, 0.044], [1, 0.036]], 7)], "blanket"),
    ...fine([...paint([-0.06, 0.06].flatMap((x) => [box([0.018, 0.176, 0.091], [x, 0.225, -0.15]), lathe([x - 0.009, 0.335, -0.15], [x + 0.009, 0.335, -0.15], [[0, 0.048], [1, 0.048]], 7)]), "boot"), ...paint([-0.06, 0.06].map((x) => stud([x, 0.18, -0.197], 0.022)), "gold")]),
  ]);

/** A cartridge pouch at the right hip. */
const pouch = (pelvis: V3, x = -0.15): Part[] =>
  place([...paint([box([0.07, 0.1, 0.11], [x, 0.01, -0.03])], "leather"), ...fine([...paint([box([0.076, 0.045, 0.116], [x, 0.042, -0.03])], "boot"), ...paint([stud([x - 0.04, 0.02, -0.03], 0.018)], "gold")])], { at: pelvis });

/** A long gun held at the wrist of its stock and pointing along +z. `spike` is the length of its bayonet. */
function longGun(at: V3, turn: V3, barrel: number, spike: number): Part[] {
  return gear(
    place(
      [
        // The stock: a dropped butt, a slim wrist, and wood under the barrel.
        ...paint([cut([[-0.27, -0.075], [-0.27, 0.032], [-0.1, 0.03], [0.02, 0.046], [barrel * 0.86, 0.034], [barrel * 0.86, 0.012], [0.08, -0.002], [-0.04, -0.014], [-0.13, -0.032]], 0.042)], "wood"),
        ...paint([lathe([0, 0.05, -0.02], [0, 0.05, barrel], [[0, 0.021], [0.3, 0.018], [1, 0.014]], 6)], "steel"),
        ...(spike ? paint([lathe([0.016, 0.05, barrel - 0.05], [0.016, 0.05, barrel + spike], [[0, 0.013], [0.15, 0.015], [1, 0]], 4)], "steel") : []),
        // At high quality: brass on the butt and round the barrel, the lock with its hammer, the trigger guard and a ramrod.
        ...fine([
          ...paint([box([0.046, 0.11, 0.012], [0, -0.022, -0.27]), ...[0.4, 0.64].map((t) => box([0.05, 0.05, 0.016], [0, 0.034, barrel * t])), tube([[0, -0.006, 0.03], [0, -0.036, 0], [0, -0.022, -0.05]], [0.005, 0.006, 0.005], 3)], "gold"),
          ...paint([box([0.014, 0.03, 0.08], [-0.026, 0.026, 0]), tube([[-0.03, 0.036, -0.02], [-0.032, 0.066, -0.035], [-0.03, 0.078, -0.012]], [0.008, 0.008, 0.006], 4), limb([0, 0.006, 0.12], [0, 0.012, barrel * 0.9], 0.005, 0.005, 3)], "steel"),
        ]),
      ],
      { at, turn },
    ),
  );
}

/** A flintlock pistol gripped at `at`, pointing along +z. */
const pistol = (at: V3, turn: V3): Part[] =>
  gear(
    place(
      [
        ...paint([cut([[-0.05, 0.045], [0.14, 0.045], [0.14, 0.022], [0.03, 0.012], [-0.01, -0.03], [-0.035, -0.085], [-0.075, -0.08], [-0.06, 0]], 0.036)], "wood"),
        ...paint([lathe([0, 0.054, -0.03], [0, 0.054, 0.23], [[0, 0.021], [0.85, 0.017], [1, 0.022]], 6), tube([[-0.014, 0.05, -0.02], [-0.014, 0.088, -0.04], [-0.014, 0.096, -0.012]], [0.009, 0.009, 0.007], 4)], "steel"),
        ...fine(paint([ball([0, -0.086, -0.056], [0.024, 0.014, 0.026], 0), tube([[0, 0.012, 0.05], [0, -0.022, 0.03], [0, -0.012, 0.004]], [0.005, 0.005, 0.005], 3)], "gold")),
      ],
      { at, turn },
    ),
  );

/** A curved sabre held at the grip, blade up. */
const sabre = (at: V3, turn: V3): Part[] =>
  gear(
    place(
      [
        ...paint([cut([[0.02, 0.04], [0.036, 0.2], [0.03, 0.36], [0.002, 0.5], [-0.055, 0.63], [-0.034, 0.48], [-0.014, 0.34], [-0.01, 0.2], [-0.022, 0.04]], 0.014)], "steel"),
        ...paint([limb([0, -0.065, 0], [0, 0.04, 0], 0.017, 0.017, 5)], "black"),
        ...paint([lathe([0, 0.034, 0], [0, 0.05, 0], [[0, 0.04], [1, 0.05]], 7), tube([[0, 0.036, 0.044], [0, -0.02, 0.062], [0, -0.07, 0.022]], [0.009, 0.01, 0.009], 4)], "amber"),
        ...fine([...paint([tube([[0, 0.08, 0.008], [0, 0.22, 0.019], [0, 0.38, 0.01], [0, 0.5, -0.016]], [0.008, 0.008, 0.008, 0.005], 4)], "ironDark"), ...paint([ball([0, -0.074, 0.002], 0.022, 0)], "gold")]),
      ],
      { at, turn },
    ),
  );

// ---------- Captain Marisol Vance ----------

/** Captain Marisol Vance: a feathered bicorne and a long coat, pistol levelled, sabre raised. */
const marisolVance = (): Part[] => {
  const pelvis: V3 = [0, 0.49, 0];
  const body = human(
    { pelvis, lean: 3, twist: -24, look: 20, handL: [0.1, 0.8, 0.38], handR: [-0.35, 0.98, -0.02], elbowR: [-1, -0.3, -0.5], footL: [0.09, 0, 0.15], footR: [-0.1, 0, -0.13] },
    { shoulders: 0.168, bulk: 0.96 },
  );
  const swept = (a: number) => [0.108 + 0.14 * Math.abs(Math.sin(a)) ** 3, 0.12 * Math.cos(a) ** 2 - 0.02 * Math.abs(Math.sin(a))] as const;
  // The long coat, open in front, wider and more folded towards its hem.
  const coat = (rows: Level[]) => wrap(30, 330, rows, { cols: 14, thick: 0.016, folds: 6 });
  return [
    ...dressed(body, { hips: "white", chest: "coat", sleeve: "coat", hand: "leather", thigh: "white", shin: "boot", foot: "boot" }),
    ...features(body, "hairBrown"),
    ...shortHair(body, "hairBrown", true),
    ...bootTops(body, "boot", 0.07),
    ...coatTrim(body),
    ...body.onHead([
      // A long tail of red-brown hair.
      ...paint([tube([[0, 0.02, -0.085], [0.01, -0.04, -0.13], [0.03, -0.14, -0.14], [0.05, -0.24, -0.11]], [0.026, 0.038, 0.034, 0.004], 5)], "hairBrown"),
      // The bicorne: its brim swept up front and back, low at the sides, with a feather.
      ...paint([skirt([[0.115, 0.04, 0.04], [0.095, 0.086, 0.08], [0.04, 0.095, 0.1]], 10), brim(0.09, 0.045, swept, 16)], "coatDark"),
      ...gear(feather([0.07, 0.12, 0.085], 0.24, "amber", -14)),
      ...fine([
        ...paint([brimEdge(0.054, swept, 16)], "gold"),
        ...paint([lathe([0.07, 0.11, 0.106], [0.07, 0.11, 0.126], [[0, 0.026], [1, 0.02]], 8)], "gold"),
      ]),
    ]),
    ...body.onChest([
      // Amber epaulettes with a fringe.
      ...both([
        ...paint([skirt([[0.02, 0.052, 0.05], [0.004, 0.07, 0.066], [-0.012, 0.068, 0.064]], 8)].flatMap((p) => place([p], { at: [0.18, 0.358, 0], turn: [0, 0, -12] })), "amber"),
        ...fine(paint([place([skirt([[-0.012, 0.064, 0.062], [-0.05, 0.068, 0.066, 0, 0.007]], 16, 8)], { at: [0.18, 0.358, 0], turn: [0, 0, -12] })[0]!], "gold")),
      ]),
      ...paint([wrap(20, 58, [[0.33, 0.12, 0.09], [0.24, 0.155, 0.122], [0.13, 0.13, 0.1]], { cols: 2, thick: 0.012 }), wrap(-58, -20, [[0.33, 0.12, 0.09], [0.24, 0.155, 0.122], [0.13, 0.13, 0.1]], { cols: 2, thick: 0.012 })], "coatDark"),
    ]),
    ...place(
      [
        ...paint([coat([[0.11, 0.13, 0.1], [0, 0.158, 0.13, -0.004, 0.004], [-0.14, 0.198, 0.178, -0.014, 0.014], [-0.29, 0.236, 0.212, -0.03, 0.022]])], "coat"),
        ...fine(paint([coat([[-0.262, 0.232, 0.208, -0.027, 0.021], [-0.293, 0.24, 0.216, -0.03, 0.022]])], "amber")),
        // The loose end of her sash.
        ...paint([spine([[0.112, 0.08, 0.026, 0.01], [0.15, -0.03, 0.03, 0.01], [0.17, -0.15, 0.036, 0.008]], { sides: 4, x: 0.05 })], "amber"),
      ],
      { at: pelvis, turn: [0, -8, 0] },
    ),
    ...belted(pelvis, "amber", [0.142, 0.112], 0.1),
    ...pistol(body.handL, [0, 0, 0]),
    ...sabre(body.handR, [24, 0, 18]),
  ];
};

// ---------- Concord Fusiliers ----------

/** A Concord Fusilier firing: cocked hat, crossbelts and pack, musket levelled. `kneeling` takes the front rank's stance. */
function fusilier(kneeling: boolean): Part[] {
  const pose = aiming(kneeling);
  const body = human(pose);
  // A cocked hat: three corners, one to the front, its sides turned up between them.
  const cocked = (a: number) => [0.16 + 0.042 * Math.cos(3 * a), 0.048 - 0.038 * Math.cos(3 * a)] as const;
  return [
    ...soldier(body, kneeling ? { hair: "hairBrown", skin: "skin" } : { hair: "hair", skin: "skinTan" }),
    ...coatTrim(body),
    ...body.onHead([
      ...paint([skirt([[0.128, 0.03, 0.034], [0.108, 0.074, 0.08], [0.04, 0.09, 0.098]], 10), brim(0.09, 0.044, cocked)], "coatDark"),
      ...paint([lathe([0.086, 0.1, 0.07], [0.1, 0.1, 0.086], [[0, 0.028], [1, 0.022]], 7)], "amber"),
      ...fine([
        ...paint([brimEdge(0.052, cocked)], "gold"),
        ...paint([tube([[0, -0.03, -0.09], [0, -0.09, -0.108], [0, -0.16, -0.1]], [0.018, 0.022, 0.006], 5)], kneeling ? "hairBrown" : "hair"),
      ]),
    ]),
    ...coatTails(pose.pelvis, strideOf(pose) * (kneeling ? 0.6 : 1), kneeling ? -0.08 : -0.13),
    ...belted(pose.pelvis, "leather", [0.146, 0.118], 0.095),
    ...crossbelts(body, "white"),
    ...knapsack(body),
    ...pouch(pose.pelvis),
    ...longGun(body.handR, AIM_TURN, 0.6, 0.2),
  ];
}

// ---------- Harrow Line Riflemen ----------

/** A Rifleman in his shako and crossbelts, with a pack and a long, slim rifle. */
const rifleman = (pose: Stance, look: Face, rifleTurn: (b: Human) => V3): Part[] => {
  const body = human(pose);
  return [
    ...soldier(body, look),
    ...coatTrim(body),
    ...shako(body),
    ...coatTails(pose.pelvis, strideOf(pose), -0.07),
    ...belted(pose.pelvis, "leather", [0.146, 0.118], 0.095),
    ...crossbelts(body, "white"),
    ...knapsack(body),
    ...pouch(pose.pelvis),
    ...longGun(body.handR, rifleTurn(body), 0.72, 0.17),
  ];
};

const riflemanAiming = () => rifleman(aiming(false), { hair: "hair", skin: "skin" }, () => AIM_TURN);

/** A Rifleman at the ready, rifle held across the chest. */
const riflemanReady = () =>
  rifleman({ pelvis: [0, 0.5, 0], twist: 12, look: -8, handR: [-0.13, 0.6, 0.17], handL: [0.13, 0.86, 0.19], footL: [0.09, 0, 0.05], footR: [-0.09, 0, -0.03] }, { hair: "hairBrown", skin: "skinTan" }, (b) => pointing(b.handR, b.handL));

// ---------- Gatewarden Pikemen ----------

/** A pike from its butt to its point, with steel straps below the head. */
const pike = (butt: V3, tip: V3): Part[] =>
  gear([
    ...paint([lathe(butt, tip, [[0, 0.017], [0.9, 0.014]], 6)], "wood"),
    ...paint([lathe(butt, tip, [[0.88, 0.014], [0.89, 0.022], [0.905, 0.04], [1, 0]], 4)], "steel"),
    ...fine([...paint([lathe(butt, tip, [[0.76, 0.019], [0.89, 0.02]], 6), lathe(butt, tip, [[0, 0.022], [0.03, 0.02]], 6)], "steel"), ...paint([lathe(butt, tip, [[0.36, 0.02], [0.45, 0.02]], 6)], "leather")]),
  ]);

/** A Pikeman: a shako, a steel breastplate over the coat, and a short sword at the hip. */
function pikeman(pose: Stance, look: Face, held: Part[]): Part[] {
  const body = human(pose, { shoulders: 0.178, bulk: 1.03 });
  return [
    ...soldier(body, look),
    ...coatTrim(body),
    ...shako(body),
    ...body.onChest([
      ...paint([skirt([[0.352, 0.09, 0.076], [0.31, 0.152, 0.112, 0.004], [0.23, 0.17, 0.134, 0.01], [0.15, 0.144, 0.116, 0.006], [0.095, 0.142, 0.112, 0.002]], 12)], "steel"),
      ...fine([
        ...paint([tube([[0, 0.342, 0.09], [0, 0.24, 0.146], [0, 0.11, 0.118]], [0.005, 0.008, 0.005], 4), skirt([[0.112, 0.147, 0.118, 0.002], [0.09, 0.15, 0.12, 0.002]], 12)], "ironDark"),
        ...paint(both([stud([0.1, 0.315, 0.098], 0.02), stud([0.118, 0.15, 0.086], 0.018)]), "gold"),
      ]),
    ]),
    ...both(chestStrap(body, [0.115, 0.36], [0.115, 0.29], 0.036, "leather", { shoulders: 0.2, bulk: 1.18 })),
    ...coatTails(pose.pelvis, strideOf(pose), -0.1),
    ...belted(pose.pelvis, "leather", [0.15, 0.12], 0.085),
    ...pouch(pose.pelvis),
    // A short sword in its scabbard at the left hip.
    ...gear(
      place(
        [
          ...paint([lathe([0, -0.27, 0], [0, 0.02, 0], [[0, 0.008], [0.1, 0.02], [1, 0.024]], 5)], "black"),
          ...paint([limb([0, 0.03, 0], [0, 0.11, 0], 0.014, 0.014, 5), box([0.02, 0.014, 0.08], [0, 0.03, 0])], "amber"),
        ],
        { at: [pose.pelvis[0] + 0.165, pose.pelvis[1] + 0.05, pose.pelvis[2] + 0.01], turn: [38, 0, 4] },
      ),
    ),
    ...held,
  ];
}

/** A Pikeman on guard, pike upright. */
const pikemanGuarding = () =>
  pikeman(
    { pelvis: [0, 0.5, 0], handR: [-0.27, 0.72, 0.1], handL: [0.2, 0.56, 0.06], elbowL: [1, -0.3, -0.6], footL: [0.09, 0, 0.04], footR: [-0.09, 0, -0.02] },
    { hair: "hair", skin: "skin" },
    pike([-0.27, 0, 0.1], [-0.27, 1.9, 0.1]),
  );

/** A Pikeman braced low to receive a charge, pike slanting forward from his back foot. */
const pikemanBraced = () =>
  pikeman(
    { pelvis: [0, 0.36, 0], lean: 12, twist: -30, look: 26, handL: [-0.058, 0.58, 0.27], handR: [-0.082, 0.366, 0.052], footL: [0.08, 0, 0.3], footR: [-0.1, 0, -0.26] },
    { hair: "hairBrown", skin: "skinTan" },
    pike([-0.12, 0.02, -0.3], [0, 1.1, 0.8]),
  );

// ---------- Sister Maren Holloway ----------

/** Sister Maren Holloway: veil and apron over a long field coat, a lantern raised, a pistol kept low. */
const sisterMaren = (): Part[] => {
  const pelvis: V3 = [0, 0.5, 0];
  const body = human(
    { pelvis, twist: 8, look: -6, handL: [0.27, 1.0, 0.16], elbowL: [1, -0.6, -0.2], handR: [-0.25, 0.54, 0.14], footL: [0.08, 0, 0.06], footR: [-0.09, 0, -0.03] },
    { shoulders: 0.156, bulk: 0.9 },
  );
  const [x, y, z] = body.handL;
  const gown: Level[] = [[0.12, 0.106, 0.08], [0, 0.138, 0.108, 0, 0.003], [-0.2, 0.18, 0.146, 0, 0.012], [-0.42, 0.22, 0.186, -0.006, 0.02]];
  const over = (rows: readonly Level[], grow: number): Level[] => rows.map(([h, w, d, m]) => [h, w + grow, d + grow, m]);
  return [
    ...dressed(body, { chest: "coat", sleeve: "coat", hand: "skin", foot: "boot" }),
    ...features(body, "hairBrown"),
    ...([0, 1] as const).flatMap((side) => onForearm(body, side, [[0.74, 0.046], [0.93, 0.046]], "white", 7)),
    ...body.onHead([
      // The veil frames her face and falls over her shoulders.
      ...paint(
        [
          skirt([[0.118, 0.03, 0.034, -0.014], [0.1, 0.07, 0.076, -0.012], [0.056, 0.092, 0.099, -0.008]], 12),
          wrap(48, 312, [[0.06, 0.092, 0.099, -0.008], [-0.03, 0.1, 0.1, -0.014], [-0.11, 0.118, 0.1, -0.024, 0.004], [-0.22, 0.17, 0.11, -0.05, 0.01], [-0.34, 0.176, 0.1, -0.09, 0.016]], { cols: 10, thick: 0.02, folds: 5 }),
        ],
        "white",
      ),
      ...fine(paint([wrap(44, 316, [[0.075, 0.094, 0.101, -0.008], [0.05, 0.097, 0.104, -0.008]], { cols: 8, thick: 0.014 }), wrap(-44, 44, [[0.084, 0.086, 0.094, -0.008], [0.058, 0.093, 0.1, -0.008]], { cols: 4, thick: 0.012 })], "coatLight")),
    ]),
    ...place(
      [
        ...paint([skirt(gown, 16, 8)], "coat"),
        // A plain white apron down the front of the coat.
        ...paint([wrap(-30, 30, over(gown, 0.014).slice(0, 4).map(([h, w, d, m]): Level => [h, w + 0.004, d + (0.12 - h) * 0.03, m]), { cols: 4, thick: 0.02 })], "white"),
        ...fine([
          ...paint([skirt([[-0.395, 0.218, 0.184, -0.005, 0.019], [-0.424, 0.226, 0.192, -0.006, 0.02]], 16, 8)], "coatDark"),
          ...paint([tube([[0, 0.05, 0.12], [0, -0.18, 0.17], [0, -0.4, 0.214]], [0.004, 0.004, 0.004], 3)], "powder"),
        ]),
      ],
      { at: pelvis },
    ),
    ...body.onChest(paint([wrap(-34, 34, [[0.33, 0.128, 0.09], [0.24, 0.15, 0.118], [0.1, 0.114, 0.1]], { cols: 4, thick: 0.02 })], "white")),
    ...belted(pelvis, "leather", [0.13, 0.11], 0.1),
    ...chestStrap(body, [0.1, 0.33], [-0.12, 0.06], 0.026, "leather", { shoulders: 0.175, bulk: 1.05, out: 0.014 }),
    ...body.onChest([
      ...paint([box([0.075, 0.13, 0.14], [-0.175, 0, 0.02])], "leather"),
      ...fine([...paint([box([0.082, 0.06, 0.148], [-0.175, 0.038, 0.02])], "wood"), ...paint([stud([-0.217, 0.012, 0.02], 0.026)], "gold")]),
    ]),
    // The lantern: glass between a steel cap and foot, hanging from its ring.
    ...gear([
      ...paint([lathe([x, y - 0.07, z], [x, y - 0.115, z], [[0, 0.014], [0.6, 0.05], [1, 0.054]], 6), lathe([x, y - 0.225, z], [x, y - 0.245, z], [[0, 0.056], [1, 0.05]], 6), tube([[x - 0.03, y - 0.085, z], [x - 0.03, y - 0.02, z], [x, y + 0.004, z], [x + 0.03, y - 0.02, z], [x + 0.03, y - 0.085, z]], [0.006, 0.006, 0.006, 0.006, 0.006], 3)], "steel"),
      ...paint([lathe([x, y - 0.115, z], [x, y - 0.225, z], [[0, 0.038], [0.5, 0.046], [1, 0.042]], 6)], "glow"),
      ...fine(paint([0, 1, 2, 3, 4, 5].map((i) => { const a = (i / 6) * Math.PI * 2; return limb([x + Math.cos(a) * 0.05, y - 0.11, z + Math.sin(a) * 0.05], [x + Math.cos(a) * 0.05, y - 0.23, z + Math.sin(a) * 0.05], 0.005, 0.005, 3); }), "ironDark")),
    ]),
    ...pistol(body.handR, [25, 0, 0]),
  ];
};

// ---------- Sergeant Brannock ----------

/** Sergeant Brannock: a burly sapper winding up to throw a satchel charge, its fuse lit. */
const brannock = (): Part[] => {
  const pelvis: V3 = [0, 0.47, 0];
  const body = human(
    { pelvis, lean: 6, twist: -35, look: 30, handR: [-0.3, 0.95, -0.28], elbowR: [-1, 0, -0.5], handL: [0.2, 0.82, 0.36], footL: [0.1, 0, 0.24], footR: [-0.12, 0, -0.2] },
    { shoulders: 0.195, bulk: 1.2 },
  );
  const [x, y, z] = body.handR;
  return [
    ...dressed(body, { hips: "blanket", chest: "coat", sleeve: "coat", hand: "skin", thigh: "blanket", shin: "boot", foot: "boot" }),
    ...features(body, "hairBrown"),
    ...shortHair(body, "hairBrown", true),
    ...bootTops(body, "boot", 0.078),
    ...body.onHead([
      // A round sapper's helmet with a rolled brim, and a full beard.
      ...paint([skirt([[0.15, 0.03, 0.034], [0.13, 0.072, 0.078], [0.085, 0.096, 0.104], [0.04, 0.102, 0.11]], 12), brim(0.096, 0.03, () => [0.142, 0.006], 12, 0.018)], "coatDark"),
      ...paint(
        [
          wrap(-86, 86, [[-0.012, 0.083, 0.086, 0], [-0.075, 0.084, 0.1, 0.006, 0.004], [-0.16, 0.066, 0.084, 0.034, 0.008], [-0.27, 0.014, 0.024, 0.07]], { cols: 6, thick: 0.03, folds: 3 }),
          ...both([lathe([0.002, -0.032, 0.096], [0.07, -0.05, 0.082], [[0, 0.014], [0.5, 0.017], [1, 0.003]], 5)]),
        ],
        "hairBrown",
      ),
      ...fine(paint([skirt([[0.066, 0.102, 0.11], [0.046, 0.104, 0.112]], 12)], "steel")),
    ]),
    ...body.onChest([
      ...paint([skirt([[0.4, 0.072, 0.066], [0.34, 0.12, 0.094]], 9)], "coatDark"),
      // A padded guard over his throwing side's shoulder.
      ...paint(
        [lathe([0.13, 0.4, 0], [0.29, 0.21, 0.01], [[-0.05, 0.04], [0.2, 0.092], [0.55, 0.112], [0.8, 0.106]], 9)],
        "coatLight",
      ),
      ...fine(paint([0.35, 0.6].map((t) => lathe([0.13, 0.4, 0], [0.29, 0.21, 0.01], [[t, t < 0.5 ? 0.107 : 0.116], [t + 0.05, t < 0.5 ? 0.11 : 0.115]], 9)), "coatDark")),
      // The bib of his leather apron, and its straps.
      ...paint([wrap(-44, 44, [[0.315, 0.158, 0.128], [0.22, 0.18, 0.152], [0.1, 0.156, 0.126]], { cols: 5, thick: 0.02 })], "leather"),
      ...fine([...paint(both([stud([0.085, 0.3, 0.12], 0.024)]), "gold"), ...paint([box([0.09, 0.07, 0.014], [0, 0.23, 0.155])], "wood")]),
    ]),
    ...both(chestStrap(body, [0.09, 0.36], [0.085, 0.29], 0.03, "leather", { shoulders: 0.2, bulk: 1.3 })),
    ...place(
      [
        ...paint([wrap(-52, 52, [[0.11, 0.158, 0.124], [-0.02, 0.182, 0.17], [-0.14, 0.196, 0.222], [-0.24, 0.2, 0.255, 0, 0.006]], { cols: 6, thick: 0.02, folds: 2 })], "leather"),
        ...paint([skirt([[0.11, 0.15, 0.114], [-0.05, 0.172, 0.142]], 12)], "blanket"),
        ...fine([...paint([wrap(-52, 52, [[-0.215, 0.201, 0.25, 0, 0.005], [-0.242, 0.205, 0.26, 0, 0.006]], { cols: 6, thick: 0.02, folds: 2 }), box([0.1, 0.08, 0.012], [0.07, -0.06, 0.2])], "wood")]),
      ],
      { at: pelvis },
    ),
    ...belted(pelvis, "boot", [0.168, 0.138], 0.09),
    // A short spade hangs at his hip.
    ...gear(
      place(
        [
          ...paint([limb([0, -0.14, 0], [0, 0.16, 0], 0.014, 0.014, 5), limb([0, 0.16, -0.035], [0, 0.16, 0.035], 0.012, 0.012, 5)], "wood"),
          ...paint([cut([[-0.055, -0.13], [0.055, -0.13], [0.062, -0.24], [0.034, -0.27], [-0.034, -0.27], [-0.062, -0.24]], 0.016)], "steel"),
        ],
        { at: [0.2, 0.44, 0.04], turn: [-10, 0, 8] },
      ),
    ),
    // The satchel charge, its flap buckled and its fuse burning.
    ...gear([
      ...paint([box([0.18, 0.15, 0.1], [x, y + 0.075, z - 0.01])], "leather"),
      ...paint([box([0.188, 0.07, 0.108], [x, y + 0.12, z - 0.01])], "wood"),
      ...paint([tube([[x + 0.04, y + 0.15, z], [x + 0.06, y + 0.22, z - 0.01], [x + 0.1, y + 0.25, z - 0.02]], [0.008, 0.008, 0.007], 4)], "powder"),
      ...paint([ball([x + 0.112, y + 0.262, z - 0.02], 0.024, 0)], "glow"),
      ...fine([...paint([stud([x, y + 0.09, z + 0.046], 0.028)], "gold"), ...paint([[0.15, 0.29, 0], [0.12, 0.31, -0.05], [0.08, 0.3, 0.02]].map(([a, b, c]) => ball([x + a!, y + b!, z + c!], 0.01, 0)), "glow")]),
    ]),
  ];
};

// ---------- Concord Grenadiers ----------

/** A grenade with its fuse, lit or not. */
const grenade = (at: V3): Part[] =>
  gear([
    ...paint([ball(at, 0.052, 1)], "black"),
    ...paint([lathe([at[0], at[1] + 0.04, at[2]], [at[0], at[1] + 0.066, at[2]], [[0, 0.02], [1, 0.016]], 6)], "steel"),
    ...paint([tube([[at[0], at[1] + 0.06, at[2]], [at[0] + 0.012, at[1] + 0.09, at[2]], [at[0] + 0.036, at[1] + 0.104, at[2]]], [0.006, 0.006, 0.005], 3)], "powder"),
    ...paint([ball([at[0] + 0.044, at[1] + 0.11, at[2]], 0.016, 0)], "glow"),
  ]);

/** A Grenadier: a tall mitre cap with an amber front, crossbelts and a pouch of grenades. */
function grenadier(pose: Stance, look: Face, held: Part[]): Part[] {
  const body = human(pose, { shoulders: 0.18, bulk: 1.03 });
  const front = (k: number): [number, number][] => [[-0.09, 0.034], [-0.094, 0.12], [-0.078, 0.2], [-0.04, 0.262], [0, 0.285], [0.04, 0.262], [0.078, 0.2], [0.094, 0.12], [0.09, 0.034]].map(([x, y]) => [x! * k, 0.15 + (y! - 0.15) * k]);
  return [
    ...soldier(body, look),
    ...coatTrim(body),
    ...body.onHead([
      ...paint([skirt([[0.26, 0.012, 0.012, -0.004], [0.2, 0.06, 0.05, -0.008], [0.11, 0.088, 0.092, -0.008], [0.036, 0.094, 0.1, -0.004]], 10)], "coatDark"),
      ...place(paint([cut(front(1), 0.026, "front")], "amber"), { at: [0, 0, 0.088], turn: [-6, 0, 0] }),
      ...paint([wrap(48, 312, [[0.066, 0.097, 0.104, -0.004], [0.034, 0.099, 0.106, -0.004]], { cols: 8, thick: 0.014 })], "amber"),
      ...gear(paint([ball([0, 0.275, 0.02], 0.026, 0)], "white")),
      // At high quality: a dark panel with a gold badge on the cap's front.
      ...fine(place([...paint([cut(front(0.72), 0.03, "front")], "coatDark"), ...paint([box([0.014, 0.085, 0.036], [0, 0.155, 0]), box([0.056, 0.014, 0.036], [0, 0.165, 0]), ball([0, 0.09, 0.012], [0.02, 0.02, 0.012], 0)], "gold")], { at: [0, 0, 0.088], turn: [-6, 0, 0] })),
    ]),
    ...coatTails(pose.pelvis, strideOf(pose)),
    ...belted(pose.pelvis, "leather", [0.148, 0.12], 0.095),
    ...crossbelts(body, "white"),
    ...pouch(pose.pelvis, -0.165),
    ...pouch(pose.pelvis, 0.165),
    ...held,
  ];
}

/** A Grenadier lobbing a grenade. */
const grenadierLobbing = () =>
  grenadier(
    { pelvis: [0, 0.49, 0], lean: -4, twist: -22, look: 18, handR: [-0.3, 1.02, -0.12], elbowR: [-1, -0.2, -0.5], handL: [0.2, 0.8, 0.3], footL: [0.09, 0, 0.2], footR: [-0.1, 0, -0.16] },
    { hair: "hair", skin: "skin" },
    grenade([-0.3, 1.09, -0.12]),
  );

/** A Grenadier lighting a fuse from a slow match. */
const grenadierLighting = () =>
  grenadier(
    { pelvis: [0, 0.5, 0], lean: 8, handL: [0.06, 0.7, 0.26], handR: [-0.09, 0.73, 0.23], footL: [0.09, 0, 0.05], footR: [-0.09, 0, -0.03] },
    { hair: "hairBrown", skin: "skinTan" },
    [...grenade([0.06, 0.77, 0.26]), ...gear([...paint([limb([-0.09, 0.73, 0.23], [0.02, 0.79, 0.3], 0.012, 0.009, 4)], "wood"), ...paint([ball([0.026, 0.795, 0.304], 0.013, 0)], "glow")])],
  );

// ---------- Brass Hussars ----------

/** How much smaller than life the Hussars' horses are, so horse and rider stand Height 6. */
const MOUNT = 0.84;
const BACK = 0.89 * MOUNT;

/** A Brass Hussar: a rider in a tall fur busby and a braided jacket on a galloping horse, sabre out. */
function hussar(pose: HorsePose, coats: [Paint, Paint], look: Face, sabreHand: V3, sabreTurn: V3): Part[] {
  const rider = human({
    pelvis: [0, BACK + 0.05, -0.04],
    lean: 12,
    handL: [0.07, BACK + 0.2, 0.2],
    handR: sabreHand,
    elbowR: [-1, -0.4, -0.3],
    footL: [0.24, BACK - 0.4, 0.08],
    footR: [-0.24, BACK - 0.4, 0.08],
    kneeL: [0.9, 0.2, 1],
    kneeR: [-0.9, 0.2, 1],
  });
  const [hx, hy, hz] = rider.handL;
  // The saddle cloth follows the horse's flanks, over its back.
  const cloth = (z: number, grow: number): V3[] => [[-0.19, -0.2], [-0.182, -0.07], [-0.12, 0.012], [0, 0.03], [0.12, 0.012], [0.182, -0.07], [0.19, -0.2]].map(([x, y]) => [x! * (1 + grow), BACK + y! + grow * 0.1, z]);
  const drape = (z0: number, z1: number, grow: number): Part => {
    const sheet = (g: number) => [cloth(z0, g), cloth((z0 + z1) / 2, g + 0.02), cloth(z1, g)];
    const [outer, inner] = [sheet(grow), sheet(grow - 0.08)];
    return shell(outer, inner);
  };
  return [
    ...place(horse(pose, ...coats), { scale: MOUNT }),
    ...paint([drape(-0.27, 0.13, 0)], "coat"),
    ...paint([spine([[-0.2, BACK + 0.08, 0.09, 0.03], [-0.06, BACK + 0.035, 0.12, 0.03], [0.09, BACK + 0.075, 0.08, 0.026]], { sides: 6 })], "leather"),
    ...dressed(rider, { hips: "white", chest: "coat", sleeve: "coat", hand: look.skin, thigh: "white", shin: "boot", foot: "boot", skin: look.skin }),
    ...features(rider, look.hair, look.skin),
    ...shortHair(rider, look.hair, true),
    ...([0, 1] as const).flatMap((side) => onForearm(rider, side, [[0.66, 0.052], [0.9, 0.05]], "amber", 7)),
    ...rider.onHead([
      ...paint([lathe([0, 0.032, -0.004], [0, 0.2, -0.01], [[0, 0.098], [0.12, 0.106], [0.9, 0.112], [1, 0.096]], 8)], "boot"),
      ...paint([lathe([0, 0.036, -0.004], [0, 0.062, -0.004], [[0, 0.106], [1, 0.11]], 8)], "amber"),
      ...gear(feather([0.03, 0.17, 0.08], 0.2, "amber", -6)),
      ...fine(paint([ball([0.03, 0.17, 0.094], [0.024, 0.024, 0.014], 0)], "gold")),
    ]),
    ...rider.onChest([
      ...paint([skirt([[0.388, 0.064, 0.06], [0.34, 0.088, 0.074]], 9)], "amber"),
      // Bars of braid across the jacket.
      ...paint([0.3, 0.255, 0.21, 0.165].map((y) => wrap(-38, 38, [[y + 0.007, 0.162, 0.118 - Math.abs(y - 0.23) * 0.22], [y - 0.007, 0.162, 0.118 - Math.abs(y - 0.23) * 0.22]], { cols: 2, thick: 0.012 })), "amber"),
      ...fine(paint([0.3, 0.255, 0.21, 0.165].map((y) => stud([0, y, 0.121 - Math.abs(y - 0.23) * 0.22], 0.016)), "gold")),
    ]),
    ...belted([0, BACK + 0.05, -0.04], "amber", [0.138, 0.106], 0.09),
    ...gear(paint(([1, -1] as const).map((s) => tube([[s * 0.045 * MOUNT, 0.96 * MOUNT, 0.77 * MOUNT], [s * 0.09, 0.93 * MOUNT, 0.5 * MOUNT], [hx + s * 0.02, hy, hz]], [0.007, 0.007, 0.007], 3)), "leather")),
    ...sabre(rider.handR, sabreTurn),
    // At high quality: the bridle, the cloth's amber edge and the stirrups.
    ...fine([
      ...place(paint([skirt([[0.02, 0.06, 0.064], [0, 0.06, 0.064]], 6)].flatMap((p) => place([p], { at: [0, 1.0, 0.745], turn: [48, 0, 0] })), "leather"), { scale: MOUNT }),
      ...paint([-0.27, 0.13].map((z) => tube(cloth(z, 0.03), cloth(z, 0).map(() => 0.013), 3)), "amber"),
      ...paint(([1, -1] as const).map((s) => box([0.07, 0.012, 0.03], [s * 0.24, BACK - 0.405, 0.1])), "steel"),
    ]),
  ];
}

// ---------- The units ----------

const UNITS = byLook({
  "marisol-vance": looks([marisolVance()], hero(5)),
  "brass-hussars": looks(
    [
      hussar(GALLOP, ["horse", "hairBrown"], { hair: "hair", skin: "skin" }, [-0.27, BACK + 0.64, 0.16], [30, 0, 14]),
      hussar(TROT, ["bay", "hair"], { hair: "hairBrown", skin: "skinTan" }, [-0.28, BACK + 0.46, 0.26], [48, 0, 10]),
    ],
    band(6),
  ),
  "concord-fusiliers": looks([fusilier(false), fusilier(true)], band(5)),
  "gatewarden-pikemen": looks([pikemanGuarding(), pikemanBraced()], band(5)),
  "sister-maren": looks([sisterMaren()], hero(5)),
  brannock: looks([brannock()], hero(5)),
  "concord-grenadiers": looks([grenadierLobbing(), grenadierLighting()], band(5)),
  "harrow-riflemen": looks([riflemanAiming(), riflemanReady()], band(5)),
});

/** The classic models. */
export const CONCORD: Record<string, UnitModel> = UNITS.classic;

/** The detailed, painted models. */
export const CONCORD_DETAILED: Record<string, UnitModel> = UNITS.detailed;
