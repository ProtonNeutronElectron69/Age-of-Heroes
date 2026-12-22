import { arm, disc, face, held, kneeGuard, leg, line, mailRows, neck, oval, type P, part, pauldron, rays, ring, solo, squad, swell, torso } from "../build";
import type { Drawing, Figure, Part } from "../types";

/** A sun badge: a disc with rays round it. */
const sun = (c: P, r: number, role: "crest" | "glow" = "crest"): Part[] => [part(role, rays(c, r * 1.05, r * 1.9)), part(role, disc(c, r), line([c[0] - r * 0.45, c[1] - r * 0.2], [c[0] - r * 0.1, c[1] - r * 0.5]))];

/** A heater shield `w` wide with its top at `top`, pointed at the bottom, rimmed and bearing the sun. */
const heaterShield = (x: number, top: number, w: number, h: number): Part[] => {
  const s = w / 2;
  const outer = `M${x - s},${top + 2} Q${x},${top - 2} ${x + s},${top + 2} C${x + s + 1},${top + h * 0.45} ${x + s * 0.6},${top + h * 0.8} ${x},${top + h} C${x - s * 0.6},${top + h * 0.8} ${x - s - 1},${top + h * 0.45} ${x - s},${top + 2} Z`;
  const i = s - 4;
  const inner = `M${x - i},${top + 5.5} Q${x},${top + 2} ${x + i},${top + 5.5} C${x + i + 1},${top + h * 0.45} ${x + i * 0.6},${top + h * 0.78} ${x},${top + h - 6} C${x - i * 0.6},${top + h * 0.78} ${x - i - 1},${top + h * 0.45} ${x - i},${top + 5.5} Z`;
  const c: P = [x, top + h * 0.42];
  return held(part("armor", outer, inner), ...sun(c, s * 0.32));
};

// ---- Dame Rowena -------------------------------------------------------------

/** Dame Rowena Ashgrove: plate armour, sword raised, a sun on her shield. */
const dameRowena: Figure = {
  top: 30,
  bottom: 244,
  tint: { hair: "#7a4a22", cape: "#b8322f" },
  parts: [
    part("cape", "M82,84 C76,110 70,150 62,190 C60,204 56,214 54,222 Q66,216 76,222 Q88,214 100,222 Q112,214 124,222 Q136,216 148,222 C144,212 140,200 138,188 C130,150 124,110 118,84 Z", "M72,130 Q68,170 66,214 M130,128 Q134,170 136,214 M80,200 Q78,210 77,220 M124,200 Q125,210 125,220"),
    part("hair", "M88,48 C84,62 84,80 79,100 C86,105 92,101 96,96 L104,96 C108,101 114,105 121,100 C116,80 116,62 112,48 Z", "M90,62 Q88,80 84,99 M110,62 Q112,80 116,99"),
    neck(100, 62, 80, 11),
    part("plate", "M114,84 C122,84 134,90 141,96 C140,102 134,104 130,102 C124,98 118,96 112,94 Z"),
    part("plate", "M132,100 C134,90 136,82 138,76 L147,77 C146,84 144,92 142,101 Z", "M140,80 L139,98"),
    part("metal", oval([137, 99], 5.5, 4.6), "M133,101 Q137,104 141,101"),
    ...held(
      part("blade", "M139.2,64 L139.6,18 C139.8,12 141,8 142,4 C143,8 144.2,12 144.4,18 L144.8,64 Z", "M142,60 L142,16"),
      part("crest", "M127,64 C130,61 135,62 138,63 L146,63 C149,62 154,61 157,64 C154,66.5 150,67 146,67.5 L138,67.5 C134,67 130,66.5 127,64 Z"),
      part("leather", "M140,67.5 L144,67.5 L144,80 L140,80 Z", "M140,70 L144,71.5 M140,73 L144,74.5 M140,76 L144,77.5"),
      part("crest", disc([142, 83], 3.4)),
      part("jewel", disc([142, 83], 1.4)),
    ),
    part("metal", "M137,78 C136,70 140,66.5 144,66.5 C148,66.5 150,70 149,76 C147,80 140,81 137,78 Z", "M139,71 L148,71 M139,74.5 L148.5,74.5"),
    part("armor", "M80,150 C79,166 80,182 81,190 L92,190 C94,180 96,164 97,150 Z"),
    part("armor", "M103,150 C104,164 106,180 108,190 L119,190 C120,182 121,166 120,150 Z"),
    part("plate", "M80,198 C79,212 80,226 80,234 L90,234 C90,224 92,210 92,198 Z", "M86,200 L85,232"),
    part("plate", "M108,198 C108,210 110,224 110,234 L120,234 C120,226 121,212 120,198 Z", "M114,200 L115,232"),
    kneeGuard([86.5, 192], 14),
    kneeGuard([113.5, 192], 14),
    part("plate", "M79,232 L91,232 C92,238 92,242 91,244 L68,244 C71,240 75,235 79,232 Z", "M80,237 L90,237"),
    part("plate", "M109,232 L121,232 C125,235 129,240 132,244 L109,244 C108,242 108,238 109,232 Z", "M110,237 L121,237"),
    part("plate", "M80,140 L120,140 C122,150 124,160 126,170 C116,174 108,172 100,172 C92,172 84,174 74,170 C76,160 78,150 80,140 Z", "M78,152 Q100,158 122,152 M76,162 Q100,168 124,162 M100,148 L100,172"),
    part("armor", "M84,84 C92,89 108,89 116,84 C120,96 121,110 116,124 C114,132 114,138 116,144 L84,144 C86,138 86,132 84,124 C79,110 80,96 84,84 Z", "M100,90 L100,138 M86,106 Q100,116 114,106 M87,128 Q100,132 113,128"),
    part("sash", "M83,137 C95,140 105,140 117,137 L118,146 C106,149 94,149 82,146 Z"),
    part("metal", "M96,138.5 L104,138.5 L104,147.5 L96,147.5 Z", "M98,141 L102,141 L102,145 L98,145 Z"),
    part("plate", "M88,74 C92,78 108,78 112,74 L116,86 C108,90 92,90 84,86 Z", "M86,81 Q100,85 114,81"),
    pauldron([116, 86], 1),
    pauldron([84, 86], -1),
    ...heaterShield(69, 86, 50, 88),
    face([100, 57], 0, 10.5),
    part("hair", "M90,52 C93,49 107,49 110,52 C108,54 104,53 100,51.5 C96,53 92,54 90,52 Z"),
    part("plate", "M86,58 C85,42 90,34 100,30 C110,34 115,42 114,58 L111,63 L110,52 C106,48.5 94,48.5 90,52 L89,63 Z", "M100,30 L100,47 M88.5,50 Q100,45.5 111.5,50"),
    ...held(part("crest", "M101,33 C100,22 106,12 120,6 C116,12 115,16 116,20 C120,16 126,15 132,16 C124,20 118,26 114,32 C110,34 106,36 104,40 Z", "M103,34 Q106,18 119,8 M108,32 Q118,22 130,17")),
  ],
};

