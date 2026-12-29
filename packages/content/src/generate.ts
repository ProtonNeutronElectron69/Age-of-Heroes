import {
  DIRECTIONS,
  Rng,
  footprintCells,
  hex,
  hexKey,
  hexToWorld,
  shapeCells,
  type Hex,
  type MapDefinition,
  type PlacedPiece,
  type SceneryPlacement,
  type ShapeId,
} from "@aoh/rules";
import { buildBoard } from "./context";
import { SCENERY_TABLE } from "./scenery";
import { TERRAIN_TABLE } from "./terrain";

/**
 * Random battlefields. `generateMap` makes a whole map from a few choices and a seed: the same
 * choices and seed always make the same map, and the map is an ordinary one, so it plays, saves,
 * replays and opens in the editor like any other. Each map is checked as the premade ones are
 * (it builds without problems, every start zone can be reached on foot from the middle and the
 * middle from every zone, two players start at least 12 hexes apart) and for fairness (every
 * start zone is about as far from the middle); a map that fails is made again from the next seed.
 */

export type MapSize = "small" | "medium" | "large";
export type MapRelief = "flat" | "moderate" | "mountainous";
export type MapCover = "low" | "medium" | "high";

export interface RandomMapOptions {
  readonly size: MapSize;
  readonly relief: MapRelief;
  readonly cover: MapCover;
  /** The most players the map hosts (2 up to the size's `maxPlayers`); it hosts every count from 2. */
  readonly players: number;
  readonly seed: number;
}

/** The board each size makes, in hexes across and rows, and the most players it hosts. */
export const MAP_SIZES: Readonly<Record<MapSize, { readonly name: string; readonly cols: number; readonly rows: number; readonly maxPlayers: number }>> = {
  small: { name: "Small", cols: 22, rows: 14, maxPlayers: 4 },
  medium: { name: "Medium", cols: 26, rows: 19, maxPlayers: 6 },
  large: { name: "Large", cols: 32, rows: 25, maxPlayers: 6 },
};

export const MAP_RELIEFS: Readonly<Record<MapRelief, { readonly name: string }>> = {
  flat: { name: "Flat" },
  moderate: { name: "Moderate" },
  mountainous: { name: "Mountainous" },
};

/** How many hexes of open ground there are for each piece of scenery placed. */
export const MAP_COVERS: Readonly<Record<MapCover, { readonly name: string; readonly hexesPerPiece: number }>> = {
  low: { name: "Low", hexesPerPiece: 45 },
  medium: { name: "Medium", hexesPerPiece: 20 },
  high: { name: "High", hexesPerPiece: 10 },
};

/** The ids of random maps start with this, so they are easy to tell from premade and saved ones. */
export const RANDOM_MAP_PREFIX = "random-";

/** Hexes in each start zone (zones grow at deployment to fit a big army). */
const ZONE_HEXES = 18;
/** The tallest single climb a needed route may have: the smallest figures are Height 3. */
const CLIMB = 3;
/** The elevation of a bridge's deck: two levels over the water, so there is a gap under it. */
const DECK = 3;
/** The slowest start zone's walk to the middle may be at most this many times the quickest. */
const FAIRNESS = 1.35;

interface Relief {
  /** Highest ground. */
  readonly top: number;
  /** Largest step between neighbouring hexes. */
  readonly step: number;
  /** Hills: how many for each hex of board, their height and spread. */
  readonly hills: number;
  readonly height: readonly [number, number];
  readonly spread: readonly [number, number];
  /** Ridges: lines of hills, for mountains. */
  readonly ridges: readonly [number, number];
  /** How fast the ground may rise away from a start zone, in levels per hex. */
  readonly rise: number;
  /** Chance of a river. */
  readonly river: number;
  /** Least share of the open ground that must be reachable on foot. */
  readonly reach: number;
  /** At and above these heights the ground is bare rock, and the peaks are capped with snow. */
  readonly rockFrom: number;
  readonly capFrom: number;
}

const RELIEFS: Readonly<Record<MapRelief, Relief>> = {
  flat: { top: 2, step: 1, hills: 1 / 110, height: [0.6, 1.3], spread: [1.6, 3.5], ridges: [0, 0], rise: 1, river: 0.75, reach: 0.9, rockFrom: 99, capFrom: 99 },
  moderate: { top: 6, step: 2, hills: 1 / 60, height: [2.4, 5.4], spread: [2, 4.5], ridges: [0, 1], rise: 1, river: 0.6, reach: 0.85, rockFrom: 99, capFrom: 6 },
  mountainous: { top: 12, step: 4, hills: 1 / 55, height: [2, 5], spread: [2, 4], ridges: [1, 3], rise: 1.5, river: 0.45, reach: 0.7, rockFrom: 8, capFrom: 10 },
};

/** The mixes of terrain a map may have, chosen from the seed. */
type Climate = "temperate" | "highland" | "winter" | "marsh" | "arid";

/** A second ground in patches across the land: dry sand in a green land, grass where the snow has gone. */
interface GroundMix {
  readonly terrain: "grass" | "snow" | "sand";
  /** About this share of the open ground (outside the start zones). */
  readonly share: number;
  /** Only on low ground (heights 1 and 2). */
  readonly low?: boolean;
}

interface ClimateLook {
  readonly name: string;
  /** The main ground, and the ground of the start zones. */
  readonly ground: "grass" | "snow" | "sand";
  /** Other grounds in patches across the land. */
  readonly mix: readonly GroundMix[];
  /** Share of the open ground that is rock outcrops, most of them on high and steep ground. */
  readonly outcrops: number;
  /** The highest peaks are capped with snow (else bare rock). */
  readonly caps: boolean;
  /** Share of low ground that is forest. */
  readonly forest: number;
  /** Ponds: how many for each 100 hexes, and what they are. */
  readonly ponds: number;
  readonly pond: "water" | "swamp" | "ice";
  /** Swamp patches round the water (marsh). */
  readonly swamp: number;
  /** Lava pools (only on hilly ground). */
  readonly lava: number;
  /** How the scenery is shared out: copses, rocks, ruins and low walls. */
  readonly scenery: readonly [number, number, number, number];
  /** Words for the map's name. */
  readonly places: readonly string[];
}

