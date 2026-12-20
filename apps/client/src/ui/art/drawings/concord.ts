import { type AimStance, arm, pauldron, belt, disc, head, held, KNEELING_AIM, leg, limb, line, type P, part, pts, solo, squad, STANDING_AIM, chest, neck, turned } from "../build";
import type { Drawing, Figure, Part } from "../types";

/** Captain Marisol Vance: bicorne and long coat, pistol levelled, sabre raised. */
const marisolVance: Figure = (() => {
  const shL: P = [86, 86];
  const shR: P = [115, 86];
  const hipL: P = [89, 146];
  const hipR: P = [112, 146];
  const pistolHand: P = [45, 89];
  const swordHand: P = [146, 77];
  return {
    top: 34,
    bottom: 244,
    tint: { hair: "#6e2f1b", cloth: "#e9e3d3" },
    parts: [
      part("cape", pts([82, 138], [119, 138], [134, 210], [106, 202], [100, 152], [95, 202], [66, 210]), line([88, 150], [78, 204]) + line([113, 150], [124, 204])),
      ...arm(shR, [137, 99], swordHand, "armor", { hand: "leather" }),
      ...held(part("blade", "M144.5,73 Q160,46 167,10 L170.5,12 Q165,48 149.5,76 Z", "M147,73 Q162,46 168.5,12"), part("hilt", limb([139, 71], [153, 80], 4.4))),
      ...leg(hipL, [81, 194], [73, 238], "cloth", "boot", { toe: -1 }),
      ...leg(hipR, [120, 194], [128, 238], "cloth", "boot", { toe: 1 }),
      ...chest(shL, shR, hipL, hipR, "armor", `${line([92, 84], [100, 112], [109, 84])} ${line([100, 112], [100, 138])} M95,120 h0.1 M95,130 h0.1 M105,120 h0.1 M105,130 h0.1`),
      ...belt(hipL, hipR),
      part("sash", pts([104, 140], [112, 140], [118, 172], [108, 170])),
      part("crest", pts([77, 81], [93, 80], [93, 88], [75, 91])),
      part("crest", pts([108, 80], [124, 81], [126, 91], [108, 88])),
      ...arm(shL, [65, 95], pistolHand, "armor", { hand: "leather" }),
      ...held(part("metal", pts([18, 85], [47, 85], [47, 90], [43, 90], [42, 98], [37, 98], [38, 90], [18, 89]))),
      part("hair", pts([106, 50], [119, 54], [125, 78], [114, 72])),
      ...head([100, 58], -1),
      part("helmet", "M74,51 Q100,20 126,51 Q100,41 74,51 Z", "M82,47 Q100,36 118,47"),
      part("crest", "M110,37 Q125,24 121,9 Q112,22 106,35 Z"),
    ],
  };
})();

/** A shako with its peak: `look` is -1 for a head turned left, 0 for facing us. */
const shako = (x: number, y: number, look: number) => [
  part("helmet", `M${x - 11},${y - 24} Q${x},${y - 26} ${x + 12},${y - 24} C${x + 12},${y - 18} ${x + 11.5},${y - 12} ${x + 12},${y - 6} Q${x},${y - 4} ${x - 12},${y - 6} C${x - 11.5},${y - 12} ${x - 11},${y - 18} ${x - 11},${y - 24} Z`, `M${x - 12},${y - 10} Q${x},${y - 8} ${x + 12},${y - 10} M${x - 11},${y - 21} Q${x},${y - 23} ${x + 12},${y - 21} M${x - 10},${y - 12} Q${x - 4},${y - 16} ${x + 2},${y - 12} Q${x + 7},${y - 16} ${x + 11},${y - 12}`),
  part("boot", look < 0 ? `M${x - 20},${y - 4} Q${x - 12},${y - 8} ${x + 12},${y - 6} L${x + 12},${y - 2.5} Q${x - 6},${y - 4} ${x - 18},${y - 1} Z` : `M${x - 14},${y - 6} Q${x},${y - 7} ${x + 14},${y - 6} Q${x + 17},${y - 4} ${x + 16},${y - 2} Q${x},${y - 1} ${x - 16},${y - 2} Q${x - 17},${y - 4} ${x - 14},${y - 6} Z`),
  part("jewel", disc([x, y - 15], 3.2), `M${x - 1.6},${y - 16.4} Q${x},${y - 17.6} ${x + 1.6},${y - 16.4}`),
  ...held(part("crest", `M${x - 3},${y - 24} C${x - 5},${y - 28} ${x - 3},${y - 33} ${x},${y - 35} C${x + 3},${y - 33} ${x + 5},${y - 28} ${x + 3},${y - 24} Z`, `M${x},${y - 33} L${x},${y - 25}`)),
];

