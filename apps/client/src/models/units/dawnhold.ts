import { ball, both, box, figure, gear, lathe, limb, mirror, place, shell, skirt, spine, squad, tube, wrap, type Level } from "../build";
import {
  bare,
  belted,
  between,
  blade,
  cut,
  dressed,
  feather,
  features,
  fine,
  flag,
  fletched,
  onForearm,
  paint,
  plateLimbs,
  ring,
  shortHair,
  shoulderPlates,
  star,
  straps,
  strungBow,
  stud,
  sunBadge,
  tassets,
  turns,
} from "../dress";
import { human, type Human, type HumanBuild, type HumanPose } from "../human";
import type { Paint } from "../paint";
import { AIM_TURN, DRAWN, aiming, loosing } from "../poses";
import type { FigureModel, Part, UnitModel, V3 } from "../types";

/**
 * The Dawnhold Covenant's figures, made to match its redrawn cards: ivory plate, red cloth, amber
 * trim and the rayed sun. As with the Sunken Hive, each builder makes the painted, detailed figure
 * and the classic model is the same shape without the paint or the fine detail.
 */

const person = (pose: HumanPose, build: HumanBuild = {}): Human => human(pose, { ...build, shaped: true });

/** How far apart a pose's feet are, front to back, from the hips: a skirt gives the legs that much room. */
const strideOf = ({ footL, footR }: HumanPose): number => Math.max(Math.abs(footL[2]), Math.abs(footR[2]));

// ---------- Shared by the Covenant ----------

/** A heater shield, bowed round the arm behind it, with a gold rim and the sun on its face. Unturned, it looks along +z. */
function heaterShield(at: V3, turn: V3, size = 1): Part[] {
  // Each row: how high, half its width.
  const rows: [number, number][] = [[0.21, 0.172], [0.05, 0.174], [-0.1, 0.14], [-0.22, 0.072], [-0.3, 0.004]];
  const at3 = (y: number, half: number, t: number, z: number): V3 => [t * half, y, z - t * t * 0.055 * (half / 0.17)];
  const grid = (z: number): V3[][] => rows.map(([y, half]) => [-1, -0.5, 0, 0.5, 1].map((t) => at3(y, half, t, z)));
  // The edge, once round from the point.
  const side = (t: number) => rows.map(([y, half]) => at3(y, half, t, 0.012));
  const edge = [...side(-1).reverse(), at3(0.21, 0.172, 0, 0.012), ...side(1)];
  return gear(
    place(
      [
        ...paint([shell(grid(0.026), grid(-0.004))], "coat"),
        ...sunBadge([0, 0.03, 0.03], 0.05, "amber", "gold", 10),
        // At high quality: the gold rim, and studs along the top edge.
        ...fine([
          ...paint([tube(edge, edge.map(() => 0.017), 4)], "gold"),
          ...paint([-0.6, 0, 0.6].map((t) => stud([t * 0.165, 0.175, 0.027 - t * t * 0.055], 0.016)), "gold"),
        ]),
      ],
      { at, turn, scale: size },
    ),
  );
}

/** A book lying open in the hands, its spine at `at`. */
const openBook = (at: V3): Part[] => {
  const leaf = (x: number, y: number, w: number, tall: number, deep: number) => both(place([box([w, tall, deep], [x, y, 0])], { turn: [0, 0, 15] }));
  return gear(
    place(
      [
        ...paint(leaf(0.075, -0.016, 0.15, 0.014, 0.2), "leather"),
        ...paint(leaf(0.069, 0.003, 0.134, 0.026, 0.18), "white"),
        ...fine([
          ...paint([-0.055, -0.025, 0.005, 0.035].flatMap((z) => both(place([box([0.09, 0.003, 0.007], [0.07, 0.0175, z])], { turn: [0, 0, 15] }))), "ironDark"),
          ...paint([box([0.014, 0.004, 0.13], [0.012, 0.022, 0.045])], "livery"),
        ]),
      ],
      { at, turn: [14, 0, 0] },
    ),
  );
};

/** A long robe with folds, from the waist to the ground. */
const robe = (pelvis: V3, hem: number): Part =>
  place([skirt([[0.13, 0.112, 0.084], [0.02, 0.132, 0.102, 0, 0.004], [-0.2, 0.17, 0.138, 0, 0.012], [-pelvis[1] + 0.025, hem, hem * 0.84, -0.01, 0.022]], 16, 8)], { at: pelvis })[0]!;

/** A bell sleeve over a forearm: close at the elbow, wide and dark inside at the wrist. */
const bellSleeve = (b: Human, side: 0 | 1, p: Paint, hem: Paint): Part[] => [
  ...onForearm(b, side, [[-0.12, 0.05], [0.25, 0.066], [0.84, 0.094]], p, 8),
  ...fine([...onForearm(b, side, [[0.72, 0.092], [0.8, 0.098]], hem, 8), ...onForearm(b, side, [[0.8, 0.08], [0.85, 0.08]], "coatDark", 8)]),
];

// ---------- Dame Rowena Ashgrove ----------