const CLIMATES: Readonly<Record<Climate, ClimateLook>> = {
  temperate: { name: "Green", ground: "grass", mix: [{ terrain: "sand", share: 0.07, low: true }], outcrops: 0.05, caps: true, forest: 0.16, ponds: 0.4, pond: "water", swamp: 0, lava: 0, scenery: [5, 2, 2, 2], places: ["Fields", "Downs", "Vale", "Meadows"] },
  highland: { name: "Highland", ground: "grass", mix: [{ terrain: "sand", share: 0.04, low: true }], outcrops: 0.12, caps: true, forest: 0.08, ponds: 0.3, pond: "water", swamp: 0, lava: 0, scenery: [3, 4, 2, 1], places: ["Heights", "Tors", "Crags", "Moor"] },
  winter: { name: "Frozen", ground: "snow", mix: [{ terrain: "grass", share: 0.16, low: true }], outcrops: 0.06, caps: true, forest: 0.08, ponds: 0.4, pond: "ice", swamp: 0, lava: 0, scenery: [4, 4, 2, 0], places: ["Wastes", "Reach", "Pass", "Drifts"] },
  marsh: { name: "Sunken", ground: "grass", mix: [{ terrain: "sand", share: 0.04, low: true }], outcrops: 0.02, caps: true, forest: 0.24, ponds: 0.7, pond: "water", swamp: 0.5, lava: 0, scenery: [6, 1, 2, 1], places: ["Fen", "Mire", "Marsh", "Bog"] },
  arid: { name: "Sunburnt", ground: "sand", mix: [{ terrain: "grass", share: 0.15, low: true }], outcrops: 0.1, caps: false, forest: 0.03, ponds: 0.15, pond: "water", swamp: 0, lava: 0.5, scenery: [1, 4, 4, 2], places: ["Dunes", "Badlands", "Barrens", "Flats"] },
};

/** Terrain no scenery stands on, and no start zone is near. */
const WET = new Set(["water", "swamp"]);
const HAZARD = new Set(["water", "swamp", "lava", "ice"]);
const isLiquid = (c: Cell) => TERRAIN_TABLE.get(c.terrain)?.liquid === true;

/** What the player called each choice, for the map's description. */
export function describeRandomMap(o: Omit<RandomMapOptions, "seed">): string {
  const ground = { flat: "flat", moderate: "rolling", mountainous: "mountainous" }[o.relief];
  return `A random ${MAP_SIZES[o.size].name.toLowerCase()} battlefield: ${ground} ground and ${MAP_COVERS[o.cover].name.toLowerCase()} cover, for ${o.players === 2 ? "2" : `2 to ${o.players}`} players.`;
}

/** The most players a size can host, and whether a choice of players fits it. */
export function sizeFits(size: MapSize, players: number): boolean {
  return players >= 2 && players <= MAP_SIZES[size].maxPlayers;
}

/** Make a random map. Throws if the choices cannot be met (too many players for the size). */
export function generateMap(o: RandomMapOptions): MapDefinition {
  if (!sizeFits(o.size, o.players)) throw new Error(`A ${o.size} map hosts 2 to ${MAP_SIZES[o.size].maxPlayers} players`);
  for (let attempt = 0; attempt < 40; attempt++) {
    // Later attempts make the ground a little gentler, so a hard combination of choices still ends.
    const map = attemptMap(o, new Rng(mixSeed(o.seed, attempt)), Math.max(0.4, 1 - Math.max(0, attempt - 15) * 0.05));
    if (map) return map;
  }
  throw new Error("No map could be made from these choices");
}

function mixSeed(seed: number, attempt: number): number {
  let h = (seed >>> 0) ^ Math.imul(attempt + 1, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

// ---------------------------------------------------------------------------
// The board as a grid of cells

interface Cell {
  readonly i: number;
  readonly hex: Hex;
  readonly col: number;
  readonly row: number;
  readonly x: number;
  readonly z: number;
  /** Neighbour by direction (DIRECTIONS order), or -1 off the board. */
  readonly next: number[];
  elev: number;
  terrain: string;
  /** The ground under the top: what the sides of a raised hex show near its top. */
  ground: string;
  zone: number;
  river: boolean;
  road: boolean;
  /** A ford across the river: shallow ground at the river's level. */
  ford: boolean;
  /** Under a bridge: the deck stands at `DECK`. */
  deck: boolean;
  /** Its height may not change any more (start zones, the river, bridges and their ends). */
  pinned: boolean;
  scenery: boolean;
}

class Grid {
  readonly cells: Cell[] = [];
  private readonly byKey = new Map<string, number>();

  constructor(
    readonly cols: number,
    readonly rows: number,
  ) {
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const h = hex(col - Math.floor(row / 2), row);
        const { x, z } = hexToWorld(h);
        this.byKey.set(hexKey(h), this.cells.length);
        this.cells.push({ i: this.cells.length, hex: h, col, row, x, z, next: [], elev: 1, terrain: "grass", ground: "grass", zone: -1, river: false, road: false, ford: false, deck: false, pinned: false, scenery: false });
      }
    }
    for (const c of this.cells) {
      for (const d of DIRECTIONS) c.next.push(this.at({ q: c.hex.q + d.q, r: c.hex.r + d.r }) ?? -1);
    }
  }

  at(h: Hex): number | undefined {
    return this.byKey.get(hexKey(h));
  }

  neighbours(c: Cell): Cell[] {
    return c.next.filter((n) => n >= 0).map((n) => this.cells[n]!);
  }

  /** The cell nearest a point of the board. */
  nearest(x: number, z: number): Cell {
    let best = this.cells[0]!;
    let gap = Infinity;
    for (const c of this.cells) {
      const d = (c.x - x) ** 2 + (c.z - z) ** 2;
      if (d < gap) {
        gap = d;
        best = c;
      }
    }
    return best;
  }

  /** Steps from the nearest of `from` to every cell (through every cell). */
  steps(from: readonly Cell[]): number[] {
    const out = this.cells.map(() => Infinity);
    const queue: number[] = [];
    for (const c of from) {
      out[c.i] = 0;
      queue.push(c.i);
    }
    for (let k = 0; k < queue.length; k++) {
      const c = this.cells[queue[k]!]!;
      for (const n of c.next) {
        if (n >= 0 && out[n] === Infinity) {
          out[n] = out[c.i]! + 1;
          queue.push(n);
        }
      }
    }
    return out;
  }
}

