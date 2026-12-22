import { arm, disc, held, leg, limb, line, type P, part, pts, solo, squad, chest, turned } from "../build";
import type { Drawing, Figure, Part, Role } from "../types";

/**
 * Elemental Fracture: spirits of water, lava, ice and swamp. Their bodies are their element, so
 * each look paints the "skin" in it; "glow" is the light inside (foam, magma, frost, marsh light).
 */
const WATER: Partial<Record<Role, string>> = { skin: "#4f9fd6", plate: "#2f72ad", crest: "#e6f7ff", glow: "#d6f3ff", jewel: "#9fe3ff" };
const LAVA: Partial<Record<Role, string>> = { skin: "#4a3530", plate: "#6b4638", crest: "#ffd45e", glow: "#ff8a2a", jewel: "#ffe9a0" };
const ICE: Partial<Record<Role, string>> = { skin: "#c4e6f4", plate: "#86bcd8", crest: "#f2fbff", glow: "#ffffff", bone: "#a9d8ee", cloth: "#5e8fb0", jewel: "#e3f6ff" };
const SWAMP: Partial<Record<Role, string>> = { skin: "#68733f", plate: "#3f4a26", crest: "#9c8a52", glow: "#d7ff7a", cloth: "#4b4a2a", hair: "#4a5a24", jewel: "#b8e05a" };

/** Two small glowing eyes, slanted, around `c`. */
const eyes = (c: P, gap = 5): Part =>
  part("glow", `${pts([c[0] - gap - 4, c[1] - 2], [c[0] - gap + 2, c[1]], [c[0] - gap - 3, c[1] + 2])} ${pts([c[0] + gap + 4, c[1] - 2], [c[0] + gap - 2, c[1]], [c[0] + gap + 3, c[1] + 2])}`);

/** An oval hoop round `c`, `w` thick (the middle left open). */
const hoop = (c: P, rx: number, ry: number, w: number) => {
  const oval = (a: number, b: number, sweep: number) => `M${c[0] - a},${c[1]} a${a},${b} 0 1 ${sweep} ${2 * a},0 a${a},${b} 0 1 ${sweep} ${-2 * a},0 Z`;
  return `${oval(rx, ry, 0)} ${oval(rx - w, ry - w, 1)}`;
};

/** A six-armed snowflake of radius `r` round `c`, each arm with a pair of side branches. */
const snowflake = (c: P, r: number) => {
  const k = r / 16;
  const out: P[] = [];
  for (let i = 0; i < 6; i++) {
    const t = turned(c, i * 60 - 90);
    const v = turned(c, i * 60 - 60);
    const s = (x: number, y: number) => t(x * k, y * k);
    out.push(s(6.5, -2.4), s(10, -6.4), s(12.4, -4.6), s(10.4, -2.4), s(16, 0), s(10.4, 2.4), s(12.4, 4.6), s(10, 6.4), s(6.5, 2.4), v(4.4 * k, 0));
  }
  return pts(...out);
};

/** A Breakwater Surger: a body of surf rising from a breaking wave, a fist thrown to the left. `lean` tips it forward. */
const surger = (lean: number, tint?: Partial<Record<Role, string>>): Figure => {
  const x = (v: number) => v - lean;
  const shL: P = [x(80), 98];
  const shR: P = [x(120), 96];
  return {
    top: 54,
    bottom: 244,
    tint: { ...WATER, ...tint },
    parts: [
      ...arm(shR, [x(140), 124], [x(132), 148], "skin", { w: 11 }),
      // The wave it rises from, curling over at the front.
      part("plate", `M${x(88)},148 Q${x(72)},192 46,236 Q40,226 52,214 Q36,212 34,230 L40,244 L150,244 Q154,232 142,226 Q${x(126)},194 ${x(116)},148 Z`, `${line([x(98), 160], [80, 230])} ${line([x(110), 162], [118, 232])}`),
      part("crest", "M34,232 Q30,214 48,208 Q60,206 62,216 Q52,212 46,220 Q42,228 46,236 Z"),
      ...chest(shL, shR, [x(88), 150], [x(114), 150], "skin", `${line([x(88), 112], [x(110), 118])} ${line([x(90), 132], [x(112), 128])}`, { neckW: 12 }),
      ...arm(shL, [x(60), 112], [x(42), 104], "skin", { w: 11 }),
      part("skin", disc([x(100), 78], 14)),
      part("crest", `M${x(86)},74 Q${x(90)},52 ${x(110)},56 Q${x(126)},62 ${x(118)},76 Q${x(110)},66 ${x(100)},68 Q${x(92)},68 ${x(86)},74 Z`),
      eyes([x(98), 80]),
    ],
  };
};

