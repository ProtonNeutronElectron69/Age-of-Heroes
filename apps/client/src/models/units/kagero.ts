import { ball, both, box, gear, lathe, limb, place, skirt, tube, wrap, type Level } from "../build";
import {
  band,
  bellSleeve,
  belted,
  blade,
  byLook,
  chestStrap,
  cone,
  cut,
  dressed,
  features,
  fine,
  fletched,
  greaves,
  hero,
  looks,
  onForearm,
  paint,
  robe,
  shortHair,
  star,
  strideOf,
  strungBow,
  turns,
} from "../dress";
import { human, type Human, type HumanBuild, type HumanPose } from "../human";
import type { Paint } from "../paint";
import { AIM_TURN, DRAWN, aiming, loosing } from "../poses";
import type { Part, UnitModel, V3 } from "../types";

/**
 * House Kagero's figures, made to match its redrawn cards: crimson armour in rows of plates over
 * dark cloth, amber sashes, pointed war hats and straw ones. Each builder makes the painted figure;
 * the classic model is the same shape without its paint or fine detail.
 */

type Stance = HumanPose & { pelvis: V3 };

// ---------- Shared by the house ----------

/** A long sword held at the hilt, blade up, with a round guard. */
const katana = (at: V3, turn: V3): Part[] =>
  gear(
    place(
      [
        ...paint([cut([[0.018, 0.05], [0.026, 0.3], [0.014, 0.52], [-0.03, 0.72], [-0.026, 0.52], [-0.012, 0.3], [-0.018, 0.05]], 0.014)], "steel"),
        ...paint([lathe([0, 0.036, 0], [0, 0.054, 0], [[0, 0.046], [1, 0.046]], 8)], "amber"),
        ...paint([limb([0, -0.17, -0.004], [0, 0.04, 0], 0.017, 0.018, 6)], "black"),
        // At high quality: the wrapping of the hilt and its cap, and the line of the temper.
        ...fine([...paint([-0.125, -0.07, -0.015].map((y) => limb([0, y, 0], [0, y + 0.014, 0], 0.021, 0.021, 5)), "lace"), ...paint([lathe([0, -0.185, 0], [0, -0.165, 0], [[0, 0.016], [1, 0.022]], 6)], "gold")]),
      ],
      { at, turn },
    ),
  );

/** A sword in its black scabbard, from its hilt to its end; `hilt` draws the grip too. */
const sheathed = (from: V3, to: V3, hilt = true): Part[] => {
  const on = (t: number): V3 => [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, from[2] + (to[2] - from[2]) * t];
  return gear([
    ...paint([lathe(from, to, [[hilt ? 0.28 : 0, 0.022], [0.95, 0.018], [1, 0.008]], 6)], "black"),
    ...(hilt ? [...paint([lathe(from, to, [[0, 0.016], [0.25, 0.018]], 5)], "leather"), ...paint([lathe(from, to, [[0.245, 0.044], [0.27, 0.044]], 8)], "amber")] : []),
    ...fine(paint([limb(on(0.4), on(0.43), 0.027, 0.027, 6)], "amber")),
  ]);
};

/** Plates that step out over one another, wrapped from one angle to another: the rows of an armour skirt or a shoulder guard. */
function lames(from: number, to: number, rows: readonly (readonly [y: number, w: number, d: number])[], step: number, p: Paint, cols: number): Part[] {
  const levels: Level[] = [];
  rows.forEach(([y, w, d], i) => {
    if (i) levels.push([y, w, d]);
    if (i < rows.length - 1) levels.push(i ? [y, w - step, d - step] : [y, w, d]);
  });
  return paint([wrap(from, to, levels, { cols, thick: 0.014 })], p);
}

/** Square shoulder guards of three rows of plates, laced along their edges. */
const shoulderGuards = (b: Human, x: number, size = 1): Part[] => {
  const rows = [[0.05, 0.03, 0.05], [-0.012, 0.075, 0.085], [-0.08, 0.092, 0.096], [-0.15, 0.106, 0.104]].map(([y, w, d]) => [y! * size, w! * size, d! * size] as const);
  return b.onChest(
    both(
      place(
        [
          ...lames(0, 180, rows, 0.012, "coatLight", 3),
          ...fine(paint(rows.slice(2).map(([y, w, d]) => wrap(0, 180, [[y + 0.016, w + 0.003, d + 0.003], [y + 0.004, w + 0.004, d + 0.004]], { cols: 3, thick: 0.01 })), "lace")),
        ],
        { at: [x, 0.33, 0], turn: [0, 0, 6] },
      ),
    ),
  );
};

/** A skirt of armour: panels of plates hanging from the belt, parted so the legs can move. */
function plateSkirt(pelvis: V3, stride: number, long: number, turn = 0): Part[] {
  const rows = [0, 0.5, 1].map((t) => [0.06 - long * t, 0.142 + t * 0.062, 0.112 + t * (0.05 + stride * 0.35)] as const);
  const panels = [0, 62, 118, 180, 242, 298];
  return place(
    [
      ...panels.flatMap((a) => lames(a - 27, a + 27, rows, 0.012, "coatLight", 2)),
      ...fine(paint(panels.flatMap((a) => rows.slice(2).map(([y, w, d]) => wrap(a - 27, a + 27, [[y + 0.018, w + 0.003, d + 0.003], [y + 0.006, w + 0.004, d + 0.004]], { cols: 2, thick: 0.01 }))), "lace")),
    ],
    { at: pelvis, turn: [0, turn, 0] },
  );
}