/** A figure's standing height in a cell: on a bridge, the deck. */
const standAt = (c: Cell) => (c.deck ? DECK : c.elev);
const moveCost = (c: Cell) => (c.deck ? 1 : (TERRAIN_TABLE.get(c.terrain)?.moveCost ?? 1));
/** Can a figure step from `a` to `b`? Scenery blocks; a climb may be at most `CLIMB` levels. */
const canStep = (a: Cell, b: Cell) => !b.scenery && standAt(b) - standAt(a) <= CLIMB;

/** Walking cost from the `from` cells to every cell (Dijkstra; `reverse` walks into them instead). */
function walk(grid: Grid, from: readonly Cell[], reverse = false): number[] {
  const cost = grid.cells.map(() => Infinity);
  const heap = new MinHeap();
  for (const c of from) {
    cost[c.i] = 0;
    heap.push(c.i, 0);
  }
  for (let item = heap.pop(); item; item = heap.pop()) {
    const [i, d] = item;
    if (d > cost[i]!) continue;
    const c = grid.cells[i]!;
    for (const n of c.next) {
      if (n < 0) continue;
      const m = grid.cells[n]!;
      const ok = reverse ? canStep(m, c) : canStep(c, m);
      if (!ok) continue;
      const step = reverse ? moveCost(c) + Math.max(0, standAt(c) - standAt(m)) : moveCost(m) + Math.max(0, standAt(m) - standAt(c));
      if (d + step < cost[n]!) {
        cost[n] = d + step;
        heap.push(n, d + step);
      }
    }
  }
  return cost;
}

class MinHeap {
  private readonly items: [number, number][] = [];
  push(i: number, d: number): void {
    const a = this.items;
    a.push([i, d]);
    for (let k = a.length - 1; k > 0; ) {
      const p = (k - 1) >> 1;
      if (a[p]![1] <= a[k]![1]) break;
      [a[p], a[k]] = [a[k]!, a[p]!];
      k = p;
    }
  }
  pop(): [number, number] | undefined {
    const a = this.items;
    if (a.length === 0) return undefined;
    const top = a[0]!;
    const last = a.pop()!;
    if (a.length > 0) {
      a[0] = last;
      for (let k = 0; ; ) {
        const l = 2 * k + 1;
        const r = l + 1;
        let m = k;
        if (l < a.length && a[l]![1] < a[m]![1]) m = l;
        if (r < a.length && a[r]![1] < a[m]![1]) m = r;
        if (m === k) break;
        [a[m], a[k]] = [a[k]!, a[m]!];
        k = m;
      }
    }
    return top;
  }
}

// ---------------------------------------------------------------------------
// Making one map

function attemptMap(o: RandomMapOptions, rng: Rng, gentle: number): MapDefinition | null {
  const size = MAP_SIZES[o.size];
  const relief = RELIEFS[o.relief];
  const grid = new Grid(size.cols, size.rows);
  const climate = pickClimate(o.relief, rng);
  const look = CLIMATES[climate];

  const zones = placeZones(grid, o.players, rng);
  if (!zones) return null;
  const zoneCells = zones.flat();
  const nearZone = grid.steps(zoneCells);
  const middle = grid.nearest((grid.cells.at(-1)!.x + grid.cells[0]!.x) / 2, (grid.cells.at(-1)!.z + grid.cells[0]!.z) / 2);

  raiseGround(grid, relief, gentle, nearZone, rng);
  for (const c of zoneCells) c.pinned = true;
  if (rng.float() < relief.river && !cutRiver(grid, o.size, nearZone, rng)) return null;
  smooth(grid, relief.step);
  openPasses(grid, zones, middle, relief.step);
  if (rng.float() < (o.relief === "mountainous" ? 0.5 : 0.65)) buildRoads(grid, zones, middle, relief.step);
  addPonds(grid, look, nearZone, rng);
  settleLiquid(grid, relief.step);
  paint(grid, look, relief, nearZone, rng);
  // Painting a marsh lays swamp over uneven ground, so liquid is settled again.
  settleLiquid(grid, relief.step);

  // Before scenery: every start zone must reach the middle and back, about as quickly as the others.
  if (!fairAndOpen(grid, zones, middle, relief.reach)) return null;
  placeScenery(grid, o.cover, look, zones, middle, nearZone, rng);
  if (!fairAndOpen(grid, zones, middle, relief.reach)) return null;

  const map = toMap(grid, zones, o, look, rng);
  const { issues } = buildBoard(map);
  return issues.some((i) => i.severity === "error") ? null : map;
}

function pickClimate(relief: MapRelief, rng: Rng): Climate {
  const weights: [Climate, number][] =
    relief === "mountainous"
      ? [["temperate", 2], ["highland", 4], ["winter", 3], ["marsh", 1], ["arid", 2]]
      : [["temperate", 4], ["highland", 2], ["winter", 2], ["marsh", 2], ["arid", 2]];
  return pick(weights, rng);
}

function pick<T>(weights: readonly (readonly [T, number])[], rng: Rng): T {
  let roll = rng.float() * weights.reduce((n, [, w]) => n + w, 0);
  for (const [item, w] of weights) {
    roll -= w;
    if (roll < 0) return item;
  }
  return weights[weights.length - 1]![0];
}

const between = (rng: Rng, [a, b]: readonly [number, number]) => a + rng.float() * (b - a);

/**
 * Start zones on the edge of the board, in clockwise order, at the corners and the middles of the
 * short sides, which are about as far from the middle as each other: two players take opposite
 * corners or the two short sides, three a short side and the far corners, four the corners, and
 * five or six the corners (moved a little along the long sides) and one or both short sides.
 * Each zone is the `ZONE_HEXES` hexes nearest its point.
 */