/** Nerith, the Deep Current: a tall figure of deep water in a flowing robe of current, a ring of water raised overhead. */
const nerith: Figure = {
  top: 6,
  bottom: 244,
  tint: { ...WATER, skin: "#3f8fcc", plate: "#245f96" },
  parts: [
    part("plate", "M80,120 Q66,180 44,238 L50,244 L152,244 Q156,236 154,228 Q134,180 120,120 Z", `${line([92, 132], [76, 236])} ${line([108, 132], [126, 236])} ${line([100, 140], [100, 238])}`),
    part("crest", "M44,238 Q60,228 76,238 Q92,228 108,238 Q124,228 140,236 Q150,234 154,228 L156,244 L42,244 Z"),
    ...chest([82, 76], [118, 76], [86, 124], [114, 124], "skin", line([88, 100], [112, 100])),
    part("jewel", disc([100, 92], 4)),
    ...held(part("crest", hoop([100, 24], 33, 17, 6), "M78,16 Q84,10 90,13 Q94,16 98,11 M104,10 Q110,8 116,12 Q120,15 124,15 M80,34 Q88,39 96,37 Q102,35 108,38 Q114,39 120,35")),
    ...arm([82, 78], [62, 60], [68, 30], "skin", { w: 10 }),
    ...arm([118, 78], [138, 60], [132, 30], "skin", { w: 10 }),
    part("skin", disc([100, 56], 12)),
    part("crest", "M90,50 Q98,30 114,40 Q106,44 100,48 Z"),
    eyes([100, 58], 4),
  ],
};

/**
 * A Cinderhurler: a hunched heap of black boulders split by molten seams, on stumpy legs, with a
 * small head sunk between its shoulders and fists like rocks. One arm raises a lump of magma to
 * throw. `low` holds it lower.
 */
const cinderhurler = (low: number, tint?: Partial<Record<Role, string>>): Figure => {
  const hand: P = [152, 50 + low];
  return {
    top: 30 + low,
    bottom: 244,
    tint: { ...LAVA, ...tint },
    parts: [
      // The raised arm, in chunks, and the magma it holds.
      part("skin", limb([138, 104], [162, 78 + low / 2], 24, 20)),
      part("skin", limb([162, 78 + low / 2], hand, 20, 16)),
      part("plate", pts([hand[0] - 13, hand[1] + 8], [hand[0] - 10, hand[1] - 8], [hand[0] + 6, hand[1] - 11], [hand[0] + 14, hand[1] + 2], [hand[0] + 6, hand[1] + 13])),
      ...held(part("glow", pts([hand[0] - 12, hand[1] - 14], [hand[0] - 2, hand[1] - 28], [hand[0] + 14, hand[1] - 24], [hand[0] + 16, hand[1] - 8], [hand[0] + 2, hand[1] - 4]), line([hand[0] - 4, hand[1] - 22], [hand[0] + 8, hand[1] - 12]))),
      // Stumpy legs of stacked rock.
      part("skin", pts([70, 186], [98, 184], [102, 214], [98, 244], [60, 244], [64, 214]), line([68, 214], [98, 212])),
      part("skin", pts([106, 186], [134, 188], [138, 214], [144, 244], [104, 244], [102, 214]), line([104, 216], [136, 214])),
      part("glow", `${limb([82, 200], [78, 228], 2.4, 1.4)} ${limb([122, 202], [126, 230], 2.4, 1.4)}`),
      // The boulder body, its facets and the molten seams across it.
      part("skin", pts([58, 122], [80, 98], [118, 92], [146, 112], [152, 160], [134, 196], [76, 200], [54, 168]), `${line([80, 98], [92, 140], [76, 200])} ${line([118, 92], [112, 150], [134, 196])} ${line([54, 168], [92, 140], [112, 150], [152, 160])}`),
      part("glow", `${limb([74, 128], [94, 148], 3, 2)} ${limb([94, 148], [86, 176], 2.6, 1.6)} ${limb([118, 120], [130, 146], 2.6, 1.6)} ${limb([102, 168], [124, 180], 2.4, 1.4)}`),
      part("plate", pts([50, 112], [58, 92], [84, 90], [86, 110], [66, 124])),
      part("plate", pts([116, 88], [140, 84], [154, 100], [146, 116], [124, 110])),
      // A small head sunk between the shoulders, embers on its crown.
      part("skin", pts([86, 104], [84, 84], [96, 74], [110, 78], [116, 96], [110, 106])),
      part("crest", `${pts([90, 80], [92, 64], [98, 78])} ${pts([98, 76], [104, 58], [108, 78])}`),
      eyes([100, 92], 5),
      // The near arm hangs forward, ending in a fist like a boulder.
      part("skin", limb([60, 116], [40, 152], 24, 20)),
      part("skin", limb([40, 152], [46, 182], 20, 18)),
      part("plate", pts([30, 180], [40, 168], [58, 172], [64, 188], [54, 202], [34, 198]), line([40, 186], [58, 184])),
      part("glow", limb([44, 140], [50, 160], 2.2, 1.4)),
    ],
  };
};