/** A breastplate in rows of small plates, with a dark collar. */
const cuirass = (b: Human, p: Paint = "coat"): Part[] =>
  b.onChest([
    ...paint([skirt([[0.35, 0.1, 0.08], [0.31, 0.15, 0.108, 0.004], [0.25, 0.166, 0.128, 0.008], [0.25, 0.158, 0.12, 0.008], [0.17, 0.152, 0.122, 0.006], [0.17, 0.144, 0.114, 0.005], [0.09, 0.138, 0.11, 0.002]], 10)], p),
    ...fine([
      ...paint([0.25, 0.17].map((y) => skirt([[y + 0.012, 0.166, 0.13, 0.007], [y, 0.167, 0.131, 0.007]].map(([h, w, d, z]): Level => [h!, w! - (0.25 - y) * 0.17, d! - (0.25 - y) * 0.07, z]), 10)), "lace"),
      ...paint([skirt([[0.392, 0.062, 0.058], [0.345, 0.094, 0.078]], 9)], "hakama"),
    ]),
  ]);

/** The house's flat war hat with its badge. */
const warHat = (b: Human): Part[] => [
  ...cone(b, 0.188, 0.115, "coatDark", 0.052),
  ...b.onHead([
    ...paint([ball([0, 0.1, 0.12], [0.03, 0.03, 0.018], 0)], "gold"),
    ...fine([
      ...paint([skirt([[0.059, 0.189, 0.189], [0.045, 0.19, 0.19]], 12)], "gold"),
      // The cords that tie it under the chin.
      ...paint(both([tube([[0.084, 0.05, 0.03], [0.07, -0.04, 0.05], [0.006, -0.094, 0.05]], [0.006, 0.006, 0.006], 3)]), "lace"),
    ]),
  ]),
];

/** Beads on a cord round the neck. */
const beads = (b: Human, p: Paint, size: number, w: number, d: number): Part[] =>
  b.onChest(paint([-66, -44, -22, 0, 22, 44, 66].map((a) => { const t = (a * Math.PI) / 180; return ball([Math.sin(t) * w, 0.352 - Math.cos(t) * w * 0.86, 0.066 + Math.cos(t) * d], size, 0); }), p));

// ---------- Lady Asagiri the Unbowed ----------

/** Lady Asagiri the Unbowed: a samurai in full armour and a horned helmet, sword raised at her shoulder. */
const ladyAsagiri = (): Part[] => {
  const pose: Stance = { pelvis: [0, 0.47, 0], lean: 4, twist: -18, look: 14, handR: [-0.2, 0.74, 0.1], handL: [-0.11, 0.65, 0.15], elbowR: [-1, -0.2, -0.4], footL: [0.1, 0, 0.2], footR: [-0.12, 0, -0.16] };
  const body = human(pose, { bulk: 1.05 });
  return [
    ...dressed(body, { hips: "hakama", chest: "coat", sleeve: "hakama", hand: "skin", thigh: "hakama", shin: "hakama", foot: "boot" }),
    ...features(body, "hair"),
    ...body.onHead([
      ...paint([tube([[0, -0.02, -0.1], [0.02, -0.09, -0.16], [0.05, -0.21, -0.19], [0.09, -0.35, -0.17]], [0.032, 0.046, 0.036, 0.004], 5)], "hair"),
      // The helmet: a ribbed bowl with a peak, and a neck guard of plates turned back beside the face.
      ...paint([skirt([[0.142, 0.022, 0.024], [0.122, 0.066, 0.07], [0.08, 0.096, 0.102], [0.032, 0.106, 0.114]], 10), wrap(-62, 62, [[0.046, 0.1, 0.108], [0.022, 0.114, 0.146]], { cols: 5, thick: 0.012 })], "coatDark"),
      ...lames(62, 298, [[0.034, 0.1, 0.108], [-0.018, 0.14, 0.138], [-0.07, 0.172, 0.162]], 0.014, "coatLight", 6),
      ...paint(both([place([box([0.012, 0.062, 0.07])], { at: [0.118, 0.012, 0.074], turn: [0, 34, -24] })[0]!]), "coatLight"),
      // The crest: two amber horns from a gold disc.
      ...gear(paint(both([tube([[0.03, 0.082, 0.104], [0.078, 0.125, 0.112], [0.11, 0.19, 0.108], [0.112, 0.265, 0.092]], [0.018, 0.02, 0.014, 0.002], 5)]), "amber")),
      ...paint([lathe([0, 0.084, 0.094], [0, 0.086, 0.12], [[0, 0.034], [1, 0.03]], 10)], "gold"),
      ...fine([
        ...paint([-45, 45].map((a) => place([tube([[0, 0.045, 0.112], [0, 0.088, 0.1], [0, 0.128, 0.064], [0, 0.146, 0.02]], [0.005, 0.005, 0.005, 0.004], 3)], { turn: [0, a, 0] })[0]!), "gold"),
        ...paint([wrap(62, 298, [[-0.054, 0.17, 0.16], [-0.068, 0.176, 0.166]], { cols: 6, thick: 0.012 })], "lace"),
      ]),
    ]),
    ...cuirass(body),
    ...shoulderGuards(body, 0.195, 1.16),
    ...greaves(body, pose, "coatLight", 0.07),
    ...plateSkirt(pose.pelvis, strideOf(pose), 0.22),
    ...belted(pose.pelvis, "amber", [0.15, 0.12], 0.075),
    // The loose end of her sash.
    ...place(paint([cut([[-0.03, 0.08], [0.024, 0.08], [0.036, -0.1], [-0.012, -0.12]], 0.012, "front")], "amber"), { at: [-0.07, 0.46, 0.142], turn: [-12, 0, -10] }),
    ...sheathed([0.15, 0.53, 0.14], [0.21, 0.45, -0.34], false),
    ...katana(body.handR, [-10, 0, 8]),
  ];
};

