import { type AimStance, arm, belt, disc, face, head, held, KNEELING_AIM, leg, limb, line, neck, oval, type P, part, pts, solo, squad, STANDING_AIM, chest } from "../build";
import type { Drawing, Figure } from "../types";

/** Lady Asagiri the Unbowed: a samurai in full armour, sword raised at her shoulder. */
const ladyAsagiri: Figure = {
  top: 25,
  bottom: 244,
  parts: [
    part("hair", "M110,44 C134,44 152,62 158,96 C147,80 132,72 113,68 Z", "M118,54 C134,58 146,70 152,84 M114,62 C128,66 140,76 148,88"),
    // Legs: wide stance, in full trousers.
    part("cloth", "M72,145 C84,146 94,148 100,150 C96,166 92,183 88,199 C78,198 69,196 60,193 C63,176 67,160 72,145 Z", "M84,152 Q79,174 74,195 M92,156 Q88,176 84,197"),
    part("cloth", "M102,150 C110,148 120,146 130,145 C134,160 138,176 142,193 C134,196 126,198 117,199 C112,183 106,166 102,150 Z", "M118,152 Q124,174 130,195 M110,156 Q115,176 120,197"),
    part("plate", "M61,191 C70,193 79,195 87,197 C86,210 83,224 81,236 C73,235 65,234 57,233 C58,219 59,205 61,191 Z", "M60,204 Q72,207 85,209 M59,217 Q71,220 83,222"),
    part("plate", "M117,197 C126,195 134,193 143,191 C145,205 147,219 148,233 C141,234 133,235 126,236 C123,224 120,210 117,197 Z", "M119,209 Q132,207 145,204 M122,222 Q134,220 146,217"),
    part("boot", "M55,232 L82,235 L82,244 L43,244 Q46,236 55,232 Z"),
    part("boot", "M125,235 L150,232 Q160,236 163,244 L125,244 Z"),
    // Skirt of laced plates.
    part("plate", "M77,113 L94,113 C93.5,126 93,139 92,151 Q80,151 69,146 C72,135 75,124 77,113 Z", "M74,124 Q84,126 93,126 M72,135 Q82,138 92,138 M70,145 Q80,148 92,148"),
    part("plate", "M108,113 L123,113 C126,124 130,135 133,146 Q122,151 110,151 C109,139 108.5,126 108,113 Z", "M109,126 Q118,126 126,124 M110,138 Q120,138 129,135 M110,148 Q120,148 132,145"),
    part("plate", "M93,113 L109,113 C109.5,127 110.5,141 111,154 Q101,157 91,154 C91.5,141 92.5,127 93,113 Z", "M92,125 Q101,127 110,125 M92,137 Q101,139 110,137 M92,149 Q101,151 111,149"),
    // Body: a laced cuirass.
    neck(100, 54, 68, 10),
    part("armor", "M83,64 Q100,60 117,64 C120,80 122,96 122,110 Q100,114 78,110 C78,96 80,80 83,64 Z", "M92,66 Q91,88 90,108 M100,64 V110 M108,66 Q109,88 110,108 M81,80 Q100,84 119,80 M80,95 Q100,99 120,95"),
    part("sash", "M77,105 Q100,109 123,105 L124,116 Q100,120 76,116 Z"),
    part("sash", "M82,114 C80,122 77,131 74,140 L83,137 C85,130 88,123 90,116 Z"),
    // The far arm, then the sword in front of it.
    part("cloth", "M131,88 Q140,90 144,95 C141,101 138,107 135,113 Q128,112 123,108 Z"),
    part("plate", "M114,60 Q128,58 140,62 C142,74 144,86 145,97 Q130,99 116,93 C115,82 114,71 114,60 Z", "M115,71 Q128,71 142,73 M116,82 Q130,83 144,85"),
    ...held(
      part("blade", "M126.5,92.5 Q146,56 167,6 L171,9 Q152,60 132.5,96 Z", "M130,93 Q149,57 169,8"),
      part("hilt", "M120.5,90 L138.5,97 L137,101 L119,94 Z"),
      part("hilt", "M115,121 L122,123.5 L132,99 L125.5,96.5 Z", "M118,114 L124,117 M121,107 L127,110"),
    ),
    // The near arm across the chest.
    part("cloth", "M65,93 C70,90 74,88 77,88 C92,90 106,94 121,98 C122,103 121,108 120,112 C103,112 86,111 70,110 C66,104 64,98 65,93 Z", "M84,91 Q83,100 82,110 M98,94 Q97.5,102 97,111"),
    part("skin", oval([122.5, 103], 5.8, 5.2, [110, 100])),
    part("skin", oval([119.5, 113], 5.8, 5.2, [108, 108])),
    part("plate", "M60,62 Q72,58 86,60 C86,71 85,82 84,93 Q70,93 55,97 C56,85 58,73 60,62 Z", "M58,73 Q72,71 85,71 M57,85 Q70,83 84,82"),
    // Head: the helmet's neck guard, a face and the helmet with its crest.
    part("plate", "M84,38 C78,44 72,50 68,57 C71,60 75,63 78,65 C82,60 87,55 91,50 Z", "M79,45 L87,53 M74,51 L83,59"),
    part("plate", "M116,38 C122,44 128,50 132,57 C129,60 125,63 122,65 C118,60 113,55 109,50 Z", "M121,45 L113,53 M126,51 L117,59"),
    face([100, 49], 0, 9.5, "fierce"),
    ...held(part("crest", "M97,30 C91,21 83,13 76,1 C77,16 83,27 93,34 Z")),
    ...held(part("crest", "M103,30 C109,21 117,13 124,1 C123,16 117,27 107,34 Z")),
    part("helmet", "M81,42 A19,17.5 0 0 1 119,42 L113,45.5 Q100,43 87,45.5 Z", "M100,25 V44 M90,28 Q90.5,36 92,44 M110,28 Q109.5,36 108,44"),
    part("jewel", disc([100, 31], 5), "M98,29.5 Q100,28 102,29.5"),
  ],
};