// ---- Stormwake Huscarls --------------------------------------------------------

/** A round shield of planks, quartered in the faction's colours, with an iron rim and boss. */
const roundShield = (c: P, r: number): Part[] => {
  const planks = [-0.62, -0.22, 0.2, 0.6]
    .map((k) => {
      const x = c[0] + k * r;
      const h = Math.sqrt(r * r - (k * r) ** 2) - 1;
      return line([x, c[1] - h], [x, c[1] + h]);
    })
    .join(" ");
  return held(
    part("armor", disc(c, r), planks),
    part("crest", `M${c[0]},${c[1]} L${c[0]},${c[1] - r} A${r},${r} 0 0 1 ${c[0] + r},${c[1]} Z M${c[0]},${c[1]} L${c[0]},${c[1] + r} A${r},${r} 0 0 1 ${c[0] - r},${c[1]} Z`),
    part("metal", ring(c, r - 3, r)),
    part("metal", disc(c, r * 0.28), `M${c[0] - r * 0.12},${c[1] - r * 0.1} q${r * 0.08},${-r * 0.08} ${r * 0.18},${-r * 0.04}`),
  );
};

/** A conical helm with a riveted brow band and a nose guard, over a head at (x, y). */
const helm = (x: number, y: number): Part[] => [
  part("metal", `M${x - 12.5},${y - 4} C${x - 13},${y - 18} ${x - 6},${y - 26} ${x},${y - 28} C${x + 6},${y - 26} ${x + 13},${y - 18} ${x + 12.5},${y - 4} Z`, `M${x},${y - 28} L${x},${y - 9} M${x - 8},${y - 20} Q${x - 4},${y - 25} ${x},${y - 26}`),
  part("metal", `M${x - 13.5},${y - 9} Q${x},${y - 12} ${x + 13.5},${y - 9} L${x + 13.5},${y - 3.5} Q${x},${y - 6.5} ${x - 13.5},${y - 3.5} Z`, `${disc([x - 8, y - 7], 0.6)} ${disc([x, y - 8.5], 0.6)} ${disc([x + 8, y - 7], 0.6)}`),
  part("metal", `M${x - 1.8},${y - 6} L${x + 1.8},${y - 6} L${x + 2},${y + 5} L${x},${y + 7} L${x - 2},${y + 5} Z`),
];

/** A full beard with a moustache, for a head at (x, y). */
const beard = (x: number, y: number): Part[] => [
  part("hair", `M${x - 10},${y + 2} C${x - 11},${y + 14} ${x - 6},${y + 24} ${x},${y + 28} C${x + 6},${y + 24} ${x + 11},${y + 14} ${x + 10},${y + 2} C${x + 7},${y + 8} ${x - 7},${y + 8} ${x - 10},${y + 2} Z`, `M${x - 5},${y + 10} Q${x - 5},${y + 18} ${x - 2},${y + 24} M${x + 5},${y + 10} Q${x + 5},${y + 18} ${x + 2},${y + 24} M${x},${y + 12} L${x},${y + 25}`),
  part("hair", `M${x - 7},${y + 7.5} Q${x},${y + 3.5} ${x + 7},${y + 7.5} Q${x + 3},${y + 10} ${x},${y + 8.5} Q${x - 3},${y + 10} ${x - 7},${y + 7.5} Z`),
];

/** A mail shirt over the body, with its rings. */
const mailShirt = (shL: P, shR: P, hipL: P, hipR: P): Part => torso(shL, shR, hipL, hipR, "metal", mailRows(shL[1] + 4, hipL[1] - 8, [shL[0] - 1, shR[0] + 1], [hipL[0] + 1, hipR[0] - 1]), 2);

/** A fur collar round the shoulders. */
const furCollar = (x: number, y: number): Part =>
  part("leather", `M${x - 24},${y - 2} Q${x - 18},${y - 10} ${x - 10},${y - 6} Q${x - 2},${y - 12} ${x + 6},${y - 6} Q${x + 14},${y - 10} ${x + 22},${y - 4} Q${x + 28},${y + 4} ${x + 22},${y + 8} Q${x + 12},${y + 4} ${x},${y + 8} Q${x - 12},${y + 4} ${x - 24},${y + 8} Q${x - 30},${y + 4} ${x - 24},${y - 2} Z`, `M${x - 16},${y - 4} l-2,6 M${x - 6},${y - 6} l-1,7 M${x + 4},${y - 6} l1,7 M${x + 14},${y - 5} l2,6`);

/** A tunic skirt below the belt, with folds. */
const tunicSkirt = (l: number, r: number, top: number, bottom: number): Part => {
  const m = (l + r) / 2;
  return part(
    "cape",
    `M${l},${top} L${r},${top} C${r + 2},${top + 12} ${r + 4},${bottom - 10} ${r + 7},${bottom} Q${r - 4},${bottom - 4} ${m + 10},${bottom + 1} Q${m},${bottom - 4} ${m - 10},${bottom + 1} Q${l + 4},${bottom - 4} ${l - 7},${bottom} C${l - 4},${bottom - 10} ${l - 2},${top + 12} ${l},${top} Z`,
    `M${m - 8},${top + 8} Q${m - 10},${bottom - 12} ${m - 10},${bottom - 2} M${m + 8},${top + 8} Q${m + 10},${bottom - 12} ${m + 10},${bottom - 2}`,
  );
};