// ---------- Crimson Lotus Guard ----------

/** A Lotus Guard: a war hat, laminar armour over dark cloth, and a sword at her hip. */
function lotusGuard(pose: Stance, skin: Paint, held: (b: Human) => Part[]): Part[] {
  const { pelvis } = pose;
  const body = human(pose, { shoulders: 0.165, bulk: 0.95 });
  return [
    ...dressed(body, { hips: "hakama", chest: "coat", sleeve: "hakama", hand: skin, thigh: "hakama", shin: "hakama", foot: "boot", skin }),
    ...features(body, "hair", skin),
    ...shortHair(body, "hair", true),
    ...warHat(body),
    ...cuirass(body),
    ...shoulderGuards(body, 0.178),
    ...greaves(body, pose, "coatLight"),
    ...plateSkirt(pelvis, strideOf(pose), 0.2),
    ...belted(pelvis, "amber", [0.148, 0.118], 0.075),
    ...held(body),
  ];
}

/** A Lotus Guard on watch: spear grounded, a hand on the sword at her hip. */
const lotusGuardWatching = () =>
  lotusGuard(
    { pelvis: [0, 0.5, 0], twist: 8, look: -8, handR: [-0.27, 0.7, 0.1], handL: [0.165, 0.61, 0.2], footL: [0.09, 0, 0.04], footR: [-0.09, 0, -0.02] },
    "skin",
    () => [
      ...sheathed([0.155, 0.64, 0.27], [0.24, 0.44, -0.34]),
      ...gear([
        ...paint([lathe([-0.27, 0, 0.1], [-0.27, 1.42, 0.1], [[0, 0.017], [1, 0.014]], 6)], "wood"),
        ...place(paint([blade(0, 0.26, 0.036)], "steel"), { at: [-0.27, 1.4, 0.1] }),
        ...paint([lathe([-0.27, 1.32, 0.1], [-0.27, 1.42, 0.1], [[0, 0.02], [0.8, 0.026], [1, 0.02]], 6)], "gold"),
        ...fine(paint([lathe([-0.27, 1.3, 0.1], [-0.27, 1.2, 0.1], [[0, 0.018], [0.7, 0.04], [1, 0.03]], 7)], "coat")),
      ]),
    ],
  );

/** A Lotus Guard striking: stepping in, sword high in both hands. */
const lotusGuardStriking = () =>
  lotusGuard(
    { pelvis: [0, 0.46, 0], lean: 6, twist: -10, look: 8, handR: [-0.03, 1.04, 0.1], handL: [0.04, 0.96, 0.13], elbowR: [-1, 0, 0.5], elbowL: [1, 0, 0.5], footL: [0.09, 0, 0.24], footR: [-0.1, 0, -0.2] },
    "skinTan",
    (b) => [...sheathed([0.165, 0.52, 0.14], [0.23, 0.42, -0.34], false), ...katana(b.handR, [-32, 0, 0])],
  );

// ---------- Kagero Teppo Gunners ----------

/** A Teppo Gunner firing a matchlock from one of the aiming stances. */
function teppoGunner(kneeling: boolean): Part[] {
  const pose = aiming(kneeling);
  const { pelvis } = pose;
  const body = human(pose, { shoulders: 0.168, bulk: 0.96 });
  const skin: Paint = kneeling ? "skinTan" : "skin";
  return [
    ...dressed(body, { hips: "hakama", chest: "coat", sleeve: "hakama", hand: skin, thigh: "hakama", shin: "hakama", foot: "boot", skin }),
    ...features(body, "hair", skin),
    ...shortHair(body, "hair", true),
    ...warHat(body),
    ...cuirass(body),
    ...greaves(body, pose, "coatLight"),
    ...place(paint([skirt([[0.1, 0.136, 0.104], [-0.02, 0.166, 0.13], [-0.075, 0.176, 0.142 + strideOf(pose) * 0.14, 0, 0.01]], 14, 7)], "coat"), { at: pelvis }),
    ...belted(pelvis, "amber", [0.148, 0.118], 0.075),
    // Powder flasks on a cord, and a pouch at the hip.
    ...place([...paint([box([0.07, 0.11, 0.1], [-0.172, -0.02, -0.03])], "leather"), ...fine([...paint([box([0.076, 0.045, 0.106], [-0.172, 0.015, -0.03])], "wood"), ...paint([-0.05, 0.03].map((z) => lathe([0.17, -0.07, z], [0.165, 0.03, z], [[0, 0.02], [0.7, 0.022], [1, 0.012]], 6)), "black")])], { at: pelvis }),
    ...chestStrap(body, [0.1, 0.34], [-0.12, 0.1], 0.022, "lace", { bulk: 1.1, shoulders: 0.185 }),
    // The matchlock: a slim stock under a long steel barrel, its match glowing at the lock.
    ...gear(
      place(
        [
          ...paint([cut([[-0.23, -0.055], [-0.24, 0.02], [-0.08, 0.034], [0.02, 0.046], [0.5, 0.034], [0.5, 0.012], [0.06, -0.004], [-0.04, -0.02], [-0.13, -0.034]], 0.042)], "wood"),
          ...paint([lathe([0, 0.052, -0.04], [0, 0.052, 0.62], [[0, 0.024], [0.3, 0.02], [0.93, 0.018], [0.95, 0.025], [1, 0.025]], 6)], "steel"),
          ...paint([ball([-0.03, 0.09, 0.02], 0.014, 0)], "glow"),
          ...fine([
            ...paint([box([0.014, 0.03, 0.1], [-0.027, 0.03, 0]), tube([[-0.03, 0.04, -0.05], [-0.032, 0.085, -0.04], [-0.03, 0.088, 0.01]], [0.007, 0.007, 0.006], 4), ...[0.18, 0.36].map((z) => box([0.05, 0.052, 0.014], [0, 0.038, z]))], "gold"),
            ...paint([tube([[-0.03, 0.08, 0.01], [-0.06, 0.02, 0.04], [-0.05, -0.05, 0.02], [-0.02, -0.06, -0.04]], [0.006, 0.006, 0.006, 0.006], 3)], "lace"),
          ]),
        ],
        { at: body.handR, turn: AIM_TURN },
      ),
    ),
  ];
}