/** Lady Suzume of the Long Bow: a tall bow at full draw, hair and headband streaming. */
const ladySuzume: Figure = (() => {
  const shL: P = [94, 88];
  const shR: P = [118, 86];
  const hipL: P = [93, 146];
  const hipR: P = [115, 146];
  return {
    top: 47,
    bottom: 244,
    tint: { cloth: "#27304f" },
    parts: [
      part("hair", "M110,54 C134,58 150,84 152,124 C142,104 130,92 114,84 Z", "M118,64 C132,74 142,92 146,108"),
      part("leather", pts([116, 118], [128, 114], [138, 150], [126, 154]), line([119, 126], [131, 122])),
      part("wood", pts([118, 104], [121, 103], [126, 117], [122, 118])),
      ...leg(hipR, [122, 194], [130, 238], "cloth", "cloth", { toe: 1, w: 17, boot: "boot" }),
      ...leg(hipL, [86, 194], [78, 238], "cloth", "cloth", { toe: -1, w: 17, boot: "boot" }),
      ...chest(shL, shR, hipL, hipR, "armor", `${line([98, 86], [108, 116], [114, 84])} ${line([108, 116], [107, 138])}`),
      part("plate", pts([90, 90], [106, 92], [104, 122], [88, 118]), line([89, 104], [105, 107])),
      ...belt(hipL, hipR),
      ...arm(shR, [146, 86], [125, 93], "armor"),
      ...held(
        part("wood", "M63,20 Q30,104 61,198 L64,196.5 Q38,104 66,22 Z", "M64.5,21 L125,93 L62.5,197"),
        part("wood", limb([125, 92.4], [38, 98.6], 2.2)),
        part("blade", pts([25, 99.6], [39, 94.6], [39, 102.6])),
      ),
      ...arm(shL, [76, 96], [57, 99], "armor"),
      ...head([104, 62], -1),
      part("hair", "M94,56 Q98,46 108,48 Q117,51 115,64 Q110,56 102,56 Z"),
      part("sash", limb([93.5, 57], [115, 59], 3.4)),
      part("sash", "M114,58 Q128,60 136,72 L132,74 Q124,66 113,63 Z"),
    ],
  };
})();

