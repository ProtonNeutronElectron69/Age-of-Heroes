import { DIRECTIONS, hexAdd, hexKey, type Board, type Hex } from "@aoh/rules";

/**
 * How castle pieces look, worked out from the board (the rules give them no shape): which
 * edges of each castle hex face out (and carry merlons), and which wall hexes are posts. Wall
 * hexes beside each other at the same level join into runs; a run has a post at each end, at
 * each bend or fork, and every fourth hex along a straight stretch. Pure, for its unit tests.
 */

/** One castle hex: whether each of its six edges (in `DIRECTIONS` order) faces out, and whether it is a post. */
export interface CastleCellLook {
  readonly open: readonly boolean[];
  readonly post: boolean;
}

/** Posts stand this many hexes apart along a straight wall. */
export const POST_EVERY = 4;

const spotKey = (h: Hex, elevation: number) => `${hexKey(h)}@${elevation}`;

/** The look of every castle hex, by "q,r@elevation" of the ground it stands on. */
export function castleLayout(board: Board): Map<string, CastleCellLook> {
  const cells = new Map<string, { hex: Hex; elevation: number; wall: boolean }>();
  for (const spot of board.scenery()) {
    if (spot.rules.battlements === undefined) continue;
    for (const hex of spot.cells) cells.set(spotKey(hex, spot.placement.elevation), { hex, elevation: spot.placement.elevation, wall: !spot.rules.gate });
  }
  const neighbours = (key: string): number[] => {
    const c = cells.get(key)!;
    return DIRECTIONS.flatMap((d, i) => (cells.has(spotKey(hexAdd(c.hex, d), c.elevation)) ? [i] : []));
  };
  const step = (key: string, dir: number) => {
    const c = cells.get(key)!;
    return spotKey(hexAdd(c.hex, DIRECTIONS[dir]!), c.elevation);
  };

  // Ends, bends and forks are posts; gates are where runs stop too, but are never posts.
  const posts = new Set<string>();
  const anchors = new Set<string>();
  for (const [key, c] of cells) {
    const n = neighbours(key);
    const straight = n.length === 2 && (n[1]! - n[0]!) === 3;
    if (!c.wall) anchors.add(key);
    else if (!straight) {
      posts.add(key);
      anchors.add(key);
    }
  }
  // A closed ring of straight wall cannot happen on hexes, but keep any run without an end safe.
  const sorted = [...cells.keys()].sort();
  const walked = new Set<string>();
  /** Walk a straight stretch from an anchor to the next, putting a post on every fourth hex, but never right beside a post at the far end. */
  const walk = (from: string, dir: number) => {
    const stretch: string[] = [];
    let key = step(from, dir);
    let heading = dir;
    while (cells.has(key) && !anchors.has(key) && !walked.has(key)) {
      walked.add(key);
      stretch.push(key);
      // Straight on: the way out is the side opposite the way in.
      const back = (heading + 3) % 6;
      const next = neighbours(key).find((i) => i !== back);
      if (next === undefined) break;
      heading = next;
      key = step(key, next);
    }
    // A stretch that ends in another post keeps its last hex clear of a post (beside a gate, a post is welcome).
    const closed = posts.has(key);
    for (let at = POST_EVERY; at <= stretch.length; at += POST_EVERY) {
      if (closed && stretch.length - at < 2) break;
      posts.add(stretch[at - 1]!);
    }
  };
  // From posts first, then gates, so a stretch between a post and a gate counts from the post.
  for (const key of [...sorted.filter((k) => posts.has(k)), ...sorted.filter((k) => anchors.has(k) && !posts.has(k))]) {
    for (const dir of neighbours(key)) walk(key, dir);
  }
  for (const key of sorted) {
    if (walked.has(key) || anchors.has(key)) continue;
    // A run with no end of its own: start it with a post.
    posts.add(key);
    anchors.add(key);
    for (const dir of neighbours(key)) walk(key, dir);
  }

  const looks = new Map<string, CastleCellLook>();
  for (const key of cells.keys()) {
    const n = new Set(neighbours(key));
    looks.set(key, { open: DIRECTIONS.map((_, i) => !n.has(i)), post: posts.has(key) });
  }
  return looks;
}

/** The look of one castle hex, or a lone post's (every edge open) where the board does not say. */
export function cellLook(looks: ReadonlyMap<string, CastleCellLook> | undefined, h: Hex, elevation: number): CastleCellLook {
  return looks?.get(spotKey(h, elevation)) ?? { open: DIRECTIONS.map(() => true), post: false };
}

/**
 * How high a ladder at a spot would reach, leaning on the hex `rotation` points to: the first
 * ground on that face (as the board works it out), or null where there is no face 2 levels high.
 */
export function ladderReach(board: Board, h: Hex, elevation: number, rotation: number): number | null {
  const face = hexAdd(h, DIRECTIONS[rotation % 6]!);
  let top = elevation;
  while (board.cellAt(face, top)) top++;
  return top - elevation >= 2 ? top : null;
}
