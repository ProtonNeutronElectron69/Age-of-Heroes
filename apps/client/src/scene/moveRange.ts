import { HEX_SIZE, LEVEL_HEIGHT, hexKey, hexNeighbors, hexToWorld, type Hex, type Step } from "@aoh/rules";

/**
 * The lines that show where a chosen figure may move: one outline round the
 * whole area it can reach, a smaller orange outline inside each spot that is
 * dangerous to move to, and the path to the hovered spot. Pure, so the shapes
 * can be checked without a renderer; `BoardScene` draws them as wide lines.
 */

/** How far inside its hex each outline runs, as a share of the hex's size: the reach just inside the tile's own edge, a danger outline further in. */
export const REACH_INSET = 0.86;
export const DANGER_INSET = 0.66;
/** How high over a tile's top the lines float, so they do not flicker with it. */
const LIFT = 0.05;

/** A hex's corner, the first towards +z as the tiles and markers have them. */
function corner(i: number, inset: number): { x: number; z: number } {
  const a = (i / 6) * Math.PI * 2;
  return { x: Math.sin(a) * HEX_SIZE * inset, z: Math.cos(a) * HEX_SIZE * inset };
}

/** Which neighbour of a hex lies across the edge from its corner i to corner i + 1. */
const EDGE_NEIGHBOUR: readonly number[] = (() => {
  const origin: Hex = { q: 0, r: 0 };
  const around = hexNeighbors(origin).map((n) => hexToWorld(n, HEX_SIZE));
  return [0, 1, 2, 3, 4, 5].map((i) => {
    const a = ((i + 0.5) / 6) * Math.PI * 2;
    const dir = { x: Math.sin(a), z: Math.cos(a) };
    let best = 0;
    let bestDot = -Infinity;
    around.forEach((p, k) => {
      const dot = p.x * dir.x + p.z * dir.z;
      if (dot > bestDot) {
        bestDot = dot;
        best = k;
      }
    });
    return best;
  });
})();

export interface Segments {
  /** Pairs of points, x y z each, as `LineSegmentsGeometry.setPositions` takes them. */
  readonly positions: number[];
  /** A colour (r g b, 0 to 1) for each point. */
  readonly colors: number[];
}

/** An enemy's reach: where it could move, inside the chosen figure's own outline, and what it could attack, at the tile's edge. */
export const THREAT_MOVE_INSET = 0.74;
export const THREAT_STRIKE_INSET = 0.94;

/** Colours as on screen (sRGB, 0 to 1). */
type Rgb = readonly [number, number, number];
export const REACH_COLOR: Rgb = [0.62, 1, 0.38];
export const DANGER_COLOR: Rgb = [1, 0.55, 0];
export const THREAT_MOVE_COLOR: Rgb = [1, 0.42, 0.34];
export const THREAT_STRIKE_COLOR: Rgb = [0.8, 0.08, 0.1];
export const PATH_COLOR: Rgb = [1, 0.92, 0.23];

function push(out: { positions: number[]; colors: number[] }, a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }, color: Rgb) {
  out.positions.push(a.x, a.y, a.z, b.x, b.y, b.z);
  out.colors.push(...color, ...color);
}

/**
 * The hexes in the middle of an area that are only outside it because nobody could be there: `taken`
 * says a hex is one (a figure stands on it, a boulder fills it). Groups of them that touch anything
 * else outside the area are not in its middle. With them filled, the outline is the area's true edge.
 */
export function gapsWithin(area: readonly Step[], taken: (hex: Hex) => boolean, onBoard: (hex: Hex) => boolean): Set<string> {
  const inside = new Set(area.map((s) => hexKey(s.hex)));
  const gaps = new Set<string>();
  const seen = new Set<string>();
  for (const start of area.flatMap((s) => hexNeighbors(s.hex))) {
    if (inside.has(hexKey(start)) || seen.has(hexKey(start)) || !taken(start)) continue;
    const group = [start];
    let enclosed = true;
    seen.add(hexKey(start));
    for (const hex of group) {
      for (const n of hexNeighbors(hex)) {
        const key = hexKey(n);
        if (inside.has(key) || seen.has(key) || !onBoard(n)) continue;
        if (taken(n)) {
          seen.add(key);
          group.push(n);
        } else enclosed = false;
      }
    }
    if (enclosed) for (const hex of group) gaps.add(hexKey(hex));
  }
  return gaps;
}

/** The outline of an area: an edge of a hex in it is drawn where the hex across it is not (nor in `gaps`), at its own spot's height. */
export function areaOutline(area: readonly Step[], inset: number, color: Rgb, gaps: ReadonlySet<string> = new Set()): Segments {
  const out = { positions: [] as number[], colors: [] as number[] };
  const inside = new Set([...gaps, ...area.map((s) => hexKey(s.hex))]);
  for (const s of area) {
    const c = hexToWorld(s.hex, HEX_SIZE);
    const y = s.elevation * LEVEL_HEIGHT + LIFT;
    const around = hexNeighbors(s.hex);
    for (let i = 0; i < 6; i++) {
      if (inside.has(hexKey(around[EDGE_NEIGHBOUR[i]!]!))) continue;
      const a = corner(i, inset);
      const b = corner((i + 1) % 6, inset);
      push(out, { x: c.x + a.x, y, z: c.z + a.z }, { x: c.x + b.x, y, z: c.z + b.z }, color);
    }
  }
  return out;
}

/**
 * The outline of the area a figure can reach (`reach`, one spot per destination) and of the
 * spots in `danger`. An edge of a reached hex is drawn where the hex across it is not reached;
 * each is drawn at its own spot's height, so the outline steps with the ground.
 */
export function reachOutline(reach: readonly Step[], danger: readonly Step[]): Segments {
  const { positions, colors } = areaOutline(reach, REACH_INSET, REACH_COLOR);
  const out = { positions: [...positions], colors: [...colors] };
  for (const s of danger) {
    const c = hexToWorld(s.hex, HEX_SIZE);
    const y = s.elevation * LEVEL_HEIGHT + LIFT;
    for (let i = 0; i < 6; i++) {
      const a = corner(i, DANGER_INSET);
      const b = corner((i + 1) % 6, DANGER_INSET);
      push(out, { x: c.x + a.x, y, z: c.z + a.z }, { x: c.x + b.x, y, z: c.z + b.z }, DANGER_COLOR);
    }
  }
  return out;
}

/** The path a move takes, through the middle of each spot from `start`, with a small diamond where it ends. */
export function pathLine(start: Step, path: readonly Step[]): Segments {
  const out = { positions: [] as number[], colors: [] as number[] };
  const at = (s: Step) => {
    const { x, z } = hexToWorld(s.hex, HEX_SIZE);
    return { x, y: s.elevation * LEVEL_HEIGHT + LIFT * 2, z };
  };
  let from = at(start);
  for (const s of path) {
    const to = at(s);
    if (to.x !== from.x || to.z !== from.z || to.y !== from.y) push(out, from, to, PATH_COLOR);
    from = to;
  }
  if (path.length > 0) {
    const r = HEX_SIZE * 0.3;
    const tips = [0, 1, 2, 3].map((i) => {
      const a = (i / 4) * Math.PI * 2;
      return { x: from.x + Math.sin(a) * r, y: from.y, z: from.z + Math.cos(a) * r };
    });
    for (let i = 0; i < 4; i++) push(out, tips[i]!, tips[(i + 1) % 4]!, PATH_COLOR);
  }
  return out;
}
