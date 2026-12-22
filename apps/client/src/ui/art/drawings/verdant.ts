import { arm, belt, disc, head, held, limb, line, oval, type P, part, pts, solo, squad, neck } from "../build";
import type { Drawing, Figure } from "../types";

/** A Glade Warden loosing an arrow to the left: hood down, cloak streaming behind. */
const wardenLoosing: Figure = {
  top: 52,
  bottom: 244,
  parts: [
    { role: "cape", d: "M112,82 C140,96 156,140 160,198 L134,188 C132,150 126,116 112,96 Z", lines: "M124,100 C138,130 144,160 147,192" },
    { role: "wood", d: "M115,62 L120,60 L125,79 L120,80 Z M123,59 L128,57 L131,76 L127,77 Z" },
    { role: "hilt", d: "M118,78 L130,74 L142,112 L130,117 Z", lines: "M121,88 L133,84" },
    { role: "cloth", d: "M106,146 L126,144 L136,194 L118,198 Z" },
    { role: "boot", d: "M118,197 L136,193 L142,238 L124,239 Z M124,238 L142,237 L152,244 L124,244 Z" },
    { role: "cloth", d: "M90,146 L110,146 L104,198 L86,196 Z" },
    { role: "boot", d: "M86,195 L104,198 L100,239 L83,238 Z M83,237 L100,238 L100,244 L70,244 Q72,239 83,237 Z" },
    { role: "armor", d: "M94,86 L120,82 L127,148 L89,148 Z", lines: "M106,86 L108,138 M93,104 L123,101 M91,121 L125,119" },
    { role: "sash", d: "M89,138 L127,138 L128,148 L88,148 Z" },
    { role: "helmet", d: "M103,80 L122,77 L129,93 L105,91 Z" },
    { role: "cloth", d: "M112,86 L152,90 L152,101 L114,98 Z" },
    { role: "cloth", d: "M152,90 L153,101 L125,110 L121,101 Z" },
    { role: "wood", gear: true, d: "M58,52 Q26,108 58,166 L61,164 Q36,108 61,54 Z", lines: "M59,53 L121,104 L59,165" },
    { role: "wood", gear: true, d: "M34,106.4 L121,103 L121,105.4 L34,108.2 Z" },
    { role: "blade", gear: true, d: "M23,107.5 L37,102.5 L37,112 Z" },
    { role: "cloth", d: "M108,88 L107,100 L60,112 L57,103 Z" },
    { role: "skin", d: "M51.5,107 a4.8,4.8 0 1 0 9.6,0 a4.8,4.8 0 1 0 -9.6,0 Z" },
    { role: "skin", d: "M117,104.5 a4.8,4.8 0 1 0 9.6,0 a4.8,4.8 0 1 0 -9.6,0 Z" },
    { role: "skin", d: "M91.5,66 a11.5,11.5 0 1 0 23,0 a11.5,11.5 0 1 0 -23,0 Z", lines: "M94.5,64.5 H99" },
    { role: "hair", d: "M95,56 Q110,45 119,60 Q126,78 119,96 L110,86 Q113,72 105,63 Q99,59 95,56 Z" },
    { role: "skin", d: "M106,65 L123,53 L113,71 Z" },
  ],
};