/** A belt with a buckle across the hips. */
const beltC = (l: number, r: number, y: number, role: "leather" | "sash" = "leather"): Part[] => [
  part(role, `M${l},${y - 6} Q${(l + r) / 2},${y - 3} ${r},${y - 6} L${r + 1},${y + 2.5} Q${(l + r) / 2},${y + 5.5} ${l - 1},${y + 2.5} Z`),
  part("metal", `M${(l + r) / 2 - 4},${y - 4.5} h8 v8.5 h-8 Z`, `M${(l + r) / 2 - 2},${y - 2.5} h4 v4.5 h-4 Z`),
];

/** A bearded axe head on a haft that ends at `top`. */
const axeHead = (d: string, edge: string) => part("blade", d, edge);

/** A Huscarl with shield forward and axe raised. */
const huscarlStriking: Figure = (() => {
  const shL: P = [86, 88];
  const shR: P = [118, 88];
  const hipL: P = [90, 146];
  const hipR: P = [113, 146];
  return {
    top: 33,
    bottom: 244,
    tint: { hair: "#b5651d", cape: "#8a6a3a" },
    parts: [
      ...arm(shR, [139, 85], [144, 60], "metal", { fore: "leather" }),
      ...held(
        part("wood", swell([146, 76], [136, 14], 4.4, 3.8, 0.2), line([141.5, 70], [139, 44])),
        axeHead("M138,16 C130,9 118,8 110,14 C110,22 113,30 119,36 C123,31 129,30 136,32 Z", "M112,16 C113,24 116,30 119,34"),
      ),
      ...leg(hipL, [84, 194], [78, 238], "cloth", "leather", { toe: -1 }),
      ...leg(hipR, [118, 194], [123, 238], "cloth", "leather", { toe: 1 }),
      tunicSkirt(83, 120, 140, 176),
      neck(102, 64, 88),
      mailShirt(shL, shR, hipL, hipR),
      ...beltC(85, 118, 145),
      furCollar(102, 86),
      face([102, 58], 0, 10.5, "fierce"),
      ...beard(102, 58),
      ...helm(102, 58),
      ...arm(shL, [70, 108], [80, 120], "metal", { fore: "leather" }),
      ...roundShield([70, 122], 27),
    ],
  };
})();

/** A Huscarl at rest, axe on his shoulder and shield at his side. */
const huscarlResting: Figure = (() => {
  const shL: P = [84, 88];
  const shR: P = [116, 88];
  const hipL: P = [88, 146];
  const hipR: P = [111, 146];
  return {
    top: 33,
    bottom: 244,
    tint: { hair: "#d9b25a", cape: "#8a6a3a", skin: "#f0d2b4" },
    parts: [
      ...held(
        part("wood", swell([112, 112], [152, 38], 4.4, 3.8, 0.2), line([118, 100], [140, 60])),
        axeHead("M149,41 C158,34 170,36 176,46 C176,52 172,56 168,57 C162,54 156,55 151,57 Z", "M174,46 C173,51 171,54 168,56"),
      ),
      ...leg(hipL, [85, 194], [82, 238], "cloth", "leather", { toe: -1 }),
      ...leg(hipR, [114, 194], [117, 238], "cloth", "leather", { toe: 1 }),
      tunicSkirt(81, 118, 140, 176),
      neck(100, 64, 88),
      mailShirt(shL, shR, hipL, hipR),
      ...beltC(83, 116, 145),
      furCollar(100, 86),
      ...arm(shR, [133, 106], [124, 90], "metal", { fore: "leather" }),
      face([100, 58], 0, 10.5),
      ...beard(100, 58),
      ...helm(100, 58),
      ...arm(shL, [70, 112], [74, 132], "metal", { fore: "leather" }),
      ...roundShield([66, 136], 27),
    ],
  };
})();

// ---- Covenant Crossbowmen -------------------------------------------------------

/** A kettle helm with its wide, curved brim, over a head at (x, y). */
const kettleHelm = (x: number, y: number): Part[] => [
  part("metal", `M${x - 12},${y - 6} C${x - 12},${y - 20} ${x - 6},${y - 26} ${x},${y - 26} C${x + 6},${y - 26} ${x + 12},${y - 20} ${x + 12},${y - 6} Z`, `M${x},${y - 26} L${x},${y - 8} M${x - 7},${y - 20} Q${x - 3},${y - 24} ${x},${y - 24}`),
  part("metal", `M${x - 22},${y - 3} Q${x},${y - 10} ${x + 22},${y - 3} Q${x + 24},${y + 0.5} ${x + 20},${y + 0.5} Q${x},${y - 5} ${x - 20},${y + 0.5} Q${x - 24},${y + 0.5} ${x - 22},${y - 3} Z`),
];

const TABARD = "#b8322f";

/** The red tabard with a sun, worn over mail, centred on x. */
const tabard = (x: number): Part[] => [
  part("cape", `M${x - 11},86 Q${x},90 ${x + 11},86 C${x + 12},120 ${x + 13},150 ${x + 16},172 Q${x + 8},168 ${x},173 Q${x - 8},168 ${x - 16},172 C${x - 13},150 ${x - 12},120 ${x - 11},86 Z`, `M${x - 5},150 Q${x - 6},162 ${x - 7},170 M${x + 5},150 Q${x + 6},162 ${x + 7},170`),
  ...sun([x, 112], 4.6),
];