// ---------- Lady Suzume of the Long Bow ----------

/** Lady Suzume of the Long Bow: a tall bow at full draw, hair and headband streaming. */
const ladySuzume = (): Part[] => {
  const pose = loosing();
  const body = human(pose, { shoulders: 0.16, bulk: 0.9 });
  const legs = -78;
  return [
    ...dressed(body, { hips: "indigo", chest: "coat", sleeve: "coat", hand: "skin", thigh: "indigo", shin: "indigo", foot: "boot" }),
    ...features(body, "hair"),
    ...shortHair(body, "hair"),
    ...body.onHead([
      ...paint([lathe([0, 0.06, -0.07], [0, 0.085, -0.1], [[0, 0.045], [1, 0.03]], 6), tube([[0, 0.07, -0.08], [0, 0.07, -0.17], [0.01, -0.02, -0.26], [0.02, -0.17, -0.3], [0.02, -0.32, -0.27]], [0.03, 0.052, 0.056, 0.04, 0.004], 6)], "hair"),
      // An amber headband, its ends flying.
      ...paint([skirt([[0.062, 0.087, 0.095, -0.005], [0.036, 0.09, 0.098, -0.005]], 12), ...[1, -1].map((s) => tube([[s * 0.01, 0.05, -0.1], [s * 0.05, 0.075, -0.18], [s * 0.07, 0.03, -0.27], [s * 0.09, 0.04, -0.35]], [0.014, 0.017, 0.017, 0.004], 4))], "amber"),
    ]),
    // Wide trousers, gathered at the ankle.
    ...paint(
      ([0, 1] as const).flatMap((i) => {
        const foot = i ? pose.footR : pose.footL;
        const ankle: V3 = [foot[0], foot[1] + 0.05, foot[2]];
        return [lathe(body.knees[i], ankle, [[-0.5, 0.082], [0.1, 0.086], [0.6, 0.088], [0.9, 0.05]], 7)];
      }),
      "indigo",
    ),
    ...place([...paint([skirt([[0.12, 0.112, 0.086], [0, 0.15, 0.118], [-0.09, 0.166, 0.13, 0, 0.007]], 14, 7)], "coat"), ...belted([0, 0, 0], "amber", [0.13, 0.102], 0.09)], { at: [0, 0.5, 0], turn: [0, legs, 0] }),
    ...body.onChest([
      ...paint([skirt([[0.385, 0.062, 0.058], [0.335, 0.096, 0.078]], 9)], "hakama"),
      // A lacquered guard over her bow side.
      ...paint([wrap(8, 72, [[0.33, 0.118, 0.092], [0.24, 0.162, 0.126], [0.12, 0.14, 0.114]], { cols: 4, thick: 0.02 })], "coatLight"),
      // The quiver behind her hip, full of arrows.
      ...paint([lathe([-0.05, -0.06, -0.15], [0.03, 0.26, -0.15], [[0, 0.036], [1, 0.05]], 7)], "leather"),
      ...gear(paint([[-0.02, 0.01], [0.012, 0.018], [0.004, -0.018]].map(([x, z]) => limb([0.026 + x!, 0.24, -0.15 + z!], [0.046 + x! * 1.4, 0.35, -0.15 + z! * 1.4], 0.012, 0.018, 4)), "white")),
      ...fine([
        ...paint([[0.12, 0.042], [0.86, 0.052]].map(([t, r]) => lathe([-0.05, -0.06, -0.15], [0.03, 0.26, -0.15], [[t!, r!], [t! + 0.05, r!]], 7)), "gold"),
        ...paint([wrap(6, 74, [[0.138, 0.146, 0.12], [0.118, 0.144, 0.118]], { cols: 4, thick: 0.018 }), wrap(6, 74, [[0.232, 0.165, 0.13], [0.216, 0.163, 0.129]], { cols: 4, thick: 0.018 })], "lace"),
      ]),
    ]),
    ...chestStrap(body, [0.1, 0.33], [-0.11, 0.1], 0.022, "leather", { shoulders: 0.16, bulk: 0.95 }),
    ...onForearm(body, 0, [[0.3, 0.05], [0.88, 0.038]], "hakama", 7),
    ...onForearm(body, 1, [[0.7, 0.05], [0.9, 0.046]], "hakama", 7),
    ...gear([...strungBow(body.handL, 0.09, [0, 0, 0], 1.55, DRAWN[0]), ...fletched(...DRAWN)]),
  ];
};

