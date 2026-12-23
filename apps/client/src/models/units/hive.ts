import { ball, both, box, gear, lathe, limb, mirror, place, skirt, spine, tube, type Section } from "../build";
import {
  band,
  bellSleeve,
  belted,
  between,
  byLook,
  chestStrap,
  cut,
  dressed,
  fine,
  fletched,
  greaves,
  hero,
  looks,
  onForearm,
  paint,
  ragged,
  slitEyes,
  strideOf,
  strungBow,
  stud,
  turns,
} from "../dress";
import { human, type Human, type HumanPose } from "../human";
import type { Paint } from "../paint";
import { AIM_TURN, aiming } from "../poses";
import type { Part, UnitModel, V3 } from "../types";

/**
 * The Sunken Hive's figures, made to match its redrawn cards: grey-blue swamp folk with tall skulls
 * that sweep back and feelers for a mouth, in plated olive jerkins with lime spines. Each builder
 * makes the painted figure; the classic model is the same shape without its paint or fine detail.
 */

// ---------- Shared kit ----------

/** A tall skull that sweeps up and back to a point, narrow lit eyes, and feelers under the jaw. */
const alienHead = (b: Human, size = 1): Part[] =>
  b.onHead(
    place(
      [
        ...paint(
          [
            spine([[0.066, -0.062, 0.03, 0.034], [0.052, -0.022, 0.066, 0.064], [0.014, 0.034, 0.083, 0.086], [-0.07, 0.1, 0.074, 0.074], [-0.15, 0.156, 0.052, 0.048], [-0.22, 0.215, 0.026, 0.022], [-0.262, 0.274, 0.002, 0.002]], { sides: 9 }),
            ...both([
              tube([[0.014, -0.066, 0.08], [0.02, -0.12, 0.104], [0.016, -0.175, 0.096], [0.022, -0.2, 0.112]], [0.014, 0.014, 0.01, 0.002], 4),
              tube([[0.036, -0.056, 0.062], [0.054, -0.11, 0.084], [0.056, -0.155, 0.074]], [0.013, 0.012, 0.002], 4),
            ]),
          ],
          "alien",
        ),
        ...slitEyes("glowLime", 0.094),
        // At high quality: a ridge over the skull, and folds at its sides.
        ...fine(paint([tube([[0, 0.075, 0.084], [0, 0.145, 0.022], [0, 0.186, -0.075], [0, 0.23, -0.17]], [0.003, 0.008, 0.008, 0.002], 4), ...both([tube([[0.066, 0.05, 0.05], [0.076, 0.1, -0.02], [0.056, 0.16, -0.11]], [0.003, 0.007, 0.002], 3)])], "slate")),
      ],
      { scale: size },
    ),
  );

/** Lime spines down the back, written on the chest. */
const backSpines = (b: Human, count = 4): Part[] =>
  b.onChest(
    paint(
      Array.from({ length: count }, (_, i) => {
        const y = 0.31 - i * (0.24 / (count - 1));
        const z = [0.068, 0.1, 0.098, 0.082][Math.min(3, Math.round((i * 3) / (count - 1)))]!;
        return lathe([0, y, -z], [0, y + 0.035, -z - 0.085], [[0, 0.03], [1, 0]], 4);
      }),
      "lime",
    ),
  );

/** A jerkin of plates over the chest, down to the hips. */
const jerkin = (b: Human, pose: HumanPose, k: number): Part[] => [
  ...place(paint([skirt([[0.11, 0.112 * k, 0.086 * k], [0.02, 0.134 * k, 0.104 * k], [-0.07, 0.15 * k, 0.122 * k + strideOf(pose) * 0.12]], 12)], "coat"), { at: pose.pelvis ?? [0, 0.5, 0], turn: [0, pose.hips ?? 0, 0] }),
  ...b.onChest([
    ...paint([skirt([[0.372, 0.05 * k, 0.05 * k], [0.352, 0.078 * k, 0.066 * k]], 9)], "coatDark"),
    ...fine(paint([[0.28, 0.165, 0.106], [0.215, 0.152, 0.111], [0.15, 0.13, 0.099]].map(([y, w, d]) => skirt([[y! + 0.005, w! * k, d! * k, 0.003], [y! - 0.005, w! * k + 0.004, d! * k + 0.004, 0.003]], 12)), "coatDark")),
  ]),
];

/** One of the Hive's folk: bare grey-blue limbs, a plated jerkin, olive greaves and dark feet. */
function folk(pose: HumanPose, build: { shoulders: number; bulk: number }, thigh: Paint = "alien"): { body: Human; parts: Part[] } {
  const body = human(pose, build);
  return {
    body,
    parts: [
      ...dressed(body, { hips: thigh, chest: "coat", sleeve: "alien", hand: "alien", thigh, shin: "coatLight", foot: "boot", neck: "alien", skin: null }),
      ...alienHead(body),
      ...jerkin(body, pose, build.bulk),
      ...greaves(body, pose, "coatLight", 0.062 * build.bulk + 0.004),
      ...fine([
        ...paint(body.knees.map((k) => ball([k[0], k[1] + 0.006, k[2] + 0.016], [0.044, 0.05, 0.042], 0)), "coatLight"),
        ...([0, 1] as const).flatMap((side) => onForearm(body, side, [[0.6, 0.046 * build.bulk + 0.004], [0.9, 0.04 * build.bulk + 0.004]], "coatDark", 7)),
      ]),
    ],
  };
}

