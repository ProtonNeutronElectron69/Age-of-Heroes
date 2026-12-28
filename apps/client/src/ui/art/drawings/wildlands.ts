import { disc, held, limb, line, oval, part, pts, solo, squad, swell, type P } from "../build";
import type { Drawing, Figure, Part, Role } from "../types";

/**
 * The Wildlands Beasts: wild animals, one or more from every continent. "armor" is an animal's coat,
 * "plate" its paler parts, "cloth" the limbs on its far side, "boot" its nose, hooves and markings,
 * and "bone" its teeth, tusks, horns and claws. Tusks and
 * horns are gear, as weapons are, so they are no part of the hit zone.
 */
type Tint = Partial<Record<Role, string>>;

/** A point on a tube's middle line, with the tube's width there. */
type Ring = readonly [x: number, y: number, width: number];

/** A tapering tube with rounded ends through the points, smoothly curved: tails, trunks, necks, long bodies. */
function tube(...rings: Ring[]): string {
  const at = (i: number) => rings[Math.max(0, Math.min(rings.length - 1, i))]!;
  const path: { x: number; y: number; w: number }[] = [];
  const blend = (a: number, b: number, c: number, d: number, t: number) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  for (let i = 0; i < rings.length - 1; i++) {
    for (let k = 0; k < 6; k++) {
      const [x, y, w] = [0, 1, 2].map((j) => blend(at(i - 1)[j]!, at(i)[j]!, at(i + 1)[j]!, at(i + 2)[j]!, k / 6));
      path.push({ x: x!, y: y!, w: w! });
    }
  }
  const [lx, ly, lw] = at(rings.length);
  path.push({ x: lx, y: ly, w: lw });
  const left: string[] = [];
  const right: string[] = [];
  const show = (x: number, y: number) => `${x.toFixed(1)},${y.toFixed(1)}`;
  path.forEach((p, i) => {
    const a = path[Math.max(0, i - 1)]!;
    const b = path[Math.min(path.length - 1, i + 1)]!;
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const nx = (-(b.y - a.y) / len) * (p.w / 2);
    const ny = ((b.x - a.x) / len) * (p.w / 2);
    left.push(show(p.x + nx, p.y + ny));
    right.push(show(p.x - nx, p.y - ny));
  });
  const [first, last] = [at(0)[2] / 2, lw / 2];
  right.reverse();
  return `M${left.join(" L")} A${last.toFixed(1)},${last.toFixed(1)} 0 0 0 ${right[0]} L${right.slice(1).join(" L")} A${first.toFixed(1)},${first.toFixed(1)} 0 0 0 ${left[0]} Z`;
}

/** Points turned `deg` degrees clockwise about `origin`: for an animal lunging instead of lying flat. */
const tilt = (origin: P, deg: number) => {
  const a = (deg * Math.PI) / 180;
  return (x: number, y: number): P => {
    const [dx, dy] = [x - origin[0], y - origin[1]];
    return [origin[0] + dx * Math.cos(a) - dy * Math.sin(a), origin[1] + dx * Math.sin(a) + dy * Math.cos(a)];
  };
};

/** Claws or teeth: a small sharp point at each place, `w` wide, reaching by (dx, dy). */
const points = (places: readonly P[], w: number, dx: number, dy: number): string => places.map(([x, y]) => pts([x - w / 2, y], [x + dx, y + dy], [x + w / 2, y])).join(" ");

/** A big cat's or bear's paw on the ground, its toes to the left. */
const paw = (x: number, w: number): string => `M${x - w * 0.45},232 L${x + w * 0.45},232 C${x + w * 0.6},238 ${x + w * 0.55},244 ${x + w * 0.5},244 L${x - w * 0.8},244 C${x - w * 0.95},240 ${x - w * 0.8},235 ${x - w * 0.45},232 Z`;

// ---- Hrimgar, the Pale Hunter ----

/** Curved claws, each `w` wide at its root and reaching (dx, dy) from it. */
const claws = (places: readonly P[], w: number, dx: number, dy: number): string =>
  places.map(([x, y]) => `M${x - w / 2},${y} Q${x + dx * 0.3 - w / 2},${y + dy * 0.7} ${x + dx},${y + dy} Q${x + dx * 0.6 + w / 2},${y + dy * 0.4} ${x + w / 2},${y} Z`).join(" ");