function placeZones(grid: Grid, players: number, rng: Rng): Cell[][] | null {
  const { cols, rows } = grid;
  const at = (col: number, row: number) => grid.cells[row * cols + col]!;
  const inset = players >= 5 ? Math.round(cols * 0.2) : 0;
  const mid = Math.floor(rows / 2);
  // Clockwise from the top left: top left, top right, right side, bottom right, bottom left, left side.
  const spots = [at(inset, 0), at(cols - 1 - inset, 0), at(cols - 1, mid), at(cols - 1 - inset, rows - 1), at(inset, rows - 1), at(0, mid)];
  const flip = rng.float() < 0.5;
  const chosen: Record<number, number[]> = {
    2: flip ? [0, 3] : [2, 5],
    3: flip ? [1, 3, 5] : [0, 2, 4],
    4: [0, 1, 3, 4],
    5: flip ? [0, 1, 2, 3, 4] : [0, 1, 3, 4, 5],
    6: [0, 1, 2, 3, 4, 5],
  };
  const points = chosen[players]!.map((k) => spots[k]!);
  const taken = new Set<number>();
  const zones: Cell[][] = [];
  for (const anchor of points) {
    const zone = [...grid.cells]
      .filter((c) => !taken.has(c.i))
      .sort((a, b) => (a.x - anchor.x) ** 2 + (a.z - anchor.z) ** 2 - ((b.x - anchor.x) ** 2 + (b.z - anchor.z) ** 2) || a.i - b.i)
      .slice(0, ZONE_HEXES);
    zone.forEach((c) => {
      taken.add(c.i);
      c.zone = zones.length;
    });
    zones.push(zone);
  }
  // Two players start at least 12 hexes apart; with more, no two zones touch.
  const gap = (a: Cell[], b: Cell[]) => Math.min(...a.flatMap((x) => b.map((y) => hexDist(x.hex, y.hex))));
  const two = layoutFor(players, 2);
  if (gap(zones[two[0]!]!, zones[two[1]!]!) < 12) return null;
  for (let a = 0; a < zones.length; a++) for (let b = a + 1; b < zones.length; b++) if (gap(zones[a]!, zones[b]!) < 3) return null;
  return zones;
}

function hexDist(a: Hex, b: Hex): number {
  return (Math.abs(a.q - b.q) + Math.abs(a.r - b.r) + Math.abs(a.q + a.r - b.q - b.r)) / 2;
}

/** The zones a game of `count` players uses, of `zones` round the edge: spread as evenly as can be. */
export function layoutFor(zones: number, count: number): number[] {
  return Array.from({ length: count }, (_, k) => Math.round((k * zones) / count) % zones);
}

/** Hills (and ridges, for mountains) as a sum of rounded bumps, kept low near the start zones. */
function raiseGround(grid: Grid, relief: Relief, gentle: number, nearZone: readonly number[], rng: Rng): void {
  const bumps: { x: number; z: number; h: number; s: number }[] = [];
  const span = { x: grid.cells.at(-1)!.x, z: grid.cells.at(-1)!.z };
  const hills = Math.round(grid.cells.length * relief.hills);
  for (let k = 0; k < hills; k++) {
    bumps.push({ x: rng.float() * span.x, z: rng.float() * span.z, h: between(rng, relief.height), s: between(rng, relief.spread) * 1.6 });
  }
  const ridges = Math.round(between(rng, relief.ridges));
  for (let k = 0; k < ridges; k++) {
    const a = { x: rng.float() * span.x, z: rng.float() * span.z };
    const angle = rng.float() * Math.PI;
    const length = (0.3 + rng.float() * 0.4) * Math.max(span.x, span.z);
    const height = relief.top * (0.55 + rng.float() * 0.35);
    for (let t = 0; t <= 1; t += 0.12) {
      bumps.push({ x: a.x + Math.cos(angle) * length * (t - 0.5), z: a.z + Math.sin(angle) * length * (t - 0.5), h: height * (0.7 + rng.float() * 0.3), s: 2.2 + rng.float() * 1.5 });
    }
  }
  for (const c of grid.cells) {
    let f = 0;
    for (const b of bumps) f = Math.max(f, b.h * Math.exp(-(((c.x - b.x) ** 2 + (c.z - b.z) ** 2) / (b.s * b.s))));
    // Bumps overlap into a ridge rather than stacking up; a little texture on top.
    const raw = 1 + f * gentle + (rng.float() - 0.5) * 0.6;
    const nearCap = 1 + Math.floor(Math.max(0, nearZone[c.i]! - 1) * relief.rise);
    c.elev = Math.max(1, Math.min(relief.top, nearCap, Math.round(raw)));
  }
}

/**
 * Keep neighbours within `step` levels of each other by lowering the higher one (a pinned cell's
 * height stays, and its neighbours give way).
 */
function smooth(grid: Grid, step: number): void {
  for (let changed = true, guard = 0; changed && guard < 200; guard++) {
    changed = false;
    for (const c of grid.cells) {
      for (const n of grid.neighbours(c)) {
        const limit = c.pinned || n.pinned ? Math.min(step, 2) : step;
        if (n.elev - c.elev > limit && !n.pinned) {
          n.elev = c.elev + limit;
          changed = true;
        } else if (n.elev - c.elev > limit && n.pinned && !c.pinned) {
          c.elev = n.elev - limit;
          changed = true;
        }
      }
    }
  }
}

/**
 * A river from one edge of the board to another, kept away from the start zones, one or two
 * hexes wide. Returns false when there is no way for it between the zones.
 */