/** A flat war hat with the house badge. */
const warHat = (x: number, y: number) => [
  part("helmet", pts([x - 22, y - 5], [x, y - 21], [x + 22, y - 5], [x + 18, y - 2], [x - 18, y - 2]), line([x - 11, y - 12], [x + 11, y - 12])),
  part("jewel", disc([x, y - 10], 3)),
];

/** Shoulder guards and the skirt of plates, for a guard standing square. */
const guardPlates = (shL: P, shR: P, hipL: P, hipR: P) => [
  part("plate", pts([hipL[0] - 8, hipL[1]], [hipL[0] + 9, hipL[1]], [hipL[0] + 7, hipL[1] + 34], [hipL[0] - 14, hipL[1] + 30]), line([hipL[0] - 10, hipL[1] + 14], [hipL[0] + 8, hipL[1] + 16])),
  part("plate", pts([hipR[0] - 9, hipR[1]], [hipR[0] + 8, hipR[1]], [hipR[0] + 14, hipR[1] + 30], [hipR[0] - 7, hipR[1] + 34]), line([hipR[0] - 8, hipR[1] + 16], [hipR[0] + 10, hipR[1] + 14])),
  part("plate", pts([shL[0] - 20, shL[1] - 8], [shL[0] + 4, shL[1] - 10], [shL[0] + 2, shL[1] + 16], [shL[0] - 24, shL[1] + 20]), line([shL[0] - 22, shL[1] + 4], [shL[0] + 3, shL[1] + 1])),
  part("plate", pts([shR[0] - 4, shR[1] - 10], [shR[0] + 20, shR[1] - 8], [shR[0] + 24, shR[1] + 20], [shR[0] - 2, shR[1] + 16]), line([shR[0] - 3, shR[1] + 1], [shR[0] + 22, shR[1] + 4])),
];

/** A Lotus Guard on watch: spear grounded, a hand on the sword at her hip. */
const lotusGuardWatching: Figure = (() => {
  const shL: P = [84, 88];
  const shR: P = [116, 88];
  const hipL: P = [88, 146];
  const hipR: P = [112, 146];
  return {
    top: 39,
    bottom: 244,
    parts: [
      ...held(part("hilt", limb([86, 142], [50, 178], 4.6))),
      ...leg(hipL, [86, 194], [83, 238], "cloth", "plate", { toe: -1, boot: "boot" }),
      ...leg(hipR, [114, 194], [117, 238], "cloth", "plate", { toe: 1, boot: "boot" }),
      ...chest(shL, shR, hipL, hipR, "armor", `${line([92, 88], [91, 138])} ${line([100, 88], [100, 138])} ${line([108, 88], [109, 138])} ${line([81, 104], [119, 104])} ${line([80, 120], [120, 120])}`),
      ...belt(hipL, hipR),
      ...held(part("wood", limb([133, 240], [118, 26], 3.6)), part("blade", pts([117, 4], [123.5, 27], [112.5, 27.8]))),
      ...arm(shR, [132, 108], [126, 128], "cloth"),
      ...arm(shL, [70, 112], [84, 138], "cloth"),
      ...held(part("hilt", limb([92, 136], [78, 150], 4.2))),
      ...guardPlates(shL, shR, hipL, hipR),
      ...head([100, 60]),
      ...warHat(100, 58),
    ],
  };
})();