/** Hrimgar: a scarred polar bear reared up on his hind legs, roaring, one paw raised and one swinging. */
const hrimgar: Figure = {
  top: 12,
  bottom: 244,
  tint: { armor: "#f0ebdc", cloth: "#cdc7b6", skin: "#b8505a", bone: "#3a3531", glow: "#2a1c14", boot: "#1d1a1b", jewel: "#fffdf2" },
  parts: [
    // Behind the body: the far ear, the stub of a tail and the far leg.
    part("cloth", disc([90, 18], 6)),
    part("armor", oval([172, 204], 8, 6)),
    part("bone", claws([[56, 238], [62, 241], [69, 242]], 6, -9, 3)),
    part("cloth", "M78,188 C92,182 106,196 106,214 L106,244 L62,244 C53,243 52,234 59,231 C67,228 74,227 78,221 C73,211 70,198 78,188 Z", "M64,237 v6 M72,236 v7"),
    // The body, neck and head in one, the jaws open wide in a roar.
    part(
      "armor",
      "M43,30 C53,28 65,28 74,21 C83,14 93,12 102,14 C116,17 127,27 132,42 C139,60 151,74 159,93 C169,117 175,147 173,176 C172,196 167,210 162,220 L160,228 L100,228 C86,216 75,198 71,174 L66,168 L69,160 C66,142 66,128 70,116 L64,113 L73,103 C79,98 84,94 85,88 C76,87 64,85 54,80 C46,76 48,68 56,68 C68,67 80,63 89,57 C77,52 62,51 48,50 C39,49 35,43 37,36 C38,32 40,31 43,30 Z",
      "M100,50 l5,8 M108,46 l5,9 M104,62 l4,8 M150,100 l5,9 M158,124 l4,10 M162,152 l2,10 M80,176 l4,9 M90,186 l4,9 M80,196 l5,8 M96,204 l5,8 M94,172 l3,9",
    ),
    // The mouth's lining, along each jaw and joined at the back, open between.
    part("skin", "M49,50 C62,51 77,52 89,57 C80,63 68,67 57,68 L60,63.5 C68,63 75,61 81,58 C73,55.5 62,54.5 51,54 Z"),
    part("jewel", `${points([[54, 51]], 6, 0, 10)} ${points([[63, 52], [70, 53]], 4.5, 0, 5)} ${points([[61, 67]], 6, 0, -9)} ${points([[70, 65]], 4.5, 0, -5)}`),
    part("boot", "M37,36 C38,30 46,28 51,31 C51,37 47,41 41,41 C38,40 36.5,38.5 37,36 Z"),
    part("glow", oval([76, 34], 3.2, 2.6), "M69,28 L82,32 M86,19 L91,34 M92,18 L96,31"),
    part("armor", disc([106, 19], 7.5)),
    part("cloth", disc([106.5, 20], 3.6)),
    // The far arm, its paw raised with the claws out.
    part("bone", claws([[18, 80], [24, 75], [31, 74], [38, 77]], 6, -4, -15)),
    part("cloth", "M100,106 C86,104 74,112 62,115 C52,115 47,108 45,100 C48,90 47,80 38,75 C29,70 16,73 14,83 C12,93 18,100 22,107 C25,123 38,137 56,138 C74,137 92,132 104,126 Z", "M48,122 l7,4 M60,122 l7,3"),
    part("boot", `${oval([30, 90], 6.5, 5)} ${oval([21, 82.5], 2.4, 2.8)} ${oval([28, 80], 2.4, 2.8)} ${oval([35.5, 81.5], 2.4, 2.8)}`),
    // The near leg, planted.
    part("bone", claws([[92, 238], [98, 241], [106, 242]], 6, -9, 3)),
    part("armor", "M112,184 C122,168 150,166 163,184 C173,200 169,216 163,228 L163,238 C163,242 160,244 156,244 L98,244 C89,243 88,234 95,231 C104,228 112,228 117,222 C111,210 106,197 112,184 Z", "M152,188 l3,9 M144,200 l3,9 M156,206 l1,9 M100,237 v6 M109,236 v7"),
    // The near arm, swinging across.
    part("bone", claws([[42, 156], [48, 161], [55, 163], [62, 162]], 6, -7, 12)),
    part("armor", "M106,106 C120,92 144,98 150,118 C155,138 142,158 122,165 C106,172 80,169 68,163 C56,167 42,162 40,151 C38,140 46,133 57,134 C68,135 82,140 93,137 C98,130 98,116 106,106 Z", "M134,116 l4,9 M124,128 l4,9 M136,136 l0,9 M112,148 l-3,8 M98,150 l-3,8 M47,152 l5,-4 M54,157 l4,-5"),
  ],
};

// ---- Tembara, the Matriarch ----