/** A Glade Warden on watch: hood up, bow grounded at her side, an arrow in the other hand. */
const wardenWatching: Figure = {
  top: 38,
  bottom: 244,
  parts: [
    { role: "cape", d: "M82,82 L118,82 L140,208 L60,208 Z", lines: "M70,150 L64,204 M130,150 L136,204" },
    { role: "cloth", d: "M83,146 L99,146 L98,198 L84,198 Z" },
    { role: "cloth", d: "M101,146 L117,146 L116,198 L102,198 Z" },
    { role: "boot", d: "M84,197 L98,197 L97,239 L82,239 Z M82,238 L97,238 L97,244 L72,244 Q74,240 82,238 Z" },
    { role: "boot", d: "M102,197 L116,197 L118,239 L103,239 Z M103,238 L118,238 Q126,240 128,244 L103,244 Z" },
    { role: "armor", d: "M84,86 L116,86 L120,148 L80,148 Z", lines: "M100,96 V138 M83,106 H117 M81,122 H119" },
    { role: "sash", d: "M80,138 L120,138 L121,148 L79,148 Z" },
    { role: "wood", gear: true, d: "M82.5,138 L85,138 L79,197 L76.5,197 Z" },
    { role: "blade", gear: true, d: "M77.5,208 L73,195 L82.5,195 Z" },
    { role: "cloth", d: "M86,88 L74,92 L68,128 L80,141 L88,134 L80,124 L88,104 Z" },
    { role: "skin", d: "M79.5,138 a4.8,4.8 0 1 0 9.6,0 a4.8,4.8 0 1 0 -9.6,0 Z" },
    { role: "wood", gear: true, d: "M150,46 Q178,146 150,241 L147,239 Q170,146 147,48 Z", lines: "M148.5,48 V240" },
    { role: "cloth", d: "M114,88 L126,92 L159,140 L150,149 L120,112 Z" },
    { role: "skin", d: "M150,145 a5,5 0 1 0 10,0 a5,5 0 1 0 -10,0 Z" },
    { role: "helmet", d: "M83,76 Q81,42 100,38 Q119,42 117,76 L112,89 H88 Z", lines: "M100,38 V52" },
    { role: "skin", d: "M91,58 Q100,52 109,58 V70 Q100,80 91,70 Z", lines: "M93.5,64 H98 M102,64 H106.5" },
    { role: "skin", d: "M91,62 L78,51 L90,71 Z" },
    { role: "skin", d: "M109,62 L122,51 L110,71 Z" },
    { role: "jewel", d: "M96,91 a4,4 0 1 0 8,0 a4,4 0 1 0 -8,0 Z" },
  ],
};

/** Sylvanne, Voice of the Grove: antlered and robed, a living staff in one hand and a mote of light in the other. */
const sylvanne: Figure = (() => {
  const shL: P = [84, 88];
  const shR: P = [116, 88];
  return {
    top: 20,
    bottom: 244,
    tint: { hair: "#d8c58a" },
    parts: [
      part("cape", pts([78, 84], [122, 84], [142, 238], [58, 238]), line([68, 150], [62, 234]) + line([132, 150], [138, 234])),
      part("hair", pts([88, 50], [112, 50], [120, 108], [80, 108])),
      part("boot", pts([84, 236], [98, 236], [98, 244], [78, 244])),
      part("boot", pts([102, 236], [116, 236], [122, 244], [102, 244])),
      neck(100, 66, 88),
      part("armor", pts([81, 85], [119, 85], [129, 238], [71, 238]), `${line([100, 150], [100, 236])} ${line([88, 150], [82, 236])} ${line([112, 150], [118, 236])} ${line([92, 86], [100, 106], [108, 86])}`),
      ...belt([88, 146], [112, 146]),
      part("sash", pts([98, 148], [104, 148], [106, 190], [96, 190])),
      ...held(part("wood", limb([139, 241], [131, 34], 4.2))),
      ...held(part("wood", "M128.5,36 Q112,5 139,5 Q160,10 149,31 Q142,40 135,31 L137.5,28 Q142,32 145.5,28 Q153,13 139,9.5 Q119,9 132.5,34 Z")),
      ...held(part("plate", "M150,16 q9,-9 15,-2 q-7,8 -15,2 Z M122,14 q-9,-8 -14,-1 q7,8 14,1 Z")),
      ...arm(shR, [131, 110], [135, 128], "armor"),
      ...arm(shL, [66, 104], [57, 82], "armor"),
      ...held(part("glow", disc([52, 68], 7.5)), part("glow", `${disc([40, 52], 2.6)} ${disc([62, 50], 2)} ${disc([46, 84], 1.8)}`)),
      part("skin", pts([90, 56], [77, 44], [89, 65])),
      part("skin", pts([110, 56], [123, 44], [111, 65])),
      ...head([100, 60]),
      part("hair", "M88,58 Q88,46 100,46 Q112,46 112,58 Q106,52 100,54 Q94,52 88,58 Z"),
      // The model counts the antlers as gear.
      ...held(
        part("bone", `${limb([92, 48], [82, 22], 3.2)} ${limb([86, 33], [74, 28], 2.6)} ${limb([89, 41], [80, 42], 2.4)}`),
        part("bone", `${limb([108, 48], [118, 22], 3.2)} ${limb([114, 33], [126, 28], 2.6)} ${limb([111, 41], [120, 42], 2.4)}`),
      ),
      part("jewel", disc([100, 50], 2.8)),
    ],
  };
})();