function cutRiver(grid: Grid, size: MapSize, nearZone: readonly number[], rng: Rng): boolean {
  const edges = grid.cells.filter((c) => (c.col === 0 || c.row === 0 || c.col === grid.cols - 1 || c.row === grid.rows - 1) && nearZone[c.i]! >= 4);
  if (edges.length < 2) return false;
  const from = edges[rng.int(0, edges.length - 1)]!;
  const far = edges.filter((c) => hexDist(c.hex, from.hex) >= Math.min(grid.cols, grid.rows) * 0.9);
  if (far.length === 0) return false;
  const to = far[rng.int(0, far.length - 1)]!;
  // The cheapest way along low ground, with a little wandering.
  const noise = grid.cells.map(() => rng.float() * 3);
  const cost = grid.cells.map(() => Infinity);
  const back = grid.cells.map(() => -1);
  const heap = new MinHeap();
  cost[from.i] = 0;
  heap.push(from.i, 0);
  for (let item = heap.pop(); item; item = heap.pop()) {
    const [i, d] = item;
    if (d > cost[i]! || i === to.i) continue;
    for (const n of grid.cells[i]!.next) {
      if (n < 0 || nearZone[n]! < 3) continue;
      const step = 1 + grid.cells[n]!.elev * 2 + noise[n]!;
      if (d + step < cost[n]!) {
        cost[n] = d + step;
        back[n] = i;
        heap.push(n, d + step);
      }
    }
  }
  if (cost[to.i] === Infinity) return false;
  const path: Cell[] = [];
  for (let i = to.i; i >= 0; i = back[i]!) path.push(grid.cells[i]!);
  const wide = size === "large" ? 1 : size === "medium" ? 0.5 : 0;
  let side = rng.int(0, 5);
  for (const [k, c] of path.entries()) {
    const banks = [c];
    if (rng.float() < wide) {
      if (k % 5 === 0) side = (side + rng.int(5, 7)) % 6;
      const n = c.next[side]!;
      if (n >= 0 && nearZone[n]! >= 3) banks.push(grid.cells[n]!);
    }
    for (const b of banks) {
      b.river = true;
      b.elev = 1;
      b.terrain = "water";
      b.pinned = true;
    }
  }
  return true;
}

/**
 * Make sure a figure can walk from every start zone to the middle and back: where it cannot,
 * cut a way through, lowering the ground along it so no climb on it is over 2 levels.
 */
function openPasses(grid: Grid, zones: readonly Cell[][], middle: Cell, step: number): void {
  for (const zone of zones) {
    if (walk(grid, zone)[middle.i]! < Infinity && walk(grid, zone, true)[middle.i]! < Infinity) continue;
    // The way with the least climbing, then cut it down.
    const cost = grid.cells.map(() => Infinity);
    const back = grid.cells.map(() => -1);
    const heap = new MinHeap();
    for (const c of zone) {
      cost[c.i] = 0;
      heap.push(c.i, 0);
    }
    for (let item = heap.pop(); item; item = heap.pop()) {
      const [i, d] = item;
      if (d > cost[i]!) continue;
      const c = grid.cells[i]!;
      for (const m of grid.neighbours(c)) {
        const step = 1 + Math.abs(m.elev - c.elev) ** 2;
        if (d + step < cost[m.i]!) {
          cost[m.i] = d + step;
          back[m.i] = i;
          heap.push(m.i, d + step);
        }
      }
    }
    const path: Cell[] = [];
    for (let i = middle.i; i >= 0; i = back[i]!) path.push(grid.cells[i]!);
    path.reverse();
    for (let k = 1; k < path.length; k++) {
      const a = path[k - 1]!;
      const b = path[k]!;
      if (b.elev - a.elev > 2 && !b.pinned) b.elev = a.elev + 2;
      if (a.elev - b.elev > 2 && !b.pinned) b.elev = a.elev - 2;
    }
    // The pass keeps its height; the ground beside it gives way.
    for (const c of path) c.pinned = true;
    smooth(grid, step);
  }
}

/**
 * Roads from each start zone to the middle, the cheapest way over gentle ground. A road crosses
 * the river by a bridge (up to 3 hexes of water, straight across) or else a ford. Along a road no
 * climb is over 1 level.
 */
function buildRoads(grid: Grid, zones: readonly Cell[][], middle: Cell, step: number): void {
  if (middle.river) return;
  for (const zone of zones) {
    // Start from the zone's hex nearest the middle.
    const start = [...zone].sort((a, b) => hexDist(a.hex, middle.hex) - hexDist(b.hex, middle.hex) || a.i - b.i)[0]!;
    const cost = grid.cells.map(() => Infinity);
    const back = grid.cells.map(() => -1);
    /** How a cell was reached: a bridge (the water cells it spans) or a step. */
    const span = new Map<number, Cell[]>();
    const heap = new MinHeap();
    cost[start.i] = 0;
    heap.push(start.i, 0);
    for (let item = heap.pop(); item; item = heap.pop()) {
      const [i, d] = item;
      if (d > cost[i]! || i === middle.i) continue;
      const c = grid.cells[i]!;
      for (let dir = 0; dir < 6; dir++) {
        const n = c.next[dir]!;
        if (n < 0) continue;
        let m = grid.cells[n]!;
        let extra = 0;
        let over: Cell[] = [];
        if (m.river && !m.ford) {
          // A bridge straight across, landing on dry ground.
          over = [m];
          while (over.length < 4 && m.next[dir]! >= 0 && grid.cells[m.next[dir]!]!.river) {
            m = grid.cells[m.next[dir]!]!;
            over.push(m);
          }
          const land = m.next[dir]! >= 0 ? grid.cells[m.next[dir]!]! : null;
          if (over.length > 3 || !land || land.river || land.zone >= 0 || c.zone >= 0) continue;
          // Cross by an existing bridge as it is, or build one well clear of the others.
          const old = over.filter((w) => w.deck).length;
          if (old > 0 && (old < over.length || !c.pinned || !land.pinned)) continue;
          if (old === 0 && over.some((w) => grid.neighbours(w).some((x) => x.deck))) continue;
          m = land;
          extra = over.length * 3;
        } else if (m.scenery) continue;
        const climb = Math.abs(m.elev - c.elev);
        const s = 1 + climb * 3 + (m.elev > 6 ? 4 : 0) + extra;
        if (d + s < cost[m.i]!) {
          cost[m.i] = d + s;
          back[m.i] = i;
          if (over.length) span.set(m.i, over);
          else span.delete(m.i);
          heap.push(m.i, d + s);
        }
      }
    }
    if (cost[middle.i] === Infinity) continue;
    const path: Cell[] = [];
    for (let i = middle.i; i >= 0; i = back[i]!) path.push(grid.cells[i]!);
    path.reverse();
    for (const [k, c] of path.entries()) {
      if (c.zone >= 0) continue;
      c.road = true;
      const over = span.get(c.i);
      if (over) {
        // Both ends of the bridge stand at the deck's height.
        for (const w of over) w.deck = true;
        const before = path[k - 1]!;
        for (const end of [before, c]) {
          if (end.zone >= 0) continue;
          end.elev = DECK;
          end.pinned = true;
        }
      }
    }
    // Along the road the ground rises or falls at most a level a hex (towards the bridge ends and zones).
    for (let pass = 0; pass < 4; pass++) {
      for (let k = 1; k < path.length; k++) level(path[k - 1]!, path[k]!);
      for (let k = path.length - 2; k >= 0; k--) level(path[k + 1]!, path[k]!);
    }
    for (const c of path) if (c.zone < 0) c.pinned = true;
    smooth(grid, step);
  }
}