/** Drops and motes of glowing ooze. */
const motes = (points: readonly V3[], r: number): Part[] => paint(points.map((p, i) => ball(p, r * (1 - (i % 3) * 0.2), 0)), "glowLime");

// ---------- Hive Spawn ----------

/** A spine gun: a tapering shaft of living bone with a bead of venom at its tip. It points along +z. */
const spineGun = (at: V3, turn: V3): Part[] =>
  gear(
    place(
      [
        ...paint([lathe([0, 0.03, -0.24], [0, 0.045, 0.58], [[0, 0.036], [0.06, 0.056], [0.4, 0.052], [0.75, 0.034], [0.95, 0.014], [1, 0.012]], 7), tube([[0, 0.0, 0.0], [0, -0.05, -0.01], [0, -0.09, -0.04]], [0.02, 0.018, 0.012], 5)], "bone"),
        ...paint([ball([0, 0.046, 0.6], 0.024, 0)], "tongue"),
        ...paint([ball([0, 0.09, -0.06], [0.032, 0.036, 0.07], 0)], "glowLime"),
        ...fine([
          ...paint([0.02, 0.14, 0.26, 0.37].map((z, i) => limb([0, 0.036 + i * 0.002, z], [0, 0.036 + i * 0.002, z + 0.014], 0.055 - i * 0.006, 0.055 - i * 0.006, 7)), "pelt"),
          ...paint([-0.16, 0.08, 0.2].map((z) => lathe([0, 0.08, z], [0, 0.125, z - 0.03], [[0, 0.013], [1, 0]], 3)), "bone"),
        ]),
      ],
      { at, turn },
    ),
  );

function spawn(kneeling: boolean): Part[] {
  const build = { shoulders: 0.16, bulk: 0.88 };
  const { body, parts } = folk(aiming(kneeling), build);
  return [
    ...parts,
    ...backSpines(body),
    ...chestStrap(body, [0.09, 0.33], [-0.09, 0.1], 0.028, "leather", build),
    ...spineGun(body.handR, AIM_TURN),
    // At high quality: a pouch of spare spines on the strap.
    ...fine(body.onChest([...paint([box([0.06, 0.06, 0.04], [-0.05, 0.14, 0.105])], "leather"), ...paint([-0.015, 0.015].map((dx) => lathe([-0.05 + dx, 0.16, 0.108], [-0.05 + dx, 0.225, 0.112], [[0, 0.009], [1, 0]], 3)), "bone")])),
  ];
}

// ---------- Vothrek the Overmind ----------