/** Wings and body shared by the Briar Sprites: tiny, and always in the air. */
const spriteBody = (headAt: P): Figure["parts"] => {
  const [x, y] = headAt;
  return [
    part("jewel", `M${x},${y + 14} Q${x - 44},${y - 34} ${x - 52},${y - 8} Q${x - 46},${y + 18} ${x},${y + 20} Z`, `M${x - 4},${y + 14} Q${x - 30},${y - 8} ${x - 46},${y - 6}`),
    part("jewel", `M${x},${y + 14} Q${x + 44},${y - 34} ${x + 52},${y - 8} Q${x + 46},${y + 18} ${x},${y + 20} Z`, `M${x + 4},${y + 14} Q${x + 30},${y - 8} ${x + 46},${y - 6}`),
    part("jewel", `M${x},${y + 20} Q${x - 34},${y + 28} ${x - 38},${y + 50} Q${x - 18},${y + 50} ${x},${y + 26} Z`),
    part("jewel", `M${x},${y + 20} Q${x + 34},${y + 28} ${x + 38},${y + 50} Q${x + 18},${y + 50} ${x},${y + 26} Z`),
    part("skin", limb([x - 4, y + 52], [x - 7, y + 80], 5, 3.6)),
    part("skin", limb([x + 4, y + 52], [x + 8, y + 77], 5, 3.6)),
    neck(x, y + 5, y + 13, 7),
    part("cape", pts([x - 8, y + 11], [x + 8, y + 11], [x + 17, y + 56], [x + 9, y + 49], [x, y + 60], [x - 9, y + 49], [x - 17, y + 56]), line([x, y + 16], [x, y + 46])),
  ];
};

const SPRITE_TINT = { skin: "#d3e4b4", hair: "#3f7d38", cape: "#b53b6e", wood: "#6b4a2e" };

/** A Briar Sprite winding up to throw a thorn. */
const spriteThrowing: Figure = (() => {
  const h: P = [100, 120];
  return {
    top: 104,
    bottom: 201,
    hover: 43,
    tint: SPRITE_TINT,
    parts: [
      ...spriteBody(h),
      ...arm([93, 133], [80, 142], [74, 130], "skin", { w: 5.5 }),
      ...arm([107, 133], [122, 126], [128, 110], "skin", { w: 5.5 }),
      ...held(part("wood", pts([125, 112], [136, 86], [131, 113]))),
      ...head(h, -1, 9.5),
      part("hair", `M${h[0] - 10},${h[1] - 2} Q${h[0] - 12},${h[1] - 16} ${h[0]},${h[1] - 15} Q${h[0] + 14},${h[1] - 15} ${h[0] + 11},${h[1] + 4} Q${h[0] + 6},${h[1] - 7} ${h[0] - 3},${h[1] - 7} Z`),
      part("skin", pts([h[0] + 7, h[1] - 2], [h[0] + 19, h[1] - 10], [h[0] + 9, h[1] + 4])),
    ],
  };
})();

/** A Briar Sprite hovering, a thorn ready in each hand. */
const spriteHovering: Figure = (() => {
  const h: P = [100, 118];
  return {
    top: 102,
    bottom: 199,
    hover: 45,
    tint: { ...SPRITE_TINT, hair: "#7d5a26", cape: "#c9861a" },
    parts: [
      ...spriteBody(h),
      ...arm([93, 131], [80, 140], [72, 150], "skin", { w: 5.5 }),
      ...held(part("wood", pts([70, 147], [60, 170], [75, 151]))),
      ...arm([107, 131], [120, 140], [128, 150], "skin", { w: 5.5 }),
      ...held(part("wood", pts([130, 147], [140, 170], [125, 151]))),
      ...head(h, 0, 9.5),
      part("hair", `M${h[0] - 11},${h[1] + 2} Q${h[0] - 13},${h[1] - 15} ${h[0]},${h[1] - 15} Q${h[0] + 13},${h[1] - 15} ${h[0] + 11},${h[1] + 2} Q${h[0] + 6},${h[1] - 7} ${h[0]},${h[1] - 6} Q${h[0] - 6},${h[1] - 7} ${h[0] - 11},${h[1] + 2} Z`),
      part("skin", pts([h[0] - 8, h[1] - 2], [h[0] - 20, h[1] - 10], [h[0] - 9, h[1] + 4])),
      part("skin", pts([h[0] + 8, h[1] - 2], [h[0] + 20, h[1] - 10], [h[0] + 9, h[1] + 4])),
    ],
  };
})();