// ---------- Kenzo the Lantern Monk ----------

/** Kenzo the Lantern Monk: robed and bead-hung under a wide straw hat, a paper lantern swinging from his staff. */
const kenzo = (): Part[] => {
  const pelvis: V3 = [0, 0.5, 0];
  const body = human({ pelvis, lean: 3, handR: [-0.276, 0.75, 0.168], handL: [0.05, 0.72, 0.2], elbowL: [0.6, -1, 0], footL: [0.08, 0, 0.05], footR: [-0.09, 0, -0.02] }, { shoulders: 0.168, bulk: 0.95 });
  const lamp: V3 = [-0.25, 1.05, 0.37];
  const on = (y: number): V3 => [lamp[0], lamp[1] + y, lamp[2]];
  return [
    ...dressed(body, { chest: "coat", sleeve: "coat", hand: "skinTan", foot: "leather", skin: "skinTan" }),
    ...features(body, "powder", "skinTan"),
    ...cone(body, 0.225, 0.145, "straw", 0.05),
    ...body.onHead(fine([...paint([0, 1, 2, 3, 4, 5].map((i) => { const a = (i / 6) * Math.PI * 2; return tube([[Math.sin(a) * 0.02, 0.198, Math.cos(a) * 0.02], [Math.sin(a) * 0.115, 0.132, Math.cos(a) * 0.115], [Math.sin(a) * 0.223, 0.057, Math.cos(a) * 0.223]], [0.004, 0.005, 0.005], 3); }), "wood"), ...paint([skirt([[0.058, 0.227, 0.227], [0.042, 0.227, 0.227]], 12)], "wood")])),
    ...paint([robe(pelvis, 0.228)], "coat"),
    ...place(fine(paint([skirt([[-0.445, 0.222, 0.188, -0.009, 0.021], [-0.47, 0.232, 0.197, -0.01, 0.022]], 16, 8)], "coatDark")), { at: pelvis }),
    ...([0, 1] as const).flatMap((side) => bellSleeve(body, side, "coat", "hakama")),
    // A dark stole across the chest, its end hanging below the belt.
    ...chestStrap(body, [0.115, 0.35], [-0.1, 0.12], 0.085, "hakama", { shoulders: 0.182, bulk: 1.04, out: 0.016 }),
    ...chestStrap(body, [0.115, 0.35], [-0.1, 0.12], 0.085, "hakama", { shoulders: 0.182, bulk: 1.04, out: 0.016, back: true }),
    ...place(paint([cut([[-0.05, 0.1], [0.05, 0.1], [0.075, -0.14], [0.01, -0.21], [-0.04, -0.12]], 0.016, "front")], "hakama"), { at: [-0.09, 0.49, 0.13], turn: [-14, -16, 0] }),
    ...belted(pelvis, "hakama", [0.128, 0.102], 0.09),
    ...body.onChest(paint([skirt([[0.388, 0.06, 0.056], [0.33, 0.098, 0.08]], 9)], "coatDark")),
    ...beads(body, "gold", 0.021, 0.115, 0.072),
    // The staff, its hooked top, and a ribbed paper lantern between black caps.
    ...gear([
      ...paint([lathe([-0.3, 0, 0.12], [-0.26, 1.3, 0.2], [[0, 0.02], [1, 0.016]], 6), tube([[-0.26, 1.29, 0.19], [-0.256, 1.3, 0.28], [-0.25, 1.27, 0.38]], [0.014, 0.013, 0.01], 5), limb([-0.25, 1.27, 0.37], on(0.12), 0.006, 0.006, 3), lathe(on(0.09), on(0.13), [[0, 0.05], [1, 0.034]], 8), lathe(on(-0.125), on(-0.09), [[0, 0.03], [1, 0.048]], 8)], "black"),
      ...paint([lathe(on(-0.095), on(0.095), [[0, 0.045], [0.25, 0.07], [0.5, 0.077], [0.75, 0.07], [1, 0.045]], 8)], "glow"),
      ...fine([...paint([-0.048, 0, 0.048].map((y) => lathe(on(y - 0.004), on(y + 0.004), [[0, y ? 0.074 : 0.08], [1, y ? 0.074 : 0.08]], 8)), "wood"), ...paint([limb(on(-0.12), on(-0.2), 0.012, 0.018, 5)], "coat")]),
    ]),
  ];
};

// ---------- Shirokage Ronin ----------