/** Vothrek the Overmind: a vast lilac brain in a collar and a ragged robe, an orb of thought between its hands. */
const vothrek = (): Part[] => {
  const pelvis: V3 = [0, 0.49, 0];
  const body = human({ pelvis, handL: [0.09, 0.84, 0.24], handR: [-0.09, 0.84, 0.24], elbowL: [1, -0.4, -0.3], elbowR: [-1, -0.4, -0.3], footL: [0.08, 0, 0.04], footR: [-0.08, 0, -0.02] }, { shoulders: 0.165, bulk: 0.9 });
  const orb: V3 = [0, 0.9, 0.3];
  const eye = (grow: number) => cut([[-0.036 - grow, -0.012], [0.0, -0.02 - grow], [0.034 + grow, 0.004], [0.036 + grow, 0.026 + grow], [0.0, 0.012]], 0.02, "front");
  return [
    ...dressed(body, { chest: "coat", sleeve: "coatDark", hand: "brain", foot: "boot", neck: "brain", skin: null }),
    // The swollen brain: an egg with its point down, furrowed.
    ...body.onHead([
      ...paint([spine([[0.05, -0.08, 0.036, 0.04], [0.035, -0.03, 0.1, 0.1], [0.01, 0.05, 0.156, 0.15], [-0.01, 0.15, 0.182, 0.176], [-0.025, 0.25, 0.152, 0.15], [-0.03, 0.33, 0.082, 0.084], [-0.03, 0.36, 0.014, 0.016]], { sides: 12 })], "brain"),
      ...paint(
        both([
          tube([[0.014, -0.07, 0.088], [0.022, -0.14, 0.13], [0.018, -0.21, 0.126], [0.026, -0.25, 0.146]], [0.017, 0.017, 0.013, 0.002], 5),
          tube([[0.046, -0.06, 0.07], [0.07, -0.13, 0.108], [0.076, -0.2, 0.1]], [0.016, 0.015, 0.002], 5),
        ]),
        "brain",
      ),
      ...paint(both(place([eye(0.008)], { at: [0.055, 0.004, 0.132], turn: [-14, 24, 10] })), "black"),
      ...paint(both(place([eye(-0.004)], { at: [0.055, 0.004, 0.138], turn: [-14, 24, 10] })), "glowLime"),
      ...paint([ball([0, 0.075, 0.158], [0.022, 0.024, 0.014], 0)], "glowLime"),
      ...fine(
        paint(
          [
            tube([[0, 0.115, 0.166], [0, 0.2, 0.158], [0, 0.3, 0.09], [0, 0.366, -0.02], [0, 0.3, -0.14]], [0.003, 0.007, 0.007, 0.007, 0.003], 3),
            ...both([
              tube([[0.03, 0.1, 0.158], [0.065, 0.16, 0.156], [0.055, 0.24, 0.128], [0.1, 0.29, 0.06]], [0.003, 0.007, 0.007, 0.002], 3),
              tube([[0.065, 0.16, 0.156], [0.125, 0.14, 0.12], [0.165, 0.18, 0.05]], [0.006, 0.006, 0.002], 3),
              tube([[0.12, 0.05, 0.1], [0.155, 0.08, 0.03], [0.17, 0.13, -0.05]], [0.003, 0.007, 0.002], 3),
            ]),
          ],
          "shroud",
        ),
      ),
    ]),
    ...place(
      [
        ...paint([ragged(0, 360, [[0.13, 0.112, 0.086], [0.02, 0.132, 0.104, 0, 0.003], [-0.2, 0.18, 0.15, 0, 0.012], [-0.4, 0.232, 0.2, -0.01, 0.02]], 9, 0.07, 0.018)], "coatDark"),
        ...paint([skirt([[0.115, 0.122, 0.096], [0.07, 0.13, 0.103]], 14)], "lime"),
        ...fine(paint([cut([[-0.05, 0.06], [0.05, 0.06], [0.062, -0.3], [0, -0.37], [-0.062, -0.3]], 0.012, "front")].flatMap((p) => place([p], { at: [0, 0, 0.114], turn: [-11, 0, 0] })), "coat")),
      ],
      { at: pelvis },
    ),
    ...body.onChest([
      // A stiff collar, and a cloak from under it.
      ...paint([skirt([[0.4, 0.176, 0.138], [0.33, 0.156, 0.112], [0.29, 0.176, 0.12], [0.36, 0.09, 0.07]], 12)], "coatLight"),
      ...paint([ragged(98, 262, [[0.33, 0.16, 0.1, -0.01], [0.1, 0.21, 0.14, -0.035, 0.006], [-0.2, 0.255, 0.18, -0.06, 0.014], [-0.36, 0.28, 0.2, -0.08, 0.02]], 6, 0.08)], "coatDark"),
      ...fine(paint([[0.22, 0.15, 0.106], [0.16, 0.132, 0.1]].map(([y, w, d]) => skirt([[y! + 0.005, w!, d!, 0.003], [y! - 0.005, w! + 0.003, d! + 0.003, 0.003]], 10)), "coatDark")),
    ]),
    ...bellSleeve(body, 0, "coatDark", "coatLight"),
    ...bellSleeve(body, 1, "coatDark", "coatLight"),
    ...gear([
      ...paint([ball(orb, 0.078, 1)], "glowLime"),
      ...fine(paint(turns(7).map((a) => lathe([orb[0] + Math.cos(a) * 0.1, orb[1] + Math.sin(a) * 0.1, orb[2]], [orb[0] + Math.cos(a) * 0.14, orb[1] + Math.sin(a) * 0.14, orb[2]], [[0, 0.013], [1, 0]], 3)), "lime")),
    ]),
  ];
};

// ---------- Ixaru Mirestrider ----------

/** The strider: a fat, banded body on four stilt legs, its long neck drooping ahead. */
function strider(): Part[] {
  const line: Section[] = [[-0.36, 1.03, 0.06, 0.06], [-0.3, 1.02, 0.16, 0.13], [-0.14, 1.0, 0.215, 0.168], [0.06, 1.0, 0.215, 0.168], [0.22, 1.02, 0.165, 0.135], [0.31, 1.03, 0.08, 0.075]];
  const leg = (z: number): Part[] => {
    const [hip, knee, foot]: [V3, V3, V3] = [[0.14, 0.98, z * 0.19], [0.31, 0.62, z * 0.27], [0.27, 0.05, z * 0.33]];
    return [
      ...paint([lathe(hip, knee, [[0, 0.055], [0.3, 0.052], [1, 0.032]], 6), ball(knee, 0.042, 0), lathe(knee, foot, [[0, 0.032], [0.2, 0.034], [1, 0.022]], 6)], "leather"),
      ...paint([spine([[foot[2] - 0.05, 0.026, 0.034, 0.026], [foot[2] + 0.02, 0.03, 0.046, 0.03], [foot[2] + 0.1, 0.014, 0.036, 0.014]], { sides: 6, x: foot[0] })], "boot"),
      ...fine(paint([lathe([knee[0] + 0.02, knee[1] + 0.01, knee[2]], [knee[0] + 0.1, knee[1] + 0.05, knee[2]], [[0, 0.022], [1, 0]], 4)], "bone")),
    ];
  };
  return [
    ...paint([spine(line, { sides: 10 })], "straw"),
    ...paint([tube([[0, 1.03, 0.24], [0, 1.14, 0.36], [0, 1.12, 0.48], [0, 0.98, 0.54], [0, 0.85, 0.555]], [0.082, 0.062, 0.05, 0.043, 0.038], 7), spine([[0.52, 0.84, 0.045, 0.045], [0.58, 0.83, 0.062, 0.056], [0.67, 0.775, 0.045, 0.036], [0.73, 0.74, 0.024, 0.02]], { sides: 7 })], "leather"),
    ...paint(both([ball([0.052, 0.852, 0.602], [0.016, 0.02, 0.022], 0)]), "glowLime"),
    ...[...leg(1), ...leg(-1)].flatMap((p) => both([p])),
    // Lime spines along its back, before and behind the rider.
    ...paint([-0.33, -0.25, -0.17, 0.2, 0.27].map((z) => { const top = 1.13 + 0.04 * Math.cos(z * 5); return lathe([0, top - 0.02, z], [0, top + 0.095, z - 0.035], [[0, 0.034], [1, 0]], 4); }), "lime"),
    ...fine([
      ...paint([[-0.2, 0.198, 0.158], [0.12, 0.202, 0.16]].map(([z, w, h]) => spine([[z!, 1.005, w!, h!], [z! + 0.014, 1.005, w!, h!]], { sides: 10 })), "pelt"),
      ...paint(both([tube([[0.03, 0.78, 0.66], [0.036, 0.71, 0.68], [0.03, 0.66, 0.665]], [0.009, 0.008, 0.001], 3)]), "leather"),
    ]),
  ];
}

