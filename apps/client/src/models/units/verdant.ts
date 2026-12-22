import { ball, both, gear, lathe, limb, mirror, place, skirt, spine, tube, wrap, type Level, type Section } from "../build";
import {
  band,
  belted,
  between,
  byLook,
  chestStrap,
  cut,
  dressed,
  features,
  fine,
  fletched,
  hero,
  hoodUp,
  longEars,
  longHair,
  looks,
  onForearm,
  paint,
  quiver,
  ragged,
  star,
  strungBow,
  turns,
} from "../dress";
import { flightStand } from "../gear";
import { human, type Human, type HumanPose } from "../human";
import type { Paint } from "../paint";
import { DRAWN, loosing } from "../poses";
import type { Part, UnitModel, V3 } from "../types";

/**
 * The Verdant Court's figures, made to match its redrawn cards: leaf-green cloth and dark cloaks,
 * golden-winged fae, and beasts of bark, hide and fur. Each builder makes the painted figure; the
 * classic model is the same shape without its paint or fine detail.
 */

/** A leaf lying at `at`, its tip along the turned +y. */
const leaf = (at: V3, turn: V3, size: number, p: Paint = "leaf"): Part[] =>
  place(paint([cut([[0, 0], [size * 0.32, size * 0.3], [size * 0.26, size * 0.68], [0, size], [-size * 0.26, size * 0.68], [-size * 0.32, size * 0.3]], size * 0.12, "front")], p), { at, turn });

// ---------- Glade Wardens ----------

const ELF = { shoulders: 0.152, bulk: 0.86 };

/** A Glade Warden: a laced green jerkin over dark cloth, high boots and a long cloak. `hips` turns the jerkin's skirt with the legs. */
function warden(pose: HumanPose, hips: number, hooded: boolean, sweep: number, held: (b: Human) => Part[]): Part[] {
  const body = human(pose, ELF);
  const cloak = (rows: Level[], grow = 0) => wrap(104, 256, rows.map(([y, w, d, z, f]): Level => [y, w + grow, d + grow, z, f]), { cols: 8, thick: 0.014, folds: 4 });
  const drop: Level[] = [[0.36, 0.115, 0.076, -0.008], [0.2, 0.17, 0.12, -0.02 - sweep * 0.2, 0.006], [-0.08, 0.2, 0.15, -0.05 - sweep * 0.6, 0.016], [-0.33, 0.225, 0.16, -0.07 - sweep, 0.026]];
  return [
    ...dressed(body, { hips: "hakama", chest: "coat", sleeve: "hakama", hand: "skin", thigh: "hakama", shin: "boot", foot: "boot" }),
    ...features(body, "hair"),
    ...longEars(body, "skin"),
    ...(hooded
      ? [
          ...hoodUp(body, "coatDark"),
          ...body.onChest([...paint([skirt([[0.4, 0.074, 0.07], [0.335, 0.15, 0.108], [0.27, 0.196, 0.132, -0.004, 0.006]], 14, 7)], "coatDark"), ...paint([ball([0, 0.325, 0.112], [0.02, 0.02, 0.012], 0)], "gold")]),
        ]
      : [
          ...longHair(body, "hair", 0.25, 0.8),
          ...body.onHead(paint([lathe([0, 0.04, -0.07], [0, 0.03, -0.11], [[0, 0.05], [1, 0.03]], 6)], "hair")),
          ...body.onChest([...paint([lathe([0, 0.41, -0.05], [0, 0.31, -0.12], [[0, 0.08], [0.5, 0.075], [1, 0.02]], 7)], "coatDark"), ...paint([ball([0, 0.345, 0.078], [0.02, 0.02, 0.012], 0)], "gold")]),
        ]),
    ...body.onChest([
      ...paint([cloak(drop)], "coatDark"),
      ...fine(paint([cloak([[-0.305, 0.222, 0.159, -0.068 - sweep * 0.94, 0.025], [-0.335, 0.226, 0.161, -0.07 - sweep, 0.026]], 0.004)], "gold")),
      // The jerkin's lacing and quilting.
      ...fine([
        ...paint([tube([[0, 0.33, 0.07], [0, 0.23, 0.106], [0, 0.11, 0.082]], [0.005, 0.005, 0.005], 3), ...[0.27, 0.2, 0.14].map((y, i) => skirt([[y + 0.004, 0.142 - i * 0.017, 0.101 - i * 0.008], [y - 0.004, 0.143 - i * 0.017, 0.102 - i * 0.008]], 10))], "coatDark"),
      ]),
    ]),
    ...quiver(body, "leather", "gold"),
    ...chestStrap(body, [0.09, 0.33], [-0.1, 0.12], 0.022, "leather", ELF),
    ...place(
      [
        ...paint([ragged(0, 360, [[0.1, 0.112, 0.086], [0, 0.138, 0.108], [-0.09, 0.156, 0.128, 0, 0.004]], 8, 0.03)], "coat"),
        ...belted([0, 0, 0], "amber", [0.122, 0.096], 0.09),
      ],
      { at: [0, 0.5, 0], turn: [0, hips, 0] },
    ),
    ...([0, 1] as const).flatMap((side) => onForearm(body, side, [[0.3, 0.046], [0.88, 0.036]], "leather", 7)),
    ...fine([...([0, 1] as const).flatMap((side) => onForearm(body, side, [[0.5, 0.047], [0.56, 0.046]], "gold", 6)), ...paint(body.knees.map((k) => lathe(k, [k[0], k[1] - 0.1, k[2]], [[0.25, 0.056], [0.7, 0.053]], 6)), "leather")]),
    ...held(body),
  ];
}

/** A Glade Warden loosing an arrow: side on, hood down, cloak streaming behind. */
const wardenLoosing = () => warden(loosing(), -78, false, 0.1, (b) => gear([...strungBow(b.handL, 0.09, [0, 0, 0], 1.25, DRAWN[0]), ...fletched(...DRAWN)]));

/** A Glade Warden on watch: hood up, bow grounded at her side, an arrow in the other hand. */
const wardenWatching = () =>
  warden({ twist: 10, look: 14, handL: [0.25, 0.5, 0.07], handR: [-0.22, 0.5, 0.09], footL: [0.085, 0, 0.03], footR: [-0.08, 0, -0.03] }, 0, true, 0, (b) =>
    gear([...strungBow(b.handL, 0.01, [0, 12, 0], 1.2), ...fletched([-0.205, 0.62, 0.02], [-0.26, 0.2, 0.3])]),
  );