/** A quiver of bolts at the hip, its top at (x, y). */
const boltQuiver = (x: number, y: number, lean: number): Part[] => [
  part("bone", `M${x + 1},${y + 2} l${lean - 1},-8 l3,1 Z M${x + 5},${y + 2} l${lean},-9 l3,1 Z M${x + 9},${y + 2} l${lean + 1},-7 l3,1 Z`),
  part("leather", `M${x - 1},${y} L${x + 13},${y - 2} C${x + 16},${y + 10} ${x + 19},${y + 22} ${x + 20},${y + 34} L${x + 7},${y + 36} C${x + 6},${y + 24} ${x + 3},${y + 12} ${x - 1},${y} Z`, `M${x + 1},${y + 8} L${x + 15},${y + 6} M${x + 4},${y + 26} L${x + 18},${y + 24}`),
];

/** A Crossbowman taking aim to the left. */
const crossbowmanAiming: Figure = (() => {
  const shL: P = [92, 88];
  const shR: P = [118, 86];
  const hipL: P = [92, 146];
  const hipR: P = [114, 146];
  return {
    top: 37,
    bottom: 244,
    tint: { cape: TABARD },
    parts: [
      ...boltQuiver(113, 140, 2),
      ...leg(hipL, [84, 194], [76, 238], "cloth", "leather", { toe: -1 }),
      ...leg(hipR, [118, 194], [126, 238], "cloth", "leather", { toe: 1 }),
      neck(108, 66, 88),
      mailShirt(shL, shR, hipL, hipR),
      ...tabard(105),
      ...beltC(90, 116, 145),
      ...arm(shR, [129, 105], [106, 87], "metal", { fore: "leather" }),
      ...held(
        part("wood", swell([128, 84], [62, 79], 6.6, 4.6, 0.3), line([118, 82], [74, 79])),
        part("metal", "M62,56 Q49,79 62,102 L65.4,100.5 Q55,79 65.4,57.5 Z", "M63.5,57 L98,81 L63.5,101"),
        part("blade", "M48,78.4 L63,75 L63,81.8 Z"),
      ),
      ...arm(shL, [78, 100], [74, 83], "metal", { fore: "leather" }),
      face([106, 61], -1, 10.5, "fierce"),
      ...kettleHelm(106, 59),
    ],
  };
})();

/** A Crossbowman marching, the crossbow resting on his shoulder. */
const crossbowmanMarching: Figure = (() => {
  const shL: P = [84, 88];
  const shR: P = [116, 88];
  const hipL: P = [88, 146];
  const hipR: P = [112, 146];
  return {
    top: 35,
    bottom: 244,
    tint: { cape: TABARD, skin: "#c99a72" },
    parts: [
      ...held(
        part("wood", swell([114, 120], [151, 44], 6.6, 4.6, 0.3), line([120, 106], [142, 62])),
        part("metal", "M125,37 Q152,34 167,58 L163.6,60 Q150,40 126,40.5 Z", "M126,39 L133,80 L165,59"),
        part("metal", "M150,45 Q156,35 162,40 Q160,46 153,48 Z"),
      ),
      ...boltQuiver(66, 140, -2),
      ...leg(hipL, [85, 194], [80, 238], "cloth", "leather", { toe: -1 }),
      ...leg(hipR, [115, 194], [120, 238], "cloth", "leather", { toe: 1 }),
      neck(100, 65, 88),
      mailShirt(shL, shR, hipL, hipR),
      ...tabard(100),
      ...beltC(85, 115, 145),
      ...arm(shR, [134, 108], [124, 96], "metal", { fore: "leather" }),
      ...arm(shL, [72, 112], [74, 136], "metal", { fore: "leather" }),
      face([100, 59], 0, 10.5),
      ...kettleHelm(100, 57),
    ],
  };
})();

// ---- Solenne ---------------------------------------------------------------------

/** One of Solenne's wings: `side` is -1 for the left wing, 1 for the right. */
const wing = (side: number): Part[] => {
  const x = (v: number) => 100 + side * v;
  return [
    part(
      "bone",
      `M${x(8)},96 C${x(40)},44 ${x(72)},22 ${x(92)},40 C${x(80)},42 ${x(74)},50 ${x(70)},60 C${x(76)},58 ${x(82)},62 ${x(84)},68 C${x(78)},70 ${x(72)},74 ${x(70)},80 C${x(80)},80 ${x(88)},86 ${x(86)},94 C${x(76)},92 ${x(66)},96 ${x(60)},106 C${x(66)},108 ${x(70)},114 ${x(68)},122 C${x(60)},118 ${x(52)},120 ${x(48)},128 C${x(38)},120 ${x(22)},120 ${x(8)},118 Z`,
      `M${x(14)},100 C${x(40)},64 ${x(66)},42 ${x(86)},41 M${x(16)},106 C${x(36)},86 ${x(56)},70 ${x(72)},64 M${x(18)},112 C${x(38)},98 ${x(60)},88 ${x(78)},86 M${x(20)},116 C${x(34)},110 ${x(48)},108 ${x(58)},114 M${x(50)},56 C${x(54)},52 ${x(60)},50 ${x(66)},50 M${x(40)},70 C${x(46)},66 ${x(52)},64 ${x(58)},64`,
    ),
  ];
};