/** Tembara: an old elephant with long tusks and torn ears, her trunk raised over them to seize. */
const tembara: Figure = {
  top: 40,
  bottom: 244,
  tint: { armor: "#8f8780", plate: "#a89f96", cloth: "#6c6560", bone: "#f1e8cf", skin: "#c39c8c", glow: "#2a2220", boot: "#4a4440" },
  parts: [
    part("armor", tube([190, 104, 6], [197, 130, 5], [195, 156, 4])),
    part("boot", "M191,152 Q190,168 195,176 Q201,166 199,152 Z"),
    // The far legs.
    part("cloth", "M92,160 L122,160 L118,206 L120,244 L92,244 L94,206 Z", "M94,236 h24"),
    part("cloth", "M142,160 L172,160 L166,206 L168,244 L140,244 L144,206 Z", "M142,236 h24"),
    // The body: a high back that slopes to the tail.
    part("armor", "M72,84 C92,56 134,50 164,66 C188,78 198,106 194,140 C190,166 180,184 162,188 C132,194 100,192 80,182 C64,160 62,110 72,84 Z", "M150,88 Q166,96 172,112 M156,132 Q168,140 170,154 M120,180 Q136,184 150,180 M134,74 Q150,76 160,84"),
    // The near legs, with their toenails.
    part("armor", "M70,150 C82,142 104,146 108,160 L104,206 C104,222 108,234 108,244 L72,244 C72,232 74,220 74,206 Z", "M78,196 h24 M80,204 h20"),
    part("armor", "M156,142 C176,136 194,148 194,166 L186,204 C186,222 190,234 190,244 L154,244 C154,232 158,220 156,204 C150,186 148,156 156,142 Z", "M160,200 h24 M160,208 h22"),
    part("bone", `M74,244 a5,6 0 0 1 10,0 Z M85,244 a5,6 0 0 1 10,0 Z M96,244 a5,6 0 0 1 10,0 Z M156,244 a5,6 0 0 1 10,0 Z M167,244 a5,6 0 0 1 10,0 Z M178,244 a5,6 0 0 1 10,0 Z`),
    // The far tusk, the head and trunk in one, and the near tusk.
    ...held(part("bone", tube([46, 120, 9], [32, 131, 8], [16, 133, 6], [2, 124, 2.5]))),
    part(
      "armor",
      "M96,64 C86,44 60,38 47,50 C38,58 34,70 33,80 C31,90 24,91 20,84 C16,76 16,66 18,58 C20,51 25,50 29,47 C32,42 28,37 22,38 C11,41 4,50 1,62 C-2,76 -1,92 6,103 C14,116 28,121 40,121 C46,132 54,137 62,137 C78,138 92,130 98,112 Z",
      "M53,58 Q61,52 71,54 M42,96 Q36,106 38,115 M32,95 Q26,104 27,114 M23,93 Q16,99 15,107 M19,87 Q10,87 3,93 M16,76 Q8,73 0,77 M17,64 Q9,60 2,62 M19,56 Q13,50 7,50",
    ),
    part("skin", "M46,128 Q56,142 68,134 Q62,128 54,124 Z"),
    ...held(part("bone", tube([60, 120, 12], [48, 140, 10], [29, 149, 8], [9, 143, 2.5]))),
    part("glow", oval([50, 86], 3.4, 3)),
    // The great ear, torn at its edge.
    part("plate", "M78,62 C98,46 124,58 128,82 L121,88 L130,96 C130,118 120,142 102,156 L96,146 L90,152 C76,136 70,104 72,82 C72,74 74,66 78,62 Z", "M88,74 Q108,78 116,96 M86,92 Q102,100 106,120 M84,110 Q94,120 96,134"),
  ],
};

// ---- Quillara, Shadow of the Canopy ----

/** One spread wing: a leading edge from the shoulder and long feathers, barred across. `side` is -1 left, 1 right. */
const wing = (side: 1 | -1, role: Role): Part[] => {
  const x = (v: number) => 100 + side * v;
  const tips: P[] = [[96, 22], [98, 44], [94, 66], [86, 86], [74, 104], [60, 116], [46, 122]];
  const roots: P[] = [[74, 26], [66, 38], [58, 50], [48, 62], [38, 74], [28, 86], [18, 96]];
  const feathers = tips.map((t, i) => part(role, swell([x(roots[i]![0]), roots[i]![1]], [x(t[0]), t[1]], 15, 9, 1.2), line([x(roots[i]![0] + (t[0] - roots[i]![0]) * 0.55 - 3), roots[i]![1] + (t[1] - roots[i]![1]) * 0.55 - 5], [x(roots[i]![0] + (t[0] - roots[i]![0]) * 0.55 + 2), roots[i]![1] + (t[1] - roots[i]![1]) * 0.55 + 6])));
  return [
    ...feathers.reverse(),
    part("armor", `M${x(6)},112 C${x(10)},84 ${x(28)},52 ${x(56)},24 C${x(68)},12 ${x(84)},8 ${x(92)},14 C${x(90)},26 ${x(80)},34 ${x(72)},42 C${x(58)},64 ${x(40)},88 ${x(16)},116 Z`, `M${x(24)},86 q${side * 7},2 ${side * 10},8 M${x(38)},64 q${side * 7},2 ${side * 10},8 M${x(54)},44 q${side * 7},2 ${side * 10},8`),
  ];
};