// ---------- Sylvanne, Voice of the Grove ----------

/** Sylvanne, Voice of the Grove: antlered and robed, a crooked living staff in one hand and a mote of light in the other. */
const sylvanne = (): Part[] => {
  const pelvis: V3 = [0, 0.5, 0];
  const body = human({ pelvis, twist: 6, handR: [-0.27, 0.78, 0.14], handL: [0.26, 0.84, 0.2], elbowL: [1, -0.8, -0.2], footL: [0.07, 0, 0.04], footR: [-0.08, 0, -0.02] }, ELF);
  const [x, y, z] = body.handL;
  const gown: Level[] = [[0.12, 0.102, 0.078], [0, 0.132, 0.104, 0, 0.003], [-0.2, 0.17, 0.138, 0, 0.012], [-0.475, 0.225, 0.19, -0.01, 0.022]];
  const cape: Level[] = [[0.355, 0.125, 0.078, -0.006], [0.2, 0.186, 0.13, -0.024, 0.005], [-0.1, 0.225, 0.165, -0.05, 0.014], [-0.47, 0.285, 0.21, -0.085, 0.028]];
  const crook: V3[] = [[-0.3, 0, 0.1], [-0.28, 0.5, 0.13], [-0.265, 1.05, 0.15], [-0.262, 1.24, 0.16], [-0.23, 1.36, 0.17], [-0.15, 1.4, 0.18], [-0.09, 1.34, 0.19], [-0.1, 1.25, 0.2], [-0.16, 1.24, 0.2], [-0.17, 1.29, 0.2]];
  return [
    ...dressed(body, { chest: "coat", sleeve: "coat", hand: "skin", foot: "boot" }),
    ...features(body, "hairLight"),
    ...longEars(body, "skin", 1.15),
    ...longHair(body, "hairLight", 0.34),
    ...body.onHead([
      ...paint(both([tube([[0.074, 0.03, 0.036], [0.088, -0.07, 0.044], [0.086, -0.17, 0.064], [0.07, -0.25, 0.08]], [0.018, 0.021, 0.018, 0.004], 4)]), "hairLight"),
      ...paint([skirt([[0.066, 0.087, 0.095, -0.006], [0.046, 0.089, 0.097, -0.006]], 12)], "gold"),
      ...paint([ball([0, 0.062, 0.092], [0.016, 0.02, 0.01], 0)], "glowGreen"),
      // Antlers stand above her Height, like a plume.
      ...gear(
        paint(
          both([
            tube([[0.045, 0.08, -0.004], [0.085, 0.16, -0.03], [0.15, 0.24, -0.02], [0.17, 0.36, 0]], [0.02, 0.018, 0.015, 0.002], 5),
            limb([0.09, 0.17, -0.03], [0.17, 0.18, 0.05], 0.013, 0.001, 4),
            limb([0.13, 0.215, -0.025], [0.09, 0.32, 0.02], 0.013, 0.001, 4),
            limb([0.155, 0.27, -0.015], [0.24, 0.31, 0.01], 0.012, 0.001, 4),
          ]),
          "bone",
        ),
      ),
    ]),
    ...place(
      [
        ...paint([skirt(gown, 16, 8)], "coat"),
        // The loose end of her belt, and at high quality a border on the gown.
        ...paint([cut([[-0.022, 0.08], [0.022, 0.08], [0.032, -0.25], [-0.032, -0.25]], 0.014, "front")].flatMap((p) => place([p], { at: [0, 0.01, 0.112], turn: [-12, 0, 0] })), "amber"),
        ...fine(paint([skirt([[-0.442, 0.221, 0.187, -0.009, 0.021], [-0.472, 0.23, 0.195, -0.01, 0.022]], 16, 8)], "gold")),
      ],
      { at: pelvis },
    ),
    ...belted(pelvis, "amber", [0.124, 0.1], 0.09),
    ...body.onChest([
      ...paint([wrap(76, 284, cape, { cols: 12, thick: 0.014, folds: 6 })], "coatDark"),
      ...paint([skirt([[0.392, 0.056, 0.054], [0.335, 0.108, 0.082], [0.29, 0.158, 0.11, 0, 0.012]], 14, 7)], "coatDark"),
      ...fine([
        ...[-60, -36, -12, 12, 36, 60, 100, 140, 180, 220, 260].flatMap((a) => place(leaf([0, 0, 0], [152, 0, 0], 0.075), { at: [Math.sin((a * Math.PI) / 180) * 0.142, 0.335, Math.cos((a * Math.PI) / 180) * 0.104], turn: [0, a, 0] })),
        ...paint([ball([0, 0.325, 0.104], [0.022, 0.022, 0.014], 0)], "gold"),
      ]),
    ]),
    ...([0, 1] as const).flatMap((side) => onForearm(body, side, [[-0.05, 0.046], [0.4, 0.054], [0.86, 0.066]], "coat", 8)),
    ...fine(([0, 1] as const).flatMap((side) => onForearm(body, side, [[0.78, 0.067], [0.88, 0.07]], "gold", 8))),
    ...gear([
      ...paint([tube(crook, [0.022, 0.021, 0.02, 0.019, 0.019, 0.019, 0.018, 0.016, 0.013, 0.008], 6)], "timber"),
      ...leaf([-0.262, 1.3, 0.16], [0, 0, 70], 0.13),
      ...leaf([-0.095, 1.36, 0.19], [0, 0, -70], 0.13),
      ...paint([ball([x, y + 0.11, z + 0.02], 0.052, 1)], "glow"),
      ...fine([
        ...paint([[-0.08, 0.19, 0.03], [0.075, 0.2, -0.01], [0.09, 0.08, 0.05], [-0.06, 0.04, 0.09]].map(([a, b, c]) => ball([x + a!, y + b!, z + c!], 0.014, 0)), "glow"),
        ...paint([tube([[-0.31, 0.3, 0.13], [-0.27, 0.42, 0.15], [-0.26, 0.55, 0.115], [-0.295, 0.66, 0.12], [-0.29, 0.9, 0.15]], [0.006, 0.007, 0.007, 0.007, 0.004], 3)], "leaf"),
        ...leaf([-0.3, 0.42, 0.16], [0, 40, 60], 0.06),
        ...leaf([-0.27, 1.0, 0.17], [0, -30, -60], 0.06),
      ]),
    ]),
  ];
};