/** Queen Ilyth of the Thorns: small and winged like her sprites, crowned in briar, a burst of thorns at her hand. */
const queenIlyth: Figure = (() => {
  const h: P = [100, 96];
  return {
    top: 70,
    bottom: 218,
    hover: 26,
    tint: { skin: "#d3e4b4", hair: "#2f5f2c", cape: "#8a2756", wood: "#6b4a2e" },
    parts: [
      part("jewel", "M100,112 Q40,40 26,84 Q30,122 100,124 Z", "M94,112 Q56,70 32,84"),
      part("jewel", "M100,112 Q160,40 174,84 Q170,122 100,124 Z", "M106,112 Q144,70 168,84"),
      part("jewel", "M100,122 Q52,134 46,170 Q76,168 100,132 Z"),
      part("jewel", "M100,122 Q148,134 154,170 Q124,168 100,132 Z"),
      part("hair", pts([90, 90], [110, 90], [118, 136], [82, 136])),
      neck(100, 102, 110, 8),
      part("cape", pts([90, 108], [110, 108], [124, 196], [114, 188], [107, 212], [100, 196], [93, 218], [86, 190], [76, 198]), `${line([100, 130], [100, 192])} ${line([94, 130], [88, 186])} ${line([106, 130], [112, 184])}`),
      part("sash", pts([89, 132], [111, 132], [112, 139], [88, 139])),
      ...held(
        part("wood", limb([70, 176], [64, 96], 3)),
        part("crest", pts([64, 78], [70, 94], [58, 94])),
        part("crest", `${pts([60, 104], [50, 100], [61, 110])} ${pts([68, 118], [78, 114], [67, 124])}`),
      ),
      ...arm([92, 110], [76, 124], [68, 138], "skin", { w: 6 }),
      ...arm([108, 110], [128, 104], [140, 88], "skin", { w: 6 }),
      ...held(part("glow", disc([146, 76], 8))),
      ...held(part("crest", `${pts([146, 62], [143, 52], [150, 53])} ${pts([158, 70], [168, 65], [166, 73])} ${pts([156, 86], [164, 93], [157, 95])} ${pts([134, 68], [126, 62], [133, 60])}`)),
      ...head(h, 0, 10.5),
      part("hair", "M88,98 Q86,82 100,81 Q114,82 112,98 Q107,89 100,90 Q93,89 88,98 Z"),
      part("skin", pts([91, 94], [78, 85], [90, 101])),
      part("skin", pts([109, 94], [122, 85], [110, 101])),
      part("crest", pts([89, 86], [87, 72], [94, 82], [100, 68], [106, 82], [113, 72], [111, 86])),
    ],
  };
})();

const BARK = "#7a5a3c";