/** A Ronin: a straw hat, a plain crossed jacket and wide trousers. `coiled` is low with a hand on the hilt; otherwise he waits, blade loose at his side. */
function ronin(coiled: boolean): Part[] {
  const pelvis: V3 = [0, coiled ? 0.4 : 0.5, 0];
  const pose: Stance = {
    pelvis,
    lean: coiled ? 20 : 2,
    twist: coiled ? 20 : -8,
    look: coiled ? -16 : 10,
    handR: coiled ? [0.12, 0.52, 0.14] : [-0.25, 0.5, 0.06],
    handL: coiled ? [0.18, 0.47, 0.02] : [0.21, 0.56, 0.08],
    footL: coiled ? [0.1, 0, -0.22] : [0.09, 0, 0.05],
    footR: coiled ? [-0.1, 0, 0.24] : [-0.1, 0, -0.03],
  };
  const body = human(pose);
  const skin: Paint = coiled ? "skin" : "skinTan";
  const top: Paint = coiled ? "slate" : "umber";
  return [
    ...dressed(body, { hips: "hakama", chest: top, sleeve: top, hand: skin, thigh: "hakama", shin: "hakama", foot: "leather", skin }),
    ...features(body, "hair", skin),
    ...shortHair(body, "hair", true),
    ...cone(body, 0.2, 0.13, "straw", 0.052),
    ...body.onHead([
      ...paint([tube([[0, -0.02, -0.08], [0, -0.1, -0.13], [0, -0.21, -0.13]], [0.026, 0.034, 0.004], 5)], "hair"),
      ...fine([...paint([0, 1, 2, 3, 4, 5].map((i) => { const a = (i / 6) * Math.PI * 2; return tube([[Math.sin(a) * 0.018, 0.184, Math.cos(a) * 0.018], [Math.sin(a) * 0.102, 0.126, Math.cos(a) * 0.102], [Math.sin(a) * 0.198, 0.06, Math.cos(a) * 0.198]], [0.004, 0.005, 0.005], 3); }), "wood"), ...paint([skirt([[0.06, 0.202, 0.202], [0.044, 0.202, 0.202]], 12)], "wood")]),
    ]),
    // The jacket's crossed collar, and its hem under the sash.
    ...chestStrap(body, [0.075, 0.36], [-0.05, 0.12], 0.034, "powder", { out: 0.01 }),
    ...chestStrap(body, [-0.075, 0.36], [0.05, 0.12], 0.034, "powder", { out: 0.014 }),
    ...place(paint([skirt([[0.1, 0.134, 0.102], [0, 0.158, 0.124], [-0.09, 0.17, 0.142 + strideOf(pose) * 0.12, 0, 0.008]], 14, 7)], top), { at: pelvis }),
    ...([0, 1] as const).flatMap((side) => onForearm(body, side, [[-0.05, 0.052], [0.4, 0.066], [0.72, 0.07]], top, 7)),
    // Wide trousers, gathered over the boots.
    ...paint(
      ([0, 1] as const).map((i) => {
        const foot = i ? pose.footR : pose.footL;
        return lathe(body.knees[i], [foot[0], foot[1] + 0.05, foot[2]], [[-0.5, 0.088], [0.1, 0.092], [0.65, 0.094], [0.92, 0.05]], 7);
      }),
      "hakama",
    ),
    ...belted(pelvis, "amber", [0.144, 0.112], 0.09),
    ...fine(place(paint([cut([[-0.024, 0.08], [0.024, 0.08], [0.034, -0.08], [-0.014, -0.1]], 0.012, "front")], "amber"), { at: [0.05, pelvis[1] - 0.005, 0.13], turn: [-14, 0, 8] })),
    ...(coiled ? sheathed([0.115, 0.545, 0.29], [0.225, 0.39, -0.46]) : [...sheathed([0.165, 0.57, 0.14], [0.23, 0.42, -0.4], false), ...katana(body.handR, [112, 0, 0])]),
  ];
}

// ---------- The Ashfang Oni ----------