/** Dame Rowena Ashgrove: ivory plate and a red cape, sword raised, the sun on her shield. */
const dameRowena = (): Part[] => {
  const pelvis: V3 = [0, 0.49, 0];
  const body = person(
    { pelvis, lean: 4, twist: -16, look: 12, handR: [-0.34, 1.0, 0], elbowR: [-1, -0.3, -0.5], handL: [0.15, 0.64, 0.26], footL: [0.1, 0, 0.17], footR: [-0.11, 0, -0.13] },
    { shoulders: 0.178, bulk: 1.04 },
  );
  return [
    ...dressed(body, { hips: "mail", chest: "plate", sleeve: "plate", hand: "steel", thigh: "plate", shin: "plate", foot: "steel" }),
    ...features(body, "hairBrown"),
    ...body.onHead([
      // An open helm over long brown hair, with cheek guards and a crest of gold feathers.
      ...paint([wrap(100, 260, [[0.03, 0.082, 0.09], [-0.06, 0.088, 0.1, -0.006], [-0.16, 0.12, 0.1, -0.03], [-0.27, 0.11, 0.07, -0.075]], { cols: 5, thick: 0.03 })], "hairBrown"),
      ...paint(
        [
          skirt([[0.128, 0.012, 0.014, -0.012], [0.112, 0.05, 0.056, -0.01], [0.075, 0.082, 0.09, -0.006], [0.036, 0.093, 0.101, -0.004]], 10),
          wrap(52, 308, [[0.045, 0.092, 0.1, -0.004], [-0.02, 0.094, 0.1, -0.006], [-0.075, 0.082, 0.088, -0.008]], { cols: 6, thick: 0.014 }),
        ],
        "plate",
      ),
      ...gear(feather([0, 0.115, -0.03], 0.2, "amber")),
      ...fine([...feather([0.012, 0.115, 0], 0.14, "amber", -9), ...feather([-0.012, 0.115, 0], 0.14, "amber", 9)]),
      ...fine(paint([skirt([[0.052, 0.095, 0.103, -0.004], [0.032, 0.097, 0.105, -0.004]], 10), limb([0, 0.05, 0.096], [0, 0.125, 0.01], 0.008, 0.008, 4)], "gold")),
    ]),
    ...body.onChest([
      ...paint([skirt([[0.4, 0.062, 0.06], [0.33, 0.105, 0.085]], 8)], "plate"),
      ...paint(
        [wrap(98, 262, [[0.36, 0.15, 0.09, -0.01], [0.22, 0.19, 0.127, -0.02, 0.006], [-0.08, 0.225, 0.155, -0.055, 0.018], [-0.4, 0.275, 0.17, -0.1, 0.028]], { cols: 8, thick: 0.016, folds: 4 })],
        "livery",
      ),
      // At high quality: the breastplate's ridge and edges, and gold clasps for the cape.
      ...fine([
        ...paint([tube([[0, 0.335, 0.092], [0, 0.23, 0.12], [0, 0.13, 0.092]], [0.006, 0.008, 0.006], 4)], "steel"),
        ...paint(both([tube([[0.012, 0.15, 0.094], [0.075, 0.175, 0.096], [0.13, 0.225, 0.07]], [0.006, 0.006, 0.005], 4)]), "gold"),
        ...paint(both([ball([0.105, 0.345, 0.062], [0.022, 0.022, 0.014], 0)]), "gold"),
      ]),
    ]),
    ...shoulderPlates(body, 0.19, 1),
    ...plateLimbs(body, "plate", "gold"),
    ...tassets(pelvis, "coat", "gold", 3, 1, 0.17),
    ...belted(pelvis, "amber", [0.134, 0.104], 0.1),
    ...gear(
      place(
        [
          ...paint([blade(0.05, 0.64, 0.034)], "steel"),
          ...paint([tube([[0, 0.066, -0.1], [0, 0.046, 0], [0, 0.066, 0.1]], [0.009, 0.015, 0.009], 4), ball([0, -0.1, 0], 0.024, 0)], "gold"),
          ...paint([limb([0, -0.09, 0], [0, 0.045, 0], 0.016, 0.016, 6)], "leather"),
          ...fine(paint([box([0.026, 0.38, 0.009], [0, 0.26, 0])], "ironDark")),
        ],
        { at: body.handR, turn: [22, 0, 14] },
      ),
    ),
    ...heaterShield([0.17, 0.62, 0.34], [0, 14, 0], 0.96),
  ];
};

// ---------- Stormwake Huscarls ----------

const HUSCARL = { shoulders: 0.188, bulk: 1.12 };

/** A round shield of planks, quartered in amber, with an iron rim and boss. Unturned, its face looks along +z. */
function plankShield(at: V3, turn: V3): Part[] {
  const r = 0.25;
  const quarter = cut([[0, 0], ...[0, 22.5, 45, 67.5, 90].map((a): [number, number] => [Math.sin((a * Math.PI) / 180) * r * 0.93, Math.cos((a * Math.PI) / 180) * r * 0.93])], 0.012, "front", 0.021);
  return gear(
    place(
      [
        ...paint([lathe([0, 0, -0.02], [0, 0, 0.018], [[0, r * 0.97], [1, r * 0.97]], 14)], "coat"),
        ...paint([quarter, place([quarter], { turn: [0, 0, 180] })[0]!], "amber"),
        ...paint([ring(r * 0.97, 0.026, 14)], "ironDark"),
        ...paint([lathe([0, 0, 0.018], [0, 0, 0.075], [[0, 0.074], [0.6, 0.05], [1, 0.012]], 8)], "steel"),
        // At high quality: the gaps between the planks, and rivets round the rim.
        ...fine([
          ...paint([-0.6, -0.2, 0.2, 0.6].map((k) => box([0.006, 2 * Math.sqrt(1 - k * k) * r * 0.9, 0.006], [k * r, 0, 0.027])), "wood"),
          ...paint(turns(6).map((a) => stud([Math.cos(a + 0.2) * r * 0.97, Math.sin(a + 0.2) * r * 0.97, 0.024], 0.018)), "steel"),
        ]),
      ],
      { at, turn },
    ),
  );
}

/** A bearded axe held near the foot of its haft, head up. */
function axe(at: V3, turn: V3): Part[] {
  return gear(
    place(
      [
        ...paint([lathe([0, -0.13, 0], [0, 0.45, 0], [[0, 0.02], [1, 0.018]], 6)], "wood"),
        ...paint([cut([[-0.03, 0.415], [0.02, 0.42], [0.09, 0.45], [0.165, 0.485], [0.195, 0.4], [0.19, 0.3], [0.15, 0.215], [0.115, 0.275], [0.06, 0.325], [-0.03, 0.33]], 0.03)], "steel"),
        // At high quality: a bright edge along the bit, and leather round the grip.
        ...fine([
          ...paint([tube([[0, 0.485, 0.165], [0, 0.4, 0.197], [0, 0.3, 0.192], [0, 0.215, 0.151]], [0.009, 0.011, 0.011, 0.009], 4)], "white"),
          ...paint([limb([0, -0.06, 0], [0, 0.06, 0], 0.022, 0.022, 6), limb([0, 0.27, 0], [0, 0.31, 0], 0.023, 0.023, 6)], "leather"),
        ]),
      ],
      { at, turn },
    ),
  );
}