// ---------- Briar Sprites and Queen Ilyth ----------

const FAE_PELVIS: V3 = [0, 0.75, 0];

/** One pair of golden wings, rounded like petals, with veins. */
function faeWings(size: number, sharp: boolean): Part[] {
  const upper: [number, number][] = sharp
    ? [[0.03, 1.09], [0.14, 1.28], [0.3, 1.43], [0.48, 1.5], [0.62, 1.44], [0.65, 1.3], [0.56, 1.16], [0.38, 1.06], [0.14, 1.02]]
    : [[0.03, 1.09], [0.16, 1.26], [0.34, 1.38], [0.52, 1.41], [0.62, 1.34], [0.6, 1.22], [0.46, 1.11], [0.28, 1.04], [0.1, 1.02]];
  const lower: [number, number][] = [[0.04, 1.03], [0.2, 1.01], [0.38, 0.9], [0.5, 0.74], [0.54, 0.6], [0.4, 0.64], [0.24, 0.74], [0.1, 0.9]];
  const vein = (a: readonly [number, number], b: readonly [number, number], r: number) => limb([a[0], a[1], 0], [b[0], b[1], 0], r, r * 0.5, 4);
  const wing = place(
    [
      ...paint([cut(upper, 0.016, "front"), cut(lower, 0.016, "front")], "gossamer"),
      ...paint([vein(upper[0]!, upper[3]!, 0.014), vein(lower[0]!, lower[4]!, 0.012)], "amber"),
      ...fine(paint([vein([0.17, 1.2], upper[5]!, 0.009), vein([0.1, 1.13], upper[6]!, 0.009), vein([0.2, 0.88], lower[2]!, 0.008), vein([0.2, 0.88], lower[6]!, 0.008)], "amber")),
    ],
    { at: [0, 0, -0.08], turn: [0, 20, 0], scale: [size, 1, 1] },
  );
  return [...wing, ...mirror(wing)];
}

/** What every fae shares: green skin, long ears, wings and a flight stand. */
const faeBody = (hands: Pick<HumanPose, "handL" | "handR" | "elbowR" | "elbowL">, dress: Paint, hair: Paint, size: number, gowned = false): { body: Human; parts: Part[] } => {
  const body = human({ pelvis: FAE_PELVIS, lean: 6, ...hands, footL: [0.04, 0.3, 0.04], footR: [-0.05, 0.37, -0.05] }, { shoulders: 0.135, bulk: 0.76 });
  return {
    body,
    parts: [
      // A long gown hides the legs.
      ...dressed(body, { hips: dress, chest: dress, sleeve: "fae", hand: "fae", ...(gowned ? {} : { thigh: "fae", shin: "fae" }), foot: "fae", skin: "fae" }),
      ...features(body, hair, "fae"),
      ...longEars(body, "fae", 1.05),
      ...faeWings(size, size > 1),
      ...paint(flightStand([0, 0.7, -0.05]), "stand"),
    ],
  };
};

/** A thorn held like a dart, point along +y. */
const thorn = (at: V3, turn: V3): Part[] => gear(place([...paint([lathe([0, -0.05, 0], [0, 0.2, 0], [[0, 0.01], [0.3, 0.024], [1, 0]], 5)], "timber"), ...fine(leaf([0, 0.02, 0.01], [40, 0, 30], 0.05))], { at, turn }));

/** A Briar Sprite: small and winged, in a gown of petals and a cap of leaves. */
function sprite(hands: Pick<HumanPose, "handL" | "handR" | "elbowR">, dress: Paint, cap: Paint, held: (b: Human) => Part[]): Part[] {
  const { body, parts } = faeBody(hands, dress, cap, 1);
  return [
    ...parts,
    ...body.onHead([
      ...paint([ragged(0, 360, [[0.112, 0.012, 0.014, -0.012], [0.09, 0.068, 0.074, -0.01], [0.044, 0.09, 0.098, -0.006]], 7, 0.034, 0.02)], cap),
      ...paint([tube([[0, 0.104, -0.01], [0.01, 0.14, -0.02], [0.03, 0.16, -0.03]], [0.01, 0.008, 0.005], 4)], "leaf"),
      // At high quality: antennae tipped with light.
      ...fine([...paint(both([tube([[0.026, 0.09, 0.04], [0.05, 0.16, 0.07], [0.086, 0.2, 0.1]], [0.005, 0.005, 0.004], 3)]), "timber"), ...paint(both([ball([0.088, 0.205, 0.102], 0.013, 0)]), "glow")]),
    ]),
    ...place(
      [
        ...paint([ragged(0, 360, [[0.11, 0.088, 0.066], [0, 0.136, 0.112], [-0.13, 0.19, 0.166, 0, 0.008]], 7, 0.075, 0.016)], dress),
        ...fine(paint([ragged(26, 386, [[0.1, 0.092, 0.07], [0.03, 0.128, 0.104], [-0.045, 0.158, 0.134, 0, 0.006]], 7, 0.05, 0.016)], dress)),
        ...paint([skirt([[0.105, 0.094, 0.072], [0.085, 0.096, 0.074]], 10)], "leaf"),
      ],
      { at: FAE_PELVIS },
    ),
    ...body.onChest(paint([ragged(0, 360, [[0.375, 0.05, 0.046], [0.34, 0.09, 0.066], [0.31, 0.12, 0.082]], 6, 0.034, 0.016)], "leaf")),
    ...held(body),
  ];
}

/** A Briar Sprite winding up to throw a thorn. */
const spriteThrowing = () => sprite({ handL: [0.24, 1.0, 0.22], handR: [-0.28, 1.3, -0.08], elbowR: [-1, -0.2, -0.6] }, "petal", "hairGreen", (b) => thorn(b.handR, [40, 0, 0]));

/** A Briar Sprite hovering, a thorn ready in each hand. */
const spriteHovering = () => sprite({ handL: [0.28, 0.95, 0.14], handR: [-0.28, 0.95, 0.14] }, "marigold", "hairBrown", (b) => [...thorn(b.handL, [70, 0, -20]), ...thorn(b.handR, [70, 0, 20])]);