/** Ixaru Mirestrider: an archer of the Hive drawing a bow of bone on a long-legged strider. */
const ixaru = (): Part[] => {
  const pelvis: V3 = [0, 1.2, -0.02];
  const pose: HumanPose = { pelvis, hips: 0, twist: -70, look: 66, handL: [-0.09, 1.52, 0.4], handR: [-0.145, 1.545, 0.0], elbowR: [-1, 0.25, -0.7], footL: [0.23, 0.86, 0.1], footR: [-0.23, 0.86, 0.1], kneeL: [1, 0, 1], kneeR: [-1, 0, 1] };
  const build = { shoulders: 0.15, bulk: 0.84 };
  const body = human(pose, build);
  const nock: V3 = [-0.145, 1.545, 0.0];
  const repaint = (parts: Part[]) => parts.map((p): Part => ({ ...p, paint: p.paint === "wood" ? "bone" : p.paint === "gold" ? "pelt" : p.paint === "steel" ? "glowLime" : p.paint }));
  return [
    ...strider(),
    ...paint([skirt([[1.2, 0.11, 0.13, -0.02], [1.15, 0.16, 0.17, -0.02], [1.06, 0.222, 0.18, -0.02]], 12)], "coatDark"),
    ...dressed(body, { hips: "coatDark", chest: "coat", sleeve: "alien", hand: "alien", thigh: "coatDark", shin: "coatDark", foot: "boot", neck: "alien", skin: null }),
    ...alienHead(body, 0.94),
    ...jerkin(body, pose, build.bulk),
    ...backSpines(body, 3),
    ...chestStrap(body, [0.09, 0.33], [-0.09, 0.1], 0.022, "leather", build),
    ...onForearm(body, 0, [[0.35, 0.046], [0.9, 0.036]], "coatLight", 7),
    ...repaint(gear([...strungBow(body.handL, 0.1, [0, 0, 0], 1.05, nock), ...fletched(nock, [-0.08, 1.525, 0.56])])),
  ];
};

// ---------- Gulpmaw ----------

