import type { Ladder, ScenerySpot } from "../board";
import { DIRECTIONS, hexAdd, hexEquals, hexToWorld, isAdjacent, type Hex } from "../hex";
import { HEX_SIZE } from "../world";
import type { GameState, RulesContext, Step } from "./types";

/**
 * Castle scenery in play: gates (which side is out, whether one is broken) and ladders (the
 * steps up and down them). Walls need nothing here: the board makes them solid, with ground on top.
 */

/** Every gate on the board. */
export function gatesOf(ctx: RulesContext): ScenerySpot[] {
  return ctx.board.scenery().filter((s) => s.rules.gate !== undefined);
}

/** The gate with this scenery id, if there is one. */
export function gateById(ctx: RulesContext, id: string): ScenerySpot | undefined {
  const spot = ctx.board.scenery().find((s) => s.placement.id === id);
  return spot?.rules.gate ? spot : undefined;
}

/** Wounds on a gate so far. */
export function gateWounds(state: GameState, id: string): number {
  return state.gates?.[id] ?? 0;
}

/** Is this gate broken: an open gateway now? */
export function gateBroken(state: GameState, spot: ScenerySpot): boolean {
  return gateWounds(state, spot.placement.id) >= (spot.rules.gate?.life ?? Infinity);
}

/** The ids of every broken gate. */
export function brokenGates(state: GameState, ctx: RulesContext): ReadonlySet<string> {
  if (!state.gates) return new Set();
  return new Set(gatesOf(ctx).filter((g) => gateBroken(state, g)).map((g) => g.placement.id));
}

/**
 * The rules context for a state: with the gates it has broken open, so movement passes through
 * them. Commands and move queries call it first; it is the same context when no gate is broken.
 */
export function withGates(state: GameState, ctx: RulesContext): RulesContext {
  const open = brokenGates(state, ctx);
  const before = ctx.openGates;
  if (open.size === (before?.size ?? 0) && [...open].every((id) => before?.has(id))) return ctx;
  return { ...ctx, openGates: open };
}

/**
 * Scenery that keeps figures out of a spot: anything standing there but a broken gate.
 */
export function blockingScenery(ctx: RulesContext, h: Hex, elevation: number): ScenerySpot | undefined {
  const spot = ctx.board.sceneryAt(h, elevation);
  if (spot?.rules.gate && ctx.openGates?.has(spot.placement.id)) return undefined;
  return spot;
}

/** The two hexes of a gate's door, at its ground. */
export function gateSpots(spot: ScenerySpot): Step[] {
  return spot.cells.map((hex) => ({ hex, elevation: spot.placement.elevation }));
}

/**
 * Which side of a gate a hex next to it is on: "out" is the side it faces (the hexes beside its
 * door in direction rotation + 1), "in" the other. Hexes in line with the door are on neither.
 */
export function gateSide(spot: ScenerySpot, h: Hex): "out" | "in" | null {
  const [a, b] = spot.cells as [Hex, Hex];
  const rotation = spot.placement.rotation ?? 0;
  const pa = hexToWorld(a, HEX_SIZE);
  const pb = hexToWorld(b, HEX_SIZE);
  const mid = { x: (pa.x + pb.x) / 2, z: (pa.z + pb.z) / 2 };
  const outHex = hexToWorld(hexAdd(a, DIRECTIONS[(rotation + 1) % 6]!), HEX_SIZE);
  const n = { x: outHex.x - mid.x, z: outHex.z - mid.z };
  const p = hexToWorld(h, HEX_SIZE);
  const dot = (p.x - mid.x) * n.x + (p.z - mid.z) * n.z;
  if (Math.abs(dot) < 1e-6) return null;
  return dot > 0 ? "out" : "in";
}

/**
 * May a figure step into a closed gate's door from `from`? Only from inside the castle, or along
 * the door itself: a gate lets figures out, never in.
 */