/** Solenne, Herald of Dawn: winged and haloed, aloft with a pennoned spear. */
const solenne: Figure = (() => {
  const shL: P = [86, 88];
  const shR: P = [114, 88];
  const hipL: P = [90, 144];
  const hipR: P = [110, 144];
  return {
    top: 38,
    bottom: 236,
    hover: 8,
    tint: { hair: "#e3c877", cape: "#b8322f", wood: "#c9861a" },
    parts: [
      ...wing(-1),
      ...wing(1),
      part("hair", "M89,50 C84,62 84,80 80,96 C86,99 90,96 94,92 L106,92 C110,96 114,99 120,96 C116,80 116,62 111,50 Z", "M88,64 Q86,80 83,94 M112,64 Q114,80 117,94"),
      ...held(
        part("wood", swell([136, 214], [152, 8], 3.8, 3.4, 0.1)),
        part("blade", "M152.4,-16 C156,-8 158,0 157.2,9.6 L147,8.8 C147,0 149,-8 152.4,-16 Z", "M152.2,-12 L152,7"),
        part("cape", "M150,22 Q164,22 176,30 Q168,34 166,40 Q172,46 178,52 Q162,52 148,48 Z", "M152,30 Q162,30 170,32 M152,42 Q162,44 172,50"),
      ),
      part("skin", swell([94, 196], [92, 226], 7.5, 5, 0.8)),
      part("skin", "M88,224 L96,224 C97,229 96,234 94,237 C91,238 87,236 86,233 Z"),
      part("skin", swell([108, 190], [114, 214], 7.5, 5, 0.8)),
      part("skin", "M110,212 L118,212 C120,216 122,221 120,224 C116,225 112,224 111,221 Z"),
      part("armor", "M84,140 L116,140 C118,160 121,180 124,200 Q117,194 112,197 Q108,200 104,206 Q100,198 96,197 Q91,200 86,206 Q83,200 78,198 C80,180 82,160 84,140 Z", "M94,150 Q92,176 90,196 M106,150 Q108,176 110,196 M100,152 L100,198"),
      neck(100, 66, 88),
      torso(shL, shR, hipL, hipR, "armor", `M100,90 L100,136 M87,104 Q100,114 113,104`),
      ...beltC(88, 112, 143, "sash"),
      pauldron([86, 88], -1, "plate", 0.75),
      pauldron([114, 88], 1, "plate", 0.75),
      ...arm(shR, [132, 108], [140, 128], "plate"),
      ...arm(shL, [70, 106], [60, 86], "plate"),
      ...held(part("glow", disc([56, 74], 7.5), "M52,72 Q54,69 57,69"), part("glow", rays([56, 74], 9.5, 13, 8))),
      face([100, 60], 0, 10.5),
      part("hair", "M88,60 C87,48 94,45 100,45 C106,45 113,48 112,60 C108,53 104,52 100,54 C96,52 92,53 88,60 Z", "M96,49 Q94,52 92,56 M104,49 Q106,52 108,56"),
      ...held(part("glow", "M79,40 Q100,24 121,40 Q100,31 79,40 Z")),
    ],
  };
})();

// ---- Orrin Vael ------------------------------------------------------------------

/** Magister Orrin Vael: white-bearded in a scholar's robe, a book open in one hand and lightning leaping from the other. */
const orrinVael: Figure = (() => {
  const shL: P = [84, 88];
  const shR: P = [116, 88];
  return {
    top: 34,
    bottom: 244,
    tint: { hair: "#ece9e1", cape: "#2f4a7a" },
    parts: [
      part("boot", "M84,236 L98,236 L98,244 L76,244 C76,240 80,237 84,236 Z"),
      part("boot", "M102,236 L116,236 C120,237 124,240 124,244 L102,244 Z"),
      neck(100, 64, 86),
      part("armor", "M81,85 L119,85 C122,130 126,190 132,236 Q120,232 112,238 Q100,232 88,238 Q80,232 68,236 C74,190 78,130 81,85 Z", "M100,150 Q100,200 100,234 M88,150 Q85,200 82,234 M112,150 Q115,200 118,234"),
      part("crest", "M96,100 L104,100 C104.5,150 105.5,200 106,236 L94,236 C94.5,200 95.5,150 96,100 Z", "M95,200 L105,200 M95,210 L105,210"),
      ...beltC(88, 112, 146, "sash"),
      part("armor", swell(shR, [134, 104], 11, 9, 1)),
      part("armor", "M130,96 L144,78 C148,82 152,86 152,90 L140,108 Z", "M134,98 L148,82"),
      part("skin", oval([148, 80], 5, 4.5, [138, 98])),
      ...held(
        part("glow", "M145,80 L157,60 L151,58 L167,36 L161,34 L180,8 L170,38 L176,40 L160,62 L166,64 Z"),
        part("glow", `${disc([134, 60], 2.4)} ${disc([170, 70], 2)} ${disc([182, 30], 1.6)}`),
      ),
      part("armor", swell(shL, [70, 108], 11, 9, 1)),
      part("armor", "M64,104 L76,102 C80,110 84,118 86,124 L72,128 Z", "M70,108 L80,122"),
      part("skin", oval([78, 124], 5, 4.5, [70, 108])),
      ...held(
        part("leather", "M47,110 Q60,104 72,104 Q84,104 95,112 L95,133 Q84,126 72,126 Q60,126 47,131 Z"),
        part("bone", "M50,108 Q61,102 72,103 Q83,102 92,110 L92,128 Q83,121 72,121 Q61,121 50,127 Z", "M72,103 L72,121 M55,112 Q61,109 68,109 M55,117 Q61,114 68,114 M76,109 Q83,109 88,113 M76,114 Q83,114 88,118"),
      ),
      part("cape", "M74,82 Q100,74 126,82 C130,90 132,100 132,112 Q124,104 116,104 Q108,112 100,112 Q92,112 84,104 Q76,104 68,112 C68,100 70,90 74,82 Z", "M84,88 Q86,96 84,104 M116,88 Q114,96 116,104"),
      part("crest", disc([100, 96], 4.5), "M98,94 Q100,92.5 102,94"),
      face([100, 58], 0, 10.5),
      part("hair", "M89,62 C90,74 92,90 96,104 L100,114 L104,104 C108,90 110,74 111,62 C106,68 94,68 89,62 Z", "M95,74 Q96,90 98,104 M105,74 Q104,90 102,104 M100,74 L100,110"),
      part("hair", "M92,66.5 Q100,62 108,66.5 Q104,69.5 100,68 Q96,69.5 92,66.5 Z"),
      part("hair", "M89,56 C86,58 83,64 85,70 C88,66 90,62 90,60 Z M111,56 C114,58 117,64 115,70 C112,66 110,62 110,60 Z"),
      part("cape", "M87,56 C86,40 92,34 100,33 C108,34 114,40 113,56 Q106,50 100,50 Q94,50 87,56 Z", "M91,48 Q100,44 109,48"),
    ],
  };
})();

// ---- Silverlance Knights ------------------------------------------------------------

