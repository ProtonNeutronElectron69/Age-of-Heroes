import type { Drawing, Figure, Part, Placed, Role } from "./types";

/** Helpers for drawing figures from points instead of hand-written paths. */

export type P = readonly [number, number];

const n = (v: number) => Math.round(v * 10) / 10;
const at = (p: P) => `${n(p[0])},${n(p[1])}`;

/**
 * A closed polygon with its blunt corners rounded off, so shapes do not read as cut from card;
 * sharp corners (points, blade tips, teeth, spikes) stay sharp.
 */
export function pts(...points: P[]): string {
  const count = points.length;
  if (count < 3) return `M${points.map(at).join(" L")} Z`;
  const corners = points.map((p, i) => {
    const a = points[(i + count - 1) % count]!;
    const b = points[(i + 1) % count]!;
    const ux = a[0] - p[0];
    const uy = a[1] - p[1];
    const vx = b[0] - p[0];
    const vy = b[1] - p[1];
    const lu = Math.hypot(ux, uy) || 1;
    const lv = Math.hypot(vx, vy) || 1;
    const angle = Math.acos(Math.max(-1, Math.min(1, (ux * vx + uy * vy) / (lu * lv))));
    if (angle < 1.05 || angle > 3.05) return { p, start: p, end: p };
    const r = Math.min(3, lu * 0.35, lv * 0.35);
    return { p, start: [p[0] + (ux / lu) * r, p[1] + (uy / lu) * r] as P, end: [p[0] + (vx / lv) * r, p[1] + (vy / lv) * r] as P };
  });
  const first = corners[0]!;
  let d = `M${at(first.end)}`;
  for (let i = 1; i <= count; i++) {
    const c = corners[i % count]!;
    d += c.start === c.p ? ` L${at(c.p)}` : ` L${at(c.start)} Q${at(c.p)} ${at(c.end)}`;
  }
  return `${d} Z`;
}

/** An open line through the points, for detail lines. */
export const line = (...points: P[]) => `M${points.map(at).join(" L")}`;

/** A circle. */
export const disc = (c: P, r: number) => `M${n(c[0] - r)},${n(c[1])} a${r},${r} 0 1 0 ${2 * r},0 a${r},${r} 0 1 0 ${-2 * r},0 Z`;