/** A Huscarl: a riveted helm with a nose guard, a full beard, a fur collar and a mail shirt over a tunic. */
function huscarl(pose: HumanPose & { pelvis: V3 }, beard: Paint, shield: [V3, V3], axeTurn: V3): Part[] {
  const { pelvis } = pose;
  const body = person(pose, HUSCARL);
  const stride = strideOf(pose);
  return [
    ...dressed(body, { hips: "tunic", chest: "mail", sleeve: "mail", forearm: "leather", hand: "skin", thigh: "hakama", shin: "leather", foot: "leather" }),
    ...features(body, beard),
    ...body.onHead([
      ...paint(
        [
          skirt([[0.205, 0.006, 0.006, -0.012], [0.17, 0.034, 0.036, -0.01], [0.11, 0.074, 0.08, -0.006], [0.036, 0.091, 0.099, -0.004]], 10),
          box([0.022, 0.078, 0.018], [0, 0.004, 0.1]),
        ],
        "steel",
      ),
      ...paint([skirt([[0.058, 0.097, 0.105, -0.004], [0.026, 0.1, 0.108, -0.004]], 10)], "ironDark"),
      // The beard hangs from cheek to cheek and narrows to its end, with a moustache over it.
      ...paint(
        [
          wrap(-88, 88, [[-0.012, 0.084, 0.086, 0], [-0.075, 0.084, 0.1, 0.006, 0.004], [-0.15, 0.062, 0.084, 0.066, 0.006], [-0.235, 0.012, 0.03, 0.128]], { cols: 6, thick: 0.03, folds: 3 }),
          ...both([lathe([0.002, -0.032, 0.096], [0.07, -0.062, 0.082], [[0, 0.013], [0.5, 0.016], [1, 0.003]], 5)]),
        ],
        beard,
      ),
      // At high quality: rivets on the brow band, ribs over the helm and braids with gold beads.
      ...fine([
        ...paint(turns(6).map((a) => stud([Math.sin(a) * 0.1, 0.042, Math.cos(a) * 0.108 - 0.004], 0.014)), "gold"),
        ...paint([0, 120, 240].map((a) => place([tube([[0, 0.055, 0.1], [0, 0.112, 0.079], [0, 0.17, 0.034], [0, 0.208, 0.002]], [0.007, 0.007, 0.006, 0.005], 3)], { at: [0, 0, -0.006], turn: [0, a, 0] })[0]!), "ironDark"),
        ...paint(both([tube([[0.044, -0.12, 0.122], [0.052, -0.18, 0.15], [0.05, -0.24, 0.158]], [0.012, 0.014, 0.008], 4)]), beard),
        ...paint(both([stud([0.051, -0.215, 0.155], 0.026)]), "gold"),
      ]),
    ]),
    ...body.onChest([
      // Fur in tufts round the shoulders.
      ...paint([skirt([[0.388, 0.085, 0.076], [0.325, 0.226, 0.138, -0.004, 0.01], [0.262, 0.25, 0.156, -0.008, 0.024]], 18, 9)], "pelt"),
      // At high quality: a second row of tufts, and rows of rings on the mail.
      ...fine([
        ...paint([skirt([[0.392, 0.09, 0.084], [0.33, 0.2, 0.14, 0, 0.024]], 18, 9)], "leather"),
        ...paint([0.235, 0.18].map((y, i) => skirt([[y, 0.166 - i * 0.018, 0.12 - i * 0.012], [y - 0.034, 0.17 - i * 0.02, 0.127 - i * 0.012, 0, 0.006]], 20, 10)), "mail"),
      ]),
    ]),
    ...place(
      [
        ...paint([skirt([[0.05, 0.14, 0.1], [-0.045, 0.172, 0.138 + stride * 0.18, 0, 0.004], [-0.18, 0.205, 0.172 + stride * 0.5, 0, 0.018]], 14, 7)], "tunic"),
        // The mail shirt's hem shows below the belt.
        ...paint([skirt([[0.1, 0.14, 0.108], [0, 0.184, 0.146], [-0.045, 0.194, 0.16 + stride * 0.22, 0, 0.007]], 16, 8)], "mail"),
        ...fine(paint([skirt([[-0.155, 0.205, 0.171 + stride * 0.44, 0, 0.016], [-0.183, 0.21, 0.177 + stride * 0.5, 0, 0.018]], 14, 7)], "amber")),
      ],
      { at: pelvis },
    ),
    ...belted(pelvis, "leather", [0.166, 0.13], 0.085),
    ...fine([...straps(body, 0, [0.5], 0.056, "steel"), ...straps(body, 1, [0.5], 0.056, "steel")]),
    ...plankShield(...shield),
    ...axe(body.handR, axeTurn),
  ];
}

/** A Huscarl with shield forward and axe raised. */
const huscarlStriking = () =>
  huscarl(
    { pelvis: [0, 0.48, 0], lean: 6, twist: -15, look: 12, handL: [0.14, 0.66, 0.3], handR: [-0.33, 0.98, 0.02], elbowR: [-1, -0.3, -0.5], footL: [0.1, 0, 0.16], footR: [-0.11, 0, -0.12] },
    "beard",
    [[0.14, 0.64, 0.37], [0, 10, 0]],
    [20, 0, 15],
  );

/** A Huscarl at rest, axe on his shoulder and shield at his side. */
const huscarlResting = () =>
  huscarl(
    { pelvis: [0, 0.5, 0], handR: [-0.2, 0.78, 0.12], elbowR: [-0.6, -1, 0.3], handL: [0.27, 0.52, 0.04], footL: [0.1, 0, 0.03], footR: [-0.1, 0, -0.02] },
    "hairLight",
    [[0.33, 0.5, 0.04], [0, 80, 0]],
    [-62, 0, 0],
  );

// ---------- Covenant Crossbowmen ----------