/** A Mossback Treefolk: a walking trunk under a crown of leaves. `reach` is how far its right bough lifts. */
const treefolk = (reach: number): Figure => ({
  top: 22,
  bottom: 244,
  tint: { wood: BARK, glow: "#f2c14e" },
  parts: [
    part("wood", `${limb([118, 110], [150, 96 - reach], 15, 11)} ${limb([150, 96 - reach], [170, 66 - reach * 1.6], 11, 6)}`),
    part("wood", `${limb([170, 66 - reach * 1.6], [182, 52 - reach * 1.6], 4, 2)} ${limb([170, 66 - reach * 1.6], [160, 48 - reach * 1.6], 4, 2)}`),
    part(
      "wood",
      "M80,92 Q76,150 68,200 L56,244 H97 L99,214 H103 L105,244 H146 L132,200 Q124,150 120,92 Z",
      `${line([90, 130], [86, 200])} ${line([110, 130], [114, 200])} ${line([100, 140], [100, 206])} ${line([78, 170], [84, 178])} ${line([122, 168], [116, 176])}`,
    ),
    part("armor", "M80,150 Q92,144 98,156 Q90,166 78,162 Z"),
    part("wood", `${limb([82, 110], [52, 92], 15, 11)} ${limb([52, 92], [36, 118], 11, 7)}`),
    part("wood", `${limb([36, 118], [26, 130], 4, 2)} ${limb([36, 118], [38, 134], 4, 2)}`),
    part("armor", "M66,90 Q84,80 96,92 Q86,104 68,102 Z"),
    part("armor", disc([74, 62], 20)),
    part("armor", disc([128, 62], 20)),
    part("plate", disc([100, 50], 29), "M82,44 q8,-10 18,-4 M104,36 q10,-4 16,6 M88,62 q10,6 22,0"),
    part("plate", disc([84, 76], 13)),
    part("plate", disc([118, 76], 13)),
    part("glow", `${disc([92, 106], 3.6)} ${disc([108, 106], 3.6)}`),
    part("boot", pts([93, 118], [107, 118], [104, 123], [96, 123])),
  ],
});

const FUR = { armor: "#565b76", plate: "#8f94ad", cloth: "#3c4058", glow: "#f2c14e" };

/** A Duskfang Prowler, side on and stalking left. `drop` lowers its head; `lift` raises its tail. */
const prowler = (drop: number, lift: number): Figure => {
  const hy = 150 + drop;
  const paw = (x: number, toe: number): string => `M${x - 7},234 L${x + 6},234 C${x + 8},237 ${x + 9 + toe},240 ${x + 9 + toe},244 L${x - 9 + toe},244 C${x - 9 + toe},240 ${x - 8},237 ${x - 7},234 Z`;
  return {
    top: 122 + Math.min(drop, 0),
    bottom: 244,
    tint: FUR,
    parts: [
      // A bushy tail, sweeping back and drooping to a full tip.
      part("armor", `M152,162 C166,${150 - lift} 182,${146 - lift} 192,${154 - lift * 0.7} C198,${159 - lift * 0.6} 199,${168 - lift * 0.5} 194,${176 - lift * 0.4} C190,${181 - lift * 0.3} 186,${180 - lift * 0.3} 186,${174 - lift * 0.4} C182,${168 - lift * 0.5} 174,${168 - lift * 0.4} 164,180 Z`, `M170,${158 - lift * 0.8} l5,3 M180,${155 - lift * 0.8} l5,3 M189,${161 - lift * 0.6} l4,4 M162,${166 - lift * 0.6} Q178,${158 - lift * 0.7} 190,${166 - lift * 0.5}`),
      part("cloth", "M134,172 C146,176 150,196 148,212 C147,222 142,232 141,238 L133,238 C134,228 136,218 134,208 C130,196 128,184 134,172 Z"),
      part("cloth", paw(137, 0)),
      part("cloth", "M90,180 C98,186 98,204 95,216 C93,226 93,234 93,238 L85,238 C85,230 85,220 85,212 C83,200 84,188 90,180 Z"),
      part("cloth", paw(89, 0)),
      part("armor", "M70,170 C74,154 90,148 106,150 C126,146 148,150 160,160 C168,170 166,184 158,190 C146,196 128,194 112,192 C98,196 82,196 72,188 C68,182 68,176 70,170 Z", "M96,154 l-3,6 M110,151 l-3,6 M124,152 l-3,6 M138,154 l-3,6 M150,158 l-3,6 M108,166 Q112,178 108,190 M122,166 Q126,178 122,190"),
      part("plate", "M76,186 C92,196 116,196 150,190 C132,200 104,202 88,198 C82,196 78,192 76,186 Z"),
      part("armor", "M142,168 C158,168 168,186 165,204 C163,214 159,226 158,236 L148,236 C149,226 150,216 148,206 C140,196 136,180 142,168 Z", "M150,180 Q158,190 156,202"),
      part("bone", paw(153, -1), "M147,240 v4 M152,240 v4"),
      part("armor", "M80,180 C90,184 91,200 87,212 C85,222 83,232 83,236 L73,236 C73,228 73,218 75,208 C73,196 73,186 80,180 Z"),
      part("bone", paw(77, -2), "M70,240 v4 M75,240 v4"),
      part("armor", `M50,${hy - 6} C50,${hy - 16} 54,${hy - 24} 58,${hy - 28} C62,${hy - 20} 64,${hy - 12} 64,${hy - 4} Z`, `M56,${hy - 8} L58,${hy - 20}`),
      part("armor", `M76,164 C64,${hy - 6} 52,${hy - 12} 40,${hy - 6} C32,${hy - 4} 24,${hy + 2} 18,${hy + 8} C18,${hy + 12} 22,${hy + 15} 28,${hy + 16} L44,${hy + 18} C58,${hy + 22} 66,${hy + 30} 76,190 Z`, `M30,${hy + 14} Q38,${hy + 12} 46,${hy + 14}`),
      part("plate", `M78,158 C66,${hy - 4} 58,${hy + 6} 58,${hy + 16} C64,${hy + 22} 72,${hy + 28} 82,188 C80,178 78,170 78,158 Z`, `M66,${hy + 4} Q68,${hy + 14} 72,${hy + 20} M74,${hy + 2} Q74,${hy + 14} 78,${hy + 24}`),
      part("glow", oval([42, hy + 1], 3, 2.2), ""),
      part("boot", oval([19.5, hy + 8.5], 3, 2.4)),
      part("bone", `${pts([28, hy + 15], [31, hy + 23], [34, hy + 16])} ${pts([38, hy + 17], [41, hy + 24], [44, hy + 18])}`),
    ],
  };
};