/** Quillara: a harpy eagle stooping on wide wings, her crest up and her great talons thrown forward. */
const quillara: Figure = {
  top: 58,
  bottom: 206,
  hover: 38,
  tint: { armor: "#3f454e", plate: "#f1efe8", cloth: "#5b626d", helmet: "#a9aeb4", boot: "#23262b", bone: "#1c1a1c", skin: "#e3b23c", glow: "#f0a020" },
  parts: [
    ...wing(1, "cloth"),
    ...wing(-1, "cloth"),
    // The fanned tail, barred.
    part("cloth", "M88,158 L74,206 L88,202 L92,210 L100,204 L108,210 L112,202 L126,206 L112,158 Z", "M83,180 Q100,186 117,180 M79,193 Q100,199 121,193"),
    part("plate", "M80,104 C76,130 82,158 100,168 C118,158 124,130 120,104 C112,92 88,92 80,104 Z", "M92,126 l3,5 M105,126 l-3,5 M98,138 l2,5 M90,142 l3,5 M108,142 l-3,5"),
    // Feathered legs and the talons, thrown forward.
    part("plate", swell([90, 146], [78, 172], 20, 12), "M84,154 l5,3 M81,162 l5,3"),
    part("plate", swell([110, 146], [120, 174], 20, 12), "M116,154 l-5,3 M119,163 l-5,3"),
    part("skin", `${limb([77, 172], [73, 186], 8, 7)} ${limb([121, 174], [125, 188], 8, 7)}`),
    part("skin", `${limb([73, 186], [58, 190], 7, 5)} ${limb([73, 187], [66, 200], 7, 5)} ${limb([74, 187], [82, 199], 7, 5)} ${limb([125, 188], [112, 194], 7, 5)} ${limb([125, 188], [122, 202], 7, 5)} ${limb([125, 188], [140, 194], 7, 5)}`),
    part("bone", `${pts([60, 187], [48, 198], [60, 193])} ${pts([63, 199], [60, 212], [69, 201])} ${pts([79, 200], [84, 212], [85, 198])} ${pts([113, 191], [103, 203], [115, 197])} ${pts([119, 202], [118, 214], [125, 202])} ${pts([139, 191], [149, 204], [138, 197])}`),
    // The black collar, the grey head and the double crest.
    part("boot", "M79,108 C80,92 90,86 100,86 C110,86 120,92 121,108 C112,118 88,118 79,108 Z"),
    part("helmet", `${pts([88, 74], [72, 52], [95, 62])} ${pts([94, 66], [88, 40], [103, 60])} ${pts([104, 62], [112, 40], [112, 66])} ${pts([110, 68], [128, 54], [115, 78])}`),
    part("helmet", "M84,80 C84,64 92,58 101,58 C112,58 118,68 117,80 C116,94 108,102 99,102 C90,100 84,92 84,80 Z", "M108,74 Q114,82 110,92"),
    part("bone", "M92,78 C86,76 77,78 74,84 C71,90 73,98 78,101 C79,95 84,92 92,92 Z", "M78,87 h8"),
    part("glow", oval([97, 76], 3.6, 3.4)),
    part("bone", disc([96.4, 76], 1.5)),
    part("bone", pts([88, 70], [102, 70], [101, 73], [89, 73.5])),
  ],
};

// ---- Silentstripe Tigers ----

/** Tapering black stripes hanging from the back at each place: x, y at the top, length and lean. */
const stripes = (...at: [x: number, y: number, length: number, lean: number][]): Part =>
  part("boot", at.map(([x, y, l, k]) => `M${x - 3},${y} C${x - 2 + k * 0.6},${y + l * 0.4} ${x + k * 0.5},${y + l * 0.7} ${x + k},${y + l} C${x + 3 + k * 0.8},${y + l * 0.6} ${x + 5 + k * 0.5},${y + l * 0.3} ${x + 3.5},${y} Z`).join(" "));

