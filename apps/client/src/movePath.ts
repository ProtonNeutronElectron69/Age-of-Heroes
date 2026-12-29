import type { PathStep, Step } from "@aoh/rules";

/**
 * The hexes to draw a move's path through, from where it starts. A big figure led by one of its hexes
 * (games with `bigMoves`) sends that hex's walk, starting where the hex is now, and last the place it
 * ends in, which is the only step with a rotation: its path is drawn along the walk.
 */
export function drawnPath(start: Step, path: readonly PathStep[]): { readonly start: Step; readonly steps: readonly Step[] } {
  const [first] = path;
  if (path.length < 2 || first!.rotation !== undefined || path[path.length - 1]!.rotation === undefined) return { start, steps: path };
  return { start: first!, steps: path.slice(1, -1) };
}
