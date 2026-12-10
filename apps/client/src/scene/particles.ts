/**
 * Particle bursts for the board at high graphics quality: sparks where wounds land, a glint where a
 * blow is blocked, dust where a figure lands (and where a destroyed figure sinks away), splashes in
 * water and swamp, embers on lava, and a sparkle where a figure is healed or returns.
 * The battle effects add a shot's muzzle flash and smoke, its trail and the small puff where it
 * arrives, a blast's flash and debris, flames, splinters and planks off a castle gate, rocks thrown
 * up by a hard landing, and a poison cloud.
 *
 * Pure and frame-rate independent (no DOM, no three.js): a burst is a list of particles made from a
 * seed, and a particle's place at any time comes from a closed form, so the drawing (`Particles.tsx`)
 * only has to ask where each one is now. Positions are in board units (a hex is 1 across).
 */

export type BurstKind =
  | "sparks"
  | "glint"
  | "dust"
  | "splash"
  | "embers"
  | "heal"
  | "muzzle"
  | "smoke"
  | "trail"
  | "puff"
  | "blast"
  | "debris"
  | "flame"
  | "splinters"
  | "planks"
  | "rocks"
  | "poison";

export interface Point3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface Particle {
  /** Where it starts, and how fast it sets off (units a second). */
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly vx: number;
  readonly vy: number;
  readonly vz: number;
  /** Seconds after the burst that it appears, and how long it lasts then. */
  readonly delay: number;
  readonly life: number;
  /** Its size at the start and at the end, in board units. */
  readonly size: number;
  readonly endSize: number;
  /** Its colour, 0 to 1 a channel. */
  readonly r: number;
  readonly g: number;
  readonly b: number;
  /** Pull downward (units a second squared; negative floats up) and air drag (a second). */
  readonly gravity: number;
  readonly drag: number;
  /** It never sinks below this height (the ground it was thrown from). */
  readonly floor: number;
  /** Drawn glowing (added to what is behind it) rather than as solid dust. */
  readonly glow: boolean;
}

/** Where a particle is at a moment, and how strongly it shows (0 to 1). */
export interface ParticleNow {
  x: number;
  y: number;
  z: number;
  size: number;
  alpha: number;
}