/** Bring `b` within a level of `a`, unless `b` cannot move. */
function level(a: Cell, b: Cell): void {
  if (b.pinned) return;
  if (b.elev > a.elev + 1) b.elev = a.elev + 1;
  else if (b.elev < a.elev - 1) b.elev = a.elev - 1;
}

/** Ponds (or ice, or swamp) in low ground away from the zones, and lava pools on hot hills. */
function addPonds(grid: Grid, look: ClimateLook, nearZone: readonly number[], rng: Rng): void {
  const pool = (count: number, terrain: string, low: boolean) => {
    for (let k = 0; k < count; k++) {
      const spots = grid.cells.filter((c) => nearZone[c.i]! >= 4 && !c.river && !c.road && !c.deck && (low ? c.elev <= 2 : c.elev >= 2));
      if (spots.length === 0) return;
      let c = spots[rng.int(0, spots.length - 1)]!;
      const size = rng.int(2, 6);
      const ground = c.elev;
      for (let n = 0; n < size; n++) {
        if (!c.road && !c.deck && !c.river && nearZone[c.i]! >= 3 && c.elev === ground) {
          c.terrain = terrain;
          c.pinned = true;
        }
        const next = grid.neighbours(c).filter((m) => m.elev === ground);
        if (next.length === 0) break;
        c = next[rng.int(0, next.length - 1)]!;
      }
    }
  };
  const area = grid.cells.length / 100;
  pool(Math.round(area * look.ponds * (0.5 + rng.float())), look.pond, true);
  if (look.lava > 0 && grid.cells.some((c) => c.elev >= 3)) pool(Math.round(area * look.lava * rng.float()), "lava", false);
}

/**
 * Liquid lies level and is held in by the ground round it: each stretch of water, swamp or lava
 * sinks to the lowest ground beside it, or to the bottom level where it meets the edge of the
 * board. Ground left standing too high over it is then lowered as `smooth` does, which may open the
 * side of another pool, so this goes on until every pool is held in.
 */
function settleLiquid(grid: Grid, step: number): void {
  for (let sank = true; sank; ) {
    sank = false;
    const seen = new Set<number>();
    for (const start of grid.cells) {
      if (!isLiquid(start) || seen.has(start.i)) continue;
      const pool = [start];
      seen.add(start.i);
      let level = start.elev;
      for (const c of pool) {
        if (c.next.some((n) => n < 0)) level = 1;
        for (const n of grid.neighbours(c)) {
          level = Math.min(level, n.elev);
          if (!isLiquid(n) || seen.has(n.i)) continue;
          seen.add(n.i);
          pool.push(n);
        }
      }
      for (const c of pool) {
        c.pinned = true;
        if (c.elev === level) continue;
        c.elev = level;
        sank = true;
      }
    }
    if (sank) smooth(grid, step);
  }
}

/**
 * The top of each hex. The climate's ground, with other grounds in patches across the land (a
 * smooth noise field picks where); rock outcrops, most of them on high and steep ground; bare rock
 * and snow caps on the heights; forest patches; a little sand by the water; swamp in a marsh.
 */
function paint(grid: Grid, look: ClimateLook, relief: Relief, nearZone: readonly number[], rng: Rng): void {
  const patches = blobs(grid, rng, look.forest);
  const marsh = blobs(grid, rng, look.swamp * 0.3);
  const open = (c: Cell) => c.zone < 0 && !c.river && !c.road && !(HAZARD.has(c.terrain) && c.pinned);
  // The ground: the climate's own, then each other ground where its field is highest.
  for (const c of grid.cells) c.ground = look.ground;
  for (const m of look.mix) {
    const f = field(grid, rng, 6);
    for (const i of highest(grid.cells.filter((c) => open(c) && (!m.low || c.elev <= 2)), (c) => f[c.i]!, m.share * grid.cells.length)) grid.cells[i]!.ground = m.terrain;
  }
  // Rock outcrops: a field of their own, leaning to high and steep ground.
  const rough = field(grid, rng, 4);
  const steep = (c: Cell) => Math.max(0, ...grid.neighbours(c).map((n) => Math.abs(n.elev - c.elev)));
  const crops = highest(grid.cells.filter(open), (c) => rough[c.i]! + 0.03 * c.elev + 0.07 * steep(c), look.outcrops * grid.cells.length);
  for (const c of grid.cells) {
    if (c.river) {
      c.terrain = c.ford ? "sand" : "water";
      continue;
    }
    if (c.road) {
      c.terrain = "road";
      continue;
    }
    if (HAZARD.has(c.terrain) && c.pinned) continue; // a pond or pool
    let t: string = c.ground;
    if (c.elev >= relief.capFrom) t = look.caps ? "snow" : "rock";
    else if (c.elev >= relief.rockFrom || crops.has(c.i)) t = "rock";
    else if (c.zone < 0 && patches[c.i] && c.ground !== "sand") t = "forest";
    // Now and then a sandy shore by the water (not in the snow).
    if (c.zone < 0 && c.elev <= 2 && t === c.ground && t !== "snow" && grid.neighbours(c).some((n) => WET.has(n.terrain) || n.river) && rng.float() < 0.18) t = "sand";
    if (c.zone < 0 && nearZone[c.i]! >= 3 && c.elev <= 2 && marsh[c.i]) t = "swamp";
    c.terrain = t;
  }
  // Fords: a short straight way across the river at its own level, where no bridge is.
  const fords = Math.max(1, Math.round(grid.cells.length / 400));
  for (let k = 0, tries = 0; k < fords && tries < 200; tries++) {
    const water = grid.cells.filter((c) => c.river && !c.deck && !c.ford);
    if (water.length === 0) break;
    const c = water[rng.int(0, water.length - 1)]!;
    if (grid.cells.some((o) => o.deck && hexDist(o.hex, c.hex) < 5)) continue;
    for (let dir = 0; dir < 3; dir++) {
      const line = across(grid, c, dir);
      if (!line) continue;
      for (const w of line) {
        w.ford = true;
        w.terrain = "sand";
      }
      k++;
      break;
    }
  }
}