/** A Silentstripe Tiger stalking to the left. `low` drops its head, `lift` raises its tail. */
const tiger = (low: number, lift: number, tint?: Tint): Figure => {
  const y = (v: number) => v + low;
  return {
    top: 126 + Math.min(0, low),
    bottom: 244,
    tint: { armor: "#dd8432", plate: "#f8efdc", cloth: "#ae6122", boot: "#231a18", bone: "#fffaf0", glow: "#c9d84e", skin: "#c87a72", ...tint },
    parts: [
      part("armor", tube([166, 166, 11], [182, 172 - lift * 0.4, 10], [194, 160 - lift, 9], [190, 140 - lift, 8], [180, 132 - lift, 7])),
      part("boot", `${tube([190, 141 - lift, 8.5], [187, 136 - lift, 8], [180, 132 - lift, 7.5])} ${tube([194, 163 - lift, 9.6], [194.5, 159 - lift, 9.6])} ${tube([184, 171 - lift * 0.5, 10.4], [187, 169 - lift * 0.6, 10.4])}`),
      // The far legs.
      part("cloth", tube([152, 184, 20], [144, 206, 13], [150, 222, 10], [146, 236, 10])),
      part("cloth", paw(144, 14)),
      part("cloth", tube([86, 182, 20], [100, 206, 14], [98, 222, 11], [94, 236, 10])),
      part("cloth", paw(92, 14)),
      // The body, long and low, with its pale belly.
      part("armor", "M58,158 C74,140 96,144 116,150 C138,152 154,142 170,152 C182,162 182,184 170,194 C146,200 116,202 92,202 C70,200 58,184 58,158 Z"),
      part("plate", "M74,190 C92,198 128,196 158,192 C150,204 104,210 84,204 C78,200 74,196 74,190 Z"),
      stripes([92, 146, 30, -5], [104, 149, 26, 4], [116, 150, 34, -4], [128, 151, 26, 4], [139, 149, 32, -3]),
      // The near hind leg and foreleg.
      part("armor", "M148,156 C168,146 184,164 180,184 C176,198 166,206 170,220 L168,238 L154,238 C156,226 152,216 154,208 C142,198 136,170 148,156 Z"),
      part("boot", `${pts([177, 170], [156, 172], [178, 176])} ${pts([179, 182], [160, 184], [177, 188])} ${pts([170, 200], [156, 200], [168, 206])}`),
      part("plate", paw(160, 16), "M148,239 v5 M154,239 v5"),
      part("armor", "M64,166 C80,162 90,176 86,194 C82,210 78,220 76,238 L62,238 C62,222 60,208 60,194 C54,182 54,170 64,166 Z"),
      part("boot", `${pts([87, 186], [70, 188], [86, 192])} ${pts([82, 202], [66, 203], [81, 208])}`),
      part("plate", paw(68, 16), "M56,239 v5 M62,239 v5"),
      // The head: round, white-cheeked and striped.
      part("cloth", disc([36, y(133)], 6)),
      part("armor", "M68," + y(146) + " C60," + y(128) + " 38," + y(126) + " 24," + y(138) + " C12," + y(146) + " 6," + y(156) + " 7," + y(164) + " C14," + y(178) + " 34," + y(186) + " 52," + y(184) + " C66," + y(180) + " 74," + y(164) + " 68," + y(146) + " Z"),
      part("armor", disc([58, y(135)], 7.5)),
      part("boot", disc([58.5, y(135.5)], 3.6)),
      part("plate", `M8,${y(158)} C16,${y(152)} 28,${y(156)} 32,${y(164)} C42,${y(162)} 54,${y(166)} 54,${y(174)} C44,${y(190)} 20,${y(184)} 10,${y(172)} Z`, `M8,${y(168)} Q20,${y(174)} 32,${y(168)}`),
      part("skin", pts([4, y(158)], [14, y(155)], [11, y(163)], [6, y(164)])),
      part("bone", `${pts([13, y(171)], [15, y(179)], [18, y(172)])} ${pts([24, y(171)], [26, y(178)], [29, y(170)])}`),
      part("glow", pts([22, y(153)], [33, y(150)], [34, y(154)], [26, y(157)])),
      part("boot", pts([19, y(149)], [36, y(146)], [37, y(150)], [22, y(153)])),
      part("boot", `${disc([28, y(153.8)], 1.7)} ${pts([34, y(134)], [40, y(145)], [38, y(133)])} ${pts([44, y(131)], [46, y(143)], [48, y(132)])} ${pts([66, y(152)], [48, y(153)], [66, y(157)])} ${pts([68, y(163)], [54, y(162)], [66, y(168)])}`),
    ],
  };
};

// ---- Saltjaw Crocodiles ----