/** A small seeded generator (mulberry32), so a burst looks the same for the same seed. */
function generator(seed: number): () => number {
  let a = seed >>> 0 || 0x9e3779b9;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.replace("#", ""), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

interface Recipe {
  readonly count: number;
  /** How far from the centre they start, across and up. */
  readonly spread: number;
  readonly rise: number;
  /** Speed outward and upward, each with a random part added. */
  readonly out: readonly [number, number];
  readonly up: readonly [number, number];
  readonly life: readonly [number, number];
  readonly delay: number;
  readonly size: readonly [number, number];
  /** The end size as a share of the start size. */
  readonly grow: number;
  readonly colors: readonly string[];
  readonly gravity: number;
  readonly drag: number;
  readonly glow: boolean;
}

const RECIPES: Record<BurstKind, Recipe> = {
  // Hot sparks flying from a wound, falling as they cool.
  sparks: { count: 38, spread: 0.16, rise: 0.15, out: [1.3, 2.4], up: [0.7, 1.9], life: [0.45, 0.45], delay: 0.05, size: [0.15, 0.1], grow: 0.45, colors: ["#fff3c4", "#ffb347", "#ff6a2b", "#ffd36b"], gravity: 6, drag: 2.5, glow: true },
  // A few cold blue glints off a shield: the blow did no harm.
  glint: { count: 30, spread: 0.22, rise: 0.12, out: [1.1, 1.2], up: [0.4, 1.1], life: [0.5, 0.35], delay: 0.03, size: [0.19, 0.1], grow: 0.5, colors: ["#ffffff", "#e6f2ff", "#8cc4ff", "#4f9dff"], gravity: 3, drag: 3, glow: true },
  // Soft dust kicked up round a figure's feet.
  dust: { count: 12, spread: 0.3, rise: 0.02, out: [0.5, 0.5], up: [0.15, 0.3], life: [0.6, 0.4], delay: 0, size: [0.22, 0.14], grow: 2.4, colors: ["#b9a68a", "#a08c70", "#cbbb9f"], gravity: 0.25, drag: 3, glow: false },
  // Drops thrown up from water or swamp, falling back.
  splash: { count: 20, spread: 0.25, rise: 0.02, out: [0.5, 0.7], up: [1.6, 1.0], life: [0.5, 0.25], delay: 0, size: [0.09, 0.06], grow: 0.7, colors: ["#d7f1ff", "#8fd0f2", "#5aa9d6"], gravity: 7, drag: 1, glow: false },
  // Embers lifting off lava, drifting up and going out.
  embers: { count: 16, spread: 0.3, rise: 0.03, out: [0.25, 0.4], up: [0.7, 0.8], life: [0.8, 0.6], delay: 0.08, size: [0.08, 0.05], grow: 0.2, colors: ["#ffe08a", "#ff9a2e", "#ff4d1a"], gravity: -0.4, drag: 1.2, glow: true },
  // Green-gold motes rising round a figure that is healed or returns.
  heal: { count: 56, spread: 0.6, rise: 0.8, out: [0.05, 0.2], up: [0.5, 0.8], life: [0.9, 0.6], delay: 0.5, size: [0.2, 0.1], grow: 0.6, colors: ["#ffffff", "#f4ffd0", "#b6ffb0", "#7dffa0", "#ffe58a"], gravity: -0.3, drag: 0.8, glow: true },
  // A gun's muzzle flash: a hot flare and sparks thrown along the shot (lean them with `toward`).
  muzzle: { count: 30, spread: 0.05, rise: 0.02, out: [0.4, 1.6], up: [-0.1, 0.5], life: [0.16, 0.12], delay: 0, size: [0.3, 0.45], grow: 0.35, colors: ["#fff8dc", "#ffe08a", "#ffc65a", "#ff9d3a"], gravity: 0, drag: 5, glow: true },
  // Gun smoke: a cloud that drifts up for over a second.
  smoke: { count: 44, spread: 0.08, rise: 0.05, out: [0.2, 0.6], up: [0.15, 0.45], life: [1.2, 0.7], delay: 0.03, size: [0.25, 0.3], grow: 2.6, colors: ["#e2ddd3", "#c4bdb1", "#a7a095"], gravity: -0.3, drag: 1.1, glow: false },
  // A spell's trail: a few motes left behind it (in the spell's colours, given as `colors`).
  trail: { count: 3, spread: 0.03, rise: 0.01, out: [0, 0.12], up: [0, 0.08], life: [0.14, 0.1], delay: 0, size: [0.24, 0.05], grow: 0.2, colors: ["#ffffff"], gravity: 0, drag: 2, glow: false },
  // A shot reaching its target: a small neutral puff. Whether it hurt is told after the dice.
  puff: { count: 10, spread: 0.06, rise: 0.04, out: [0.2, 0.4], up: [0.1, 0.3], life: [0.3, 0.2], delay: 0, size: [0.12, 0.14], grow: 1.8, colors: ["#cfc6b6", "#b3aa9a"], gravity: 0.5, drag: 2.5, glow: false },
  // A blast's flash where it lands (or a lobbed shot's burst).
  blast: { count: 30, spread: 0.12, rise: 0.25, out: [0.6, 1.6], up: [0.4, 1.6], life: [0.2, 0.18], delay: 0, size: [0.3, 0.25], grow: 0.2, colors: ["#fff1b8", "#ffb347", "#ff7a2f"], gravity: 4, drag: 3, glow: true },
  // Earth and stones thrown up round a blast or a lobbed shot.
  debris: { count: 24, spread: 0.2, rise: 0.05, out: [0.8, 1.2], up: [1, 1.4], life: [0.5, 0.35], delay: 0, size: [0.1, 0.1], grow: 0.8, colors: ["#7e6a4f", "#5f513c", "#94805f"], gravity: 6, drag: 1.5, glow: false },
  // Fire Breath: flames rolling along the row it burns.
  flame: { count: 8, spread: 0.35, rise: 0.15, out: [0.2, 0.5], up: [0.4, 0.8], life: [0.3, 0.2], delay: 0, size: [0.3, 0.18], grow: 0.4, colors: ["#ff7a1a", "#e8481c", "#ffb03a"], gravity: -0.6, drag: 2, glow: false },
  // Wood flying off a castle gate where it is struck.
  splinters: { count: 18, spread: 0.3, rise: 0.4, out: [0.8, 1], up: [0.6, 1], life: [0.4, 0.3], delay: 0, size: [0.07, 0.05], grow: 0.8, colors: ["#a87a4c", "#7a4f2c", "#c9a070"], gravity: 6, drag: 1, glow: false },
  // A broken gate's door bursting into planks.
  planks: { count: 16, spread: 0.6, rise: 0.9, out: [0.8, 1.2], up: [1, 1.2], life: [0.7, 0.3], delay: 0, size: [0.2, 0.12], grow: 0.9, colors: ["#7a4f2c", "#8f5f36", "#5e3c22"], gravity: 5, drag: 0.8, glow: false },
  // Bits of rock thrown up by a hard landing.
  rocks: { count: 22, spread: 0.2, rise: 0.05, out: [0.8, 1.1], up: [1, 1.2], life: [0.5, 0.3], delay: 0, size: [0.1, 0.05], grow: 1, colors: ["#7d776d", "#9b968e", "#5f5a52"], gravity: 7, drag: 0.5, glow: false },
  // A small green cloud: a figure is poisoned, or the poison bites.
  poison: { count: 20, spread: 0.3, rise: 0.3, out: [0.1, 0.35], up: [0.2, 0.4], life: [0.6, 0.3], delay: 0, size: [0.2, 0.25], grow: 2, colors: ["#8fbf3a", "#6f9e2e", "#b5d66a"], gravity: -0.1, drag: 1.5, glow: false },
};

/** Every kind of burst. */
export const BURST_KINDS = Object.keys(RECIPES) as BurstKind[];

/** How long a burst of this kind can last, in seconds, from its first particle to its last. */
export function burstSeconds(kind: BurstKind): number {
  const r = RECIPES[kind];
  return r.delay + r.life[0] + r.life[1];
}

export interface BurstOptions {
  /** Grows the burst: a big figure throws up more dust. */
  readonly scale?: number;
  /** Colours to use instead of the kind's own (dust takes the ground's colour). */
  readonly colors?: readonly string[];
  /** A direction the particles lean toward, across the board (sparks fly away from the blow). */
  readonly toward?: { readonly x: number; readonly z: number };
}

/** The particles of one burst at `at` (its centre; the ground for dust, splashes and embers). */
export function burst(kind: BurstKind, at: Point3, seed: number, options: BurstOptions = {}): Particle[] {
  const r = RECIPES[kind];
  const rand = generator(seed);
  const scale = options.scale ?? 1;
  const lean = options.toward ? Math.hypot(options.toward.x, options.toward.z) : 0;
  const count = Math.round(r.count * Math.min(2, Math.sqrt(scale)));
  const out: Particle[] = [];
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + rand() * 0.9;
    const reach = Math.sqrt(rand()) * r.spread * scale;
    const speed = (r.out[0] + rand() * r.out[1]) * Math.sqrt(scale);
    let vx = Math.cos(angle) * speed;
    let vz = Math.sin(angle) * speed;
    if (lean > 0) {
      vx += (options.toward!.x / lean) * speed * 0.8;
      vz += (options.toward!.z / lean) * speed * 0.8;
    }
    const colors = options.colors ?? r.colors;
    const [cr, cg, cb] = rgb(colors[Math.floor(rand() * colors.length)]!);
    const size = (r.size[0] + rand() * r.size[1]) * Math.min(1.6, Math.sqrt(scale));
    out.push({
      x: at.x + Math.cos(angle) * reach,
      y: at.y + rand() * r.rise * scale,
      z: at.z + Math.sin(angle) * reach,
      vx,
      vy: (r.up[0] + rand() * r.up[1]) * Math.sqrt(scale),
      vz,
      delay: rand() * r.delay,
      life: r.life[0] + rand() * r.life[1],
      size,
      endSize: size * r.grow,
      r: cr,
      g: cg,
      b: cb,
      gravity: r.gravity,
      drag: r.drag,
      floor: at.y,
      glow: r.glow,
    });
  }
  return out;
}

