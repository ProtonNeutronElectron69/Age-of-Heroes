import { HEX_SIZE, LEVEL_HEIGHT, hexKey, hexToWorld, type Cell } from "@aoh/rules";
import { HEX_GAP } from "./scale";

/**
 * The detailed look's small touches at High: a slight shade on each tile, so a field of grass is
 * not one flat colour, and decorations on the tiles' tops: grass tufts, pebbles and worn edges.
 * Pure and seeded by each cell's place, so a map always looks the same and nothing flickers.
 * `BoardScene` draws them (`TileDecals`), one instanced mesh for each kind.
 */

/** A number from 0 to 1 for a cell and a salt: the same every time. */
export function cellNoise(q: number, r: number, layer: number, salt: number): number {
  let h = Math.imul(q, 73856093) ^ Math.imul(r, 19349663) ^ Math.imul(layer, 83492791) ^ Math.imul(salt + 1, 2654435761);
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** How far a tile's shade may move from its terrain's: brighter or darker, and a little warmer or cooler. */
export const SHADE_RANGE = { brightness: 0.07, warmth: 0.025 } as const;

/** A tile's shade, as red, green and blue factors near 1 that multiply its picture. */
export function tileShade(cell: Pick<Cell, "hex" | "layer">): [number, number, number] {
  const { q, r } = cell.hex;
  const light = 1 + (cellNoise(q, r, cell.layer, 1) * 2 - 1) * SHADE_RANGE.brightness;
  const warm = (cellNoise(q, r, cell.layer, 2) * 2 - 1) * SHADE_RANGE.warmth;
  return [light * (1 + warm), light, light * (1 - warm)];
}

/** One decoration: where it stands (board coordinates, on the tile's top), how it is turned and sized, and its shade. */
export interface Decal {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  /** Turn about the upright, in radians. */
  readonly turn: number;
  readonly scale: number;
  /** Red, green and blue, 0 to 1 (sRGB). */
  readonly color: readonly [number, number, number];
}

export interface TileDecals {
  readonly tufts: Decal[];
  readonly pebbles: Decal[];
  /** A worn band along one side of a tile's top (side 0 runs from the corner towards +z clockwise). */
  readonly wear: Decal[];
}

/** Grounds that grow tufts of grass, and their colours. */
const TUFTS: Record<string, readonly (readonly [number, number, number])[]> = {
  grass: [
    [0.36, 0.56, 0.22],
    [0.44, 0.62, 0.25],
    [0.52, 0.6, 0.27],
  ],
  forest: [
    [0.22, 0.42, 0.2],
    [0.3, 0.48, 0.22],
  ],
  swamp: [
    [0.42, 0.46, 0.24],
    [0.36, 0.42, 0.22],
  ],
};
/** Grounds strewn with pebbles, and their colours. */
const PEBBLES: Record<string, readonly (readonly [number, number, number])[]> = {
  sand: [
    [0.66, 0.58, 0.46],
    [0.55, 0.5, 0.42],
  ],
  road: [
    [0.5, 0.46, 0.4],
    [0.6, 0.55, 0.47],
  ],
  rock: [
    [0.48, 0.47, 0.45],
    [0.6, 0.58, 0.55],
  ],
  snow: [
    [0.52, 0.54, 0.57],
    [0.62, 0.64, 0.67],
  ],
  grass: [[0.52, 0.5, 0.46]],
};
/** Grounds whose edges wear lighter, as painted terrain does where hands and figures rub it. */
const WEAR: Record<string, readonly [number, number, number]> = {
  grass: [0.78, 0.8, 0.55],
  forest: [0.62, 0.7, 0.5],
  sand: [0.97, 0.92, 0.78],
  road: [0.85, 0.78, 0.66],
  rock: [0.85, 0.84, 0.8],
  snow: [1, 1, 1],
};

/** How many of each a tile may have, at most (the noise picks from none up to this). */
export const DECAL_LIMITS = { tufts: 4, pebbles: 3, wear: 2 } as const;

const pick = <T,>(list: readonly T[], n: number): T => list[Math.min(list.length - 1, Math.floor(n * list.length))]!;

/**
 * The decorations on a board's tiles. Only the top tile of each hex has them, and none where
 * scenery stands (`blocked`, by hex key) or on a castle's solid cells. They keep to the outer
 * part of the top, where a figure's base leaves the ground showing.
 */
export function tileDecals(cells: readonly Cell[], blocked: ReadonlySet<string> = new Set()): TileDecals {
  const top = new Map<string, Cell>();
  for (const c of cells) {
    const key = hexKey(c.hex);
    const was = top.get(key);
    if (!was || c.layer > was.layer) top.set(key, c);
  }
  const out: TileDecals = { tufts: [], pebbles: [], wear: [] };
  const rim = HEX_SIZE * HEX_GAP;
  for (const [key, cell] of top) {
    if (cell.scenery || blocked.has(key)) continue;
    const { q, r } = cell.hex;
    const n = (salt: number) => cellNoise(q, r, cell.layer, salt);
    const centre = hexToWorld(cell.hex, HEX_SIZE);
    const y = (cell.layer + 1) * LEVEL_HEIGHT;
    // A spot on the top between half and most of the way to the edge, in the hex's inner circle.
    const spot = (salt: number) => {
      const a = n(salt) * Math.PI * 2;
      const d = rim * (0.5 + n(salt + 1) * 0.3);
      return { x: centre.x + Math.sin(a) * d, z: centre.z + Math.cos(a) * d };
    };
    const tuftColors = TUFTS[cell.terrain];
    if (tuftColors) {
      const count = Math.floor(n(10) * (DECAL_LIMITS.tufts + 1));
      for (let i = 0; i < count; i++) {
        const at = spot(20 + i * 7);
        out.tufts.push({ ...at, y, turn: n(21 + i * 7) * Math.PI * 2, scale: 0.75 + n(22 + i * 7) * 0.5, color: pick(tuftColors, n(23 + i * 7)) });
      }
    }
    const pebbleColors = PEBBLES[cell.terrain];
    if (pebbleColors) {
      const count = Math.floor(n(11) * (DECAL_LIMITS.pebbles + (cell.terrain === "grass" ? -1 : 1)));
      for (let i = 0; i < count; i++) {
        const at = spot(60 + i * 7);
        out.pebbles.push({ ...at, y, turn: n(61 + i * 7) * Math.PI * 2, scale: 0.6 + n(62 + i * 7) * 0.8, color: pick(pebbleColors, n(63 + i * 7)) });
      }
    }
    const wear = WEAR[cell.terrain];
    if (wear) {
      const count = Math.floor(n(12) * (DECAL_LIMITS.wear + 1));
      const first = Math.floor(n(13) * 6);
      for (let i = 0; i < count; i++) {
        // Next to each other, so a corner looks rubbed.
        const side = (first + i) % 6;
        out.wear.push({ x: centre.x, y, z: centre.z, turn: (side * Math.PI) / 3, scale: 0.8 + n(14 + i) * 0.4, color: wear });
      }
    }
  }
  return out;
}