/** A Saltjaw Crocodile with its jaws agape. `deg` tips it up about its hind feet, for one lunging. */
const crocodile = (deg: number, tint?: Tint): Figure => {
  const t = tilt([140, 232], deg);
  const r = (x: number, y: number, w: number): Ring => [...t(x, y), w];
  const p = (...at: P[]) => pts(...at.map(([x, y]) => t(x, y)));
  const legs = deg === 0;
  // Its tail stays on the ground, however far the rest of it rises.
  const tail: Ring[] = [[156, 228, 24], [178, 232, 15], [196, 238, 5]];
  const scutes: P[] = [[70, 196], [81, 193], [92, 191], [103, 190.5], [114, 191.5], [125, 194], [136, 199]];
  return {
    top: 178,
    bottom: 244,
    tint: { armor: "#66713f", plate: "#d9d3a0", cloth: "#49522c", boot: "#39401f", bone: "#f6f1dc", glow: "#e8c832", skin: "#cf8f80", ...tint },
    parts: [
      part("cloth", legs ? tube([84, 222, 16], [74, 232, 12], [66, 239, 9]) : tube([...t(84, 222), 16], [...t(70, 236), 12], [...t(56, 240), 9])),
      part("cloth", tube([134, 222, 16], [122, 234, 12], [112, 239, 9])),
      // The back's ridge of scutes, then the body and tail in one.
      part("boot", `${scutes.map(([x, y]) => p([x - 6, y + 8], [x + 2, y - 7], [x + 7, y + 8])).join(" ")} ${[[156, 218], [167, 222], [178, 225], [187, 230]].map(([x, y]) => pts([x! - 5, y! + 5], [x! + 2, y! - 6], [x! + 6, y! + 5])).join(" ")}`),
      part("armor", tube(r(56, 214, 24), r(76, 213, 34), r(100, 212, 41), r(126, 215, 37), ...tail), line(t(74, 204), t(78, 212)) + line(t(88, 200), t(92, 210)) + line(t(102, 199), t(106, 209)) + line(t(116, 201), t(120, 211)) + line([160, 224], [163, 231]) + line([174, 228], [177, 234])),
      part("plate", `M${t(58, 222)} Q${t(90, 238)} ${t(128, 230)} Q${t(100, 226)} ${t(58, 222)} Z`),
      // The lower jaw, the mouth and the upper jaw, lifted, both edged with teeth.
      part("plate", `M${t(66, 220)} C${t(50, 222)} ${t(26, 228)} ${t(8, 234)} C${t(2, 238)} ${t(6, 243)} ${t(14, 242)} C${t(34, 240)} ${t(56, 238)} ${t(70, 230)} Z`),
      // Its lining runs along each jaw and joins at the back; between the two the mouth stands open.
      part("skin", `M${t(5, 202)} C${t(22, 205)} ${t(44, 211)} ${t(64, 214)} L${t(67, 221)} C${t(50, 222)} ${t(26, 228)} ${t(10, 234)} L${t(12, 229.5)} C${t(26, 224.5)} ${t(38, 220.5)} ${t(47, 217.5)} C${t(36, 213.5)} ${t(22, 209.5)} ${t(6, 207)} Z`),
      part("bone", [14, 22, 30].map((x) => p([x, 232 - (x - 14) * 0.2], [x + 2.5, 223 - (x - 14) * 0.2], [x + 6, 231 - (x - 14) * 0.2])).join(" ")),
      part("bone", [8, 17, 26, 34].map((x) => p([x, 201 + (x - 8) * 0.18], [x + 2.5, 211 + (x - 8) * 0.18], [x + 6, 202 + (x - 8) * 0.18])).join(" ")),
      part("armor", `M${t(72, 200)} C${t(64, 192)} ${t(54, 188)} ${t(46, 194)} C${t(34, 194)} ${t(18, 190)} ${t(8, 190)} C${t(0, 191)} ${t(-1, 200)} ${t(5, 203)} C${t(22, 206)} ${t(44, 212)} ${t(62, 216)} Z`, `${line(t(20, 195), t(32, 199))} ${line(t(36, 199), t(44, 203))}`),
      part("boot", oval(t(7, 192), 3, 2)),
      part("glow", oval(t(53, 194), 3.6, 3)),
      part("boot", oval(t(53, 194), 1, 2.8)),
      // The near legs, splayed.
      part("armor", legs ? tube([90, 220, 19], [94, 234, 14], [86, 239, 9]) : tube([...t(90, 220), 19], [...t(80, 238), 14], [...t(64, 246), 10])),
      part("bone", legs ? points([[80, 240], [86, 241]], 4, -5, 3) : points([t(62, 246), t(66, 250)], 5, -8, 2)),
      part("armor", tube([142, 220, 22], [150, 233, 16], [140, 239, 9])),
      part("bone", points([[133, 240], [139, 241]], 4, -5, 3)),
    ],
  };
};

// ---- Thornwood Boars ----

/** A Thornwood Boar, bristles up and tusks forward. `low` drops its head to charge. */
const boar = (low: number, tint?: Tint): Figure => {
  const y = (v: number) => v + low;
  return {
    top: 118,
    bottom: 244,
    tint: { armor: "#6b5240", plate: "#8d7158", cloth: "#463428", hair: "#2b201b", bone: "#f6efd8", skin: "#c08d80", glow: "#e2622e", boot: "#221a17", ...tint },
    parts: [
      part("armor", tube([164, 168, 5], [176, 170, 4], [180, 182, 3.4])),
      part("hair", pts([176, 180], [184, 180], [186, 194], [179, 190])),
      part("cloth", tube([92, 196, 18], [98, 216, 12], [96, 236, 9])),
      part("cloth", tube([140, 194, 18], [134, 214, 12], [138, 236, 9])),
      part("boot", "M90,234 h12 l1,10 h-16 Z M132,234 h12 l1,10 h-16 Z"),
      // The mane of bristles along its back.
      part("hair", pts([54, 150], [52, 128], [64, 138], [66, 118], [78, 132], [84, 114], [94, 130], [103, 116], [110, 134], [121, 124], [126, 142], [140, 136], [142, 152], [160, 156], [100, 170])),
      part("armor", "M52,152 C66,130 96,126 118,136 C142,140 164,148 168,170 C170,192 156,206 138,208 C112,214 86,214 68,206 C48,196 44,172 52,152 Z", "M96,146 l-4,10 M110,150 l-4,10 M124,156 l-4,10 M138,160 l-4,10 M104,170 l-4,10 M120,174 l-4,10 M136,178 l-4,10"),
      part("armor", "M136,168 C154,162 168,176 164,194 C160,206 154,214 156,234 L144,234 C144,220 140,212 138,206 C130,194 128,178 136,168 Z"),
      part("armor", "M72,178 C88,174 96,188 92,202 C88,214 86,222 86,234 L74,234 C74,222 72,214 70,206 C62,196 64,182 72,178 Z"),
      part("boot", "M72,233 h15 l1,11 h-18 Z M142,233 h15 l1,11 h-18 Z", "M79,236 v8 M149,236 v8"),
      // The long wedge of a head: ear, snout and tusks.
      part("cloth", pts([54, y(142)], [50, y(118)], [68, y(138)])),
      part("armor", `M84,${y(146)} C70,${y(134)} 50,${y(140)} 40,${y(156)} L18,${y(178)} C12,${y(184)} 14,${y(194)} 22,${y(196)} C38,${y(200)} 60,${y(206)} 76,${y(198)} C90,${y(184)} 94,${y(160)} 84,${y(146)} Z`, `M30,${y(174)} Q36,${y(178)} 38,${y(184)}`),
      part("plate", `M36,${y(198)} C48,${y(188)} 64,${y(186)} 78,${y(192)} C70,${y(206)} 50,${y(208)} 36,${y(198)} Z`),
      part("skin", oval([17, y(186)], 6.5, 9.5)),
      part("boot", `${oval([15.5, y(182.5)], 1.8, 2.2)} ${oval([15.5, y(189.5)], 1.8, 2.2)}`),
      ...held(part("bone", tube([40, y(196), 7], [28, y(192), 6], [24, y(180), 4.6], [30, y(168), 1.4]))),
      part("glow", oval([49, y(166)], 3, 2.6)),
      part("boot", `M41,${y(160)} L56,${y(160)} L55,${y(163)} L42,${y(163.5)} Z`),
      part("armor", pts([66, y(146)], [72, y(118)], [84, y(148)]), `M72,${y(142)} L73,${y(128)}`),
    ],
  };
};