/** The Ashfang Oni: a horned, red-skinned brute in a tiger pelt, a studded club hefted high. */
const ashfangOni = (): Part[] => {
  const pelvis: V3 = [0, 0.47, 0];
  const build: HumanBuild = { shoulders: 0.25, bulk: 1.5 };
  const body = human({ pelvis, lean: 10, twist: -12, look: 10, handR: [-0.4, 1.06, 0.04], elbowR: [-1, -0.3, -0.4], handL: [0.32, 0.6, 0.28], footL: [0.17, 0, 0.14], footR: [-0.18, 0, -0.1] }, build);
  const hem: Level = [-0.225, 0.252, 0.212, 0.004, 0.03];
  return [
    ...dressed(body, { hips: "oni", chest: "oni", sleeve: "oni", hand: "oni", thigh: "oni", shin: "oni", foot: "oni", skin: "oni" }),
    // Heavy fists and feet.
    ...paint([ball(body.handL, 0.07, 0), ball(body.handR, 0.07, 0)], "oni"),
    ...body.onHead([
      // A broad face: a heavy brow, a flat nose and a jaw with tusks.
      ...paint([ball([0, -0.05, 0.022], [0.09, 0.056, 0.08], 1), lathe([-0.062, 0.032, 0.072], [0.062, 0.032, 0.072], [[0, 0.012], [0.5, 0.022], [1, 0.012]], 5), ball([0, -0.006, 0.092], [0.024, 0.02, 0.022], 0)], "oni"),
      ...paint(both([ball([0.034, 0.012, 0.08], [0.014, 0.009, 0.008], 0)]), "glow"),
      ...gear(paint(both([lathe([0.042, -0.07, 0.09], [0.052, 0.006, 0.112], [[0, 0.014], [0.5, 0.014], [1, 0]], 5)]), "bone")),
      // White horns, curving up from the brow.
      ...gear(paint(both([tube([[0.042, 0.07, 0.05], [0.076, 0.13, 0.07], [0.1, 0.2, 0.062], [0.104, 0.27, 0.04]], [0.03, 0.026, 0.016, 0.001], 6)]), "bone")),
      // A mane of black hair down to the shoulders.
      ...paint([skirt([[0.108, 0.03, 0.034, -0.01], [0.086, 0.076, 0.082, -0.01], [0.048, 0.094, 0.098, -0.008]], 10), wrap(62, 298, [[0.06, 0.09, 0.096, -0.008], [-0.04, 0.12, 0.12, -0.02, 0.006], [-0.16, 0.15, 0.14, -0.035, 0.014], [-0.27, 0.15, 0.12, -0.06, 0.03]], { cols: 10, thick: 0.034, folds: 5 })], "hair"),
      ...fine([...paint([box([0.074, 0.008, 0.01], [0, -0.056, 0.1])], "eye"), ...paint(both([0.07, 0.12].map((y, i) => lathe([0.05 + i * 0.024, y + 0.03, 0.058 + i * 0.01], [0.055 + i * 0.027, y + 0.044, 0.06 + i * 0.008], [[0, 0.03 - i * 0.005], [1, 0.029 - i * 0.005]], 6))), "belly")]),
    ]),
    // The muscles of the chest and belly.
    ...body.onChest([
      ...paint(both([ball([0.092, 0.262, 0.108], [0.108, 0.066, 0.058], 1)]), "oni"),
      ...fine([...paint([tube([[0, 0.3, 0.158], [0, 0.2, 0.172], [0, 0.11, 0.13]], [0.005, 0.005, 0.005], 3), ...both([tube([[0.012, 0.196, 0.168], [0.08, 0.186, 0.152], [0.15, 0.22, 0.12]], [0.005, 0.005, 0.004], 3), limb([0.01, 0.15, 0.155], [0.07, 0.146, 0.138], 0.005, 0.005, 3)])], "coatDark")]),
    ]),
    ...beads(body, "gold", 0.034, 0.165, 0.1),
    // The pelt round his hips, striped, with a ragged hem, under an amber belt.
    ...place(
      [
        ...paint([skirt([[0.12, 0.165, 0.126], [-0.06, 0.224, 0.176, 0, 0.004], hem], 18, 6)], "amber"),
        ...paint([15, 55, 95, 140, 180, 220, 265, 305, 345].map((a, i) => { const long = i % 2 ? 0.1 : 0.07; const at = (y: number, grow: number): Level => [y, 0.224 + (-0.06 - y) * 0.18 + grow, 0.176 + (-0.06 - y) * 0.21 + grow]; return wrap(a - 5, a + 5, [at(0.0, -0.002), at(-0.06, 0.012), at(-0.06 - long, 0.016)], { cols: 1, thick: 0.03 }); }), "hair"),
      ],
      { at: pelvis },
    ),
    ...place(belted([0, 0, 0], "gold", [0.176, 0.136], 0.09), { at: pelvis }),
    ...([0, 1] as const).flatMap((side) => onForearm(body, side, [[0.6, 0.074], [0.84, 0.068]], "leather", 7)),
    ...fine(([0, 1] as const).flatMap((side) => onForearm(body, side, [[0.68, 0.078], [0.75, 0.077]], "gold", 7))),
    // The iron club: longer and thicker to its head, set with studs.
    ...gear(
      place(
        [
          ...paint([lathe([0, -0.12, 0], [0, 0.72, 0], [[0, 0.04], [0.04, 0.03], [0.4, 0.045], [0.55, 0.078], [0.92, 0.104], [1, 0.07]], 8)], "lacquer"),
          ...paint([0.4, 0.5, 0.6].flatMap((y, row) => turns(4).map((a) => ball([Math.cos(a + row * 0.785) * (0.052 + y * 0.085), y, Math.sin(a + row * 0.785) * (0.052 + y * 0.085)], 0.02, 0))), "gold"),
          ...fine(paint([-0.05, 0.05].map((y) => lathe([0, y, 0], [0, y + 0.02, 0], [[0, 0.042], [1, 0.042]], 6)), "leather")),
        ],
        { at: body.handR, turn: [18, 0, 12] },
      ),
    ),
  ];
};

// ---------- Hollow Reed Shinobi ----------