/** A Rifleman taking aim to the left. */
const riflemanAiming: Figure = (() => {
  const shL: P = [92, 87];
  const shR: P = [118, 85];
  const hipL: P = [92, 146];
  const hipR: P = [114, 146];
  return {
    top: 34,
    bottom: 244,
    tint: { cloth: "#d9d5c8" },
    parts: [
      part("leather", pts([112, 88], [129, 86], [133, 119], [116, 121]), line([114, 98], [131, 96])),
      ...leg(hipL, [84, 194], [76, 238], "cloth", "boot", { toe: -1 }),
      ...leg(hipR, [118, 194], [126, 238], "cloth", "boot", { toe: 1 }),
      ...chest(shL, shR, hipL, hipR, "armor", line([104, 86], [103, 138])),
      part("bone", limb([91, 86], [113, 142], 4.2)),
      part("bone", limb([117, 85], [93, 142], 4.2)),
      ...belt(hipL, hipR, "leather"),
      ...arm(shR, [129, 105], [106, 87], "armor", { cuff: "plate" }),
      ...held(part("wood", limb([128, 84], [72, 80], 6, 4.2)), part("metal", limb([98, 79.5], [30, 75.5], 2.8)), part("blade", pts([30, 74], [9, 74.5], [30, 77.5]))),
      ...arm(shL, [78, 100], [64, 82], "armor", { cuff: "plate" }),
      ...head([106, 62], -1),
      ...shako(107, 60, -1),
    ],
  };
})();

/** A Rifleman at the ready, rifle held across the chest. */
const riflemanReady: Figure = (() => {
  const shL: P = [84, 86];
  const shR: P = [116, 86];
  const hipL: P = [88, 146];
  const hipR: P = [112, 146];
  return {
    top: 32,
    bottom: 244,
    tint: { cloth: "#d9d5c8", skin: "#c99a72" },
    parts: [
      ...leg(hipL, [86, 194], [84, 238], "cloth", "boot", { toe: -1 }),
      ...leg(hipR, [114, 194], [116, 238], "cloth", "boot", { toe: 1 }),
      ...chest(shL, shR, hipL, hipR, "armor", line([100, 86], [100, 138])),
      part("bone", limb([84, 86], [110, 142], 4.2)),
      part("bone", limb([116, 86], [90, 142], 4.2)),
      ...belt(hipL, hipR, "leather"),
      ...held(part("wood", limb([73, 153], [122, 71], 6, 4.4)), part("metal", limb([104, 100], [142, 37], 2.8)), part("blade", pts([140.5, 38], [151, 16], [144.5, 40]))),
      ...arm(shL, [72, 111], [90, 125], "armor", { cuff: "plate" }),
      ...arm(shR, [132, 105], [115, 84], "armor", { cuff: "plate" }),
      ...head([100, 58]),
      ...shako(100, 56, 0),
    ],
  };
})();