/** Cinderjaw, Wyrmling of the Glade: a young dragon on the wing, embers at its jaws. */
const cinderjaw: Figure = {
  top: 22,
  bottom: 204,
  hover: 40,
  tint: { glow: "#f28c28" },
  parts: [
    part("cape", "M100,124 Q96,74 62,32 Q70,62 52,72 Q70,80 66,98 Q82,96 92,122 Z", `${line([98, 120], [66, 40])} ${line([96, 120], [58, 74])}`),
    part("armor", "M146,146 Q184,138 194,170 Q196,188 184,200 Q186,178 168,168 Q156,166 146,172 Z"),
    part("bone", pts([184, 200], [178, 186], [192, 190])),
    part("armor", `${limb([134, 166], [144, 192], 15, 9)}`),
    part("bone", `${pts([138, 192], [136, 204], [142, 196])} ${pts([145, 192], [146, 204], [150, 195])}`),
    part("armor", "M70,130 Q96,110 130,120 Q158,130 158,156 Q152,180 118,180 Q88,178 72,158 Z", `${line([96, 120], [92, 172])} ${line([116, 118], [114, 178])} ${line([136, 124], [136, 176])}`),
    part("sash", "M74,152 Q96,176 132,176 Q110,186 90,176 Q78,168 74,152 Z"),
    part("bone", `${pts([92, 116], [98, 104], [104, 116])} ${pts([110, 116], [118, 104], [124, 118])} ${pts([130, 120], [140, 110], [144, 124])}`),
    part("armor", `${limb([90, 164], [80, 190], 12, 7)}`),
    part("bone", `${pts([75, 190], [72, 202], [79, 194])} ${pts([82, 190], [83, 202], [87, 193])}`),
    part("armor", "M76,140 Q60,114 60,92 L84,90 Q84,112 98,128 Z", `${line([66, 106], [86, 102])} ${line([72, 122], [90, 114])}`),
    part("bone", `${pts([76, 80], [94, 58], [84, 84])} ${pts([66, 78], [78, 54], [74, 80])}`),
    part("armor", "M86,96 Q80,74 58,74 L26,84 L24,91 L52,95 L30,100 L32,107 L60,108 Q76,110 86,96 Z"),
    part("glow", disc([64, 84], 2.8)),
    // Embers at the jaws, not part of the body.
    ...held(part("glow", `${disc([14, 97], 5.5)} ${disc([4, 106], 3)} ${disc([6, 88], 2.4)}`)),
    part("cape", "M104,126 Q110,70 152,22 Q150,54 172,62 Q156,74 166,92 Q146,92 142,112 Q124,108 112,130 Z", `${line([106, 124], [150, 28])} ${line([108, 126], [168, 64])} ${line([110, 128], [162, 90])}`),
  ],
};