/** Queen Ilyth of the Thorns: winged like her sprites, crowned in gold, a spear in one hand and a burst of light in the other. */
const queenIlyth = (): Part[] => {
  const { body, parts } = faeBody({ handL: [0.28, 1.08, 0.25], handR: [-0.26, 0.9, 0.05] }, "plum", "hairGreen", 1.08, true);
  const orb: V3 = [body.handL[0] + 0.01, body.handL[1] + 0.09, body.handL[2] + 0.02];
  const spear: [V3, V3] = [[-0.275, 0.42, 0.03], [-0.255, 1.3, 0.06]];
  return [
    ...parts,
    ...longHair(body, "hairGreen", 0.3),
    ...body.onHead([
      ...paint([skirt([[0.108, 0.082, 0.088, -0.006], [0.064, 0.088, 0.095, -0.006]], 10), ...turns(5).map((a) => { const [s, c] = [Math.sin(a), Math.cos(a)]; return lathe([s * 0.074, 0.095, c * 0.08 - 0.006], [s * 0.098, 0.2, c * 0.104 - 0.006], [[0, 0.03], [0.4, 0.02], [1, 0]], 4); })], "gold"),
      ...fine(paint(turns(5).map((a) => ball([Math.sin(a + 0.63) * 0.088, 0.086, Math.cos(a + 0.63) * 0.094 - 0.006], 0.012, 0)), "glowGreen")),
    ]),
    // Her long gown falls in points almost to the base.
    ...place(
      [
        ...paint([ragged(0, 360, [[0.12, 0.092, 0.07], [0, 0.128, 0.104], [-0.2, 0.166, 0.142, -0.012, 0.01], [-0.42, 0.206, 0.176, -0.03, 0.016]], 7, 0.16, 0.016)], "plum"),
        ...fine(paint([ragged(26, 386, [[0.1, 0.1, 0.078], [0.02, 0.13, 0.106], [-0.08, 0.158, 0.134, 0, 0.006]], 7, 0.07, 0.014)], "petal")),
        ...belted([0, 0, 0], "amber", [0.108, 0.086], 0.09),
      ],
      { at: FAE_PELVIS },
    ),
    ...body.onChest(paint([skirt([[0.385, 0.044, 0.042], [0.345, 0.082, 0.064]], 9)], "gold")),
    ...gear([
      ...paint([lathe(...spear, [[0, 0.014], [1, 0.012]], 5)], "timber"),
      ...place(paint([cut([[-0.03, 0], [0.03, 0], [0.042, 0.05], [0, 0.17], [-0.042, 0.05]], 0.02, "front")], "gold"), { at: spear[1] }),
      ...paint([ball(orb, 0.05, 1)], "glow"),
      ...place(paint([star(8, 0.052, 0.125, 0.012)], "glow"), { at: orb, turn: [0, 24, 0] }),
      ...fine([
        ...paint([[0.12, 0.1, 0.03], [-0.1, 0.13, 0.02], [0.02, 0.17, 0.05], [0.14, -0.06, 0.05]].map(([a, b, c]) => lathe([orb[0] + a! * 0.8, orb[1] + b! * 0.8, orb[2] + c!], [orb[0] + a! * 1.25, orb[1] + b! * 1.25, orb[2] + c!], [[0, 0.012], [1, 0]], 3)), "glow"),
        ...paint([[0.3, 60], [0.55, 200], [0.8, 320]].map(([t, a]) => { const p = between(...spear, t!); const r = (a! * Math.PI) / 180; return limb(p, [p[0] + Math.sin(r) * 0.05, p[1] + 0.03, p[2] + Math.cos(r) * 0.05], 0.009, 0, 3); }), "timber"),
      ]),
    ]),
  ];
};

// ---------- Creatures: bodies swept along a line ----------

/** Where the top (or the underside) of a swept body is at section `i`, and the way out from it. */
function edgeOf(line: readonly Section[], i: number, up: boolean): { at: V3; out: V3 } {
  const [z, y, , r] = line[i]!;
  const [prev, next] = [line[Math.max(0, i - 1)]!, line[Math.min(line.length - 1, i + 1)]!];
  const length = Math.hypot(next[0] - prev[0], next[1] - prev[1]) || 1;
  const side = (next[0] - prev[0] >= 0) === up ? 1 : -1;
  const [oy, oz] = [((next[0] - prev[0]) / length) * side, (-(next[1] - prev[1]) / length) * side];
  return { at: [0, y + oy * r, z + oz * r], out: [0, oy, oz] };
}

// ---------- Cinderjaw, Wyrmling of the Glade ----------