/** A flintlock pistol gripped in `hand`, its barrel pointing `deg` degrees clockwise from the right. */
const pistol = (hand: P, deg: number): Part[] => {
  const t = turned(hand, deg);
  return held(
    part("wood", pts(t(-6, -7), t(18, -7), t(18, -2.5), t(3, -1.5), t(-2, 6), t(-4, 12), t(-12, 14), t(-12, 6)), line(t(3, -1.5), t(5, 4), t(0, 5))),
    part("metal", pts(t(-4, -10.5), t(27, -10.5), t(28, -6), t(-4, -6)), line(t(23, -10.5), t(23, -6))),
    part("metal", pts(t(-9, -10), t(-12, -16), t(-6, -15), t(-4, -10))),
  );
};

/** Sister Maren Holloway: veil and apron over a field coat, a lantern raised, a pistol kept low. */
const sisterMaren: Figure = (() => {
  const shL: P = [84, 88];
  const shR: P = [116, 88];
  const hipL: P = [88, 146];
  const hipR: P = [112, 146];
  return {
    top: 36,
    bottom: 244,
    parts: [
      part("bone", "M84,64 Q82,38 100,36 Q118,38 116,64 L123,96 H77 Z"),
      part("boot", pts([84, 222], [98, 222], [98, 244], [76, 244])),
      part("boot", pts([102, 222], [116, 222], [124, 244], [102, 244])),
      neck(100, 66, 88),
      part("armor", pts([81, 85], [119, 85], [130, 226], [70, 226]), `${line([78, 160], [72, 224])} ${line([122, 160], [128, 224])}`),
      part("bone", pts([90, 100], [110, 100], [114, 216], [86, 216]), line([100, 150], [100, 214])),
      ...belt(hipL, hipR, "leather"),
      part("leather", limb([86, 88], [120, 150], 3.6)),
      part("leather", pts([112, 146], [132, 144], [136, 172], [116, 174]), line([114, 154], [134, 152])),
      part("jewel", disc([125, 161], 3.4)),
      ...pistol([142, 132], 50),
      ...arm(shR, [132, 110], [142, 132], "armor", { cuff: "plate" }),
      ...arm(shL, [66, 100], [58, 76], "armor", { cuff: "plate" }),
      ...held(
        part("metal", pts([52, 50], [64, 50], [66, 56], [50, 56])),
        part("glow", pts([51, 56], [65, 56], [66, 74], [50, 74]), line([58, 57], [58, 73])),
        part("metal", pts([49, 74], [67, 74], [66, 78], [50, 78])),
      ),
      ...head([100, 60]),
      part("bone", "M87,58 Q86,42 100,40 Q114,42 113,58 Q106,50 100,50 Q94,50 87,58 Z"),
    ],
  };
})();

/** A Pikeman's breastplate over the coat. */
const breastplate = (shL: P, shR: P) =>
  part("metal", pts([shL[0] - 1, shL[1] - 1], [shR[0] + 1, shR[1] - 1], [shR[0] + 3, shR[1] + 34], [(shL[0] + shR[0]) / 2, shR[1] + 42], [shL[0] - 3, shL[1] + 34]), line([(shL[0] + shR[0]) / 2, shL[1]], [(shL[0] + shR[0]) / 2, shR[1] + 40]));

/** A Pikeman on guard, pike upright. */
const pikemanStanding: Figure = (() => {
  const shL: P = [84, 86];
  const shR: P = [116, 86];
  const hipL: P = [88, 146];
  const hipR: P = [112, 146];
  return {
    top: 32,
    bottom: 244,
    tint: { cloth: "#d9d5c8" },
    parts: [
      ...held(part("hilt", limb([88, 142], [58, 182], 4.4))),
      ...leg(hipL, [86, 194], [84, 238], "cloth", "boot", { toe: -1 }),
      ...leg(hipR, [114, 194], [116, 238], "cloth", "boot", { toe: 1 }),
      ...chest(shL, shR, hipL, hipR, "armor"),
      breastplate(shL, shR),
      ...belt(hipL, hipR, "leather"),
      ...held(part("wood", limb([131, 241], [131, 2], 3.6)), part("blade", pts([131, -22], [136.5, 3], [125.5, 3]))),
      ...arm(shR, [132, 108], [131, 126], "armor", { cuff: "plate" }),
      ...arm(shL, [70, 110], [82, 136], "armor", { cuff: "plate" }),
      ...head([100, 58]),
      ...shako(100, 56, 0),
    ],
  };
})();