/** The water hexes straight across the river through `c`, if dry ground is at both ends within 3. */
function across(grid: Grid, c: Cell, dir: number): Cell[] | null {
  const line = [c];
  for (const d of [dir, (dir + 3) % 6]) {
    let m = c;
    for (;;) {
      const n = m.next[d]!;
      if (n < 0) return null;
      m = grid.cells[n]!;
      if (!m.river) break;
      line.push(m);
      if (line.length > 3) return null;
    }
    if (m.elev > 2 || m.deck) return null;
  }
  return line;
}

/** Patches covering about `share` of the board, as a mask. */
function blobs(grid: Grid, rng: Rng, share: number): boolean[] {
  const mask = grid.cells.map(() => false);
  if (share <= 0) return mask;
  const want = grid.cells.length * share;
  let have = 0;
  for (let guard = 0; have < want && guard < 500; guard++) {
    let c = grid.cells[rng.int(0, grid.cells.length - 1)]!;
    const size = rng.int(3, 9);
    for (let k = 0; k < size; k++) {
      if (!mask[c.i]) {
        mask[c.i] = true;
        have++;
      }
      const next = grid.neighbours(c);
      c = next[rng.int(0, next.length - 1)]!;
    }
  }
  return mask;
}

/** A smooth field over the board from 0 to 1: value noise with features about `scale` hexes across, and finer ones on top. */
function field(grid: Grid, rng: Rng, scale: number): number[] {
  const layer = (size: number) => {
    const w = Math.ceil(grid.cols / size) + 2;
    const h = Math.ceil(grid.rows / size) + 2;
    const lattice = Array.from({ length: w * h }, () => rng.float());
    const ease = (t: number) => t * t * (3 - 2 * t);
    return grid.cells.map((c) => {
      const fx = c.col / size;
      const fz = c.row / size;
      const x = Math.floor(fx);
      const z = Math.floor(fz);
      const tx = ease(fx - x);
      const tz = ease(fz - z);
      const v = (a: number, b: number) => lattice[b * w + a]!;
      const top = v(x, z) + (v(x + 1, z) - v(x, z)) * tx;
      const bottom = v(x, z + 1) + (v(x + 1, z + 1) - v(x, z + 1)) * tx;
      return top + (bottom - top) * tz;
    });
  };
  const coarse = layer(scale);
  const fine = layer(scale / 2.5);
  return coarse.map((v, i) => v * 0.7 + fine[i]! * 0.3);
}

/** The `count` cells of `cells` that score highest (ties by their place on the board). */
function highest(cells: readonly Cell[], score: (c: Cell) => number, count: number): Set<number> {
  const n = Math.max(0, Math.min(cells.length, Math.round(count)));
  return new Set([...cells].sort((a, b) => score(b) - score(a) || a.i - b.i).slice(0, n).map((c) => c.i));
}

/** Every zone reaches the middle and back, the walks are about as long, and most ground can be reached. */
function fairAndOpen(grid: Grid, zones: readonly Cell[][], middle: Cell, reach: number): boolean {
  const hub = grid.cells.filter((c) => hexDist(c.hex, middle.hex) <= 2 && !c.scenery);
  const fromHub = walk(grid, hub);
  const toHub = walk(grid, hub, true);
  const times = zones.map((z) => Math.min(...z.map((c) => toHub[c.i]!)));
  if (times.some((t) => t === Infinity)) return false;
  if (zones.some((z) => z.every((c) => fromHub[c.i] === Infinity))) return false;
  if (Math.max(...times) > Math.min(...times) * FAIRNESS + 2) return false;
  const open = grid.cells.filter((c) => !c.scenery);
  const reached = open.filter((c) => fromHub[c.i]! < Infinity).length;
  return reached >= open.length * reach;
}

/**
 * Scenery as it stands on a real table: trees in copses, boulders in twos and threes, ruined
 * walls together, low walls along open ground. None in or beside a start zone, on a road, a ford
 * or a bridge, in water or on lava, and none that would cut a start zone off from the middle.
 */
function placeScenery(grid: Grid, cover: MapCover, look: ClimateLook, zones: readonly Cell[][], middle: Cell, nearZone: readonly number[], rng: Rng): SceneryPlacement[] {
  const placed: SceneryPlacement[] = [];
  const open = grid.cells.filter((c) => c.zone < 0 && !c.river).length;
  const want = Math.round(open / MAP_COVERS[cover].hexesPerPiece);
  const groups: [number, number][] = look.scenery.map((w, g) => [g, w] as [number, number]).filter(([, w]) => w > 0);
  const hub = grid.cells.filter((c) => hexDist(c.hex, middle.hex) <= 2);
  const stillOpen = () => {
    const from = walk(grid, hub.filter((c) => !c.scenery));
    const to = walk(grid, hub.filter((c) => !c.scenery), true);
    return zones.every((z) => z.some((c) => from[c.i]! < Infinity) && z.some((c) => to[c.i]! < Infinity));
  };
  const free = (c: Cell, group: number) => {
    if (c.scenery || c.zone >= 0 || nearZone[c.i]! < 2 || c.road || c.ford || c.deck || c.river || HAZARD.has(c.terrain)) return false;
    if (hexDist(c.hex, middle.hex) <= 1) return false;
    // Rocks on rock, sand or snow as well as grass; copses where trees grow; walls on level ground.
    if (group === 0) return c.terrain !== "rock" || c.elev < 9;
    return true;
  };
  for (let tries = 0; placed.length < want && tries < want * 25; tries++) {
    const group = pick(groups, rng);
    const anchors = grid.cells.filter((c) => free(c, group));
    if (anchors.length === 0) break;
    const anchor = anchors[rng.int(0, anchors.length - 1)]!;
    const many = group === 0 ? rng.int(2, 5) : group === 1 ? rng.int(1, 3) : group === 2 ? rng.int(1, 3) : rng.int(1, 2);
    for (let k = 0; k < many && placed.length < want; k++) {
      const kind =
        group === 0 ? (rng.float() < 0.22 ? "large-tree" : "tree") : group === 1 ? "boulder" : group === 2 ? pick([["wall", 3], ["small-ruin", 2], ["large-wall", 1]] as const, rng) : "low-wall";
      const near = grid.cells.filter((c) => hexDist(c.hex, anchor.hex) <= 2 && free(c, group));
      if (near.length === 0) break;
      const at = near[rng.int(0, near.length - 1)]!;
      const rules = SCENERY_TABLE.get(kind)!;
      const rotation = rules.footprint ? rng.int(0, 5) : 0;
      const cells = (rules.footprint ? footprintCells(rules.footprint, at.hex, rotation) : [at.hex]).map((h) => grid.at(h));
      if (cells.some((i) => i === undefined)) continue;
      const spots = cells.map((i) => grid.cells[i!]!);
      if (spots.some((c) => !free(c, group) || c.elev !== at.elev)) continue;
      for (const c of spots) c.scenery = true;
      if (!stillOpen()) {
        for (const c of spots) c.scenery = false;
        continue;
      }
      placed.push({ id: "", kind, hex: at.hex, elevation: at.elev, ...(rules.footprint ? { rotation } : {}) });
    }
  }
  sceneryOf.set(grid, placed);
  return placed;
}