/** A great helm with a plume, over a head at (x, y). `look` is -1 for a helm turned left, 0 for facing us. */
const greatHelm = (x: number, y: number, look: number): Part[] => {
  const slit = look === 0 ? `M${x - 9},${y - 3} L${x + 9},${y - 3} L${x + 9},${y - 0.5} L${x - 9},${y - 0.5} Z` : `M${x - 13},${y - 3} L${x + 2},${y - 3} L${x + 2},${y - 0.5} L${x - 13},${y - 0.5} Z`;
  const ridge = look === 0 ? `M${x},${y - 18} L${x},${y + 14}` : `M${x - 6},${y - 18} Q${x - 8},${y} ${x - 7},${y + 12}`;
  const holes = look === 0 ? `${disc([x + 4, y + 6], 0.7)} ${disc([x + 7, y + 6], 0.7)} ${disc([x + 4, y + 9], 0.7)} ${disc([x + 7, y + 9], 0.7)}` : `${disc([x - 3, y + 6], 0.7)} ${disc([x - 3, y + 9], 0.7)}`;
  return [
    part("plate", `M${x - 12.5},${y - 12} C${x - 12},${y - 19} ${x + 12},${y - 19} ${x + 12.5},${y - 12} C${x + 13.5},${y - 2} ${x + 14},${y + 6} ${x + 12.5},${y + 11} Q${x},${y + 17} ${x - 12.5},${y + 11} C${x - 14},${y + 6} ${x - 13.5},${y - 2} ${x - 12.5},${y - 12} Z`, `${ridge} ${holes} M${x - 12.5},${y - 9} Q${x},${y - 12} ${x + 12.5},${y - 9}`),
    part("boot", slit),
    ...held(part("crest", `M${x},${y - 17} C${x + 1},${y - 28} ${x + 9},${y - 36} ${x + 20},${y - 36} C${x + 15},${y - 32} ${x + 14},${y - 28} ${x + 15},${y - 25} C${x + 18},${y - 27} ${x + 21},${y - 27} ${x + 24},${y - 26} C${x + 16},${y - 22} ${x + 10},${y - 18} ${x + 7},${y - 14} Z`, `M${x + 2},${y - 18} Q${x + 6},${y - 30} ${x + 18},${y - 34}`)),
  ];
};

/** A lance with a pennon: `butt` and `tip` are the shaft's ends; the pennon flies from `flag`. */
const pennon = (d: string, lines: string): Part => part("cape", d, lines);

/** An armoured knight's legs, with knee guards. */
const plateLegs = (hip: P, knee: P, foot: P, toe: number): Part[] => [...leg(hip, knee, foot, "armor", "plate", { toe, w: 13, boot: "metal" }), kneeGuard(knee, 14)];

/** The plates hung below a knight's belt. */
const tassets = (l: number, r: number, top: number, bottom: number): Part => {
  const m = (l + r) / 2;
  return part("plate", `M${l},${top} L${r},${top} C${r + 3},${top + 10} ${r + 5},${bottom - 8} ${r + 6},${bottom} Q${m},${bottom + 5} ${l - 6},${bottom} C${l - 5},${bottom - 8} ${l - 3},${top + 10} ${l},${top} Z`, `M${l - 2},${top + 10} Q${m},${top + 15} ${r + 2},${top + 10} M${l - 4},${top + 20} Q${m},${top + 25} ${r + 4},${top + 20} M${m},${top + 2} L${m},${bottom + 3}`);
};

/** A Silverlance Knight at attention, lance upright and pennon flying. */
const knightStanding: Figure = (() => {
  const shL: P = [84, 88];
  const shR: P = [116, 88];
  const hipL: P = [88, 146];
  const hipR: P = [112, 146];
  return {
    top: 26,
    bottom: 244,
    tint: { cape: TABARD, wood: "#d8d2c4" },
    parts: [
      ...held(
        part("wood", swell([134, 241], [134, -4], 4.2, 3.6, 0.1), line([134, 230], [134, 40])),
        part("blade", "M134,-30 C137,-22 139,-12 139,-3 L129,-3 C129,-12 131,-22 134,-30 Z", "M134,-26 L134,-5"),
        pennon("M136,5 Q150,4 166,12 Q158,16 156,22 Q162,28 168,32 Q150,32 136,30 Z", "M138,14 Q150,14 160,16 M138,24 Q150,25 162,30"),
      ),
      ...plateLegs(hipL, [86, 194], [84, 238], -1),
      ...plateLegs(hipR, [114, 194], [116, 238], 1),
      tassets(81, 119, 140, 170),
      neck(100, 70, 86, 11, "metal"),
      torso(shL, shR, hipL, hipR, "armor", "M100,86 L100,138 M86,104 Q100,114 114,104 M88,124 Q100,128 112,124"),
      ...beltC(84, 116, 145, "sash"),
      ...arm(shR, [134, 108], [134, 128], "plate", { hand: "metal" }),
      pauldron(shR, 1),
      ...arm(shL, [71, 106], [80, 124], "plate", { hand: "metal" }),
      pauldron(shL, -1),
      ...heaterShield(70, 96, 40, 62),
      ...greatHelm(100, 60, 0),
    ],
  };
})();

/** A Silverlance Knight charging left behind a levelled lance. */
const knightCharging: Figure = (() => {
  const shL: P = [90, 94];
  const shR: P = [116, 92];
  const hipL: P = [94, 150];
  const hipR: P = [114, 150];
  return {
    top: 32,
    bottom: 244,
    tint: { cape: TABARD, wood: "#d8d2c4" },
    parts: [
      ...plateLegs(hipR, [126, 194], [140, 238], 1),
      ...plateLegs(hipL, [78, 192], [66, 238], -1),
      tassets(87, 121, 144, 172),
      neck(103, 76, 92, 11, "metal"),
      torso(shL, shR, hipL, hipR, "armor", "M103,92 Q104,118 104,142 M92,110 Q103,116 116,110"),
      ...beltC(90, 118, 149, "sash"),
      ...arm(shR, [128, 114], [116, 126], "plate", { hand: "metal" }),
      ...held(
        part("wood", swell([156, 132], [18, 112], 4.6, 3, 0.2), line([140, 129], [30, 114])),
        part("blade", "M-8,108 C0,108.5 10,109 19,108 L18.5,116 C10,115 0,113 -8,108 Z", "M-4,109 L16,111"),
        pennon("M40,113 Q40,100 46,90 Q50,96 56,98 Q60,92 64,86 Q66,102 66,117 Z", "M48,112 Q48,102 50,96 M58,114 Q58,104 60,96"),
      ),
      pauldron([118, 92], 1),
      ...heaterShield(84, 98, 40, 62),
      ...greatHelm(104, 66, -1),
    ],
  };
})();