export function entersGate(spot: ScenerySpot, from: Step): boolean {
  if (spot.cells.some((c) => hexEquals(c, from.hex))) return true;
  if (!spot.cells.some((c) => isAdjacent(c, from.hex))) return false;
  return gateSide(spot, from.hex) === "in" && from.elevation === spot.placement.elevation;
}

/**
 * Is a spot in a gate's door, or on its inside at its level? A figure turning in place may swing
 * a hex into a closed door only from there.
 */
export function insideGate(spot: ScenerySpot, at: Step): boolean {
  if (spot.cells.some((c) => hexEquals(c, at.hex))) return true;
  return gateSide(spot, at.hex) === "in" && at.elevation === spot.placement.elevation;
}

/** The spots on a ladder, foot first: its foot and each rung. */
function ladderSpots(ladder: Ladder): number[] {
  return [ladder.foot, ...ladder.rungs];
}

/** The ladders fixed to this hex's side. */
function laddersOnto(ctx: RulesContext, h: Hex): Ladder[] {
  return ctx.board.ladders().filter((l) => hexEquals(l.face, h));
}

/** Is this spot a rung of a ladder (not ground)? */
export function onRung(ctx: RulesContext, at: Step): boolean {
  return ctx.board.surfaceAt(at.hex, at.elevation) === undefined && ctx.board.standingAt(at.hex, at.elevation) !== undefined;
}

/**
 * A step up or down a ladder, and what it costs: one rung up costs 1 move (half the climb), the
 * step from the top rung onto the ground at the top costs 1 plus half the levels left (rounded
 * up), the step from the top onto the top rung costs 1, and a rung down costs nothing. Null
 * when the step is not on a ladder.
 */
export function ladderStep(ctx: RulesContext, from: Step, to: Step): { cost: number } | null {
  const here = ctx.board.ladderIn(from.hex);
  if (here) {
    const spots = ladderSpots(here);
    const i = spots.indexOf(from.elevation);
    if (i >= 0) {
      if (hexEquals(to.hex, from.hex)) {
        const j = spots.indexOf(to.elevation);
        if (j === i + 1) return { cost: 1 };
        if (j === i - 1) return { cost: 0 };
        return null;
      }
      if (i === spots.length - 1 && hexEquals(to.hex, here.face) && to.elevation === here.top) {
        return { cost: 1 + Math.ceil((here.top - from.elevation) / 2) };
      }
    }
  }
  for (const l of laddersOnto(ctx, from.hex)) {
    if (from.elevation !== l.top || !hexEquals(to.hex, l.hex)) continue;
    const spots = ladderSpots(l);
    if (to.elevation === spots[spots.length - 1]) return { cost: 1 };
  }
  return null;
}

/** Where a figure can go by ladder from a spot: up or down a rung, onto the top, or onto the ladder from the top. */
export function ladderNext(ctx: RulesContext, from: Step): Step[] {
  const result: Step[] = [];
  const here = ctx.board.ladderIn(from.hex);
  if (here) {
    const spots = ladderSpots(here);
    const i = spots.indexOf(from.elevation);
    if (i >= 0) {
      if (i + 1 < spots.length) result.push({ hex: from.hex, elevation: spots[i + 1]! });
      else result.push({ hex: here.face, elevation: here.top });
      if (i > 0) result.push({ hex: from.hex, elevation: spots[i - 1]! });
    }
  }
  for (const l of laddersOnto(ctx, from.hex)) {
    if (from.elevation !== l.top) continue;
    const spots = ladderSpots(l);
    result.push({ hex: l.hex, elevation: spots[spots.length - 1]! });
  }
  return result;
}

/** The castle piece a spot stands on top of (its battlements), if any. Glyphs are never scattered there. */
export function battlementsUnder(ctx: RulesContext, at: Step): ScenerySpot | undefined {
  const spot = ctx.board.castleCell(at.hex, at.elevation - 1);
  return spot?.rules.castle ? spot : undefined;
}