/** A Pikeman braced low to receive a charge, pike slanting forward. */
const pikemanBraced: Figure = (() => {
  const shL: P = [92, 104];
  const shR: P = [118, 102];
  const hipL: P = [96, 158];
  const hipR: P = [117, 158];
  return {
    top: 52,
    bottom: 244,
    tint: { cloth: "#d9d5c8", skin: "#c99a72" },
    parts: [
      ...leg(hipR, [130, 204], [140, 238], "cloth", "boot", { toe: 1 }),
      ...leg(hipL, [78, 200], [68, 238], "cloth", "boot", { toe: -1 }),
      ...chest(shL, shR, hipL, hipR, "armor"),
      breastplate(shL, shR),
      ...belt(hipL, hipR, "leather"),
      ...arm(shR, [126, 144], [106, 181], "armor", { cuff: "plate" }),
      ...held(part("wood", limb([148, 241], [8, 54], 3.6)), part("blade", pts([-8, 32], [11.5, 51], [4.5, 57]))),
      ...arm(shL, [74, 120], [70, 137], "armor", { cuff: "plate" }),
      ...head([106, 78], -1),
      ...shako(107, 76, -1),
    ],
  };
})();

/** Sergeant Brannock: a burly sapper winding up to throw a satchel charge, its fuse lit. */
const brannock: Figure = (() => {
  const shL: P = [84, 88];
  const shR: P = [118, 88];
  const hipL: P = [89, 146];
  const hipR: P = [113, 146];
  return {
    top: 38,
    bottom: 244,
    tint: { hair: "#5a3a1e", cloth: "#8b8f98" },
    parts: [
      ...arm(shR, [140, 80], [148, 58], "armor", { w: 11 }),
      ...held(
        part("leather", pts([138, 32], [161, 35], [159, 59], [136, 56]), `M137.5,40 Q148,54 160.5,43 ${line([150, 34], [158, 22], [163, 27])}`),
        part("metal", pts([146, 44], [152, 45], [151.5, 50], [145.5, 49])),
        part("glow", disc([164, 26], 3.4)),
        part("wood", limb([120, 142], [136, 186], 3.8)),
        part("blade", pts([129, 177], [148, 172], [147, 191], [133, 190])),
      ),
      ...leg(hipL, [82, 194], [76, 238], "cloth", "boot", { toe: -1, w: 15 }),
      ...leg(hipR, [120, 194], [126, 238], "cloth", "boot", { toe: 1, w: 15 }),
      ...chest(shL, shR, hipL, hipR, "armor"),
      part("leather", pts([89, 98], [111, 98], [116, 178], [84, 178]), line([100, 150], [100, 176])),
      ...belt(hipL, hipR, "leather"),
      ...arm(shL, [66, 104], [54, 116], "armor", { w: 11 }),
      pauldron([84, 88], -1, "plate", 1.25),
      ...head([100, 60]),
      part("hair", "M90,64 C90,74 94,84 100,88 C106,84 110,74 110,64 C106,70 94,70 90,64 Z", "M95,72 Q96,80 98,85 M105,72 Q104,80 102,85"),
      part("hair", "M93.5,67.5 Q100,63.5 106.5,67.5 Q103,70 100,68.5 Q97,70 93.5,67.5 Z"),
      part("helmet", "M88,50 Q89,37 101,37 Q113,37 113,50 Z"),
      part("boot", pts([84, 50], [115, 49], [117, 54], [82, 56])),
    ],
  };
})();