/**
 * Where a particle is `t` seconds after its burst began, or null if it is not showing (not yet
 * started, or gone). Motion with linear drag and gravity, in closed form, so it is the same
 * whatever the frame rate. It fades in quickly and out over the last 40% of its life.
 */
export function particleAt(p: Particle, t: number, out: ParticleNow): ParticleNow | null {
  const s = t - p.delay;
  if (s < 0 || s >= p.life) return null;
  const k = p.drag;
  const kept = k > 0 ? (1 - Math.exp(-k * s)) / k : s;
  out.x = p.x + p.vx * kept;
  out.z = p.z + p.vz * kept;
  // With drag, a falling particle tends to the speed gravity / drag.
  const y = k > 0 ? p.y + (p.vy + p.gravity / k) * kept - (p.gravity / k) * s : p.y + p.vy * s - 0.5 * p.gravity * s * s;
  out.y = Math.max(p.floor, y);
  const u = s / p.life;
  out.size = p.size + (p.endSize - p.size) * u;
  out.alpha = Math.min(1, s / 0.06) * (u < 0.6 ? 1 : 1 - (u - 0.6) / 0.4);
  return out;
}

/** Dust the colour of the ground it rises from, where that is not plain earth. */
const DUST: Record<string, readonly string[]> = {
  sand: ["#e9d8a6", "#d8c38a", "#f1e4bd"],
  snow: ["#ffffff", "#e9f1f6", "#d6e3ec"],
  ice: ["#f2fbff", "#cfe9f5", "#e3f3fa"],
  rock: ["#bdb8b0", "#a29d95", "#cfcac2"],
  road: ["#c4b398", "#ab9a7e", "#d6c7ad"],
};

/** What a figure lands on decides its burst: water and swamp splash, lava throws embers, the rest raises dust. */
export function landingBurst(terrain: string | undefined): { kind: BurstKind; colors?: readonly string[] } {
  if (terrain === "water") return { kind: "splash" };
  if (terrain === "swamp") return { kind: "splash", colors: ["#b5c48c", "#7d9259", "#5f7044"] };
  if (terrain === "lava") return { kind: "embers" };
  const colors = terrain ? DUST[terrain] : undefined;
  return colors ? { kind: "dust", colors } : { kind: "dust" };
}