/** Gulpmaw: a toad the size of a cart, all belly and mouth, its tongue lashing out. */
const gulpmaw = (): Part[] => {
  const tooth = (x: number, y: number, z: number, tall: number) => lathe([x, y, z], [x * 0.96, y + tall, z + 0.012], [[0, 0.026], [1, 0]], 4);
  const lip = (y: number, drop: number, r: number) => tube([[-0.27, y, 0.17], [-0.2, y + drop * 0.6, 0.31], [-0.08, y + drop, 0.385], [0.08, y + drop, 0.385], [0.2, y + drop * 0.6, 0.31], [0.27, y, 0.17]], [r * 0.7, r, r, r, r, r * 0.7], 6);
  return [
    // The body: a great ball, sagging at the belly.
    ...paint([spine([[-0.42, 0.44, 0.1, 0.12], [-0.36, 0.44, 0.26, 0.27], [-0.2, 0.46, 0.375, 0.375], [0.0, 0.46, 0.4, 0.4], [0.16, 0.47, 0.36, 0.36], [0.27, 0.48, 0.275, 0.28]], { sides: 12 }), lip(0.49, 0.085, 0.06), lip(0.43, -0.13, 0.055)], "toad"),
    ...paint([ball([0, 0.46, 0.235], [0.255, 0.155, 0.12], 1)], "black"),
    ...paint([spine([[-0.2, 0.14, 0.2, 0.09], [0.0, 0.12, 0.26, 0.1], [0.2, 0.2, 0.235, 0.09], [0.3, 0.265, 0.17, 0.06]], { sides: 8 })], "belly"),
    ...paint([...[-0.17, -0.065, 0.065, 0.17].map((x) => tooth(x, 0.54, 0.372 - Math.abs(x) * 0.4, -0.085)), ...[-0.12, 0, 0.12].map((x) => tooth(x, 0.335, 0.385 - Math.abs(x) * 0.35, 0.075))], "bone"),
    // Its dark, ridged back with rows of lime spines.
    ...paint([spine([[-0.41, 0.58, 0.12, 0.07], [-0.28, 0.75, 0.2, 0.07], [-0.08, 0.835, 0.24, 0.07], [0.1, 0.81, 0.21, 0.06], [0.22, 0.74, 0.13, 0.04]], { sides: 8 })], "moss"),
    ...paint([[-0.36, 0.7], [-0.24, 0.81], [-0.1, 0.87], [0.04, 0.865]].flatMap(([z, y]) => both([lathe([0.085, y! - 0.03, z!], [0.115, y! + 0.1, z! - 0.05], [[0, 0.04], [1, 0]], 4)])), "lime"),
    // Eyes on top of its head.
    ...paint(both([ball([0.17, 0.79, 0.17], [0.082, 0.082, 0.08], 1)]), "toad"),
    ...paint(both([ball([0.185, 0.805, 0.225], [0.05, 0.052, 0.036], 0)]), "glowLime"),
    ...paint(both([ball([0.188, 0.806, 0.258], [0.03, 0.013, 0.012], 0)]), "black"),
    ...both([
      ...paint(
        [
          lathe([0.31, 0.38, 0.12], [0.42, 0.2, 0.26], [[0, 0.09], [0.5, 0.085], [1, 0.06]], 7),
          lathe([0.42, 0.2, 0.26], [0.37, 0.05, 0.3], [[0, 0.062], [1, 0.046]], 7),
          ball([0.35, 0.24, -0.14], [0.13, 0.2, 0.19], 1),
          lathe([0.42, 0.14, -0.06], [0.42, 0.05, -0.18], [[0, 0.075], [1, 0.05]], 7),
        ],
        "toad",
      ),
      ...paint([[0.37, 0.33], [0.42, -0.11]].flatMap(([x, z]) => [-0.35, 0, 0.35].map((a) => lathe([x!, 0.045, z! - 0.02], [x! + Math.sin(a) * 0.13, 0.018, z! + Math.cos(a) * 0.13], [[0, 0.038], [0.6, 0.026], [1, 0.018]], 5))), "belly"),
    ]),
    ...gear(paint([spine([[0.24, 0.42, 0.075, 0.03], [0.44, 0.39, 0.06, 0.024], [0.6, 0.27, 0.052, 0.022], [0.7, 0.16, 0.066, 0.026], [0.74, 0.1, 0.03, 0.018]], { sides: 7 })], "tongue")),
    // At high quality: warts, slime at its lips and seams down its sides.
    ...fine([
      ...paint(([[0.33, 0.62, 0.0], [-0.34, 0.6, -0.02], [0.36, 0.52, -0.16], [-0.35, 0.5, -0.18], [0.3, 0.68, -0.18], [-0.29, 0.69, -0.16], [0.36, 0.44, 0.1], [-0.36, 0.42, 0.11]] as V3[]).map((p) => ball(p, 0.034, 0)), "moss"),
      ...paint([[0.15, 0.27, 0.345], [-0.1, 0.25, 0.38], [0.04, 0.24, 0.39]].map(([x, y, z], i) => lathe([x!, y! + 0.03, z!], [x!, y! - 0.08 - i * 0.02, z! + 0.01], [[0, 0.013], [0.7, 0.008], [1, 0.012]], 4)), "glowLime"),
      ...paint([tube([[0, 0.434, 0.3], [0, 0.418, 0.44], [0, 0.297, 0.6], [0, 0.188, 0.7]], [0.006, 0.008, 0.008, 0.004], 3)], "sash"),
    ]),
  ];
};

// ---------- Murk Stalkers ----------

/** A long, curved blade of bone in the hand, along +z. */
const boneBlade = (at: V3, turn: V3): Part[] =>
  gear(
    place(
      [
        ...paint([cut([[-0.07, -0.012], [0.04, -0.026], [0.2, 0.0], [0.36, 0.085], [0.48, 0.23], [0.32, 0.12], [0.18, 0.05], [0.04, 0.022], [-0.07, 0.012]], 0.022)], "bone"),
        ...paint([limb([0, -0.002, -0.05], [0, -0.002, 0.045], 0.022, 0.024, 6)], "coatDark"),
        ...fine([...paint([cut([[0.06, 0.0], [0.2, 0.024], [0.33, 0.092], [0.4, 0.15], [0.3, 0.088], [0.18, 0.036]], 0.028)], "pelt"), ...motes([[0, 0.23, 0.47], [0, 0.16, 0.45]], 0.014)]),
      ],
      { at, turn },
    ),
  );