// ---- Thunderplain Bison ----

/** A Thunderplain Bison, head down in a charge. `low` drops its head, `stride` spreads its legs. */
const bison = (low: number, stride: number, tint?: Tint): Figure => {
  const y = (v: number) => v + low;
  return {
    top: 62,
    bottom: 244,
    tint: { armor: "#8a5a34", plate: "#a9764a", cloth: "#4d3322", hair: "#3f2a1e", bone: "#e9dfc4", skin: "#2c211d", glow: "#e0a04a", boot: "#1f1815", ...tint },
    parts: [
      part("armor", tube([186, 130, 6], [195, 146, 5], [194, 170, 4])),
      part("hair", "M190,166 Q188,184 195,192 Q200,180 198,166 Z"),
      // The far legs.
      part("cloth", tube([150, 178, 24], [150 - stride, 206, 15], [148 - stride, 232, 11])),
      part("cloth", tube([84, 180, 24], [76 + stride * 1.4, 208, 14], [82 + stride * 1.6, 232, 11])),
      part("boot", `M${141 - stride},230 h15 l2,14 h-19 Z M${75 + stride * 1.6},230 h15 l2,14 h-19 Z`),
      // The body: a smooth rump behind the great hump.
      part("armor", "M96,86 C124,80 150,96 174,108 C194,120 196,150 186,172 C176,188 150,194 122,196 L80,190 Z", "M150,122 Q158,140 152,160 M172,126 Q178,142 172,158"),
      part("armor", "M150,140 C174,134 192,152 188,176 C184,194 176,204 178,232 L162,232 C164,214 158,204 154,196 C142,182 140,152 150,140 Z"),
      part("boot", "M160,230 h20 l2,14 h-24 Z", "M170,234 v10"),
      part("hair", tube([88, 178, 28], [88 - stride * 0.4, 200, 20], [84 - stride * 0.5, 212, 15])),
      part("cloth", tube([85 - stride * 0.5, 206, 13], [82 - stride * 0.6, 232, 12])),
      part("boot", `M${72 - stride * 0.6},230 h20 l2,14 h-24 Z`, `M${82 - stride * 0.6},234 v10`),
      // The shaggy cape over the hump and shoulders.
      part("hair", "M42,130 C42,96 68,62 98,64 C122,66 138,88 142,116 C144,140 136,156 142,170 L130,166 L128,184 L116,174 L112,196 L98,182 L90,200 L78,186 L66,194 L58,176 C48,166 42,150 42,130 Z", "M84,84 q-6,10 -4,20 M104,82 q-4,12 0,22 M122,98 q-4,12 0,22 M92,120 q-6,12 -2,24 M112,130 q-4,12 0,24 M76,112 q-6,10 -4,20"),
      // The head, low and broad, with its woolly crown, horns and beard.
      ...held(part("bone", tube([64, y(118), 12], [74, y(108), 10], [74, y(94), 6], [68, y(84), 1.6]))),
      part("hair", `M20,${y(180)} L26,${y(204)} L34,${y(192)} L40,${y(210)} L48,${y(192)} L58,${y(202)} L62,${y(172)} Z`),
      part("cloth", `M70,${y(116)} C54,${y(100)} 28,${y(106)} 22,${y(126)} C16,${y(144)} 8,${y(160)} 9,${y(172)} C12,${y(186)} 30,${y(190)} 42,${y(186)} C62,${y(180)} 78,${y(150)} 70,${y(116)} Z`),
      part("hair", `M26,${y(134)} L22,${y(120)} L30,${y(122)} L28,${y(106)} L38,${y(112)} L42,${y(98)} L50,${y(108)} L60,${y(100)} L64,${y(112)} L76,${y(116)} L74,${y(136)} L62,${y(132)} L56,${y(144)} L46,${y(134)} L38,${y(144)} L34,${y(132)} Z`),
      part("skin", `M8,${y(168)} C10,${y(158)} 24,${y(158)} 30,${y(168)} C30,${y(182)} 18,${y(188)} 11,${y(182)} Z`, `M14,${y(168)} q3,3 1,6 M9,${y(179)} Q18,${y(182)} 28,${y(178)}`),
      part("glow", oval([36, y(148)], 3, 2.6)),
      ...held(part("bone", tube([44, y(124), 13], [30, y(122), 11], [20, y(110), 7], [22, y(94), 1.8]))),
    ],
  };
};