/** A Lotus Guard striking: sword high in both hands, stepping in to the left. */
const lotusGuardStriking: Figure = (() => {
  const shL: P = [90, 90];
  const shR: P = [116, 88];
  const hipL: P = [93, 146];
  const hipR: P = [114, 146];
  return {
    top: 41,
    bottom: 244,
    tint: { skin: "#d9a97f" },
    parts: [
      ...arm(shR, [128, 60], [112, 38], "cloth"),
      ...leg(hipR, [123, 192], [133, 238], "cloth", "plate", { toe: 1, boot: "boot" }),
      ...leg(hipL, [81, 194], [69, 238], "cloth", "plate", { toe: -1, boot: "boot" }),
      ...chest(shL, shR, hipL, hipR, "armor", `${line([98, 90], [98, 138])} ${line([107, 89], [108, 138])} ${line([88, 106], [119, 104])} ${line([88, 122], [119, 120])}`),
      ...belt(hipL, hipR),
      ...guardPlates(shL, shR, hipL, hipR),
      ...head([103, 63], -1),
      ...warHat(103, 61),
      ...held(part("blade", "M108,34 Q134,14 164,6 L165,10 Q136,19 111,38 Z", "M110,35 Q136,16 164,8"), part("hilt", limb([104, 30], [114, 42], 4.2))),
      ...arm(shL, [82, 62], [106, 38], "cloth"),
    ],
  };
})();

const STRAW = "#c9a55a";

/** A wide straw hat. */
const strawHat = (x: number, y: number) => part("wood", pts([x - 27, y - 3], [x, y - 23], [x + 27, y - 3], [x + 22, y], [x - 22, y]), `${line([x - 14, y - 12], [x + 14, y - 12])} ${line([x, y - 23], [x, y - 2])}`);

/** Kenzo the Lantern Monk: robed and bead-hung, a paper lantern swinging from his staff. */
const kenzo: Figure = (() => {
  const shL: P = [84, 88];
  const shR: P = [116, 88];
  return {
    top: 37,
    bottom: 244,
    tint: { wood: STRAW, skin: "#d9a97f" },
    parts: [
      part("leather", pts([84, 236], [98, 236], [98, 244], [78, 244])),
      part("leather", pts([102, 236], [116, 236], [122, 244], [102, 244])),
      neck(100, 68, 88),
      part("armor", pts([81, 85], [119, 85], [128, 238], [72, 238]), `${line([100, 150], [100, 236])} ${line([88, 150], [83, 236])} ${line([112, 150], [117, 236])}`),
      part("cloth", pts([80, 86], [96, 85], [124, 150], [121, 164], [106, 150], [76, 100])),
      ...belt([88, 146], [112, 146], "cloth"),
      ...held(
        part("hilt", limb([135, 241], [130, 26], 3.8)),
        part("hilt", limb([130, 28], [153, 30], 2.6)),
        part("boot", pts([144, 32], [160, 32], [158, 37], [146, 37])),
        part("glow", pts([144, 37], [160, 37], [163, 62], [141, 62]), `${line([143.5, 45], [160.5, 45])} ${line([142.5, 54], [161.5, 54])}`),
        part("boot", pts([145, 62], [159, 62], [157, 67], [147, 67])),
      ),
      ...arm(shR, [131, 110], [134, 128], "armor"),
      ...arm(shL, [72, 110], [96, 108], "armor"),
      part("skin", pts([93, 92], [99, 92], [99, 110], [93, 110])),
      part("jewel", `${disc([88, 92], 2.6)} ${disc([92, 98], 2.6)} ${disc([98, 102], 2.6)} ${disc([104, 100], 2.6)} ${disc([109, 95], 2.6)} ${disc([112, 89], 2.6)}`),
      ...head([100, 62]),
      strawHat(100, 58),
    ],
  };
})();

const RONIN_TINT = { wood: STRAW, armor: "#3d4257", cloth: "#22202a" };

/** A Ronin coiled to draw: low, a hand on the hilt. */
const roninDrawing: Figure = (() => {
  const shL: P = [92, 98];
  const shR: P = [118, 96];
  const hipL: P = [96, 154];
  const hipR: P = [116, 154];
  return {
    top: 46,
    bottom: 244,
    tint: RONIN_TINT,
    parts: [
      ...held(part("hilt", limb([100, 144], [146, 166], 4.6))),
      ...leg(hipR, [128, 198], [140, 238], "cloth", "cloth", { toe: 1, w: 17, boot: "leather" }),
      ...leg(hipL, [80, 196], [68, 238], "cloth", "cloth", { toe: -1, w: 17, boot: "leather" }),
      ...chest(shL, shR, hipL, hipR, "armor", `${line([98, 96], [108, 124], [114, 94])} ${line([108, 124], [108, 146])}`),
      ...belt(hipL, hipR),
      ...arm(shL, [86, 122], [104, 146], "armor"),
      ...held(part("hilt", limb([100, 144], [76, 132], 4)), part("crest", limb([97, 139], [101, 149], 3.4))),
      ...arm(shR, [114, 124], [84, 136], "armor"),
      ...head([104, 72], -1),
      strawHat(104, 69),
    ],
  };
})();