function stalker(lunging: boolean): Part[] {
  const pose: HumanPose & { pelvis: V3 } = lunging
    ? { pelvis: [0, 0.4, 0.02], lean: 30, twist: -10, look: 8, handL: [0.24, 0.62, 0.36], handR: [-0.2, 0.9, 0.1], elbowR: [-1, -0.2, -0.6], footL: [0.1, 0, 0.26], footR: [-0.1, 0, -0.24] }
    : { pelvis: [0, 0.45, 0], lean: 12, handL: [0.3, 0.86, 0.14], handR: [-0.3, 0.86, 0.14], elbowL: [1, -0.5, -0.3], elbowR: [-1, -0.5, -0.3], footL: [0.12, 0, 0.1], footR: [-0.12, 0, -0.08] };
  const { body, parts } = folk(pose, { shoulders: 0.15, bulk: 0.8 });
  return [
    ...parts,
    ...backSpines(body),
    // A dark, ragged kilt.
    ...place(paint([ragged(0, 360, [[0.07, 0.104, 0.082], [0, 0.122, 0.098 + strideOf(pose) * 0.1], [-0.09, 0.148, 0.122 + strideOf(pose) * 0.3, 0, 0.004]], 7, 0.07)], "coatDark"), { at: pose.pelvis }),
    ...boneBlade(body.handL, lunging ? [-10, 30, 0] : [-60, 20, 0]),
    ...boneBlade(body.handR, lunging ? [-70, -20, 0] : [-60, -20, 0]),
    // At high quality: webbing between the spines, and lit spots down its arms.
    ...fine([
      ...body.onChest(paint([cut([[-0.07, 0.33], [-0.135, 0.33], [-0.16, 0.24], [-0.155, 0.16], [-0.13, 0.08], [-0.07, 0.07]], 0.008, "side")], "coatLight")),
      ...([0, 1] as const).flatMap((side) => motes([0.25, 0.6].map((t) => { const p = between(body.shoulders[side], body.elbows[side], t); return [p[0] + (side ? -0.044 : 0.044), p[1] + 0.012, p[2]] as V3; }), 0.013)),
    ]),
  ];
}

// ---------- Spore Lobbers ----------

/** A Spore Lobber: a hollow launching tube on the shoulder, and a round shell of spores on its back. */
function lobber(loading: boolean): Part[] {
  const pose: HumanPose = loading
    ? { twist: 14, handL: [0.16, 0.72, 0.2], handR: [-0.14, 0.62, 0.22], footL: [0.09, 0, 0.06], footR: [-0.09, 0, -0.04] }
    : { hips: -15, twist: -20, look: 18, handL: [0.03, 0.9, 0.26], handR: [-0.1, 0.88, 0.02], footL: [0.09, 0, 0.14], footR: [-0.1, 0, -0.1] };
  const build = { shoulders: 0.17, bulk: 0.95 };
  const { body, parts } = folk(pose, build);
  const from: V3 = loading ? [-0.16, 0.66, -0.1] : [-0.14, 0.92, -0.2];
  const to: V3 = loading ? [0.2, 0.86, 0.36] : [0.08, 1.0, 0.44];
  return [
    ...parts,
    ...body.onChest([
      ...paint([ball([0, 0.21, -0.17], [0.165, 0.195, 0.115], 1)], "coatLight"),
      ...paint([ball([0.07, 0.29, -0.265], [0.032, 0.034, 0.02], 0), ball([-0.06, 0.2, -0.28], [0.03, 0.032, 0.018], 0), ball([0.05, 0.1, -0.255], [0.024, 0.026, 0.018], 0)], "glowLime"),
      ...fine(paint([-0.075, 0.02, 0.105].map((x) => tube([[x * 0.8, 0.39, -0.17], [x * 1.1, 0.3, -0.268], [x * 1.15, 0.2, -0.284], [x * 1.05, 0.1, -0.262], [x * 0.8, 0.03, -0.18]], [0.003, 0.006, 0.006, 0.006, 0.003], 3)), "coatDark")),
    ]),
    ...chestStrap(body, [0.11, 0.33], [-0.1, 0.1], 0.026, "leather", build),
    ...gear([
      ...paint([lathe(from, to, [[0, 0.05], [0.06, 0.064], [0.7, 0.062], [0.88, 0.068], [1, 0.088]], 9)], "leather"),
      ...paint([lathe(from, to, [[0.96, 0.07], [1.012, 0.076]], 9)], "black"),
      ...paint([ball(between(from, to, 1.03), 0.056, 1)], "glowLime"),
      ...fine([
        ...paint([0.14, 0.4, 0.66].map((t) => lathe(from, to, [[t, 0.071], [t + 0.05, 0.071]], 9)), "breeches"),
        ...motes([1, 2, 3, 4].map((i): V3 => [to[0] + 0.02 * i, to[1] + 0.05 * i, to[2] + 0.04 * i]), 0.02),
      ]),
    ]),
  ];
}

// ---------- Ulshae, Brood Tender ----------