/** Cinderjaw, Wyrmling of the Glade: a young dragon on the wing, breathing sparks, its tail trailing to the ground. */
const cinderjaw = (): Part[] => {
  // One line from the tail's end over the back to the head.
  const line: Section[] = [
    [-0.06, 0.05, 0.03, 0.028], [-0.24, 0.045, 0.052, 0.045], [-0.42, 0.12, 0.075, 0.07], [-0.5, 0.3, 0.1, 0.098], [-0.46, 0.5, 0.13, 0.13], [-0.34, 0.66, 0.18, 0.18],
    [-0.2, 0.79, 0.25, 0.24], [-0.04, 0.96, 0.3, 0.285], [0.12, 1.13, 0.31, 0.29], [0.27, 1.29, 0.25, 0.24], [0.38, 1.44, 0.17, 0.175], [0.47, 1.6, 0.13, 0.135], [0.56, 1.75, 0.115, 0.12],
  ];
  const wing: [number, number][] = [[0.12, 1.34], [0.3, 1.66], [0.62, 1.98], [0.8, 1.86], [0.96, 1.86], [0.88, 1.66], [0.98, 1.48], [0.8, 1.4], [0.8, 1.2], [0.6, 1.24], [0.46, 1.08], [0.32, 1.18], [0.15, 1.12]];
  const arm = (points: [number, number][], r: number[]) => tube(points.map(([x, y]): V3 => [x, y, 0]), r, 5);
  const wings = place(
    [
      ...paint([cut(wing, 0.022, "front")], "coatDark"),
      // The wing's arm and its long fingers, with a claw at the bend.
      ...paint([arm([[0.08, 1.3], [0.3, 1.66], [0.62, 1.98]], [0.05, 0.036, 0.012]), arm([[0.3, 1.66], [0.64, 1.8], [0.96, 1.86]], [0.026, 0.02, 0.006]), arm([[0.3, 1.66], [0.66, 1.62], [0.98, 1.48]], [0.024, 0.018, 0.006]), arm([[0.3, 1.64], [0.56, 1.44], [0.8, 1.2]], [0.022, 0.016, 0.006])], "coat"),
      ...paint([lathe([0.3, 1.66, 0], [0.26, 1.8, 0.02], [[0, 0.03], [1, 0]], 5)], "bone"),
      ...fine(paint([arm([[0.24, 1.55], [0.4, 1.3], [0.46, 1.08]], [0.016, 0.012, 0.005])], "coat")),
    ],
    { at: [0, 0, 0.03], turn: [0, 25, 0] },
  );
  const claws = (at: V3, size: number) => [-1, 0, 1].map((s) => lathe([at[0] + s * size * 0.5, at[1], at[2]], [at[0] + s * size * 0.9, at[1] - size * 1.1, at[2] + size * 1.2], [[0, size * 0.32], [1, 0]], 4));
  const spike = (i: number, tall: number) => { const { at, out } = edgeOf(line, i, true); return lathe([0, at[1] - out[1] * 0.03, at[2] - out[2] * 0.03], [0, at[1] + out[1] * tall, at[2] + out[2] * tall - tall * 0.35], [[0, tall * 0.4], [1, 0]], 4); };
  return [
    ...paint([spine(line, { sides: 9 })], "coat"),
    // Amber plates down the throat and belly.
    ...paint([6, 7, 8, 9, 10, 11].map((i) => { const [a, b] = [line[i]!, line[i + 1]!]; const drop = (s: Section, j: number): Section => { const { out } = edgeOf(line, j, false); return [s[0] + out[2] * s[3] * 0.36, s[1] + out[1] * s[3] * 0.36, s[2] * 0.74, s[3] * 0.74]; }; return spine([drop(a, i), drop(b, i + 1)], { sides: 7 }); }), "amber"),
    ...paint([spike(2, 0.08), spike(3, 0.1), spike(4, 0.12), spike(5, 0.13), spike(6, 0.14), spike(7, 0.16), spike(8, 0.16), spike(9, 0.14), spike(10, 0.11), spike(11, 0.09)], "bone"),
    // The tail ends in a barb.
    ...paint([place([cut([[0, -0.05], [0.09, 0.02], [0, 0.17], [-0.09, 0.02]], 0.03, "top")], { at: [0, 0.055, -0.04] })[0]!], "bone"),
    // The head: a heavy brow, a long snout, the jaw hanging open.
    ...paint(
      [
        spine([[0.46, 1.8, 0.09, 0.1], [0.56, 1.84, 0.135, 0.13], [0.7, 1.855, 0.145, 0.125], [0.84, 1.82, 0.105, 0.085], [0.98, 1.785, 0.082, 0.062], [1.07, 1.765, 0.052, 0.04]], { sides: 8 }),
        spine([[0.6, 1.75, 0.11, 0.05], [0.8, 1.67, 0.086, 0.036], [0.97, 1.605, 0.05, 0.024]], { sides: 6 }),
        ...both([lathe([0.075, 1.93, 0.62], [0.085, 1.9, 0.84], [[0, 0.02], [0.5, 0.032], [1, 0.012]], 5), ball([0.04, 1.81, 1.03], [0.026, 0.02, 0.026], 0)]),
      ],
      "coat",
    ),
    ...paint(both([tube([[0.08, 1.92, 0.56], [0.12, 2.02, 0.44], [0.15, 2.07, 0.27]], [0.044, 0.032, 0.002], 5), lathe([0.12, 1.84, 0.56], [0.2, 1.84, 0.4], [[0, 0.032], [1, 0]], 5)]), "bone"),
    ...paint(both([ball([0.118, 1.878, 0.73], [0.022, 0.024, 0.032], 0)]), "glow"),
    ...paint([0.86, 0.94, 1.01].flatMap((z, i) => both([lathe([0.062 - i * 0.012, 1.765 - i * 0.012, z], [0.06 - i * 0.012, 1.7 - i * 0.01, z + 0.005], [[0, 0.013], [1, 0]], 3)])), "bone"),
    // Sparks from its mouth.
    ...fine(paint([ball([0, 1.7, 1.13], 0.055, 1), ball([0.06, 1.76, 1.24], 0.03, 0), ball([-0.05, 1.65, 1.26], 0.026, 0)], "magma")),
    ...both([
      ...paint(
        [
          lathe([0.17, 0.82, -0.16], [0.31, 0.52, 0.1], [[0, 0.13], [0.35, 0.13], [1, 0.07]], 6),
          lathe([0.31, 0.52, 0.1], [0.3, 0.3, -0.04], [[0, 0.074], [0.4, 0.062], [1, 0.042]], 6),
          lathe([0.3, 0.3, -0.05], [0.31, 0.25, 0.07], [[0, 0.046], [1, 0.05]], 6),
          lathe([0.24, 1.22, 0.24], [0.35, 1.02, 0.42], [[0, 0.085], [0.4, 0.08], [1, 0.05]], 6),
          lathe([0.35, 1.02, 0.42], [0.33, 0.95, 0.54], [[0, 0.05], [1, 0.044]], 6),
        ],
        "coat",
      ),
      ...paint([...claws([0.31, 0.26, 0.09], 0.06), ...claws([0.33, 0.95, 0.55], 0.052)], "bone"),
    ]),
    ...wings,
    ...mirror(wings),
    // At high quality: scales in rows along its flanks.
    ...fine(paint(line.slice(6, 10).flatMap(([z, y, w]) => both([ball([w * 0.93, y + 0.05, z - 0.03], [0.03, 0.036, 0.05], 0)])), "coatDark")),
  ];
};

// ---------- Duskfang Prowlers ----------