/** A Crossbowman: a kettle helm, a red tabard with the sun over mail, and a quiver of bolts at the hip. */
function crossbowman(pose: HumanPose & { pelvis: V3 }, crossbowTurn: V3, skin: Paint): Part[] {
  const { pelvis } = pose;
  const body = person(pose);
  const stride = strideOf(pose);
  // The tabard follows the chest, then falls loose below the belt.
  const levels = (grow: number): Level[] => [
    [0.352, 0.112 + grow, 0.082 + grow],
    [0.24, 0.17 + grow, 0.12 + grow],
    [0.11, 0.132 + grow, 0.103 + grow],
    [0.02, 0.17 + grow, 0.134 + grow + stride * 0.1, 0, 0.003],
    [-0.19, 0.196 + grow, 0.172 + grow + stride * 0.5, 0, 0.012],
  ];
  const panels = (rows: readonly Level[], half: number) => [0, 180].map((facing) => wrap(facing - half, facing + half, rows, { cols: 4, folds: 2 }));
  const [, w, d] = levels(0.004)[4]!;
  const hem: Level[] = [[-0.165, w - 0.003, d - 0.004 - stride * 0.06, 0, 0.012], [-0.194, w, d, 0, 0.012]];
  return [
    ...dressed(body, { hips: "mail", chest: "mail", sleeve: "mail", forearm: "leather", hand: skin, thigh: "hakama", shin: "leather", foot: "leather", skin }),
    ...features(body, "hair", skin),
    ...body.onHead([
      ...paint(
        [
          skirt(
            [[0.138, 0.01, 0.01, -0.008], [0.122, 0.048, 0.052, -0.008], [0.058, 0.09, 0.098, -0.004], [0.022, 0.172, 0.18, -0.004], [0.036, 0.09, 0.098, -0.004]],
            12,
          ),
        ],
        "steel",
      ),
      ...paint([wrap(75, 285, [[0.04, 0.086, 0.093, -0.006], [-0.05, 0.084, 0.09, -0.01], [-0.11, 0.09, 0.088, -0.01]], { cols: 5, thick: 0.02 })], "mail"),
      ...fine([
        ...paint([skirt([[0.078, 0.086, 0.094, -0.005], [0.054, 0.096, 0.104, -0.004]], 12), tube([[0, 0.07, 0.095], [0, 0.122, 0.052], [0, 0.144, -0.008], [0, 0.122, -0.066], [0, 0.07, -0.106]], [0.006, 0.007, 0.007, 0.007, 0.006], 3)], "ironDark"),
        ...paint(turns(8).map((a) => stud([Math.sin(a + 0.4) * 0.145, 0.034, Math.cos(a + 0.4) * 0.153], 0.014)), "gold"),
      ]),
    ]),
    // Mail to the thigh, under the tabard.
    ...place(paint([skirt([[0.12, 0.122, 0.092], [-0.01, 0.162, 0.122 + stride * 0.08], [-0.135, 0.178, 0.132 + stride * 0.35, 0, 0.006]], 14, 7)], "mail"), { at: pelvis }),
    ...body.onChest([
      ...paint(panels(levels(0), 40), "livery"),
      ...sunBadge([0, 0.235, 0.124], 0.03, "amber", "gold", 8),
      ...fine([
        ...paint(panels(hem, 41), "amber"),
        ...paint([skirt([[0.365, 0.082, 0.07], [0.345, 0.1, 0.08]], 10)], "amber"),
      ]),
    ]),
    ...belted(pelvis, "leather", [0.158, 0.128], 0.09),
    // The quiver hangs from the belt behind his left hip.
    ...place(
      [
        ...paint([place([lathe([0, -0.17, 0], [0, 0.09, 0], [[0, 0.038], [1, 0.054]], 7)], { scale: [1, 1, 0.75] })[0]!], "leather"),
        ...gear(paint([[-0.022, 0.008], [0.004, -0.012], [0.024, 0.01]].map(([x, z]) => limb([x!, 0.06, z!], [x! * 1.3, 0.15, z!], 0.014, 0.009, 4)), "white")),
        ...fine(paint([[-0.12, 0.049], [0.05, 0.058]].map(([y, r]) => place([limb([0, y!, 0], [0, y! + 0.018, 0], r!, r!, 7)], { scale: [1, 1, 0.77] })[0]!), "gold")),
      ],
      { at: [pelvis[0] + 0.17, pelvis[1] + 0.02, pelvis[2] - 0.08], turn: [-14, 0, 8] },
    ),
    ...fine([...straps(body, 0, [0.25, 0.65], 0.053, "steel"), ...straps(body, 1, [0.25, 0.65], 0.053, "steel"), ...paint(body.knees.map((k) => limb([k[0], k[1] - 0.05, k[2]], [k[0], k[1] - 0.075, k[2]], 0.066, 0.064, 6)), "boot")]),
    ...crossbow(body.handR, crossbowTurn),
  ];
}

/** A crossbow held at the grip and pointing along +z, strung and loaded. */
function crossbow(at: V3, turn: V3): Part[] {
  const prod: V3[] = [[-0.235, 0.035, 0.175], [-0.14, 0.035, 0.27], [0, 0.035, 0.3], [0.14, 0.035, 0.27], [0.235, 0.035, 0.175]];
  return gear(
    place(
      [
        ...paint([cut([[-0.19, -0.055], [-0.19, 0.035], [-0.06, 0.045], [0.31, 0.04], [0.32, 0.005], [0.06, -0.002], [-0.05, -0.02]], 0.044)], "wood"),
        ...paint([tube(prod, [0.008, 0.018, 0.022, 0.018, 0.008], 5)], "steel"),
        ...paint([limb(prod[0]!, [0, 0.05, 0.04], 0.004, 0.004, 3), limb(prod[4]!, [0, 0.05, 0.04], 0.004, 0.004, 3)], "white"),
        ...paint([limb([0, 0.054, 0.04], [0, 0.054, 0.33], 0.009, 0.009, 4), lathe([0, 0.054, 0.32], [0, 0.054, 0.39], [[0, 0.012], [0.2, 0.022], [1, 0]], 4)], "steel"),
        // At high quality: the stirrup, the lashing that holds the bow, the trigger and brass on the stock.
        ...fine([
          ...paint([tube([[-0.034, 0.02, 0.315], [-0.038, 0.02, 0.365], [0, 0.02, 0.39], [0.038, 0.02, 0.365], [0.034, 0.02, 0.315]], [0.007, 0.007, 0.007, 0.007, 0.007], 4), tube([[0, -0.01, 0.03], [0, -0.045, 0], [0, -0.05, -0.07]], [0.007, 0.007, 0.005], 4)], "steel"),
          ...paint([box([0.056, 0.06, 0.03], [0, 0.024, 0.285])], "leather"),
          ...paint([box([0.048, 0.094, 0.014], [0, -0.01, -0.19]), box([0.048, 0.012, 0.05], [0, 0.046, 0.04])], "gold"),
        ]),
      ],
      { at, turn },
    ),
  );
}

/** A Crossbowman taking aim. */
const crossbowmanAiming = () => crossbowman(aiming(false), AIM_TURN, "skin");

/** A Crossbowman marching, the crossbow resting on his shoulder. */
const crossbowmanMarching = () =>
  crossbowman(
    { pelvis: [0, 0.5, 0], lean: 3, handR: [-0.2, 0.72, 0.14], elbowR: [-0.6, -1, 0.3], handL: [0.22, 0.5, -0.08], footL: [0.09, 0, 0.18], footR: [-0.09, 0, -0.14] },
    [-125, 0, 0],
    "skinTan",
  );

// ---------- Solenne, Herald of Dawn ----------

/** One feather of a wing, from its root to its tip, in the wing's own x-y plane. */
function pinion(root: readonly [number, number], tip: readonly [number, number], half: number, z: number, thick = 0.016): Part {
  const [dx, dy] = [tip[0] - root[0], tip[1] - root[1]];
  const length = Math.hypot(dx, dy);
  const [ux, uy] = [dx / length, dy / length];
  const at = (t: number, side: number): [number, number] => [root[0] + ux * length * t - uy * half * side, root[1] + uy * length * t + ux * half * side];
  return cut([at(0, 0.4), at(0.78, 0.95), at(1, 0.1), at(0.8, -0.9), at(0, -0.4)], thick, "front", z);
}