/** Old Rootback: a hill of a beast, moss and saplings growing on its back, tusks low to the ground. */
const oldRootback: Figure = {
  top: 24,
  bottom: 244,
  tint: { leather: "#6f5d49", cloth: "#4f4234", wood: BARK, glow: "#f2c14e" },
  parts: [
    part("cloth", `${limb([86, 200], [84, 238], 22, 18)} ${limb([134, 200], [138, 238], 22, 18)}`),
    part("leather", "M178,170 Q194,176 196,200 Q188,190 176,190 Z"),
    part("leather", "M36,160 Q60,148 120,150 Q172,150 188,168 Q192,198 176,206 Q120,216 60,208 Q38,202 36,160 Z"),
    part("wood", `${limb([120, 74], [124, 44], 5.5, 4)} ${limb([152, 84], [158, 60], 4.6, 3.4)} ${limb([84, 82], [78, 62], 4, 3)}`),
    part("armor", "M40,152 Q44,84 104,70 Q168,66 184,130 Q190,160 182,178 Q110,170 44,178 Z", `${line([70, 100], [62, 168])} ${line([104, 78], [102, 168])} ${line([142, 84], [148, 170])} ${line([56, 130], [176, 124])}`),
    part("plate", `${disc([124, 34], 13)} ${disc([112, 46], 9)} ${disc([136, 46], 9)}`),
    part("plate", `${disc([160, 52], 10)} ${disc([76, 56], 8)}`),
    part("plate", "M60,112 q10,-10 22,-4 q-4,12 -22,4 Z M120,104 q12,-8 24,0 q-8,10 -24,0 Z M150,140 q10,-8 20,0 q-8,8 -20,0 Z M84,146 q10,-8 20,0 q-8,8 -20,0 Z"),
    part("crest", `${disc([98, 92], 3.6)} ${disc([166, 104], 3)}`),
    part("leather", `${limb([62, 198], [56, 236], 24, 20)}`),
    part("bone", `${pts([44, 236], [52, 236], [50, 244], [42, 244])} ${pts([56, 236], [64, 236], [62, 244], [54, 244])}`),
    part("leather", `${limb([154, 200], [160, 236], 24, 20)}`),
    part("bone", `${pts([150, 236], [158, 236], [156, 244], [148, 244])} ${pts([162, 236], [170, 236], [168, 244], [160, 244])}`),
    part("leather", "M52,148 Q32,136 14,150 Q2,166 8,186 Q24,200 46,192 Q60,180 60,162 Z", `${line([18, 172], [40, 176])}`),
    part("armor", "M50,146 Q36,134 22,142 Q34,146 44,158 Z"),
    part("glow", disc([26, 160], 3.4)),
    part("bone", `${pts([12, 182], [0, 160], [22, 178])} ${pts([26, 190], [16, 168], [36, 186])}`),
    part("wood", `${limb([70, 176], [68, 196], 3, 1.6)} ${limb([112, 174], [114, 194], 3, 1.6)} ${limb([146, 174], [144, 190], 3, 1.6)}`),
  ],
};

export const VERDANT: Record<string, Drawing> = {
  "glade-wardens": squad([wardenLoosing, wardenWatching, wardenLoosing]),
  sylvanne: solo(sylvanne),
  "briar-sprites": squad([spriteHovering, spriteThrowing, spriteHovering, spriteThrowing]),
  "queen-ilyth": solo(queenIlyth, [26, 174]),
  "mossback-treefolk": squad([treefolk(0), treefolk(14)]),
  "duskfang-prowlers": squad([prowler(-10, 12), prowler(8, 0), prowler(0, 6)]),
  cinderjaw: solo(cinderjaw, [2, 196]),
  "old-rootback": solo(oldRootback, [0, 196]),
};