/** A Duskfang Prowler, stalking: long fangs, a pale ruff and a bushy tail. `drop` lowers its head; `lift` raises its tail. */
function prowler(drop: number, lift: number): Part[] {
  const d = drop * 0.22;
  const back: Section[] = [[-0.52, 0.62, 0.07, 0.09], [-0.44, 0.63, 0.14, 0.16], [-0.28, 0.61, 0.16, 0.165], [-0.06, 0.59, 0.16, 0.16], [0.14, 0.6, 0.18, 0.2], [0.3, 0.63, 0.165, 0.19], [0.42, 0.65, 0.1, 0.12]];
  type Leg = readonly [line: Section[], x: number];
  // One forefoot reaching, one hind leg trailing.
  const legs: Leg[] = [
    [[[0.29, 0.58, 0.07, 0.11], [0.35, 0.4, 0.062, 0.075], [0.41, 0.25, 0.044, 0.048], [0.45, 0.08, 0.038, 0.042]], 0.115],
    [[[0.29, 0.58, 0.07, 0.11], [0.29, 0.4, 0.062, 0.075], [0.28, 0.25, 0.044, 0.048], [0.3, 0.08, 0.038, 0.042]], -0.115],
    [[[-0.38, 0.6, 0.075, 0.13], [-0.33, 0.42, 0.07, 0.095], [-0.28, 0.29, 0.046, 0.052], [-0.38, 0.14, 0.036, 0.04], [-0.37, 0.07, 0.036, 0.04]], 0.115],
    [[[-0.38, 0.6, 0.075, 0.13], [-0.43, 0.42, 0.07, 0.095], [-0.44, 0.29, 0.046, 0.052], [-0.56, 0.14, 0.036, 0.04], [-0.55, 0.07, 0.036, 0.04]], -0.115],
  ];
  const tail: V3[] = [[0, 0.68, -0.48], [0, 0.72 + lift * 0.06, -0.58], [0, 0.68 + lift * 0.22, -0.68], [0, 0.64 + lift * 0.4, -0.72], [0, 0.6 + lift * 0.52, -0.66]];
  return [
    ...paint([spine(back, { sides: 9 }), spine([[0.3, 0.68, 0.125, 0.15], [0.42, 0.74 - d * 0.5, 0.1, 0.12], [0.54, 0.77 - d, 0.085, 0.09]], { sides: 7 })], "wolf"),
    // The pale ruff, in tufts, and the pale belly.
    ...paint(
      [
        ...place([skirt([[0.09, 0.09, 0.1], [0.02, 0.145, 0.16, 0, 0.008], [-0.06, 0.165, 0.185, 0, 0.026]], 14, 7)], { at: [0, 0.71 - d * 0.35, 0.38], turn: [62 + drop * 14, 0, 0] }),
        spine([[-0.36, 0.52, 0.085, 0.07], [-0.06, 0.48, 0.095, 0.07], [0.16, 0.47, 0.11, 0.09]], { sides: 6 }),
      ],
      "wolfPale",
    ),
    // The head: brow, muzzle and an open jaw.
    ...paint(
      [
        spine([[0.45, 0.8 - d, 0.07, 0.075], [0.54, 0.81 - d, 0.1, 0.095], [0.63, 0.785 - d, 0.092, 0.085], [0.72, 0.745 - d, 0.056, 0.054], [0.84, 0.715 - d, 0.038, 0.036], [0.88, 0.71 - d, 0.026, 0.024]], { sides: 7 }),
        spine([[0.62, 0.705 - d, 0.06, 0.03], [0.74, 0.665 - d, 0.038, 0.022], [0.83, 0.64 - d, 0.022, 0.014]], { sides: 5 }),
        ...both([lathe([0.06, 0.86 - d, 0.52], [0.09, 1.02 - d, 0.46], [[0, 0.044], [0.4, 0.04], [1, 0]], 5)]),
      ],
      "wolf",
    ),
    ...paint([ball([0, 0.725 - d, 0.885], [0.02, 0.016, 0.014], 0)], "black"),
    ...paint(both([ball([0.064, 0.8 - d, 0.672], [0.012, 0.014, 0.022], 0)]), "glow"),
    ...paint(both([lathe([0.026, 0.69 - d, 0.83], [0.028, 0.6 - d, 0.842], [[0, 0.013], [1, 0]], 4)]), "bone"),
    ...paint(legs.map(([line, x]) => spine(line, { sides: 6, x })), "wolf"),
    ...paint(legs.map(([line, x]) => { const [z] = line[line.length - 1]!; return spine([[z - 0.04, 0.045, 0.036, 0.04], [z + 0.03, 0.04, 0.05, 0.04], [z + 0.09, 0.024, 0.036, 0.024]], { sides: 6, x }); }), "bone"),
    ...paint([tube(tail, [0.036, 0.055, 0.072, 0.066, 0.004], 6)], "wolf"),
    // At high quality: dark stripes over the back, more teeth, whiskers, claws and the insides of the ears.
    ...fine([
      ...paint([-0.36, -0.24, -0.12, 0.0].flatMap((z) => both([tube([[0.012, 0.775 - Math.abs(z + 0.3) * 0.08, z], [0.1, 0.725, z + 0.02], [0.15, 0.63, z + 0.01]], [0.012, 0.012, 0.003], 3)])), "night"),
      ...paint(both([0.72, 0.77].map((z) => lathe([0.034, 0.7 - d, z], [0.034, 0.66 - d, z], [[0, 0.008], [1, 0]], 3))), "bone"),
      ...paint(both([lathe([0.062, 0.875 - d, 0.545], [0.086, 0.985 - d, 0.488], [[0, 0.026], [1, 0]], 3)]), "wolfPale"),
      ...paint(legs.flatMap(([line, x]) => { const [z] = line[line.length - 1]!; return [-0.024, 0, 0.024].map((dx) => limb([x + dx, 0.03, z + 0.085], [x + dx * 1.3, 0.01, z + 0.12], 0.009, 0, 3)); }), "black"),
    ]),
  ];
}

// ---------- Mossback Treefolk ----------