/** A Grenadier's tall cap with its brass front. */
const mitreCap = (x: number, y: number) => [
  part("helmet", `M${x - 12},${y - 5} C${x - 12},${y - 16} ${x - 11},${y - 26} ${x - 9},${y - 31} Q${x - 4},${y - 37} ${x},${y - 38} Q${x + 4},${y - 37} ${x + 9},${y - 31} C${x + 11},${y - 26} ${x + 12},${y - 16} ${x + 12},${y - 5} Z`),
  part("crest", `M${x - 8},${y - 6} C${x - 8},${y - 15} ${x - 7.5},${y - 22} ${x - 6.5},${y - 27} Q${x - 3},${y - 32} ${x},${y - 32} Q${x + 3},${y - 32} ${x + 6.5},${y - 27} C${x + 7.5},${y - 22} ${x + 8},${y - 15} ${x + 8},${y - 6} Z`, `M${x},${y - 28} L${x},${y - 18} M${x - 4},${y - 22} L${x + 4},${y - 22} M${x - 5},${y - 10} Q${x},${y - 13} ${x + 5},${y - 10}`),
  part("jewel", disc([x, y - 38], 2.4)),
];

/** A grenade with its fuse burning. */
const grenade = (c: P) => held(part("boot", disc(c, 7), line([c[0] + 3, c[1] - 6], [c[0] + 6, c[1] - 11])), part("glow", disc([c[0] + 6.6, c[1] - 12.4], 2.6)));

/** A Grenadier lobbing a grenade to the left. */
const grenadierLobbing: Figure = (() => {
  const shL: P = [90, 90];
  const shR: P = [116, 88];
  const hipL: P = [93, 146];
  const hipR: P = [114, 146];
  return {
    top: 25,
    bottom: 244,
    tint: { cloth: "#d9d5c8" },
    parts: [
      ...arm(shR, [135, 72], [140, 48], "armor", { cuff: "plate" }),
      ...grenade([141, 38]),
      part("leather", pts([112, 128], [130, 126], [134, 152], [116, 154]), line([114, 136], [132, 134])),
      ...leg(hipR, [122, 194], [132, 238], "cloth", "boot", { toe: 1 }),
      ...leg(hipL, [82, 194], [72, 238], "cloth", "boot", { toe: -1 }),
      ...chest(shL, shR, hipL, hipR, "armor", line([103, 90], [103, 138])),
      part("bone", limb([90, 89], [112, 142], 4.2)),
      part("bone", limb([116, 88], [94, 142], 4.2)),
      ...belt(hipL, hipR, "leather"),
      ...arm(shL, [72, 98], [56, 92], "armor", { cuff: "plate" }),
      ...head([103, 63], -1),
      ...mitreCap(104, 61),
    ],
  };
})();

/** A Grenadier lighting a fuse from a slow match. */
const grenadierLighting: Figure = (() => {
  const shL: P = [84, 88];
  const shR: P = [116, 88];
  const hipL: P = [88, 146];
  const hipR: P = [112, 146];
  return {
    top: 20,
    bottom: 244,
    tint: { cloth: "#d9d5c8", skin: "#c99a72" },
    parts: [
      ...leg(hipL, [86, 194], [84, 238], "cloth", "boot", { toe: -1 }),
      ...leg(hipR, [114, 194], [116, 238], "cloth", "boot", { toe: 1 }),
      ...chest(shL, shR, hipL, hipR, "armor", line([100, 88], [100, 138])),
      part("bone", limb([84, 88], [110, 142], 4.2)),
      part("bone", limb([116, 88], [90, 142], 4.2)),
      ...belt(hipL, hipR, "leather"),
      ...arm(shL, [72, 112], [88, 122], "armor", { cuff: "plate" }),
      ...grenade([90, 113]),
      ...arm(shR, [130, 110], [112, 108], "armor", { cuff: "plate" }),
      ...held(part("wood", limb([113, 108], [100, 100], 2.2))),
      ...head([100, 58]),
      ...mitreCap(100, 56),
    ],
  };
})();

