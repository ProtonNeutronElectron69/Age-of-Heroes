import type { Footprint } from "./shapes";

/**
 * Terrain rules are data. The engine reads these fields; the actual table of
 * terrain types lives in @aoh/content so it can be tuned without code changes.
 */

export type TerrainCategory = "standard" | "special";

export interface TerrainRules {
  readonly id: string;
  readonly name: string;
  readonly category: TerrainCategory;
  /** Flat display colour used until real art exists. */
  readonly color: string;
  /** It flows, so on a map it needs solid ground (or more liquid) all round it (see "spill" in board.ts). */
  readonly liquid?: boolean;
  /** Movement points to move into a hex of this terrain (default 1). */
  readonly moveCost?: number;
  /**
   * Entering a hex of this group from a hex outside the group ends the
   * figure's movement (water and swamp share the "wet" group).
   */
  readonly stopGroup?: string;
  /** Ending a turn here makes the figure roll this attack against itself. */
  readonly endTurnSelfAttack?: { readonly attackDice: number; readonly defenseDice: number };
  /**
   * Games with `swampRoll: "d20"`: ending a turn here rolls a d20 instead; at or below
   * `woundOnOrBelow` the figure takes `wounds` wounds.
   */
  readonly endTurnRoll?: { readonly woundOnOrBelow: number; readonly wounds: number };
  /** Entering this hex triggers a d20 roll; at or below the value, destroyed. */
  readonly entryDestroyOnOrBelow?: number;
  /**
   * Entering this hex triggers a d20 roll; at or below `onOrBelow` the figure slips and slides
   * `slideHexes` further. Games with `iceSlip: "stop"` slip at or below `stopOnOrBelow` instead
   * (`onOrBelow` if left out), and the figure stops where it is.
   */
  readonly slip?: { readonly onOrBelow: number; readonly slideHexes: number; readonly stopOnOrBelow?: number };
  /** Bonus move if the figure starts, moves and ends its turn on this terrain. */
  readonly stayOnBonusMove?: number;
}

export type TerrainTable = ReadonlyMap<string, TerrainRules>;

export function terrainTable(list: readonly TerrainRules[]): TerrainTable {
  const map = new Map<string, TerrainRules>();
  for (const t of list) {
    if (map.has(t.id)) throw new Error(`Duplicate terrain id: ${t.id}`);
    map.set(t.id, t);
  }
  return map;
}

export function moveCostOf(t: TerrainRules | undefined): number {
  return t?.moveCost ?? 1;
}

/**
 * Scenery stands on the terrain and fills one hex, or several (`footprint`): no figure can
 * enter or stand there, and it blocks line of sight.
 */
export interface SceneryRules {
  readonly id: string;
  readonly name: string;
  /** Height in levels. */
  readonly height: number;
  /** Shape used for line of sight in each hex it fills: a full hex prism (walls) or a cylinder (trees, boulders). */
  readonly shape: "prism" | "cylinder";
  /** Cylinder radius as a fraction of the hex size. */
  readonly radius?: number;
  /**
   * Trees, in games with `treeShapes: "canopy"`: line of sight sees a trunk and a cone of leaves,
   * centred on the middle of the piece, in place of a cylinder in each hex. The trunk is a cylinder
   * of `trunkRadius` from the ground up to `leavesFrom` levels; the leaves are a cone from there to
   * the top, `leavesRadius` across at the bottom (fractions of the hex size). The leaves may reach
   * over neighbouring hexes, as the drawing does.
   */
  readonly canopy?: { readonly trunkRadius: number; readonly leavesFrom: number; readonly leavesRadius: number };
  /**
   * The height older games see, where it has changed since: large trees were 12 (games without
   * `treeShapes`), small ruined walls 5 and large walls 7 (games without `wallHeights`).
   */
  readonly oldHeight?: number;
  /** Display colour. */
  readonly color: string;
  /** The hexes it fills when bigger than one, turned with the placement's rotation. */
  readonly footprint?: Footprint;
  /** Extra defense dice for a figure next to it against an attack from range across it (low walls). */
  readonly cover?: number;
  /**
   * Figures that walk can climb across it (low walls): entering one of its hexes costs this many
   * extra move points. No figure may end its move on it.
   */
  readonly climb?: number;
  /**
   * Castle pieces (walls and gates) are solid up to their top, which figures stand and walk on:
   * the battlements. The top is ground of `topTerrain`.
   */
  readonly castle?: true;
  /** The terrain of the battlements (standard terrain, with no rules of its own). */
  readonly topTerrain?: string;
  /**
   * A gate in a castle wall: a door filling a passage `passage` levels high, under the
   * battlements. Figures that fit the passage may pass out through it (from the side away from
   * where it faces) but never in, and never stop in it. Any figure may attack it, and area attacks
   * that catch its door hurt it; it rolls `defense` dice and is broken by `life` wounds, leaving an
   * open gateway.
   */
  readonly gate?: { readonly passage: number; readonly defense: number; readonly life: number };
  /**
   * A ladder fixed upright to a face of terrain or a castle wall (the hex its rotation points to).
   * It reaches up to the first ground on that face, and has a rung every `rung` levels: a
   * figure climbs it rung by rung at 1 move a rung, may stop on any rung, and ignores the
   * Height climbing limit. It fills no space: figures stand at its foot, and it never blocks
   * line of sight.
   */
  readonly ladder?: { readonly rung: number };
}

export type SceneryTable = ReadonlyMap<string, SceneryRules>;

export function sceneryTable(list: readonly SceneryRules[]): SceneryTable {
  const map = new Map<string, SceneryRules>();
  for (const s of list) {
    if (map.has(s.id)) throw new Error(`Duplicate scenery id: ${s.id}`);
    map.set(s.id, s);
  }
  return map;
}

/** Used when a map names scenery the table does not know. */
export const DEFAULT_SCENERY: SceneryRules = {
  id: "unknown",
  name: "Unknown scenery",
  height: 4,
  shape: "prism",
  color: "#777777",
};