/** Pyroth, the Walking Caldera: a hunched colossus of black rock, magma showing through its chest, its crown a crater. */
const pyroth: Figure = {
  top: 30,
  bottom: 244,
  tint: LAVA,
  parts: [
    part("skin", `${limb([132, 168], [144, 236], 30, 26)}`),
    part("plate", pts([124, 234], [164, 234], [168, 244], [120, 244])),
    part("skin", "M40,150 Q30,92 70,66 Q100,52 130,66 Q172,92 162,150 Q150,188 100,190 Q52,188 40,150 Z", `${line([60, 100], [74, 170])} ${line([142, 100], [130, 172])}`),
    part("glow", "M88,96 L104,82 L114,100 L102,134 L94,114 Z", line([102, 90], [102, 126])),
    part("glow", `${limb([62, 120], [74, 150], 3, 1.6)} ${limb([140, 116], [128, 146], 3, 1.6)}`),
    part("plate", "M44,96 Q52,64 82,60 Q74,78 70,96 Z"),
    part("plate", "M158,96 Q150,64 120,60 Q128,78 132,96 Z"),
    part("skin", `${limb([48, 86], [24, 142], 26, 22)} ${limb([154, 86], [178, 142], 26, 22)}`),
    part("skin", `${disc([22, 152], 16)} ${disc([180, 152], 16)}`, `${line([12, 150], [32, 150])} ${line([170, 150], [190, 150])}`),
    part("skin", limb([70, 168], [58, 236], 30, 26)),
    part("plate", pts([36, 234], [80, 234], [84, 244], [32, 244])),
    part("skin", "M80,68 Q78,40 100,34 Q122,40 120,68 Z"),
    part("glow", pts([88, 40], [112, 40], [108, 48], [92, 48])),
    eyes([100, 58], 5),
  ],
};

/** A Rimehulk: a heavy block of faceted ice, crystals jutting from its shoulders. `hunch` drops its head and arms. */
const rimehulk = (hunch: number, tint?: Partial<Record<Role, string>>): Figure => ({
  top: 58 + hunch,
  bottom: 244,
  tint: { ...ICE, ...tint },
  parts: [
    ...leg([86, 170], [78, 206], [72, 240], "plate", "plate", { toe: -1, w: 18 }),
    ...leg([116, 170], [124, 206], [130, 240], "plate", "plate", { toe: 1, w: 18 }),
    part("skin", pts([62, 96 + hunch], [138, 92 + hunch], [124, 174], [78, 176]), `${line([100, 96 + hunch], [92, 172])} ${line([66, 120], [134, 126])} ${line([100, 140], [124, 160])}`),
    part("crest", `${pts([62, 100 + hunch], [56, 70 + hunch], [74, 92 + hunch])} ${pts([70, 96 + hunch], [76, 64 + hunch], [84, 94 + hunch])} ${pts([138, 96 + hunch], [146, 68 + hunch], [128, 92 + hunch])} ${pts([128, 94 + hunch], [124, 60 + hunch], [118, 94 + hunch])}`),
    ...arm([66, 104 + hunch], [48, 142], [52, 180], "plate", { w: 18, hand: "skin" }),
    ...arm([134, 100 + hunch], [152, 140], [148, 178], "plate", { w: 18, hand: "skin" }),
    part("skin", pts([88, 96 + hunch], [112, 96 + hunch], [110, 74 + hunch], [100, 66 + hunch], [90, 74 + hunch])),
    eyes([100, 84 + hunch], 4),
  ],
});