/** The scenery placed on a grid, read back when the map is written. */
const sceneryOf = new WeakMap<Grid, SceneryPlacement[]>();

// ---------------------------------------------------------------------------
// Writing the map

/** Shapes to cover a layer with, biggest first, and the turns worth trying. */
const COVERING: readonly [ShapeId, readonly number[]][] = [
  ["slab24", [0]],
  ["flower7", [0]],
  ["rhombus4", [0, 1, 2, 3, 4, 5]],
  ["line3", [0, 1, 2]],
  ["triangle3", [0, 1, 2, 3, 4, 5]],
  ["double", [0, 1, 2]],
  ["single", [0]],
];

function toMap(grid: Grid, zones: readonly Cell[][], o: RandomMapOptions, look: ClimateLook, rng: Rng): MapDefinition {
  // Each column is solid up to its top.
  const layers = new Map<string, Hex[]>();
  const add = (layer: number, terrain: string, h: Hex) => {
    const key = `${layer}|${terrain}`;
    const list = layers.get(key) ?? [];
    list.push(h);
    layers.set(key, list);
  };
  for (const c of grid.cells) {
    for (let layer = 0; layer < c.elev; layer++) {
      const top = layer === c.elev - 1;
      // The top in its terrain; the three layers under it in the hex's own ground (rock under rock and
      // lava); rock deeper down.
      add(layer, top ? c.terrain : layer >= c.elev - 4 && c.terrain !== "rock" && c.terrain !== "lava" ? c.ground : "rock", c.hex);
    }
  }
  const pieces: PlacedPiece[] = [];
  for (const [key, hexes] of [...layers.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) {
    const [layerText, terrain] = key.split("|") as [string, string];
    const layer = Number(layerText);
    const left = new Set(hexes.map(hexKey));
    const order = [...hexes].sort((a, b) => a.r - b.r || a.q - b.q);
    for (const h of order) {
      if (!left.has(hexKey(h))) continue;
      for (const [shape, turns] of COVERING) {
        const turn = turns.find((t) => shapeCells(shape, h, t).every((x) => left.has(hexKey(x))));
        if (turn === undefined) continue;
        for (const x of shapeCells(shape, h, turn)) left.delete(hexKey(x));
        pieces.push({ id: `p${pieces.length + 1}`, shape, terrain, origin: h, rotation: turn, layer });
        break;
      }
    }
  }
  // Bridges: a road deck over the water, a straight run from one bank to the other.
  const decks = grid.cells.filter((c) => c.deck);
  const done = new Set<number>();
  for (const c of decks) {
    if (done.has(c.i)) continue;
    let run: Cell[] = [c];
    let dir = -1;
    for (let d = 0; d < 6 && dir < 0; d++) {
      const n = c.next[d]!;
      if (n >= 0 && grid.cells[n]!.deck) dir = d;
    }
    if (dir >= 0) {
      // Walk back to the run's first deck hex, then along it.
      let first = c;
      while (first.next[(dir + 3) % 6]! >= 0 && grid.cells[first.next[(dir + 3) % 6]!]!.deck) first = grid.cells[first.next[(dir + 3) % 6]!]!;
      run = [first];
      while (run[run.length - 1]!.next[dir]! >= 0 && grid.cells[run[run.length - 1]!.next[dir]!]!.deck) run.push(grid.cells[run[run.length - 1]!.next[dir]!]!);
    }
    for (const x of run) done.add(x.i);
    const shape: ShapeId = run.length === 1 ? "single" : run.length === 2 ? "double" : "line3";
    pieces.push({ id: `p${pieces.length + 1}`, shape, terrain: "road", origin: run[0]!.hex, rotation: dir >= 0 ? dir : 0, layer: DECK - 1 });
  }
  const scenery = (sceneryOf.get(grid) ?? []).map((s, k) => ({ ...s, id: `s${k + 1}` }));
  const layouts: Record<string, number[]> = {};
  for (let n = 2; n <= zones.length; n++) layouts[String(n)] = layoutFor(zones.length, n);
  const place = look.places[rng.int(0, look.places.length - 1)]!;
  return {
    formatVersion: 1,
    id: `${RANDOM_MAP_PREFIX}${o.size[0]}${o.relief[0]}${o.cover[0]}${o.players}-${(o.seed >>> 0).toString(36)}`,
    name: `${look.name} ${place}`,
    description: `${describeRandomMap(o)} Map number ${o.seed >>> 0}.`,
    pieces,
    scenery,
    startZones: zones.map((z, seat) => ({ seat, hexes: z.map((c) => c.hex) })),
    layouts,
    growZones: true,
  };
}