// ---- Sunbound Archers ----------------------------------------------------------------

const SUNBOUND = { cape: TABARD, wood: "#8a5a2b" };

/** A gold band across the brow. */
const sunBand = (x: number, y: number, look: number): Part =>
  part("crest", look < 0 ? `M${x - 11},${y - 8} Q${x - 1},${y - 10} ${x + 10},${y - 6} L${x + 9},${y - 2.5} Q${x - 1},${y - 6} ${x - 11},${y - 4.5} Z` : `M${x - 11.5},${y - 7} Q${x},${y - 10} ${x + 11.5},${y - 7} L${x + 11},${y - 3.5} Q${x},${y - 6.5} ${x - 11},${y - 3.5} Z`, look < 0 ? undefined : `${disc([x, y - 6.5], 1.4)}`);

/** A padded coat, quilted. */
const gambeson = (shL: P, shR: P, hipL: P, hipR: P): Part =>
  torso(shL, shR, hipL, hipR, "armor", `M${shL[0] - 1},${shL[1] + 14} Q${(shL[0] + shR[0]) / 2},${shL[1] + 17} ${shR[0] + 1},${shR[1] + 14} M${shL[0]},${shL[1] + 28} Q${(shL[0] + shR[0]) / 2},${shL[1] + 31} ${shR[0]},${shR[1] + 28} M${hipL[0]},${hipL[1] - 16} Q${(hipL[0] + hipR[0]) / 2},${hipL[1] - 13} ${hipR[0]},${hipR[1] - 16} M${(shL[0] + shR[0]) / 2},${shL[1] + 2} L${(hipL[0] + hipR[0]) / 2},${hipL[1]}`, 3);

/** A Sunbound Archer at full draw, loosing to the left. */
const sunboundLoosing: Figure = (() => {
  const shL: P = [94, 88];
  const shR: P = [118, 86];
  const hipL: P = [93, 146];
  const hipR: P = [115, 146];
  return {
    top: 48,
    bottom: 244,
    tint: { ...SUNBOUND, hair: "#6e4a22" },
    parts: [
      part("cape", "M110,84 C132,92 144,122 147,166 Q140,160 134,163 Q130,158 126,160 C126,128 122,104 110,94 Z", "M120,100 C130,120 134,140 135,158 M128,104 C136,122 140,142 141,160"),
      part("wood", "M116,96 L120,95 L124,112 L120,113 Z M123,94 L127,93 L130,110 L126,111 Z"),
      part("bone", "M115,96 l3,-7 l3,6 Z M122,94 l3,-7 l3,6 Z"),
      part("leather", "M116,112 L128,108 C132,120 136,134 138,146 L126,150 C124,138 120,124 116,112 Z", "M118,120 L130,116 M122,138 L134,134"),
      ...leg(hipR, [120, 194], [128, 238], "cloth", "leather", { toe: 1 }),
      ...leg(hipL, [86, 194], [78, 238], "cloth", "leather", { toe: -1 }),
      neck(106, 66, 88),
      gambeson(shL, shR, hipL, hipR),
      ...beltC(91, 117, 145, "sash"),
      ...arm(shR, [146, 86], [125, 93], "armor", { cuff: "leather" }),
      ...held(
        part("wood", "M64,28 C46,60 38,90 40,110 C42,140 50,166 62,188 L65,186.5 C54,164 46,140 44,110 C43,90 50,60 67,30 Z", "M65.5,29 L125,93 L63.5,187"),
        part("leather", "M41,102 L47,102 L47,118 L41,118 Z"),
        part("wood", swell([125, 92.4], [40, 98.6], 2.2, 2.2, 0)),
        part("blade", "M27,99.6 L41,94.6 L41,102.6 Z"),
        part("bone", "M114,90 L124,88 L122,93 L124,98 L114,96 Z"),
      ),
      ...arm(shL, [76, 96], [58, 99], "armor", { cuff: "leather" }),
      face([104, 61], -1, 10.5, "fierce"),
      part("hair", "M93,58 C94,48 100,45 108,47 C116,50 119,58 117,72 C114,64 110,60 104,58 C100,57 96,57 93,58 Z", "M108,50 Q113,56 115,66"),
      sunBand(104, 61, -1),
    ],
  };
})();