/** Ulshae, Brood Tender: robed, with a lit staff, a brood sac on her back and a great drop of ooze in hand. */
const ulshae = (): Part[] => {
  const pelvis: V3 = [0, 0.47, 0];
  const body = human({ pelvis, lean: 14, look: -6, handR: [-0.26, 0.74, 0.14], handL: [0.2, 0.62, 0.26], elbowL: [1, -0.6, -0.2], footL: [0.08, 0, 0.06], footR: [-0.08, 0, -0.03] }, { shoulders: 0.155, bulk: 0.9 });
  const [x, y, z] = body.handL;
  const top: V3 = [-0.25, 1.26, 0.16];
  return [
    ...dressed(body, { chest: "coat", sleeve: "alien", hand: "alien", foot: "boot", neck: "alien", skin: null }),
    ...alienHead(body, 0.98),
    ...place(
      [
        ...paint([ragged(0, 360, [[0.12, 0.106, 0.082], [0.02, 0.128, 0.1, 0, 0.003], [-0.2, 0.172, 0.142, 0, 0.012], [-0.37, 0.216, 0.184, -0.01, 0.02]], 8, 0.075, 0.018)], "coatDark"),
        ...belted([0, 0, 0], "leather", [0.124, 0.098], 0.085),
        ...fine(motes([[0.13, -0.08, 0.13], [0.15, -0.2, 0.14], [0.135, -0.29, 0.165]], 0.018)),
      ],
      { at: pelvis },
    ),
    ...body.onChest([
      ...paint([skirt([[0.372, 0.045, 0.045], [0.352, 0.072, 0.06]], 9)], "coatDark"),
      ...paint([ragged(104, 256, [[0.35, 0.12, 0.075], [0.1, 0.17, 0.12, -0.02, 0.006], [-0.3, 0.23, 0.16, -0.05, 0.016]], 5, 0.09)], "coatDark"),
      // The brood sac: a great ribbed shell with lit eggs showing through.
      ...paint([ball([0.05, 0.21, -0.2], [0.19, 0.225, 0.135], 1)], "coatLight"),
      ...paint([ball([0.13, 0.31, -0.29], [0.036, 0.038, 0.024], 0), ball([-0.03, 0.24, -0.325], [0.034, 0.036, 0.02], 0), ball([0.12, 0.13, -0.3], [0.03, 0.032, 0.022], 0), ball([0.22, 0.24, -0.19], [0.022, 0.034, 0.032], 0)], "glowLime"),
      ...fine(paint([...[-0.06, 0.05, 0.16].map((dx) => tube([[0.05 + (dx - 0.05) * 0.8, 0.41, -0.2], [0.05 + (dx - 0.05) * 1.2, 0.31, -0.315], [0.05 + (dx - 0.05) * 1.25, 0.2, -0.332], [0.05 + (dx - 0.05) * 1.1, 0.09, -0.3], [0.05 + (dx - 0.05) * 0.8, 0.01, -0.21]], [0.003, 0.007, 0.007, 0.007, 0.003], 3)), ...[[0.27, 0.156, 0.107], [0.21, 0.143, 0.109], [0.15, 0.124, 0.1]].map(([h, w, d]) => skirt([[h! + 0.005, w!, d!, 0.003], [h! - 0.005, w! + 0.003, d! + 0.003, 0.003]], 10))], "coatDark")),
    ]),
    ...([0, 1] as const).flatMap((side) => onForearm(body, side, [[0.55, 0.045], [0.9, 0.038]], "coatLight", 7)),
    ...gear([
      ...paint([tube([[-0.28, 0, 0.12], [-0.27, 0.45, 0.13], [-0.262, 0.8, 0.145], [-0.25, 1.21, 0.16]], [0.021, 0.019, 0.019, 0.017], 6), ...turns(3).map((a) => tube([[top[0], top[1] - 0.09, top[2]], [top[0] + Math.sin(a) * 0.07, top[1] - 0.05, top[2] + Math.cos(a) * 0.07], [top[0] + Math.sin(a) * 0.08, top[1] + 0.02, top[2] + Math.cos(a) * 0.08]], [0.014, 0.013, 0.001], 4))], "leather"),
      ...paint([ball(top, 0.072, 1)], "glowLime"),
      // The drop, swelling below her hand.
      ...paint([lathe([x, y + 0.07, z + 0.03], [x + 0.005, y - 0.18, z + 0.05], [[0, 0.03], [0.22, 0.066], [0.45, 0.066], [1, 0]], 8)], "glowLime"),
      ...fine(motes([[top[0] - 0.1, top[1] + 0.09, top[2]], [top[0] + 0.09, top[1] + 0.11, top[2] + 0.02], [top[0] + 0.02, top[1] + 0.16, top[2]]], 0.02)),
    ]),
  ];
};

// ---------- Fen Leapers ----------