/** A Ronin waiting, blade loose at his side. */
const roninWaiting: Figure = (() => {
  const shL: P = [84, 88];
  const shR: P = [116, 88];
  const hipL: P = [88, 146];
  const hipR: P = [112, 146];
  return {
    top: 36,
    bottom: 244,
    tint: { ...RONIN_TINT, skin: "#d9a97f", armor: "#4a3f3a" },
    parts: [
      ...held(part("hilt", limb([88, 144], [56, 176], 4.6))),
      ...leg(hipL, [85, 194], [82, 238], "cloth", "cloth", { toe: -1, w: 17, boot: "leather" }),
      ...leg(hipR, [115, 194], [118, 238], "cloth", "cloth", { toe: 1, w: 17, boot: "leather" }),
      ...chest(shL, shR, hipL, hipR, "armor", `${line([90, 86], [102, 118], [110, 86])} ${line([102, 118], [101, 138])}`),
      ...belt(hipL, hipR),
      ...arm(shL, [72, 112], [84, 136], "armor"),
      ...held(part("blade", "M127,141 L131.5,139 Q150,176 163,216 L158.5,216 Q146,178 127,141 Z", "M129.5,141 Q148,177 161,215"), part("crest", limb([124, 138], [134, 143], 3.4))),
      ...arm(shR, [130, 112], [128, 134], "armor"),
      ...head([100, 60]),
      strawHat(100, 57),
    ],
  };
})();

/** A Teppo Gunner in one of the aiming stances, the match glowing at the lock. */
const teppoGunner = (j: AimStance, skin?: string): Figure => ({
  top: j.head[1] - 23,
  bottom: 244,
  tint: skin ? { skin } : {},
  parts: [
    part("leather", pts([j.hipR[0] - 2, j.hipR[1] - 8], [j.hipR[0] + 12, j.hipR[1] - 10], [j.hipR[0] + 18, j.hipR[1] + 18], [j.hipR[0] + 4, j.hipR[1] + 20])),
    ...leg(j.hipR, j.kneeR, j.footR, "cloth", "plate", { toe: 1, boot: "boot" }),
    ...leg(j.hipL, j.kneeL, j.footL, "cloth", "plate", { toe: -1, boot: "boot" }),
    ...chest(
      j.shL,
      j.shR,
      j.hipL,
      j.hipR,
      "armor",
      `${line([j.shL[0] + 8, j.shL[1]], [j.hipL[0] + 6, j.hipL[1] - 8])} ${line([j.shR[0] - 8, j.shR[1]], [j.hipR[0] - 6, j.hipR[1] - 8])} ${line([j.shL[0] - 2, j.shL[1] + 18], [j.shR[0] + 3, j.shR[1] + 18])} ${line([j.shL[0] - 3, j.shL[1] + 36], [j.shR[0] + 4, j.shR[1] + 36])}`,
    ),
    ...belt(j.hipL, j.hipR),
    ...arm(j.shR, j.elbowR, j.handR, "cloth"),
    ...held(part("wood", limb(j.stock, j.grip, 6.6, 4.8)), part("metal", limb(j.breech, j.muzzle, 3.4)), part("glow", disc([j.breech[0] + 6, j.breech[1] - 5], 2.6))),
    ...arm(j.shL, j.elbowL, j.handL, "cloth"),
    ...head(j.head, -1),
    ...warHat(j.head[0] + 1, j.head[1] - 2),
  ],
});

const ONI_RED = "#c2412f";