// ---- Emperor Penguins ----

/** An Emperor Penguin, standing tall. `look` is the way its beak points (-1 left, 1 right); `out` spreads its flippers. */
const penguin = (look: 1 | -1, out: number, tint?: Tint): Figure => {
  const x = (v: number) => 100 + look * v;
  return {
    top: 40,
    bottom: 244,
    tint: { armor: "#2a3140", plate: "#f6f4ec", cloth: "#3b4456", crest: "#f3b63a", sash: "#fbe39a", skin: "#e8893a", boot: "#1b1a1e", glow: "#f6f4ec", ...tint },
    parts: [
      part("armor", pts([x(-20), 214], [x(-42), 242], [x(-14), 238])),
      part("boot", `${pts([76, 236], [96, 234], [97, 244], [66, 244])} ${pts([104, 234], [124, 236], [134, 244], [103, 244])}`, "M76,239 v5 M84,238 v6 M116,238 v6 M124,239 v5"),
      // The far flipper, the dark back and the white front.
      part("cloth", swell([x(30), 112], [x(48 + out), 182 - out * 0.8], 20, 9, 2)),
      part("armor", "M100,74 C126,82 144,118 146,164 C146,208 132,238 100,240 C68,238 54,208 54,164 C56,118 74,82 100,74 Z"),
      part("plate", `M${x(6)},92 C${x(28)},96 ${x(38)},128 ${x(38)},166 C${x(38)},206 ${x(26)},234 ${x(4)},236 C${x(-20)},232 ${x(-28)},202 ${x(-28)},166 C${x(-28)},128 ${x(-16)},96 ${x(6)},92 Z`),
      part("sash", `M${x(-14)},108 C${x(-6)},92 ${x(20)},92 ${x(28)},108 C${x(22)},124 ${x(-8)},126 ${x(-14)},108 Z`),
      // The black head, with its golden patch: a teardrop behind the eye that curves down the neck, inside the head's outline.
      part("armor", `M${x(-22)},100 C${x(-28)},62 ${x(-16)},40 ${x(4)},40 C${x(24)},41 ${x(30)},58 ${x(26)},74 C${x(26)},86 ${x(22)},94 ${x(12)},98 C${x(0)},102 ${x(-14)},108 ${x(-22)},100 Z`),
      part("crest", `M${x(-2)},69 C${x(-11)},69 ${x(-16)},78 ${x(-14)},87 C${x(-12)},95 ${x(-4)},99 ${x(8)},97 C${x(0)},92 ${x(-1)},86 ${x(1)},79 C${x(3)},73 ${x(2)},69 ${x(-2)},69 Z`),
      part("boot", `M${x(22)},58 C${x(34)},58 ${x(46)},64 ${x(54)},74 C${x(44)},72 ${x(34)},74 ${x(25)},76 Z`),
      part("skin", `M${x(26)},72 C${x(34)},70 ${x(44)},71 ${x(52)},74 C${x(44)},76 ${x(34)},80 ${x(25)},79 Z`),
      part("glow", disc([x(14), 62], 3)),
      part("boot", disc([x(14.6), 62], 1.7)),
      // The near flipper.
      part("cloth", swell([x(-34), 112], [x(-50 - out), 186 - out * 0.8], 24, 10, 2.4), line([x(-37), 126], [x(-46 - out * 0.7), 172 - out * 0.6])),
    ],
  };
};

export const WILDLANDS: Record<string, Drawing> = {
  hrimgar: solo(hrimgar, [8, 184]),
  tembara: solo(tembara, [-6, 202]),
  quillara: solo(quillara, [0, 200]),
  "silentstripe-tigers": squad([tiger(-14, 14, { armor: "#e6964a" }), tiger(4, 0)], { tall: [[122, 140, 0.76], [120, 246, 0.8]] }),
  "saltjaw-crocodiles": squad([crocodile(34, { armor: "#7a7f4a" }), crocodile(0)], { tall: [[122, 168, 0.76], [120, 246, 0.8]] }),
  "thornwood-boars": squad([boar(-6, { armor: "#7d5f48" }), boar(8), boar(0, { armor: "#5f4637" })], { tall: [[104, 128, 0.66], [138, 190, 0.7], [104, 246, 0.78]] }),
  "thunderplain-bison": squad([bison(-8, 4, { armor: "#9a683e" }), bison(6, 12)], { tall: [[124, 136, 0.66], [122, 246, 0.8]] }),
  "emperor-penguins": squad([penguin(-1, 0), penguin(1, 4), penguin(-1, 14), penguin(-1, 2)], { tall: [[120, 122, 0.52], [82, 166, 0.58], [156, 184, 0.6], [108, 246, 0.68]] }),
};