/** A Mossback Treefolk: a walking trunk with a kindly face under a crown of leaves. `reach` is how far its right bough lifts. */
function treefolk(reach: number): Part[] {
  const r = reach;
  const bough = (points: V3[], radii: number[]) => tube(points, radii, 6);
  const twigs = (at: V3, tips: V3[]) => tips.map((t) => lathe(at, t, [[0, 0.036], [0.5, 0.024], [1, 0.003]], 4));
  const [handL, handR]: [V3, V3] = [[0.66, 0.7, 0.3], [-0.74, 1.2 + r * 0.72, 0.24]];
  return [
    // A trunk in ridges, spreading into two root legs.
    ...paint(
      [
        skirt([[1.78, 0.2, 0.18, 0, 0.004], [1.6, 0.29, 0.26, 0, 0.012], [1.35, 0.29, 0.26, 0.01, 0.014], [0.9, 0.27, 0.25, 0.02, 0.016], [0.55, 0.31, 0.28, 0.01, 0.02], [0.34, 0.33, 0.29, 0, 0.022]], 18, 9),
        ...both([
          lathe([0.17, 0.5, 0], [0.24, 0, 0.03], [[0, 0.15], [0.5, 0.165], [1, 0.21]], 8),
          tube([[0.26, 0.12, 0.08], [0.33, 0.06, 0.24], [0.4, 0.012, 0.38]], [0.1, 0.06, 0.008], 5),
          tube([[0.28, 0.12, 0], [0.42, 0.06, -0.06], [0.52, 0.012, -0.13]], [0.1, 0.06, 0.008], 5),
        ]),
        // Boughs with a bend at the elbow, and twigs for fingers.
        bough([[0.2, 1.42, 0], [0.42, 1.36, 0.06], [0.58, 1.12, 0.15], handL], [0.12, 0.1, 0.082, 0.05]),
        ...twigs(handL, [[0.6, 0.48, 0.42], [0.74, 0.5, 0.32], [0.66, 0.5, 0.24]]),
        bough([[-0.2, 1.44, 0], [-0.44, 1.42 + r * 0.05, 0.06], [-0.62, 1.38 + r * 0.24, 0.13], handR], [0.12, 0.1, 0.082, 0.05]),
        ...twigs(handR, [[-0.7, 1.0 + r * 1.03, 0.36], [-0.86, 1.06 + r * 0.91, 0.24], [-0.76, 1.02 + r * 0.99, 0.16]]),
        // A heavy brow and a knot for a nose.
        tube([[-0.2, 1.5, 0.2], [-0.1, 1.54, 0.28], [0, 1.49, 0.3], [0.1, 1.54, 0.28], [0.2, 1.5, 0.2]], [0.024, 0.04, 0.034, 0.04, 0.024], 5),
        lathe([0, 1.42, 0.25], [0, 1.31, 0.35], [[0, 0.05], [1, 0.032]], 6),
      ],
      "timber",
    ),
    ...paint(both([ball([0.105, 1.45, 0.262], [0.05, 0.05, 0.03], 0)]), "glow"),
    ...paint([cut([[-0.12, 1.24], [0.12, 1.24], [0.07, 1.17], [0, 1.15], [-0.07, 1.17]], 0.05, "front", 0.258)], "black"),
    // The crown: a great ball of leaves with smaller ones round it.
    ...paint([ball([0, 2.08, 0], [0.42, 0.36, 0.4], 1), ball([0.2, 1.84, 0.26], 0.19, 1), ball([-0.2, 1.84, 0.26], 0.19, 1)], "leaf"),
    ...paint([ball([0.4, 1.98, -0.02], [0.24, 0.25, 0.26], 1), ball([-0.4, 1.98, -0.02], [0.24, 0.25, 0.26], 1), ball([0, 1.94, -0.32], [0.3, 0.27, 0.22], 1)], "coat"),
    // Broad leaves on a shoulder and the trunk, and moss at the roots.
    ...leaf([-0.18, 1.66, 0.18], [30, -40, 80], 0.26, "coat"),
    ...leaf([0.17, 0.92, 0.27], [8, 24, -50], 0.17, "coat"),
    ...paint([ball([0.24, 0.42, 0.18], [0.13, 0.06, 0.1], 0), ball([-0.22, 0.5, 0.17], [0.11, 0.08, 0.09], 0)], "moss"),
    // At high quality: cracks in the bark, vines, mushrooms and flowers in the crown.
    ...fine([
      ...paint([-0.75, -0.25, 0.3, 0.85].map((a) => { const at = (y: number, w: number): V3 => [Math.sin(a) * w, y, Math.cos(a) * w * 0.92 + 0.015]; return tube([at(0.42, 0.33), at(0.75, 0.295), at(1.08, 0.285)], [0.012, 0.016, 0.006], 3); }), "bark"),
      ...paint([tube([[0.46, 1.28, 0.1], [0.5, 1.08, 0.13], [0.47, 0.88, 0.16]], [0.01, 0.01, 0.006], 3), tube([[-0.5, 1.38 + r * 0.08, 0.1], [-0.53, 1.2, 0.12], [-0.5, 1.02, 0.14]], [0.01, 0.01, 0.006], 3)], "leaf"),
      ...leaf([0.48, 0.95, 0.15], [0, 20, 130], 0.09),
      ...leaf([-0.51, 1.14, 0.13], [0, -20, -130], 0.09),
      ...paint([ball([0.31, 0.74, 0.14], [0.06, 0.028, 0.06], 0), ball([0.29, 0.64, 0.19], [0.045, 0.022, 0.045], 0)], "shell"),
      ...paint(([[0.26, 2.3, 0.2], [-0.3, 2.22, 0.2], [0.02, 2.2, 0.36], [-0.1, 2.4, 0.1], [0.44, 2.14, 0.16]] as V3[]).map((p) => ball(p, 0.034, 0)), "flower"),
    ]),
  ];
}

// ---------- Old Rootback ----------

/** A sapling growing on Old Rootback: a bent trunk and a few round clumps of leaves. */
function sapling(foot: V3, top: V3, size: number): Part[] {
  const at = (x: number, y: number, z: number): V3 => [top[0] + x * size, top[1] + y * size, top[2] + z * size];
  return [
    ...paint([tube([foot, between(foot, at(0.2, 0, 0), 0.5), at(0, 0.3, 0)], [size * 0.34, size * 0.26, size * 0.2], 5)], "timber"),
    ...paint([ball(at(0, 0.45, 0), size, 1), ball(at(-0.62, 0, 0.6), size * 0.7, 0), ball(at(0.62, 0.05, -0.5), size * 0.7, 0)], "leaf"),
  ];
}