/** The Ashfang Oni: a horned brute in a striped pelt, an iron-studded club hefted high. */
const ashfangOni: Figure = (() => {
  const shL: P = [72, 92];
  const shR: P = [128, 92];
  const hipL: P = [84, 150];
  const hipR: P = [116, 150];
  return {
    top: 30,
    bottom: 244,
    tint: { skin: ONI_RED, cape: "#d9a441" },
    parts: [
      part("hair", "M84,50 C78,64 74,80 72,94 Q86,90 100,92 Q114,90 128,94 C126,80 122,64 116,50 Z", "M84,62 Q80,78 78,90 M116,62 Q120,78 122,90"),
      ...arm(shR, [150, 96], [152, 66], "skin", { w: 16 }),
      ...held(part("hilt", limb([150, 74], [166, 2], 9, 17)), part("jewel", `${disc([160, 40], 2.4)} ${disc([166, 22], 2.4)} ${disc([158, 20], 2.4)} ${disc([153, 54], 2.2)}`)),
      ...leg(hipL, [78, 198], [72, 238], "skin", "skin", { toe: -1, w: 19 }),
      ...leg(hipR, [122, 198], [128, 238], "skin", "skin", { toe: 1, w: 19 }),
      ...chest(shL, shR, [86, 150], [114, 150], "skin", "M80,108 Q90,118 100,110 Q110,118 120,108 M100,112 L100,144 M90,126 Q100,129 110,126 M91,137 Q100,140 109,137 M76,98 Q80,104 80,110 M124,98 Q120,104 120,110", { waist: 8, neckW: 22, neckTop: 70 }),
      part("cape", pts([76, 144], [124, 144], [132, 186], [120, 178], [110, 192], [100, 180], [90, 192], [80, 178], [68, 186]), `${line([84, 150], [80, 172])} ${line([96, 150], [94, 176])} ${line([108, 150], [110, 176])} ${line([118, 150], [122, 172])}`),
      ...belt([83, 146], [117, 146]),
      part("jewel", `${disc([84, 96], 3)} ${disc([92, 102], 3)} ${disc([100, 105], 3)} ${disc([108, 102], 3)} ${disc([116, 96], 3)}`),
      ...arm(shL, [56, 118], [64, 146], "skin", { w: 16 }),
      part("skin", "M86,64 C85,52 92,48 100,48 C108,48 115,52 114,64 C114,70 111,74 108,76 L92,76 C89,74 86,70 86,64 Z", "M90,59 Q94,57 98,61 M110,59 Q106,57 102,61 M100,62 L98.5,67 L101.5,67"),
      part("skin", "M87,70 Q100,74 113,70 C112,78 108,86 100,87 C92,86 88,78 87,70 Z", "M92,79 Q100,82 108,79"),
      ...held(part("bone", `${pts([92, 80], [89, 66], [96, 78])} ${pts([108, 80], [111, 66], [104, 78])}`)),
      part("hair", "M86,62 Q84,46 100,46 Q116,46 114,62 Q108,54 100,56 Q92,54 86,62 Z"),
      ...held(part("bone", "M90,52 C85,46 81,38 80,28 C86,35 92,41 97,48 Z M110,52 C115,46 119,38 120,28 C114,35 108,41 103,48 Z", "M84,38 L88,40 M116,38 L112,40")),
    ],
  };
})();

const SHINOBI = { armor: "#2d2f45", cloth: "#1f1d28", helmet: "#1f1d28", wood: "#9aa35a" };

/** A shinobi's wrapped head: only the eyes show. `look` is -1 for a head turned left, 0 for facing us. */
const wrappedHead = (x: number, y: number, look: number) => [
  part("helmet", disc([x, y], 10.5)),
  part("skin", look < 0 ? pts([x - 10, y - 3.5], [x + 2, y - 3.5], [x + 2, y + 1], [x - 10, y + 1]) : pts([x - 7, y - 3.5], [x + 7, y - 3.5], [x + 7, y + 1], [x - 7, y + 1]), look < 0 ? line([x - 7, y - 1.2], [x - 3, y - 1.2]) : `${line([x - 5, y - 1.2], [x - 1.5, y - 1.2])} ${line([x + 1.5, y - 1.2], [x + 5, y - 1.2])}`),
  part("sash", `M${x + 8},${y + 4} Q${x + 24},${y + 4} ${x + 34},${y + 16} L${x + 30},${y + 19} Q${x + 20},${y + 10} ${x + 7},${y + 9} Z`),
];