/** Vashka the Hoarfrost: a slender frost spirit in a robe of rime and a crown of crystals, an ice spear in hand. */
const vashka: Figure = {
  top: 22,
  bottom: 244,
  tint: ICE,
  parts: [
    part("cloth", "M84,110 Q72,180 58,242 L142,242 Q128,180 116,110 Z", `${line([94, 120], [86, 240])} ${line([106, 120], [114, 240])}`),
    part("crest", "M58,242 L66,232 L74,242 L84,232 L94,242 L104,232 L114,242 L124,232 L134,242 L142,236 L142,244 L58,244 Z"),
    ...chest([86, 80], [114, 80], [90, 116], [110, 116], "skin", line([92, 98], [108, 98])),
    ...held(part("bone", limb([58, 26], [62, 236], 4, 3)), part("glow", pts([52, 28], [57, 2], [64, 28], [58, 36]))),
    ...arm([86, 82], [70, 102], [60, 98], "skin", { w: 8 }),
    ...held(part("glow", snowflake([147, 75], 17), `${disc([147, 75], 2.5)}`)),
    ...arm([114, 82], [132, 104], [146, 92], "skin", { w: 8 }),
    part("skin", disc([100, 62], 11)),
    part("crest", `${pts([88, 56], [86, 34], [94, 52])} ${pts([96, 52], [100, 26], [104, 52])} ${pts([106, 52], [114, 34], [112, 56])}`),
    eyes([100, 64], 4),
  ],
};

/** A Marsh Glimmer: a drifting flame of marsh light with a bright core and a trailing wisp. `sway` bends the wisp. */
const glimmer = (sway: number, tint?: Partial<Record<Role, string>>): Figure => ({
  top: 120,
  bottom: 244,
  hover: 40,
  tint: { ...SWAMP, ...tint },
  parts: [
    part("plate", `M92,220 Q${86 + sway},236 ${80 + sway * 2},244 Q${96 + sway},238 108,222 Z`),
    part("glow", "M100,120 Q118,150 128,176 Q136,212 100,232 Q64,212 72,176 Q84,150 100,120 Z", `${line([100, 140], [96, 170])} ${line([110, 160], [116, 190])}`),
    part("jewel", "M100,162 Q112,180 112,196 Q110,214 100,216 Q90,214 88,196 Q88,180 100,162 Z"),
    part("cloth", `${pts([90, 186], [97, 190], [91, 194])} ${pts([110, 186], [103, 190], [109, 194])}`),
  ],
});

/** The Rot Mother: a hunched figure of bog mud and moss, reeds in its hair, long arms reaching. */
const rotMother: Figure = {
  top: 50,
  bottom: 244,
  tint: SWAMP,
  parts: [
    part("cloth", "M70,150 Q56,200 46,242 L154,242 Q144,200 130,150 Z", `${line([80, 170], [70, 238])} ${line([100, 172], [100, 240])} ${line([120, 170], [130, 238])}`),
    part("plate", "M46,242 Q58,232 70,240 Q84,230 100,240 Q116,230 130,240 Q142,232 154,242 L154,244 L46,244 Z"),
    ...arm([120, 104], [146, 132], [156, 170], "skin", { w: 10 }),
    part("skin", pts([76, 106], [122, 98], [132, 154], [70, 156]), `${line([84, 120], [120, 116])} ${line([82, 138], [126, 136])}`),
    part("hair", "M70,106 Q74,92 92,90 Q112,90 124,100 Q110,108 98,104 Q84,104 70,106 Z"),
    part("glow", `${disc([92, 132], 3)} ${disc([112, 144], 2.4)} ${disc([104, 124], 1.8)}`),
    ...arm([80, 110], [56, 142], [40, 178], "skin", { w: 10 }),
    // Her reeds, which an attack passes over, as on her model.
    ...held([part("crest", `${limb([80, 76], [70, 50], 2.6, 1.4)} ${limb([88, 72], [86, 46], 2.6, 1.4)} ${limb([96, 74], [104, 52], 2.6, 1.4)}`)]),
    part("skin", disc([88, 84], 14)),
    part("hair", "M74,82 Q76,66 90,66 Q104,68 102,80 Q94,74 86,76 Q78,78 74,82 Z"),
    eyes([86, 88], 4),
  ],
};

export const ELEMENTALS: Record<string, Drawing> = {
  "breakwater-surgers": squad([surger(4), surger(10, { skin: "#5aa9dc" }), surger(0)]),
  nerith: solo(nerith),
  cinderhurlers: squad([cinderhurler(0), cinderhurler(14, { skin: "#55403a" }), cinderhurler(6)]),
  pyroth: solo(pyroth, [4, 198]),
  rimehulks: squad([rimehulk(0), rimehulk(8, { skin: "#b6dcee" })]),
  vashka: solo(vashka, [46, 160]),
  "marsh-glimmers": squad([glimmer(6), glimmer(-6, { glow: "#c6f56a" }), glimmer(2)]),
  "rot-mother": solo(rotMother, [34, 162]),
};