/** A Sunbound Archer waiting, bow low and an arrow on the string. */
const sunboundWaiting: Figure = (() => {
  const shL: P = [84, 88];
  const shR: P = [116, 88];
  const hipL: P = [88, 146];
  const hipR: P = [112, 146];
  return {
    top: 46,
    bottom: 244,
    tint: { ...SUNBOUND, hair: "#d9b25a", skin: "#c99a72" },
    parts: [
      part("cape", "M82,84 Q100,80 118,84 C124,110 128,140 133,172 Q124,166 116,172 Q108,166 100,172 Q92,166 84,172 Q76,166 67,172 C72,140 76,110 82,84 Z", "M74,140 Q72,156 71,168 M126,140 Q128,156 129,168 M100,140 L100,170"),
      ...leg(hipL, [85, 194], [82, 238], "cloth", "leather", { toe: -1 }),
      ...leg(hipR, [115, 194], [118, 238], "cloth", "leather", { toe: 1 }),
      neck(100, 65, 88),
      gambeson(shL, shR, hipL, hipR),
      ...beltC(85, 115, 145, "sash"),
      ...held(part("wood", "M56,96 C48,120 46,146 52,170 C56,182 62,192 68,198 L70.8,196 C64,188 59,178 56,168 C51,146 52,120 59,97 Z", "M57.5,97 L69.5,197")),
      ...arm(shL, [70, 112], [60, 142], "armor", { cuff: "leather" }),
      ...held(part("wood", swell([64, 152], [122, 120], 2.2, 2.2, 0)), part("blade", "M52,158.6 L64,148 L67,155 Z"), part("bone", "M118,118 L126,113 L126,119 L130,122 L121,125 Z")),
      ...arm(shR, [130, 106], [121, 121], "armor", { cuff: "leather" }),
      face([100, 59], 0, 10.5),
      part("hair", "M88,58 C87,47 94,44 100,44 C106,44 113,47 112,58 C109,52 105,51 100,52 C95,51 91,52 88,58 Z M88,56 C86,62 86,68 88,72 L91,64 Z M112,56 C114,62 114,68 112,72 L109,64 Z"),
      sunBand(100, 59, 0),
    ],
  };
})();

// ---- Dawn Acolytes -------------------------------------------------------------------

/** The long robe, gold stole and red mantle of a Dawn Acolyte. */
const acolyteRobe = (): Part[] => [
  part("leather", "M84,236 L98,236 L98,244 L76,244 C76,240 80,237 84,236 Z"),
  part("leather", "M102,236 L116,236 C120,237 124,240 124,244 L102,244 Z"),
  part("armor", "M81,85 L119,85 C121,130 124,190 130,238 Q120,234 112,239 Q100,234 88,239 Q80,234 70,238 C76,190 79,130 81,85 Z", "M100,150 Q100,200 100,236 M88,150 Q86,200 83,236 M112,150 Q114,200 117,236"),
  part("crest", "M86,86 L93,86 C94,120 95,160 96,190 L88,192 C87.5,160 87,120 86,86 Z M107,86 L114,86 C113,120 112.5,160 112,192 L104,190 C105,160 106,120 107,86 Z", "M88,178 L95.5,178 M104.5,178 L112,178"),
  part("cape", "M78,82 Q100,76 122,82 C124,88 126,94 126,100 Q118,96 112,98 Q106,104 100,103 Q94,104 88,98 Q82,96 74,100 C74,94 76,88 78,82 Z", "M88,86 Q90,92 88,98 M112,86 Q110,92 112,98"),
];

/** A Dawn Acolyte's bell sleeve and hand: shoulder, elbow and hand. */
const robeArm = (sh: P, elbow: P, hand: P): Part[] => [part("armor", swell(sh, elbow, 10, 10, 1)), part("armor", swell(elbow, hand, 10, 13, 0.6)), part("skin", oval(hand, 4.8, 4.2, elbow))];

/** A Dawn Acolyte singing from an open book. */
const acolyteSinging: Figure = {
  top: 46,
  bottom: 244,
  tint: { cape: TABARD, hair: "#3a2a20" },
  parts: [
    neck(100, 65, 86),
    ...acolyteRobe(),
    ...robeArm([84, 88], [74, 112], [88, 122]),
    ...robeArm([116, 88], [126, 112], [112, 122]),
    ...held(
      part("leather", "M79,112 Q90,114 100,119 Q110,114 121,112 L121,131 Q110,133 100,137 Q90,133 79,131 Z"),
      part("bone", "M82,111 Q92,112 100,117 Q108,112 118,111 L118,127 Q108,128 100,132 Q92,128 82,127 Z", "M100,117 L100,132 M86,116 Q91,116 96,119 M86,121 Q91,121 96,124 M104,119 Q109,116 114,116 M104,124 Q109,121 114,121"),
    ),
    face([100, 59], 0, 10.5),
    part("boot", oval([100, 67.5], 2, 2.6)),
    part("hair", "M88,58 C87,47 94,44 100,44 C106,44 113,47 112,58 C110,52 105,50 100,50 C95,50 90,52 88,58 Z"),
  ],
};

/** A Dawn Acolyte lifting a sun-topped staff. */
const acolyteBlessing: Figure = {
  top: 16,
  bottom: 244,
  tint: { cape: TABARD, hair: "#b5651d", skin: "#c99a72", wood: "#c9861a" },
  parts: [
    neck(100, 65, 86),
    ...acolyteRobe(),
    ...held(part("wood", swell([136, 240], [132, 40], 4, 3.6, 0.1), line([134.5, 200], [133, 60]))),
    ...held(part("glow", rays([131.6, 26], 11, 18, 12)), part("glow", disc([131.6, 26], 10))),
    ...held(part("crest", disc([131.6, 26], 5), "M129.6,24 Q131.6,22.5 133.6,24")),
    ...robeArm([116, 88], [132, 102], [134, 82]),
    ...robeArm([84, 88], [70, 108], [78, 126]),
    face([100, 59], 0, 10.5),
    part("hair", "M88,58 C87,47 94,44 100,44 C106,44 113,47 112,58 C110,52 105,50 100,50 C95,50 90,52 88,58 Z"),
  ],
};

const darkHaired = (figure: Figure): Figure => ({ ...figure, tint: { ...figure.tint, hair: "#3a2a20" } });

export const DAWNHOLD: Record<string, Drawing> = {
  "dame-rowena": solo(dameRowena),
  solenne: solo(solenne, [8, 192]),
  "orrin-vael": solo(orrinVael, [48, 182]),
  "silverlance-knights": squad([knightStanding, knightCharging, knightCharging]),
  "sunbound-archers": squad([sunboundWaiting, sunboundLoosing, sunboundLoosing]),
  "dawn-acolytes": squad([acolyteBlessing, acolyteSinging, acolyteSinging]),
  "covenant-crossbowmen": squad([crossbowmanMarching, crossbowmanAiming, crossbowmanAiming]),
  "stormwake-huscarls": squad([huscarlResting, huscarlStriking, darkHaired(huscarlResting), darkHaired(huscarlStriking)]),
};