/** Old Rootback: a hill of a beast, a mossy shell and saplings growing on its back, tusks low to the ground. */
const oldRootback = (): Part[] => {
  // The shell: a tall dome, its rim standing proud of the hide under it.
  const dome: [y: number, w: number, d: number][] = [[1.98, 0.1, 0.16], [1.9, 0.38, 0.54], [1.7, 0.63, 0.86], [1.42, 0.79, 1.06], [1.12, 0.85, 1.15], [1.04, 0.86, 1.17], [1.02, 0.8, 1.1]];
  const over = (a: number, lift = 0.012): V3[] => dome.slice(0, 5).map(([y, w, d]) => [Math.sin(a) * (w + lift), y + lift, Math.cos(a) * (d + lift) - 0.12]);
  const patch = (a: number, row: number, size: number) => { const [y, w, d] = dome[row]!; return place(leaf([0, 0, 0], [-62 + row * 14, 0, 0], size), { at: [Math.sin(a) * (w + 0.02), y + 0.02, Math.cos(a) * (d + 0.02) - 0.12], turn: [0, (a * 180) / Math.PI, 0] }); };
  const leg = (x: number, z: number, lean: number) => [
    ...paint([lathe([x * 0.86, 0.86, z - lean], [x, 0.02, z], [[0, 0.25], [0.3, 0.3], [0.65, 0.235], [0.88, 0.25], [1, 0.28]], 9)], "hide"),
    ...paint([-0.5, 0, 0.5].map((a) => ball([x + Math.sin(a) * 0.25, 0.05, z + Math.cos(a) * 0.25], [0.07, 0.06, 0.055], 0)), "bone"),
  ];
  return [
    ...paint(
      [
        spine([[-1.32, 0.86, 0.14, 0.14], [-1.16, 0.88, 0.46, 0.34], [-0.7, 0.86, 0.68, 0.42], [-0.1, 0.84, 0.74, 0.44], [0.5, 0.86, 0.68, 0.42], [0.92, 0.9, 0.52, 0.4], [1.12, 0.92, 0.38, 0.34]], { sides: 10 }),
        // A round head with a blunt, beaked snout, and a stub of a tail.
        spine([[0.96, 0.94, 0.32, 0.3], [1.16, 0.92, 0.41, 0.38], [1.4, 0.84, 0.4, 0.36], [1.58, 0.74, 0.31, 0.28], [1.72, 0.66, 0.2, 0.17], [1.78, 0.61, 0.09, 0.08]], { sides: 9 }),
        spine([[1.2, 0.58, 0.28, 0.1], [1.48, 0.5, 0.24, 0.09], [1.66, 0.49, 0.12, 0.05]], { sides: 7 }),
        tube([[0, 0.94, -1.24], [0, 0.82, -1.44], [0, 0.56, -1.58]], [0.17, 0.11, 0.01], 6),
      ],
      "hide",
    ),
    ...paint([place([skirt(dome.map(([y, w, d], i): Level => [y, w, d, 0, i > 3 ? 0.012 : 0]), 18, 9)], { at: [0, 0, -0.12] })[0]!], "coat"),
    // A cap of moss over its brow, small amber eyes and great curved tusks.
    ...paint([spine([[0.98, 1.2, 0.2, 0.05], [1.18, 1.25, 0.34, 0.08], [1.42, 1.15, 0.3, 0.075], [1.58, 0.99, 0.12, 0.04]], { sides: 8 })], "moss"),
    ...paint(both([ball([0.345, 0.95, 1.42], [0.05, 0.055, 0.06], 0)]), "glow"),
    ...paint(both([tube([[0.24, 0.58, 1.46], [0.36, 0.42, 1.66], [0.42, 0.46, 1.84], [0.37, 0.68, 1.96]], [0.09, 0.09, 0.07, 0.004], 7)]), "bone"),
    ...both([...leg(0.52, 0.72, 0.1), ...leg(0.54, -0.84, -0.06)]),
    ...sapling([0.05, 1.86, -0.12], [0.1, 2.32, -0.04], 0.2),
    ...sapling([-0.32, 1.72, 0.36], [-0.42, 2.06, 0.46], 0.15),
    ...sapling([0.18, 1.74, -0.72], [0.24, 2.04, -0.82], 0.14),
    ...[[0.7, 2], [1.7, 3], [2.5, 2], [-0.8, 3], [-1.6, 2], [-2.4, 3], [0.2, 3]].flatMap(([a, row]) => patch(a!, row!, 0.3)),
    // At high quality: the seams of the shell, roots hanging from its rim, flowers and mushrooms.
    ...fine([
      ...paint([0.35, 1.15, 1.95, 2.8, -0.35, -1.15, -1.95].map((a) => tube(over(a), [0.016, 0.02, 0.02, 0.02, 0.016], 3)), "coatDark"),
      ...paint([0.5, 1.1, 1.6, 2.1, 2.7, -0.5, -1.1, -1.6, -2.1, -2.7].map((a) => limb([Math.sin(a) * 0.84, 1.06, Math.cos(a) * 1.14 - 0.12], [Math.sin(a) * 0.8, 0.78, Math.cos(a) * 1.08 - 0.12], 0.03, 0.008, 4)), "timber"),
      ...paint([[0.5, 1.62, 0.5], [-0.62, 1.52, -0.3], [0.3, 1.86, 0.1], [-0.2, 1.88, -0.4], [0.7, 1.38, -0.4]].map(([x, y, z]) => ball([x!, y!, z!], 0.045, 0)), "flower"),
      ...paint([[0.66, 1.5, 0.12], [0.6, 1.56, 0.24]].map(([x, y, z]) => ball([x!, y!, z!], [0.08, 0.035, 0.08], 0)), "shell"),
      ...paint(both([ball([0.07, 0.72, 1.755], 0.024, 0)]), "black"),
    ]),
  ];
};

// ---------- The units ----------

const UNITS = byLook({
  "glade-wardens": looks([wardenLoosing(), wardenWatching()], band(5)),
  "old-rootback": looks([oldRootback()], hero(9)),
  cinderjaw: looks([cinderjaw()], hero(7)),
  "mossback-treefolk": looks([treefolk(0), treefolk(1)], band(8)),
  "queen-ilyth": looks([queenIlyth()], hero(4)),
  "briar-sprites": looks([spriteThrowing(), spriteHovering()], band(3)),
  sylvanne: looks([sylvanne()], hero(5)),
  "duskfang-prowlers": looks([prowler(0, 0.3), prowler(1, 1), prowler(0.5, 0)], band(4)),
});

/** The classic models. */
export const VERDANT: Record<string, UnitModel> = UNITS.classic;

/** The detailed, painted models. */
export const VERDANT_DETAILED: Record<string, UnitModel> = UNITS.detailed;