/** The point a share `t` of the way from `a` to `b`. */
export const along = (a: P, b: P, t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/**
 * Draws in a turned frame: maps a point given pointing right from `origin` (+x forward, +y down)
 * to the board, turned `deg` degrees clockwise about `origin`.
 */
export const turned = (origin: P, deg: number) => {
  const a = (deg * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return (x: number, y: number): P => [origin[0] + x * c - y * s, origin[1] + x * s + y * c];
};

export const part = (role: Role, d: string, lines?: string): Part => (lines ? { role, d, lines } : { role, d });

/** Marks parts as gear, as the figure's model does: what it holds, and the few small pieces the model counts as gear. */
export const held = (...parts: (Part | readonly Part[])[]): Part[] => parts.flat().map((p) => ({ ...p, gear: true }));

/** Joints for a soldier kneeling side-on and aiming a long gun to the left. */
export const KNEELING_AIM = {
  head: [102, 98],
  shL: [90, 122],
  shR: [114, 120],
  hipL: [98, 176],
  hipR: [116, 176],
  kneeL: [76, 192],
  footL: [78, 238],
  kneeR: [128, 234],
  footR: [152, 239],
  elbowL: [76, 134],
  handL: [62, 116],
  elbowR: [126, 140],
  handR: [102, 120],
  stock: [124, 118],
  grip: [68, 114],
  breech: [94, 113.5],
  muzzle: [26, 109.5],
} as const satisfies Record<string, P>;

/** Joints for a soldier standing side-on and aiming a long gun to the left. */
export const STANDING_AIM = {
  head: [106, 62],
  shL: [92, 87],
  shR: [118, 85],
  hipL: [92, 146],
  hipR: [114, 146],
  kneeL: [84, 194],
  footL: [76, 238],
  kneeR: [118, 194],
  footR: [126, 238],
  elbowL: [78, 100],
  handL: [64, 82],
  elbowR: [129, 105],
  handR: [106, 87],
  stock: [128, 84],
  grip: [72, 80],
  breech: [98, 79.5],
  muzzle: [30, 75.5],
} as const satisfies Record<string, P>;

/** Either aiming stance. */
export type AimStance = Record<keyof typeof STANDING_AIM, P>;

/**
 * A drawing of one figure. A figure that reaches far to either side gives its
 * `span`, the leftmost and rightmost x it draws to, so that it is moved or
 * shrunk to fit the card's narrow art window (x from 42 to 198).
 */
export const solo = (figure: Figure, span?: readonly [number, number]): Drawing => {
  if (!span || (span[0] >= 42 && span[1] <= 198)) return { tall: [{ figure, dx: 0, dy: 0, scale: 1 }] };
  const room = 156;
  const scale = Math.min(1, room / (span[1] - span[0]));
  const dx = 42 - span[0] * scale + (room - (span[1] - span[0]) * scale) / 2;
  return { tall: [{ figure, dx, dy: 244 * (1 - scale), scale }] };
};

/** A figure standing with the middle of its box at `centre` and its feet at `feet`. */
const stand = (figure: Figure, centre: number, feet: number, scale: number): Placed => ({
  figure,
  dx: centre - 100 * scale,
  dy: feet - (figure.bottom + (figure.hover ?? 0)) * scale,
  scale,
});

/** Where a figure stands: the x of its box's middle, the y of its feet, and its scale. */
export type Spot = readonly [centre: number, feet: number, scale: number];

/** Where the figures of a squad stand, back to front. */
const TALL: Record<number, readonly Spot[]> = {
  2: [[90, 150, 0.7], [128, 246, 0.8]],
  3: [[96, 140, 0.62], [152, 190, 0.66], [102, 246, 0.74]],
  4: [[118, 112, 0.54], [80, 162, 0.6], [156, 180, 0.62], [106, 246, 0.7]],
};
/**
 * A squad's drawing: the figures in a column that fits the card's narrow art
 * window. Give them back to front; the last is nearest. Figures of an unusual
 * shape, such as beasts, can give their own spots.
 */
export function squad(figures: readonly Figure[], own: { tall?: readonly Spot[] } = {}): Drawing {
  const place = (spots: readonly Spot[] | undefined) =>
    figures.map((figure, i) => {
      const [centre, feet, scale] = spots?.[i] ?? [100, 244, 0.7];
      return stand(figure, centre, feet, scale);
    });
  return { tall: place(own.tall ?? TALL[figures.length]) };
}

// ---- Curved shapes ----------------------------------------------------------
// Body parts with curved outlines: limbs that swell and round off, hands, shaped boots, a waist,
// a neck and a face, so that figures are not built from a few straight-sided shapes.

/** A unit vector from `a` towards `b`, and the normal to its left. */
function axis(a: P, b: P): { d: P; n: P; len: number } {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy) || 1;
  return { d: [dx / len, dy / len], n: [-dy / len, dx / len], len };
}

const off = (p: P, v: P, k: number): P => [p[0] + v[0] * k, p[1] + v[1] * k];

/**
 * A limb or shaft from `a` to `b`, `wa` wide at the start and `wb` at the end, with sides that swell
 * by `swell` in the middle and rounded ends.
 */
export function swell(a: P, b: P, wa: number, wb: number = wa, bulge = 1.2): string {
  const { d, n } = axis(a, b);
  const mid = along(a, b, 0.5);
  const side = (wa + wb) / 4 + 2 * bulge;
  const aL = off(a, n, wa / 2);
  const aR = off(a, n, -wa / 2);
  const bL = off(b, n, wb / 2);
  const bR = off(b, n, -wb / 2);
  return `M${at(aL)} Q${at(off(mid, n, side))} ${at(bL)} Q${at(off(b, d, wb * 0.55))} ${at(bR)} Q${at(off(mid, n, -side))} ${at(aR)} Q${at(off(a, d, -wa * 0.55))} ${at(aL)} Z`;
}

/** An oval `rx` along the direction from `from` to `c` and `ry` across it. */
export function oval(c: P, rx: number, ry: number, from?: P): string {
  const { d } = from ? axis(from, c) : { d: [1, 0] as P };
  const deg = n((Math.atan2(d[1], d[0]) * 180) / Math.PI);
  const s = off(c, d, -rx);
  const e = off(c, d, rx);
  return `M${at(s)} A${n(rx)},${n(ry)} ${deg} 1 0 ${at(e)} A${n(rx)},${n(ry)} ${deg} 1 0 ${at(s)} Z`;
}

/** A hand at `hand`, reaching from `wrist`: a rounded fist with knuckle lines. */
export function fist(wrist: P, hand: P, w: number, role: Role = "skin"): Part {
  const { d, n: nn } = axis(wrist, hand);
  const r = w * 0.58;
  const c = off(hand, d, r * 0.15);
  const k = off(c, d, r * 0.55);
  return part(role, oval(c, r * 1.05, r * 0.88, wrist), line(off(k, nn, r * 0.6), off(k, nn, -r * 0.6)));
}

/** An arm with a swelling upper arm, a tapering forearm, a cuff and a fist. */
export function arm(shoulder: P, elbow: P, hand: P, sleeve: Role, opts: { fore?: Role; hand?: Role; w?: number; cuff?: Role } = {}): Part[] {
  const w = opts.w ?? 9;
  const { d } = axis(elbow, hand);
  const wrist = off(hand, d, -w * 0.55);
  const parts = [part(sleeve, swell(shoulder, elbow, w + 0.5, w - 1, 1)), part(opts.fore ?? sleeve, swell(elbow, wrist, w - 0.5, w - 2.5, 0.8))];
  if (opts.cuff) parts.push(part(opts.cuff, swell(off(wrist, d, -w * 0.5), wrist, w - 1.2, w - 1.6, 0)));
  parts.push(fist(wrist, hand, w, opts.hand ?? "skin"));
  return parts;
}

/** A boot or shoe on the ground under `foot`, `w` wide; `toe` as for `leg`. */
export function boot(foot: P, w: number, toe: number, role: Role, top = 10): Part {
  const [fx, fy] = foot;
  const h = w / 2;
  const t = fy - top + 4;
  if (toe === 0)
    return part(role, `M${n(fx - h)},${n(t)} L${n(fx + h)},${n(t)} C${n(fx + h + 1)},240 ${n(fx + h + 3)},241 ${n(fx + h + 3)},244 L${n(fx - h - 3)},244 C${n(fx - h - 3)},241 ${n(fx - h - 1)},240 ${n(fx - h)},${n(t)} Z`, line([fx - h + 1, t + 3.5], [fx + h - 1, t + 3.5]));
  const s = toe;
  const heel = fx - s * (h + 1);
  const tip = fx + s * (h + 11);
  return part(
    role,
    `M${n(fx - s * h)},${n(t)} L${n(fx + s * h)},${n(t)} C${n(fx + s * h)},${n(fy - 1)} ${n(tip - s * 2)},${n(fy - 1)} ${n(tip)},242 L${n(tip)},244 L${n(heel)},244 C${n(heel)},240 ${n(fx - s * h)},${n(fy - 2)} ${n(fx - s * h)},${n(t)} Z`,
    line([fx - h + 1, t + 3.5], [fx + h - 1, t + 3.5]),
  );
}

/** A leg with a swelling thigh, a calf and a shaped boot. */
export function leg(hip: P, knee: P, foot: P, thigh: Role, shin: Role, opts: { toe?: number; w?: number; boot?: Role } = {}): Part[] {
  const w = opts.w ?? 12;
  const ankle: P = [foot[0], foot[1] - 4];
  return [part(thigh, swell(hip, knee, w + 0.5, w - 2, 1.2)), part(shin, swell(knee, ankle, w - 1.5, w - 4, 1.4)), boot(foot, w - 2, opts.toe ?? 0, opts.boot ?? shin)];
}

/** A round knee guard. */
export const kneeGuard = (knee: P, w: number, role: Role = "plate"): Part => part(role, oval(knee, w * 0.55, w * 0.42), line([knee[0] - w * 0.3, knee[1] + 1.5], [knee[0], knee[1] + w * 0.32], [knee[0] + w * 0.3, knee[1] + 1.5]));

/** A torso with rounded shoulders that narrows to the waist and flares to the hips. */
export function torso(shL: P, shR: P, hipL: P, hipR: P, role: Role, lines?: string, waist = 4): Part {
  const my = (shL[1] + hipL[1]) / 2 + 8;
  const d = `M${at([shL[0] - 4, shL[1] + 3])} Q${at([shL[0] - 3, shL[1] - 4])} ${at([shL[0] + 5, shL[1] - 4])} L${at([shR[0] - 5, shR[1] - 4])} Q${at([shR[0] + 3, shR[1] - 4])} ${at([shR[0] + 4, shR[1] + 3])} C${at([shR[0] + 4, my - 14])} ${at([hipR[0] + 1 - waist, my])} ${at([hipR[0] + 5, hipR[1] + 2])} L${at([hipL[0] - 5, hipL[1] + 2])} C${at([hipL[0] - 1 + waist, my])} ${at([shL[0] - 4, my - 14])} ${at([shL[0] - 4, shL[1] + 3])} Z`;
  return part(role, d, lines);
}

/** A shoulder guard of two curved plates over `sh`; `side` is -1 for a left shoulder, 1 for a right. */
export function pauldron(sh: P, side: number, role: Role = "plate", size = 1): Part {
  const [x, y] = sh;
  const s = side * size;
  const k = size;
  return part(
    role,
    `M${n(x - s * 9)},${n(y - 4 * k)} C${n(x + s * 2)},${n(y - 13 * k)} ${n(x + s * 17)},${n(y - 9 * k)} ${n(x + s * 18)},${n(y + 5 * k)} C${n(x + s * 18)},${n(y + 10 * k)} ${n(x + s * 14)},${n(y + 13 * k)} ${n(x + s * 10)},${n(y + 13 * k)} C${n(x + s * 4)},${n(y + 9 * k)} ${n(x - s * 4)},${n(y + 8 * k)} ${n(x - s * 9)},${n(y + 9 * k)} Z`,
    `M${n(x - s * 7)},${n(y + 2 * k)} C${n(x + s * 3)},${n(y - 3 * k)} ${n(x + s * 13)},${n(y + 1 * k)} ${n(x + s * 17)},${n(y + 9 * k)}`,
  );
}

/**
 * A head with a jaw, eyes, brows, nose and mouth: `look` is -1 for a head turned left, 1 for right,
 * 0 for facing us. `mood` is "calm" or "fierce" (brows drawn down).
 */
export function face(c: P, look = 0, r = 11, mood: "calm" | "fierce" = "calm"): Part {
  const [x, y] = c;
  const L = look;
  const jx = x + L * r * 0.25;
  const outline =
    L === 0
      ? `M${n(x - r)},${n(y - 1)} C${n(x - r)},${n(y - r * 1.3)} ${n(x + r)},${n(y - r * 1.3)} ${n(x + r)},${n(y - 1)} C${n(x + r)},${n(y + r * 0.55)} ${n(x + r * 0.5)},${n(y + r * 1.08)} ${n(x)},${n(y + r * 1.1)} C${n(x - r * 0.5)},${n(y + r * 1.08)} ${n(x - r)},${n(y + r * 0.55)} ${n(x - r)},${n(y - 1)} Z`
      : `M${n(x - L * r)},${n(y)} C${n(x - L * r)},${n(y - r * 1.3)} ${n(x + L * r)},${n(y - r * 1.3)} ${n(x + L * r)},${n(y - 2)} L${n(x + L * (r + 2.4))},${n(y + 3)} L${n(x + L * r * 0.95)},${n(y + 4.5)} C${n(x + L * r * 0.9)},${n(y + r * 0.8)} ${n(jx + L * 3)},${n(y + r * 1.08)} ${n(jx)},${n(y + r * 1.08)} C${n(x - L * r * 0.4)},${n(y + r)} ${n(x - L * r)},${n(y + r * 0.5)} ${n(x - L * r)},${n(y)} Z`;
  const fierce = mood === "fierce" ? 1.2 : 0;
  const details =
    L === 0
      ? [
          `M${n(x - 6.2)},${n(y + 0.2)} Q${n(x - 4.2)},${n(y - 1.6)} ${n(x - 2.2)},${n(y + 0.2)}`,
          `M${n(x + 2.2)},${n(y + 0.2)} Q${n(x + 4.2)},${n(y - 1.6)} ${n(x + 6.2)},${n(y + 0.2)}`,
          `M${n(x - 7)},${n(y - 3.4 - fierce)} Q${n(x - 4.5)},${n(y - 5)} ${n(x - 2)},${n(y - 3.6 + fierce)}`,
          `M${n(x + 2)},${n(y - 3.6 + fierce)} Q${n(x + 4.5)},${n(y - 5)} ${n(x + 7)},${n(y - 3.4 - fierce)}`,
          line([x, y + 1], [x - 0.8, y + 5], [x + 0.8, y + 5.5]),
          `M${n(x - 2.6)},${n(y + 8.2)} Q${n(x)},${n(y + 9.4 - fierce)} ${n(x + 2.6)},${n(y + 8.2)}`,
        ]
      : [
          `M${n(x + L * 3.5)},${n(y - 0.2)} Q${n(x + L * 5.5)},${n(y - 1.8)} ${n(x + L * 7.5)},${n(y - 0.2)}`,
          `M${n(x + L * 2.5)},${n(y - 4 + fierce)} Q${n(x + L * 5.5)},${n(y - 5.4)} ${n(x + L * 8.5)},${n(y - 3.6 - fierce)}`,
          line([x + L * 6.5, y + 8.4], [x + L * 9.5, y + 8]),
          `M${n(x - L * 3)},${n(y - 2)} Q${n(x - L * 6)},${n(y + 1)} ${n(x - L * 3)},${n(y + 4)}`,
        ];
  return part("skin", outline, details.join(" "));
}

/** A ring between radii `r0` and `r1` (the hole is left open). */
export const ring = (c: P, r0: number, r1: number) =>
  `${disc(c, r1)} M${n(c[0] - r0)},${n(c[1])} a${r0},${r0} 0 1 1 ${2 * r0},0 a${r0},${r0} 0 1 1 ${-2 * r0},0 Z`;

/**
 * Rows of small arcs for chain mail, from `top` to `bottom`, each row spanning from `[l, r]` at the
 * top to `[l, r]` at the bottom.
 */
export function mailRows(top: number, bottom: number, atTop: readonly [number, number], atBottom: readonly [number, number], step = 6): string {
  const out: string[] = [];
  for (let y = top, row = 0; y <= bottom; y += step * 0.8, row++) {
    const t = (y - top) / Math.max(1, bottom - top);
    const l = atTop[0] + (atBottom[0] - atTop[0]) * t;
    const r = atTop[1] + (atBottom[1] - atTop[1]) * t;
    for (let x = l + (row % 2) * (step / 2); x + step <= r; x += step) out.push(`M${n(x)},${n(y)} q${n(step / 2)},${n(step * 0.5)} ${n(step)},0`);
  }
  return out.join(" ");
}

/** Rays round a sun at `c`, from radius `r0` out to `r1`. */
export function rays(c: P, r0: number, r1: number, count = 12): string {
  let d = "";
  for (let k = 0; k < count; k++) {
    const a = (k / count) * Math.PI * 2 - Math.PI / 2;
    const w = Math.PI / count / 1.5;
    const p = (r: number, t: number): P => [c[0] + Math.cos(t) * r, c[1] + Math.sin(t) * r];
    d += `M${at(p(r0, a - w))} L${at(p(r1, a))} L${at(p(r0, a + w))} Z `;
  }
  return d.trim();
}

/** A neck from under the chin at (x, top) down into the shoulders at `bottom`, `w` wide, flaring at the base. */
export const neck = (x: number, top: number, bottom: number, w = 9, role: Role = "skin"): Part => {
  const h = w / 2;
  return part(role, `M${n(x - h)},${n(top)} L${n(x + h)},${n(top)} C${n(x + h - 0.5)},${n(bottom - 6)} ${n(x + h + 1)},${n(bottom - 2)} ${n(x + h + 4)},${n(bottom)} L${n(x - h - 4)},${n(bottom)} C${n(x - h - 1)},${n(bottom - 2)} ${n(x - h + 0.5)},${n(bottom - 6)} ${n(x - h)},${n(top)} Z`);
};

/** A limb or shaft from `a` to `b`, `wa` wide at the start and `wb` at the end, with rounded ends and a slight swell. */
export const limb = (a: P, b: P, wa: number, wb: number = wa): string => swell(a, b, wa, wb, (wa + wb) * 0.04);

/** A belt with a buckle across the hips. */
export function belt(hipL: P, hipR: P, role: Role = "sash"): Part[] {
  const l = hipL[0] - 5.5;
  const r = hipR[0] + 5.5;
  const y = (hipL[1] + hipR[1]) / 2;
  const m = (l + r) / 2;
  return [
    part(role, `M${n(l)},${n(y - 7)} Q${n(m)},${n(y - 4)} ${n(r)},${n(y - 7)} L${n(r + 0.5)},${n(y + 2.5)} Q${n(m)},${n(y + 5.5)} ${n(l - 0.5)},${n(y + 2.5)} Z`),
    part("metal", `M${n(m - 4)},${n(y - 5.5)} h8 v8.5 h-8 Z`, `M${n(m - 2)},${n(y - 3.5)} h4 v4.5 h-4 Z`),
  ];
}

/** A head: a face. Its neck comes with the body (`chest`, or `neck` under a body drawn by hand), so that it is drawn behind what the figure holds. */
export function head(c: P, look = 0, r = 10.5, mood: "calm" | "fierce" = "calm"): Part[] {
  return [face(c, look, r, mood)];
}

/**
 * A torso with its neck: the neck rises from behind the torso's top edge, between the shoulders,
 * to under the head. Draw the head after it; what the figure holds in front goes after the chest.
 */
export function chest(shL: P, shR: P, hipL: P, hipR: P, role: Role, lines?: string, opts: { waist?: number; neck?: Role | null; neckX?: number; neckTop?: number; neckW?: number } = {}): Part[] {
  const top = Math.min(shL[1], shR[1]);
  const body = torso(shL, shR, hipL, hipR, role, lines, opts.waist);
  if (opts.neck === null) return [body];
  return [neck(opts.neckX ?? (shL[0] + shR[0]) / 2 + 1, opts.neckTop ?? top - 24, top + 1, opts.neckW ?? 9, opts.neck ?? "skin"), body];
}