/** Solenne, Herald of Dawn: winged and haloed, a small sun in one hand and a pennoned spear in the other. */
const solenne = (): Part[] => {
  const pelvis: V3 = [0, 0.62, 0];
  const body = person(
    { pelvis, lean: -4, handR: [-0.3, 0.86, 0.12], handL: [0.3, 1.0, 0.16], elbowL: [1, -0.5, -0.2], footL: [0.05, 0.14, 0.05], footR: [-0.06, 0.2, 0] },
    { shoulders: 0.155, bulk: 0.88 },
  );
  // Three rows of feathers fan from the arm of the wing: long pinions, shorter ones over them, and small ones along the top.
  const fan = (n: number, from: number, to: number, reach: (t: number) => number, half: number, z: number) =>
    Array.from({ length: n }, (_, i) => {
      const t = i / (n - 1);
      const a = ((from + (to - from) * t) * Math.PI) / 180;
      const root: [number, number] = [0.1 + 0.26 * (1 - t), 0.88 + 0.2 * (1 - t)];
      return pinion(root, [root[0] + Math.cos(a) * reach(t), root[1] + Math.sin(a) * reach(t)], half, z + (i % 2) * 0.006);
    });
  const wing = place(
    [
      ...paint(fan(7, 22, -76, (t) => 0.43 - 0.06 * t, 0.064, -0.008), "white"),
      ...paint(fan(5, 34, -70, (t) => 0.29 - 0.04 * t, 0.064, 0.012), "plate"),
      ...paint([tube([[0.03, 0.86, 0], [0.16, 1.0, 0.01], [0.32, 1.12, 0.01], [0.47, 1.19, 0], [0.56, 1.205, 0]], [0.03, 0.042, 0.04, 0.028, 0.008], 5)], "white"),
      // At high quality: the covert feathers over the wing's arm.
      ...fine(paint(fan(3, 32, -50, () => 0.18, 0.068, 0.03), "white")),
    ],
    { at: [0, 0, -0.1], turn: [0, 14, 0] },
  );
  const orb: V3 = [body.handL[0] + 0.012, body.handL[1] + 0.09, body.handL[2] + 0.02];
  return [
    ...dressed(body, { chest: "plate", sleeve: "skin", forearm: "plate", hand: "skin", shin: "skin", foot: "skin" }),
    ...features(body, "hairLight"),
    ...body.onHead([
      ...paint(
        [
          skirt([[0.104, 0.03, 0.034, -0.012], [0.086, 0.064, 0.07, -0.01], [0.05, 0.083, 0.09, -0.006]], 10),
          wrap(85, 275, [[0.055, 0.09, 0.096, -0.006], [-0.1, 0.1, 0.1, -0.02], [-0.22, 0.112, 0.085, -0.05], [-0.36, 0.06, 0.04, -0.09]], { cols: 6, thick: 0.03, folds: 3 }),
          ...both([tube([[0.076, 0.03, 0.03], [0.09, -0.06, 0.036], [0.092, -0.16, 0.05], [0.076, -0.23, 0.07]], [0.018, 0.022, 0.018, 0.005], 4)]),
        ],
        "hairLight",
      ),
      ...gear(paint(place([ring(0.135, 0.016, 16)], { at: [0, 0.155, -0.03], turn: [104, 0, 0] }), "glow")),
      ...fine(paint([skirt([[0.062, 0.084, 0.092, -0.006], [0.046, 0.087, 0.095, -0.006]], 10), ball([0, 0.056, 0.09], [0.014, 0.018, 0.01], 0)], "gold")),
    ]),
    // Her gown falls in folds and trails down behind her to the base, so she seems to hover.
    ...place(
      [
        ...paint([skirt([[0.12, 0.104, 0.08], [0, 0.135, 0.112, 0.004, 0.003], [-0.18, 0.178, 0.182, 0.016, 0.012], [-0.345, 0.208, 0.206, -0.004, 0.026]], 16, 8)], "coat"),
        ...paint([spine([[-0.1, -0.2, 0.12, 0.06], [-0.14, -0.4, 0.15, 0.05], [-0.18, -0.54, 0.1, 0.035], [-0.24, -0.605, 0.03, 0.014]], { sides: 6 })], "coat"),
        ...fine(paint([skirt([[-0.316, 0.206, 0.205, -0.001, 0.024], [-0.349, 0.213, 0.211, -0.004, 0.026]], 16, 8)], "gold")),
      ],
      { at: pelvis },
    ),
    ...belted(pelvis, "amber", [0.12, 0.096], 0.09),
    ...shoulderPlates(body, 0.16, 0.78),
    ...body.onChest(
      fine([
        ...sunBadge([0, 0.235, 0.098], 0.026, "gold", "gold", 8),
        ...paint(both([tube([[0.008, 0.14, 0.08], [0.06, 0.165, 0.086], [0.115, 0.22, 0.066]], [0.006, 0.006, 0.005], 4)]), "gold"),
      ]),
    ),
    ...wing,
    ...mirror(wing),
    ...gear([
      ...paint([ball(orb, 0.056, 0), place([star(8, 0.062, 0.1, 0.014)], { at: orb, turn: [0, 20, 0] })[0]!], "glow"),
      ...paint([lathe([-0.3, 0.16, 0.11], [-0.3, 1.36, 0.137], [[0, 0.012], [0.03, 0.018], [1, 0.015]], 6)], "amber"),
      ...place(paint([blade(0, 0.2, 0.042)], "steel"), { at: [-0.3, 1.34, 0.137] }),
      ...paint([lathe([-0.3, 1.3, 0.136], [-0.3, 1.36, 0.137], [[0, 0.02], [0.5, 0.028], [1, 0.02]], 6)], "gold"),
      ...flag([-0.3, 1.2, 0.134], 0.27, 0.15, [0, 104, 0], "livery", "gold"),
    ]),
  ];
};

// ---------- Magister Orrin Vael ----------