/** A Fen Leaper: a lizard-frog on long hind legs. `spring` stretches it out in a leap. */
function leaper(spring: number): Part[] {
  const lift = spring * 0.12;
  const at = (y: number) => y + lift;
  const hind = [
    ...paint(
      [
        ball([0.115, at(0.32), -0.19], [0.07, 0.1, 0.115], 0),
        lathe([0.12, at(0.31), -0.19], [0.2, 0.33 + lift * 0.5, -0.02 - spring * 0.14], [[0, 0.062], [0.4, 0.056], [1, 0.036]], 6),
        lathe([0.2, 0.33 + lift * 0.5, -0.02 - spring * 0.14], [0.17, 0.12 + lift * 0.4, -0.27 - spring * 0.16], [[0, 0.038], [0.3, 0.036], [1, 0.024]], 6),
        lathe([0.17, 0.12 + lift * 0.4, -0.27 - spring * 0.16], [0.16, 0.025 + lift * 0.2, -0.17 - spring * 0.2], [[0, 0.026], [1, 0.024]], 5),
        ...[-0.4, 0, 0.4].map((a) => limb([0.16, 0.02 + lift * 0.2, -0.18 - spring * 0.2], [0.16 + Math.sin(a) * 0.1, 0.01 + lift * 0.2, -0.18 - spring * 0.2 + Math.cos(a) * 0.1], 0.02, 0.01, 4)),
      ],
      "frog",
    ),
  ];
  const fore = paint(
    [
      lathe([0.095, at(0.36), 0.15], [0.16, at(0.22) - spring * 0.02, 0.15 + spring * 0.08], [[0, 0.048], [1, 0.03]], 6),
      lathe([0.16, at(0.22) - spring * 0.02, 0.15 + spring * 0.08], [0.135, 0.025 + lift * 0.6, 0.24 + spring * 0.14], [[0, 0.032], [1, 0.02]], 5),
      ...[-0.4, 0, 0.4].map((a) => limb([0.135, 0.02 + lift * 0.6, 0.235 + spring * 0.14], [0.135 + Math.sin(a) * 0.075, 0.01 + lift * 0.6, 0.235 + spring * 0.14 + Math.cos(a) * 0.075], 0.017, 0.008, 4)),
    ],
    "frog",
  );
  return [
    ...paint(
      [
        spine([[-0.35, at(0.3), 0.03, 0.03], [-0.3, at(0.33), 0.085, 0.08], [-0.16, at(0.37), 0.14, 0.13], [0.02, at(0.39), 0.145, 0.135], [0.17, at(0.41), 0.115, 0.115], [0.28, at(0.45), 0.075, 0.075]], { sides: 9 }),
        // A long, flat head with its jaw ajar.
        spine([[0.24, at(0.47), 0.075, 0.07], [0.34, at(0.51), 0.098, 0.066], [0.46, at(0.495), 0.076, 0.044], [0.57, at(0.47), 0.05, 0.028], [0.61, at(0.46), 0.022, 0.014]], { sides: 8 }),
        spine([[0.3, at(0.435), 0.075, 0.026], [0.44, at(0.405), 0.062, 0.02], [0.56, at(0.39), 0.034, 0.014]], { sides: 6 }),
      ],
      "frog",
    ),
    ...hind,
    ...mirror(hind),
    ...fore,
    ...mirror(fore),
    // Dark plates over the back, and lime spines.
    ...paint([spine([[-0.3, at(0.4), 0.05, 0.03], [-0.16, at(0.476), 0.098, 0.036], [0.02, at(0.503), 0.105, 0.036], [0.17, at(0.503), 0.08, 0.034], [0.26, at(0.51), 0.05, 0.024]], { sides: 7 })], "moss"),
    ...paint([-0.24, -0.14, -0.04, 0.06, 0.16].map((z, i) => lathe([0, at([0.46, 0.495, 0.52, 0.53, 0.525][i]!), z], [0, at([0.55, 0.6, 0.63, 0.63, 0.61][i]!), z - 0.045], [[0, 0.03], [1, 0]], 4)), "lime"),
    ...paint(both([ball([0.06, at(0.565), 0.35], [0.034, 0.034, 0.034], 0)]), "glowLime"),
    ...paint(both([0.44, 0.5, 0.56].map((z, i) => lathe([0.058 - i * 0.012, at(0.47 - i * 0.004), z], [0.057 - i * 0.012, at(0.425 - i * 0.004), z + 0.004], [[0, 0.011], [1, 0]], 3))), "bone"),
    ...fine([
      ...paint([spine([[-0.2, at(0.27), 0.075, 0.035], [0.02, at(0.275), 0.09, 0.035], [0.2, at(0.33), 0.07, 0.03]], { sides: 6 }), ball([0, at(0.4), 0.36], [0.055, 0.04, 0.07], 0)], "belly"),
      ...paint(both([ball([0.078, at(0.57), 0.372], [0.012, 0.02, 0.012], 0), ball([0.022, at(0.49), 0.585], [0.008, 0.008, 0.012], 0)]), "black"),
      ...paint([-0.09, 0.09].map((z) => spine([[z, at(0.502), 0.107, 0.037], [z + 0.012, at(0.503), 0.107, 0.037]], { sides: 7 })), "coatDark"),
      ...paint(both([stud([0.135, at(0.42), -0.05], 0.022), stud([0.12, at(0.44), 0.1], 0.02), stud([0.12, at(0.38), -0.17], 0.02)]), "moss"),
    ]),
  ];
}

// ---------- The units ----------

const UNITS = byLook({
  "hive-spawn": looks([spawn(false), spawn(true)], band(5)),
  vothrek: looks([vothrek()], hero(6)),
  ixaru: looks([ixaru()], hero(7)),
  gulpmaw: looks([gulpmaw()], hero(6)),
  "murk-stalkers": looks([stalker(false), stalker(true)], band(5)),
  "spore-lobbers": looks([lobber(false), lobber(true)], band(4)),
  ulshae: looks([ulshae()], hero(5)),
  "fen-leapers": looks([leaper(0), leaper(1)], band(3)),
});

/** The classic models. */
export const HIVE: Record<string, UnitModel> = UNITS.classic;

/** The detailed, painted models. */
export const HIVE_DETAILED: Record<string, UnitModel> = UNITS.detailed;