/** A throwing star. */
const star = (c: P, r: number) => ({ ...part("blade", pts([c[0], c[1] - r], [c[0] + r * 0.3, c[1] - r * 0.3], [c[0] + r, c[1]], [c[0] + r * 0.3, c[1] + r * 0.3], [c[0], c[1] + r], [c[0] - r * 0.3, c[1] + r * 0.3], [c[0] - r, c[1]], [c[0] - r * 0.3, c[1] - r * 0.3])), gear: true });

/** A Shinobi crouched low, a star just loosed and a knife held back. */
const shinobiThrowing: Figure = (() => {
  const shL: P = [94, 130];
  const shR: P = [116, 126];
  const hipL: P = [102, 176];
  const hipR: P = [118, 174];
  return {
    top: 94,
    bottom: 244,
    tint: SHINOBI,
    parts: [
      ...arm(shR, [136, 138], [150, 124], "armor", { hand: "cloth" }),
      ...held(part("blade", pts([148, 122], [164, 104], [153, 126]))),
      ...leg(hipR, [134, 204], [146, 238], "cloth", "cloth", { toe: 1, w: 12, boot: "boot" }),
      ...leg(hipL, [80, 200], [72, 238], "cloth", "cloth", { toe: -1, w: 12, boot: "boot" }),
      ...chest(shL, shR, hipL, hipR, "armor", line([100, 130], [110, 150], [112, 128])),
      ...belt(hipL, hipR),
      ...arm(shL, [74, 122], [56, 110], "armor", { hand: "cloth" }),
      star([34, 98], 8),
      ...wrappedHead(102, 106, -1),
    ],
  };
})();

/** A Shinobi standing side-on with a reed blowpipe to her lips. */
const shinobiBlowpipe: Figure = (() => {
  const shL: P = [92, 108];
  const shR: P = [116, 106];
  const hipL: P = [94, 162];
  const hipR: P = [114, 162];
  return {
    top: 72,
    bottom: 244,
    tint: { ...SHINOBI, skin: "#d9a97f" },
    parts: [
      ...leg(hipR, [118, 202], [122, 238], "cloth", "cloth", { toe: 1, w: 12, boot: "boot" }),
      ...leg(hipL, [88, 202], [84, 238], "cloth", "cloth", { toe: -1, w: 12, boot: "boot" }),
      ...chest(shL, shR, hipL, hipR, "armor", line([98, 108], [106, 130], [112, 106])),
      ...belt(hipL, hipR),
      ...held(part("hilt", limb([112, 160], [136, 186], 4))),
      ...arm(shR, [118, 96], [98, 84], "armor", { hand: "cloth" }),
      ...wrappedHead(104, 84, -1),
      ...held(part("wood", limb([98, 85], [30, 66], 3.2))),
      ...arm(shL, [80, 96], [78, 80], "armor", { hand: "cloth" }),
    ],
  };
})();

export const KAGERO: Record<string, Drawing> = {
  "lady-asagiri": solo(ladyAsagiri),
  "lady-suzume": solo(ladySuzume, [25, 153]),
  "crimson-lotus-guard": squad([lotusGuardWatching, lotusGuardStriking, lotusGuardWatching]),
  kenzo: solo(kenzo),
  "shirokage-ronin": squad([roninWaiting, roninDrawing, roninDrawing]),
  "teppo-gunners": squad([teppoGunner(STANDING_AIM), teppoGunner(KNEELING_AIM, "#d9a97f"), teppoGunner(KNEELING_AIM)]),
  "ashfang-oni": solo(ashfangOni),
  "hollow-reed-shinobi": squad([shinobiBlowpipe, shinobiThrowing, shinobiThrowing]),
};