/** Magister Orrin Vael: white-bearded in a scholar's robe and blue mantle, a book open in one hand and lightning leaping from the other. */
const orrinVael = (): Part[] => {
  const pelvis: V3 = [0, 0.5, 0];
  const body = person(
    { pelvis, lean: 2, twist: -14, look: 10, handR: [-0.28, 0.94, 0.24], elbowR: [-1, -0.6, -0.2], handL: [0.2, 0.7, 0.24], footL: [0.08, 0, 0.06], footR: [-0.09, 0, -0.03] },
    { bulk: 0.95 },
  );
  const [x, y, z] = body.handR;
  const bolt = (points: V3[], radii: number[]) => tube(points.map((p): V3 => [x + p[0], y + p[1], z + p[2]]), radii, 4);
  const [bx, by, bz] = body.handL;
  return [
    ...dressed(body, { chest: "coat", sleeve: "coat", hand: "skin", foot: "boot" }),
    ...features(body, "powder"),
    ...body.onHead([
      // A soft blue cap, white hair at the sides, and a long beard under a moustache.
      ...paint([skirt([[0.138, 0.03, 0.033, -0.03], [0.1, 0.086, 0.092, -0.012], [0.048, 0.091, 0.099, -0.004]], 10)], "navy"),
      ...paint(
        [
          wrap(66, 294, [[0.05, 0.085, 0.092, -0.006], [-0.03, 0.094, 0.096, -0.01], [-0.095, 0.092, 0.088, -0.014]], { cols: 6, thick: 0.024, folds: 3 }),
          wrap(-80, 80, [[-0.02, 0.08, 0.082, 0.002], [-0.1, 0.082, 0.096, 0.016, 0.004], [-0.22, 0.058, 0.082, 0.086, 0.007], [-0.38, 0.01, 0.026, 0.142]], { cols: 6, thick: 0.03, folds: 3 }),
          ...both([lathe([0.002, -0.033, 0.094], [0.068, -0.075, 0.084], [[0, 0.011], [0.5, 0.014], [1, 0.003]], 5)]),
        ],
        "white",
      ),
      ...fine([
        ...paint([skirt([[0.066, 0.093, 0.101, -0.004], [0.044, 0.095, 0.103, -0.004]], 10)], "gold"),
        ...paint([...both(place([ring(0.022, 0.0035, 8)], { at: [0.032, 0.008, 0.088] })), box([0.02, 0.005, 0.005], [0, 0.012, 0.092])], "gold"),
      ]),
    ]),
    ...paint([robe(pelvis, 0.235)], "coat"),
    ...place(
      [
        // The amber band down the front of the robe, over its folds.
        ...paint([shell(bandRows(0.036, 0.014), bandRows(0.036, -0.02))], "amber"),
        ...fine([
          ...paint([skirt([[-0.44, 0.226, 0.192, -0.009, 0.021], [-0.468, 0.238, 0.202, -0.01, 0.022]], 16, 8)], "gold"),
          ...paint([box([0.06, 0.075, 0.04], [0.14, 0.02, 0.07]), box([0.064, 0.03, 0.045], [0.14, 0.05, 0.07])], "leather"),
          ...paint([limb([-0.17, 0.03, 0.04], [-0.1, 0.05, 0.11], 0.02, 0.02, 7)], "white"),
        ]),
      ],
      { at: pelvis },
    ),
    ...belted(pelvis, "amber", [0.13, 0.104], 0.09),
    ...([0, 1] as const).flatMap((side) => bellSleeve(body, side, "coat", "amber")),
    ...body.onChest([
      // The mantle: scalloped points over his shoulders, pinned with a gold sun.
      ...paint([skirt([[0.395, 0.07, 0.066], [0.342, 0.222, 0.134], [0.25, 0.254, 0.158, 0, 0.006], [0.185, 0.246, 0.166, 0, 0.022]], 16, 8)], "navy"),
      ...sunBadge([0.1, 0.265, 0.147], 0.018, "gold", "gold", 8),
      ...fine(paint([skirt([[0.212, 0.254, 0.166, 0, 0.014], [0.183, 0.251, 0.172, 0, 0.022]], 16, 8)], "gold")),
    ]),
    ...openBook([bx, by + 0.05, bz + 0.03]),
    // Lightning: a forked, jagged bolt from his raised hand.
    ...gear(
      paint(
        [
          bolt([[0, 0.02, 0.03], [-0.05, 0.14, 0.13], [0.03, 0.12, 0.2], [-0.03, 0.27, 0.32], [0.04, 0.24, 0.38], [-0.01, 0.42, 0.52]], [0.012, 0.03, 0.024, 0.024, 0.018, 0]),
          bolt([[0.03, 0.12, 0.2], [0.1, 0.1, 0.3], [0.07, 0.03, 0.35], [0.14, -0.02, 0.45]], [0.02, 0.018, 0.013, 0]),
          bolt([[-0.03, 0.27, 0.32], [-0.1, 0.32, 0.34], [-0.08, 0.38, 0.4], [-0.15, 0.45, 0.42]], [0.018, 0.014, 0.01, 0]),
        ],
        "glow",
      ),
    ),
    ...gear(fine(paint([[-0.12, 0.12, 0.1], [0.09, 0.22, 0.24], [0.08, 0.34, 0.44]].map(([dx, dy, dz]) => ball([x + dx!, y + dy!, z + dz!], 0.013, 0)), "glow"))),
  ];
};

/** Rows of points down the front of a `robe`: a flat band `half` wide to each side, `out` proud of it. */
const bandRows = (half: number, out: number): V3[][] =>
  ([[0.12, 0.088], [0.02, 0.106], [-0.2, 0.15], [-0.472, 0.21]] as const).map(([y, z]) => [-1, 0, 1].map((t): V3 => [t * half * (1 + (0.12 - y) * 0.5), y, z + out - t * t * 0.004]));

// ---------- Silverlance Knights ----------

/** A lance from its butt to its point, with a hand guard and a red pennon flying behind the head. */
function lance(butt: V3, tip: V3, flagTurn: V3): Part[] {
  const head = between(butt, tip, 0.88);
  return gear([
    ...paint([lathe(butt, head, [[0, 0.022], [0.2, 0.026], [1, 0.015]], 6)], "white"),
    ...paint([lathe(head, tip, [[0, 0.018], [0.3, 0.04], [1, 0]], 4)], "steel"),
    ...paint([lathe(between(butt, tip, 0.24), between(butt, tip, 0.33), [[0, 0.076], [1, 0.022]], 8)], "steel"),
    ...flag(between(butt, tip, 0.8), 0.3, 0.17, flagTurn, "livery", "gold"),
    ...fine([
      ...paint([lathe(between(butt, tip, 0.236), between(butt, tip, 0.25), [[0, 0.08], [1, 0.082]], 8)], "gold"),
      ...paint([0.45, 0.6].map((t) => lathe(between(butt, tip, t), between(butt, tip, t + 0.014), [[0, 0.025], [1, 0.025]], 6)), "amber"),
    ]),
  ]);
}