/** A cocked hat with its cockade. */
const cockedHat = (x: number, y: number) => [
  part("helmet", `M${x - 20},${y - 5} C${x - 16},${y - 12} ${x - 12},${y - 17} ${x - 6},${y - 17} Q${x},${y - 20} ${x + 9},${y - 18} C${x + 14},${y - 16} ${x + 18},${y - 11} ${x + 19},${y - 7} Q${x + 16},${y - 2} ${x + 11},${y - 2} Q${x},${y - 5} ${x - 13},${y - 2} Q${x - 18},${y - 2} ${x - 20},${y - 5} Z`, `M${x - 14},${y - 7} Q${x},${y - 11} ${x + 14},${y - 8}`),
  part("crest", disc([x + 3, y - 12], 3), `M${x + 1.5},${y - 13} Q${x + 3},${y - 14.5} ${x + 4.5},${y - 13}`),
];

/** A Fusilier firing from one of the aiming stances, a puff of smoke at the muzzle. */
const fusilier = (j: AimStance, skin?: string): Figure => ({
  top: j.head[1] - 26,
  bottom: 244,
  tint: { cloth: "#d9d5c8", ...(skin ? { skin } : {}) },
  parts: [
    part("leather", pts([j.shR[0] - 6, j.shR[1] + 3], [j.shR[0] + 11, j.shR[1] + 1], [j.shR[0] + 15, j.shR[1] + 34], [j.shR[0] - 2, j.shR[1] + 36])),
    ...leg(j.hipR, j.kneeR, j.footR, "cloth", "boot", { toe: 1 }),
    ...leg(j.hipL, j.kneeL, j.footL, "cloth", "boot", { toe: -1 }),
    ...chest(j.shL, j.shR, j.hipL, j.hipR, "armor"),
    part("bone", limb([j.shL[0] - 1, j.shL[1] - 1], [j.hipR[0] - 1, j.hipR[1] - 4], 4.2)),
    part("bone", limb([j.shR[0] - 1, j.shR[1]], [j.hipL[0] + 1, j.hipL[1] - 4], 4.2)),
    ...belt(j.hipL, j.hipR, "leather"),
    ...arm(j.shR, j.elbowR, j.handR, "armor", { cuff: "plate" }),
    ...held(
      part("wood", limb(j.stock, j.grip, 6, 4.2)),
      part("metal", limb(j.breech, j.muzzle, 2.8)),
      part("blade", pts([j.muzzle[0], j.muzzle[1] - 1.5], [j.muzzle[0] - 20, j.muzzle[1] - 1], [j.muzzle[0], j.muzzle[1] + 2])),
      part("jewel", `M${j.muzzle[0] - 4},${j.muzzle[1] - 8} q-10,-8 -18,-2 q-10,0 -8,8 q-4,8 6,10 q8,6 16,-2 q8,-4 4,-14 Z`),
    ),
    ...arm(j.shL, j.elbowL, j.handL, "armor", { cuff: "plate" }),
    ...head(j.head, -1),
    ...cockedHat(j.head[0] + 1, j.head[1] - 3),
  ],
});