/** A Shinobi in dark cloth from head to toe: only the eyes show between the wraps. */
function shinobi(pose: HumanPose, skin: Paint, held: (b: Human) => Part[]): Part[] {
  const body = human(pose, { shoulders: 0.145, bulk: 0.82 });
  const pelvis = pose.pelvis ?? [0, 0.5, 0];
  return [
    ...dressed(body, { hips: "night", chest: "night", sleeve: "night", forearm: "black", hand: "black", thigh: "night", shin: "black", foot: "boot", skin: "night" }),
    ...body.onHead([
      // The hood, with a slot for the eyes.
      ...paint([skirt([[0.108, 0.026, 0.03, -0.01], [0.088, 0.066, 0.072, -0.008], [0.04, 0.086, 0.094, -0.004]], 10), wrap(56, 304, [[0.042, 0.086, 0.094, -0.004], [-0.01, 0.086, 0.094, -0.004]], { cols: 6, thick: 0.02 }), skirt([[-0.004, 0.084, 0.093, 0], [-0.03, 0.082, 0.096, 0.004], [-0.076, 0.056, 0.07, 0.012], [-0.1, 0.05, 0.052, 0.004]], 10)], "night"),
      ...paint([wrap(-58, 58, [[0.042, 0.08, 0.088, 0], [-0.008, 0.08, 0.088, 0]], { cols: 4, thick: 0.012 })], skin),
      ...paint(both([ball([0.031, 0.015, 0.084], [0.013, 0.008, 0.007], 0)]), "eye"),
      // An amber band, its long ends flying behind.
      ...paint([skirt([[0.062, 0.084, 0.092, -0.005], [0.042, 0.09, 0.098, -0.004]], 12), ...[1, -1].map((s) => tube([[s * 0.012, 0.045, -0.098], [s * 0.04 + 0.02, 0.06, -0.17], [s * 0.05 + 0.03, 0.0, -0.25], [s * 0.07 + 0.03, -0.02, -0.33]], [0.013, 0.018, 0.017, 0.004], 4))], "amber"),
    ]),
    ...chestStrap(body, [0.07, 0.35], [-0.045, 0.12], 0.026, "black", { shoulders: 0.145, bulk: 0.82, out: 0.009 }),
    ...chestStrap(body, [-0.07, 0.35], [0.045, 0.12], 0.026, "black", { shoulders: 0.145, bulk: 0.82 }),
    ...place(
      [
        ...paint([skirt([[0.1, 0.108, 0.082], [0.02, 0.13, 0.1], [-0.05, 0.142, 0.116, 0, 0.006]], 12, 6)], "night"),
        ...belted([0, 0, 0], "amber", [0.114, 0.09], 0.09),
      ],
      { at: pelvis, turn: [0, pose.hips ?? 0, 0] },
    ),
    ...([0, 1] as const).flatMap((side) => fine(onForearm(body, side, [[0.3, 0.046], [0.36, 0.046]], "amber", 6).concat(onForearm(body, side, [[0.8, 0.04], [0.86, 0.038]], "amber", 6)))),
    ...fine(greaves(body, pose, "night", 0.052)),
    // A short sword across the back.
    ...gear(
      body.onChest([
        ...paint([lathe([-0.13, 0.42, -0.108], [0.12, 0.08, -0.118], [[0.3, 0.02], [1, 0.016]], 6)], "black"),
        ...paint([lathe([-0.13, 0.42, -0.108], [0.12, 0.08, -0.118], [[0, 0.015], [0.27, 0.016]], 5)], "leather"),
        ...place(paint([box([0.054, 0.014, 0.054])], "amber"), { at: [-0.06, 0.324, -0.11], turn: [0, 0, 36] }),
      ]),
    ),
    ...held(body),
  ];
}

/** A Shinobi crouched low, a star ready to throw and a knife held back. */
const shinobiCrouched = () =>
  shinobi(
    { pelvis: [0, 0.3, -0.04], lean: 28, twist: -20, look: 15, handL: [0.12, 0.62, 0.38], handR: [-0.25, 0.42, -0.12], elbowR: [-1, 0, -0.5], footL: [0.1, 0, 0.2], footR: [-0.1, 0, -0.2] },
    "skin",
    (b) => [
      ...gear(place(paint([star(4, 0.02, 0.062, 0.01), ball([0, 0, 0], [0.012, 0.012, 0.01], 0)], "steel"), { at: [b.handL[0] + 0.006, b.handL[1] + 0.052, b.handL[2] + 0.05], turn: [0, 60, 20] })),
      ...gear(place([...paint([cut([[0.018, 0.04], [0.016, 0.16], [-0.012, 0.25], [-0.016, 0.04]], 0.012)], "steel"), ...paint([limb([0, -0.04, 0], [0, 0.044, 0], 0.013, 0.013, 5)], "leather")], { at: b.handR, turn: [-115, 0, 0] })),
    ],
  );

/** A Shinobi standing side-on with a reed blowpipe to her lips. */
const shinobiBlowpipe = () =>
  shinobi(
    { hips: -72, twist: -78, look: 74, handL: [0.02, 0.9, 0.34], handR: [0, 0.9, 0.17], elbowR: [-0.3, -1, -0.3], footL: [0.02, 0, 0.15], footR: [-0.03, 0, -0.14], kneeL: [-0.4, 0, 1], kneeR: [-1, 0, 0.2] },
    "skinTan",
    () =>
      gear([
        ...paint([lathe([0, 0.915, 0.1], [0.025, 0.93, 0.7], [[0, 0.015], [1, 0.013]], 6)], "reed"),
        ...fine(paint([0.25, 0.5, 0.75].map((t) => lathe([0, 0.915, 0.1], [0.025, 0.93, 0.7], [[t, 0.018], [t + 0.02, 0.018]], 6)), "straw")),
      ]),
  );

// ---------- The units ----------

const UNITS = byLook({
  "lady-asagiri": looks([ladyAsagiri()], hero(5)),
  "hollow-reed-shinobi": looks([shinobiCrouched(), shinobiBlowpipe()], band(4)),
  "ashfang-oni": looks([ashfangOni()], hero(7)),
  "shirokage-ronin": looks([ronin(true), ronin(false)], band(5)),
  kenzo: looks([kenzo()], hero(5)),
  "teppo-gunners": looks([teppoGunner(false), teppoGunner(true)], band(5)),
  "lady-suzume": looks([ladySuzume()], hero(5)),
  "crimson-lotus-guard": looks([lotusGuardWatching(), lotusGuardStriking()], band(5)),
});

/** The classic models. */
export const KAGERO: Record<string, UnitModel> = UNITS.classic;

/** The detailed, painted models. */
export const KAGERO_DETAILED: Record<string, UnitModel> = UNITS.detailed;