/** A Silverlance Knight: ivory plate from great helm to foot, with a crest of gold feathers. */
function knight(pose: HumanPose & { pelvis: V3 }, held: Part[]): Part[] {
  const { pelvis } = pose;
  const body = person(pose, { shoulders: 0.18, bulk: 1.06 });
  return [
    ...dressed(body, { hips: "mail", chest: "plate", sleeve: "plate", hand: "steel", thigh: "plate", shin: "plate", foot: "steel", neck: "mail", skin: null }),
    ...body.onHead([
      ...paint(
        [skirt([[0.114, 0.05, 0.056, -0.006], [0.088, 0.09, 0.098, -0.003], [0.01, 0.099, 0.109, 0], [-0.075, 0.094, 0.106, 0.002], [-0.11, 0.078, 0.088, 0.004]], 12)],
        "plate",
      ),
      // The eye slit, dark behind a gold cross.
      ...paint([wrap(-52, 52, [[0.026, 0.1, 0.111], [0.006, 0.1, 0.111]], { cols: 4, thick: 0.012 })], "black"),
      ...paint([box([0.014, 0.17, 0.012], [0, -0.014, 0.11]), wrap(-58, 58, [[0.042, 0.101, 0.112], [0.03, 0.101, 0.112]], { cols: 4, thick: 0.012 })], "gold"),
      ...gear(feather([0, 0.105, -0.015], 0.21, "amber")),
      ...fine([...feather([0.012, 0.105, 0.005], 0.15, "amber", -10), ...feather([-0.012, 0.105, 0.005], 0.15, "amber", 10)]),
      ...fine([
        ...paint(both([[0.032, -0.04], [0.032, -0.065], [0.055, -0.04], [0.055, -0.065]].map(([a, b]) => stud([a!, b!, 0.106 - a! * a! * 6], 0.01))), "black"),
        ...paint([skirt([[-0.088, 0.094, 0.105, 0.003], [-0.108, 0.086, 0.097, 0.004]], 12)], "gold"),
      ]),
    ]),
    ...body.onChest([
      ...paint([skirt([[0.4, 0.066, 0.064], [0.33, 0.112, 0.088]], 8)], "plate"),
      ...fine([
        ...paint([tube([[0, 0.335, 0.094], [0, 0.23, 0.123], [0, 0.13, 0.094]], [0.006, 0.008, 0.006], 4), ...both([tube([[0.012, 0.15, 0.096], [0.075, 0.17, 0.1], [0.135, 0.215, 0.074]], [0.006, 0.006, 0.005], 4)])], "steel"),
        ...paint([skirt([[0.404, 0.069, 0.067], [0.39, 0.075, 0.072]], 8)], "gold"),
      ]),
    ]),
    ...shoulderPlates(body, 0.19, 1.02),
    ...plateLimbs(body, "plate", "gold"),
    ...tassets(pelvis, "coat", "gold", 3, 1, strideOf(pose)),
    ...belted(pelvis, "amber", [0.135, 0.106], 0.1),
    ...held,
  ];
}

/** A Silverlance Knight at attention, lance upright and pennon flying. */
const knightAtAttention = () =>
  knight({ pelvis: [0, 0.5, 0], handR: [-0.27, 0.72, 0.1], handL: [0.22, 0.6, 0.16], footL: [0.09, 0, 0.04], footR: [-0.09, 0, -0.02] }, [
    ...lance([-0.27, 0, 0.1], [-0.27, 1.95, 0.1], [0, 150, 0]),
    ...heaterShield([0.25, 0.6, 0.24], [0, 30, 0], 0.84),
  ]);

/** A Silverlance Knight charging behind a levelled lance. */
const knightCharging = () =>
  knight(
    { pelvis: [0, 0.46, 0], lean: 20, twist: -10, handR: [-0.163, 0.657, 0], elbowR: [-1, -0.2, -0.6], handL: [0.16, 0.62, 0.3], footL: [0.09, 0, 0.26], footR: [-0.1, 0, -0.24] },
    [...lance([-0.2, 0.62, -0.5], [-0.1, 0.72, 0.85], [90, 0, -125]), ...heaterShield([0.17, 0.6, 0.38], [0, 12, 0], 0.84)],
  );

// ---------- Dawn Acolytes ----------

/** A Dawn Acolyte: a long robe with bell sleeves, a red mantle and an amber stole. */
function acolyte(pose: HumanPose & { pelvis: V3 }, look: { hair: Paint; skin: Paint; singing: boolean }, held: Part[]): Part[] {
  const { pelvis } = pose;
  const body = person(pose, { shoulders: 0.158, bulk: 0.9 });
  // The stole's two ends hang down the front of the robe, from under the mantle.
  const strip = (out: number): V3[][] =>
    ([[0.24, 0.112], [0.1, 0.1], [0.02, 0.112], [-0.12, 0.138], [-0.28, 0.168]] as const).map(([y, z]) => [0, 1].map((t): V3 => [0.034 + t * 0.046 + Math.max(0, -y) * 0.05, y, z + out - t * 0.012]));
  return [
    ...dressed(body, { chest: "coat", sleeve: "coat", hand: look.skin, foot: "leather", skin: look.skin }),
    ...features(body, look.hair, look.skin, look.singing),
    ...shortHair(body, look.hair),
    ...paint([robe(pelvis, 0.222)], "coat"),
    ...place(
      [
        ...paint(both([shell(strip(0.014), strip(-0.012))]), "amber"),
        ...fine([
          ...paint(both([-0.235, -0.26].map((y) => box([0.054, 0.01, 0.01], [0.07, y, 0.17 + (-0.25 - y) * 0.2]))), "white"),
          ...paint([skirt([[-0.44, 0.214, 0.182, -0.009, 0.021], [-0.468, 0.225, 0.191, -0.01, 0.022]], 16, 8)], "amber"),
        ]),
      ],
      { at: pelvis },
    ),
    ...([0, 1] as const).flatMap((side) => bellSleeve(body, side, "coat", "amber")),
    ...body.onChest([
      ...paint([skirt([[0.392, 0.066, 0.062], [0.342, 0.206, 0.128], [0.255, 0.234, 0.15, 0, 0.006], [0.198, 0.226, 0.156, 0, 0.02]], 16, 8)], "livery"),
      ...fine([
        ...paint([skirt([[0.224, 0.234, 0.157, 0, 0.014], [0.196, 0.231, 0.162, 0, 0.02]], 16, 8)], "gold"),
        ...sunBadge([0, 0.27, 0.148], 0.017, "gold", "gold", 8),
      ]),
    ]),
    ...held,
  ];
}

/** A Dawn Acolyte singing from an open book. */
const acolyteSinging = () =>
  acolyte(
    { pelvis: [0, 0.5, 0], lean: -3, handL: [0.1, 0.74, 0.25], handR: [-0.1, 0.74, 0.25], footL: [0.08, 0, 0.04], footR: [-0.08, 0, -0.02] },
    { hair: "hair", skin: "skin", singing: true },
    openBook([0, 0.79, 0.29]),
  );

/** A Dawn Acolyte lifting a sun-topped staff, the other hand open in blessing. */
const acolyteBlessing = () =>
  acolyte(
    { pelvis: [0, 0.5, 0], twist: -8, look: 6, handR: [-0.26, 0.98, 0.2], elbowR: [-1, -0.5, -0.2], handL: [0.25, 0.66, 0.22], elbowL: [1, -0.8, -0.2], footL: [0.08, 0, 0.06], footR: [-0.09, 0, -0.03] },
    { hair: "beard", skin: "skinTan", singing: false },
    gear([
      ...paint([lathe([-0.29, 0.02, 0.1], [-0.24, 1.33, 0.24], [[0, 0.018], [0.95, 0.015], [0.97, 0.028], [1, 0.02]], 6)], "amber"),
      ...place(
        [
          ...paint([lathe([0, 0, -0.018], [0, 0, 0.018], [[0, 0.078], [1, 0.078]], 12), star(12, 0.088, 0.155, 0.014)], "glow"),
          ...paint([ball([0, 0, 0], [0.045, 0.045, 0.034], 0)], "amber"),
        ],
        { at: [-0.236, 1.42, 0.246] },
      ),
    ]),
  );