/** A Brass Hussar at the gallop, sabre raised. `hide` is the horse's colour. */
const hussar = (hide: string, skin?: string): Figure => ({
  top: 14,
  bottom: 244,
  tint: { leather: hide, cloth: "#d9d5c8", ...(skin ? { skin } : {}) },
  parts: [
    // The horse.
    part("hair", "M162,150 Q188,152 192,192 Q178,176 166,174 Z"),
    part("leather", `${limb([140, 180], [142, 214], 13, 9)} ${limb([142, 214], [154, 238], 8, 6)}`),
    part("leather", `${limb([90, 182], [84, 214], 11, 8)} ${limb([84, 214], [72, 238], 7, 6)}`),
    part("boot", `${pts([148, 236], [160, 236], [162, 244], [148, 244])} ${pts([66, 236], [78, 236], [78, 244], [62, 244])}`),
    part("leather", "M62,150 Q70,132 100,132 Q140,130 160,142 Q172,156 164,176 Q140,190 100,188 Q72,188 62,172 Z"),
    part("leather", `${limb([148, 178], [162, 208], 14, 9)} ${limb([162, 208], [178, 232], 8, 6)}`),
    part("leather", `${limb([82, 180], [60, 202], 12, 8)} ${limb([60, 202], [40, 218], 7, 6)}`),
    part("boot", `${pts([172, 230], [184, 232], [184, 241], [170, 238])} ${pts([34, 214], [46, 220], [42, 228], [30, 222])}`),
    part("leather", "M70,156 Q58,124 50,104 L74,98 Q84,124 98,140 Z"),
    part("leather", "M76,100 Q68,84 52,86 L28,104 L30,114 L48,114 Q64,116 76,108 Z", `${line([40, 96], [44, 114])} ${line([44, 96], [72, 100])}`),
    part("leather", pts([66, 88], [68, 74], [75, 90])),
    part("boot", disc([58, 96], 2)),
    part("hair", "M74,98 Q88,112 100,136 L89,138 Q79,118 66,104 Z"),
    part("cape", pts([94, 130], [138, 130], [142, 162], [92, 162]), line([96, 156], [140, 156])),
    // The rider.
    ...arm([126, 84], [142, 74], [148, 54], "armor", { cuff: "plate" }),
    ...held(part("blade", "M146,52 Q124,28 94,18 L95.5,14 Q128,24 150,49 Z", "M147,50 Q126,27 95,16"), part("hilt", limb([142, 50], [154, 56], 4.2))),
    neck(115, 68, 84),
    part("armor", pts([101, 82], [129, 80], [128, 132], [104, 134]), `${line([108, 90], [122, 89])} ${line([108, 98], [122, 97])} ${line([108, 106], [122, 105])} ${line([115, 84], [115, 112])}`),
    part("sash", pts([103, 124], [129, 122], [129, 131], [103, 133])),
    part("cloth", limb([114, 130], [100, 156], 12, 10)),
    part("boot", `${limb([100, 154], [102, 184], 9, 8)} ${pts([97, 182], [107, 182], [108, 190], [90, 190])}`),
    ...arm([104, 84], [92, 104], [90, 120], "armor", { cuff: "plate" }),
    ...held(part("hair", line([90, 120], [60, 104]))),
    ...head([114, 62], -1),
    part("hair", pts([103, 38], [126, 38], [127, 56], [102, 56])),
    part("crest", pts([102, 52], [127, 52], [127, 56.5], [102, 56.5])),
    ...held(part("crest", "M114,38 Q118,22 131,19 Q125,30 121,40 Z")),
  ],
});

export const CONCORD: Record<string, Drawing> = {
  "marisol-vance": solo(marisolVance, [18, 172]),
  "harrow-riflemen": squad([riflemanAiming, riflemanReady, riflemanAiming]),
  "sister-maren": solo(sisterMaren),
  "gatewarden-pikemen": squad([pikemanStanding, pikemanBraced, pikemanBraced]),
  brannock: solo(brannock),
  "concord-grenadiers": squad([grenadierLighting, grenadierLobbing, grenadierLobbing]),
  "brass-hussars": squad([hussar("#7a4a2a"), hussar("#9c9ca4", "#c99a72"), hussar("#3a2f2c")]),
  "concord-fusiliers": squad([fusilier(STANDING_AIM), fusilier(STANDING_AIM, "#c99a72"), fusilier(KNEELING_AIM, "#c99a72"), fusilier(KNEELING_AIM)]),
};