// ---------- Sunbound Archers ----------

/** A Sunbound Archer: a quilted coat, a red cape, a gold brow band and a quiver on the back. `hips` turns the coat's skirt with the legs. */
function sunbound(pose: HumanPose, hips: number, hair: Paint, skin: Paint, held: (b: Human) => Part[]): Part[] {
  const body = person(pose, { shoulders: 0.165, bulk: 0.95 });
  const stride = strideOf(pose);
  const arrows = [[-0.02, 0.01], [0.012, 0.018], [0.004, -0.018]] as const;
  return [
    ...dressed(body, { hips: "coat", chest: "coat", sleeve: "coat", hand: skin, thigh: "hakama", shin: "leather", foot: "leather", skin }),
    ...features(body, hair, skin),
    ...shortHair(body, hair),
    ...body.onHead([
      ...paint([skirt([[0.064, 0.087, 0.095, -0.005], [0.04, 0.089, 0.097, -0.005]], 12)], "gold"),
      ...fine(sunBadge([0, 0.052, 0.094], 0.014, "gold", "glow", 8)),
    ]),
    ...place(
      [
        ...paint([skirt([[0.12, 0.118, 0.09], [-0.01, 0.158, 0.122], [-0.17, 0.18 + stride * 0.3, 0.146, 0, 0.008]], 14, 7)], "coat"),
        ...fine(paint([skirt([[-0.146, 0.181 + stride * 0.27, 0.146, 0, 0.007], [-0.174, 0.185 + stride * 0.3, 0.151, 0, 0.008]], 14, 7)], "amber")),
      ],
      { at: [0, 0.5, 0], turn: [0, hips, 0] },
    ),
    ...place(belted([0, 0, 0], "amber", [0.134, 0.106], 0.1), { at: [0, 0.5, 0], turn: [0, hips, 0] }),
    ...body.onChest([
      ...paint([skirt([[0.392, 0.06, 0.058], [0.335, 0.1, 0.078]], 10)], "livery"),
      ...paint(
        [wrap(104, 256, [[0.355, 0.13, 0.082, -0.008], [0.2, 0.172, 0.124, -0.018, 0.006], [-0.21, 0.235, 0.165, -0.065, 0.022]], { cols: 8, thick: 0.014, folds: 4 })],
        "livery",
      ),
      // The quiver, slung across the back over the cape.
      ...paint([lathe([-0.07, 0.06, -0.175], [0.07, 0.4, -0.165], [[0, 0.036], [1, 0.053]], 7)], "leather"),
      ...gear(paint(arrows.map(([dx, dz]) => limb([0.06 + dx, 0.38, -0.166 + dz], [0.095 + dx * 1.4, 0.49, -0.164 + dz * 1.4], 0.012, 0.018, 4)), "white")),
      // The strap that holds it, across the chest.
      ...paint([place([box([0.03, 0.36, 0.012])], { at: [0.0, 0.225, 0.108], turn: [0, 0, 38] })[0]!], "leather"),
      // At high quality: the quilting of the coat, and gold bands on the quiver.
      ...fine([
        ...paint([0.275, 0.21, 0.15].map((y, i) => skirt([[y + 0.004, 0.153 - i * 0.02, 0.105 - i * 0.008], [y - 0.006, 0.154 - i * 0.021, 0.106 - i * 0.008]], 10)), "tunic"),
        ...paint([[0.1, 0.044], [0.85, 0.054]].map(([t, r]) => lathe([-0.07, 0.06, -0.175], [0.07, 0.4, -0.165], [[t!, r!], [t! + 0.05, r!]], 7)), "gold"),
      ]),
    ]),
    ...([0, 1] as const).flatMap((side) => onForearm(body, side, [[0.3, 0.053], [0.88, 0.04]], "leather", 7)),
    ...fine([...straps(body, 0, [0.42, 0.7], 0.053, "gold"), ...paint(body.knees.map((k) => limb([k[0], k[1] - 0.05, k[2]], [k[0], k[1] - 0.075, k[2]], 0.063, 0.061, 6)), "boot")]),
    ...held(body),
  ];
}

/** A Sunbound Archer at full draw. */
const sunboundLoosing = () => sunbound(loosing(), -78, "hairBrown", "skin", (b) => gear([...strungBow(b.handL, 0.09, [0, 0, 0], 1.3, DRAWN[0]), ...fletched(...DRAWN)]));

/** A Sunbound Archer waiting, bow low and an arrow on the string. */
const sunboundWaiting = () =>
  sunbound(
    { twist: 16, look: -12, handL: [0.21, 0.55, 0.2], handR: [0.03, 0.57, 0.14], footL: [0.09, 0, 0.06], footR: [-0.09, 0, -0.04] },
    0,
    "hairLight",
    "skinTan",
    (b) => gear([...strungBow(b.handL, 0.02, [0, 48, 38], 1.3), ...fletched(b.handR, [b.handL[0] + 0.1, b.handL[1] - 0.02, b.handL[2] + 0.12])]),
  );

// ---------- The units ----------

/** A unit's poses in each look: the classic one plain, the detailed one painted. */
function looks(poses: Part[][], finish: (poses: Part[][]) => FigureModel[]): { classic: UnitModel; detailed: UnitModel } {
  return { classic: { figures: finish(poses.map(bare)) }, detailed: { figures: finish(poses) } };
}
const hero = (height: number) => (poses: Part[][]) => [figure(poses[0]!, height)];
const band = (height: number) => (poses: Part[][]) => squad(poses, height);

const UNITS: Record<string, { classic: UnitModel; detailed: UnitModel }> = {
  solenne: looks([solenne()], hero(6)),
  "stormwake-huscarls": looks([huscarlStriking(), huscarlResting()], band(5)),
  "dame-rowena": looks([dameRowena()], hero(5)),
  "covenant-crossbowmen": looks([crossbowmanAiming(), crossbowmanMarching()], band(5)),
  "orrin-vael": looks([orrinVael()], hero(5)),
  "silverlance-knights": looks([knightAtAttention(), knightCharging()], band(5)),
  "dawn-acolytes": looks([acolyteSinging(), acolyteBlessing()], band(5)),
  "sunbound-archers": looks([sunboundLoosing(), sunboundWaiting()], band(5)),
};

/** The classic models. */
export const DAWNHOLD: Record<string, UnitModel> = Object.fromEntries(Object.entries(UNITS).map(([id, u]) => [id, u.classic]));

/** The detailed, painted models. */
export const DAWNHOLD_DETAILED: Record<string, UnitModel> = Object.fromEntries(Object.entries(UNITS).map(([id, u]) => [id, u.detailed]));
