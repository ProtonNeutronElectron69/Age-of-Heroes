import { isAdjacent, type Hex } from "../hex";
import type { UnitCard } from "../schema";
import type { Footprint } from "../shapes";
import type { TerrainRules } from "../terrain";
import { abilityOf, combatant, hasAbility, lavaProof, moveBonus, neverSlips, param, swimPace, wadesThrough } from "./abilities";
import { blockingScenery, entersGate, onRung } from "./castle";
import { spotsEngaged } from "./engagement";
import { fail } from "./errors";
import { glyphBonus } from "./glyphs";
import { figureSpots, tuningOf, type Placement } from "./placement";
import { cardOf, findFigure, statsOf, unitCard, type EffectiveStats, type Occupant } from "./queries";
import type { ActiveTurn, FigureState, GameState, PathStep, RulesContext, Step, UnitState } from "./types";

/**
 * A figure about to move, and what every way of moving asks about it and the ground: shared by
 * `movement.ts` and `bigWalk.ts`.
 */

export interface Mover {
  readonly unit: UnitState;
  readonly figure: FigureState;
  readonly card: UnitCard;
  readonly stats: EffectiveStats;
  readonly footprint: Footprint;
  readonly start: Placement;
  readonly startSpots: Step[];
  /** Movement points left: Move less what earlier pieces of this turn's move used, or a bonus move after attacking (Smoke Step). */
  readonly budget: number;
  /** Earlier pieces of this turn's move all stayed on terrain that gives a bonus for staying on it. */
  readonly bonusTerrainKept: boolean;
  /** A bonus move draws no passing strikes. */
  readonly noStrikes: boolean;
  /** Flying figures move straight to any spot within range, ignoring what is between. */
  readonly flying: boolean;
  /** Trample: may move through Small and Medium enemies. */
  readonly trample: boolean;
  /** Terrains that cost no extra Move and do not end the move (`wadesThrough`). */
  readonly wades: ReadonlySet<string>;
  /** Hexes of those terrains it covers for 1 Move: 1, or more for a Swimmer. */
  readonly pace: number;
  /** Lava never destroys it (Kindling, Molten Heart). */
  readonly lavaProof: boolean;
  /** It never slips on ice (`neverSlips`). */
  readonly sureFooted: boolean;
  /** A bonus move after attacking that may only go through this terrain (Ebb and Flow: water). */
  readonly bonusOnly: string | null;
  /** Back to the Perch: the one spot a flight after attacking may end on, or null. */
  readonly returnTo: Placement | null;
  /** Zone of control (games with `zoneOfControl`). */
  readonly zone: boolean;
  /** Zone of control: where earlier pieces of this turn's move left it. */
  readonly walk: Walk;
  /** Phase Walk: moves through every figure and draws no passing strikes. */
  readonly phase: boolean;
  /** Mag-Lock Boots: climbs any height in one step and never takes falling damage. */
  readonly climbs: boolean;
  /** Treewalk (forest) and Current Walk (water): how far a step from that terrain to more of it may reach, or null. */
  readonly treewalk: TreeWalk | null;
  /** On several hexes in a game with `bigMoves`: any hex of its base may lead (`bigWalk.ts`). */
  readonly anyHex: boolean;
  /** Any hex leads, and a move costs at least as much as the furthest hex of the base goes (`bigMoves: "wholeBase"`). */
  readonly wholeBase: boolean;
  /** Any hex leads: where the hex that has led since the figure first moved this turn is now, or null before then. */
  readonly lead: Hex | null;
  /** Any hex leads: how many levels above its leading hex the figure has paid to lift its base this turn. */
  readonly lifted: number;
}

/** A long step from one hex of a terrain to another hex of it within reach, for 1 Move (Treewalk, Current Walk). */
export interface TreeWalk {
  readonly terrain: string;
  readonly range: number;
}

/** Treewalk's and Current Walk's reach and terrain, for a single-hex figure that has one of them. */
function treeWalkOf(card: UnitCard): TreeWalk | null {
  if (card.footprint !== "1") return null;
  const tree = abilityOf(card, "treewalk");
  if (tree) return { terrain: "forest", range: param(tree, "range", 8) };
  const current = abilityOf(card, "current-walk");
  if (current) return { terrain: "water", range: param(current, "range", 6) };
  return null;
}

/**
 * Zone of control, carried from step to step: whether the free step beside an enemy has been
 * used this turn, and the enemies ridden through (Trample), which make no passing strikes.
 */
export interface Walk {
  readonly besideUsed: boolean;
  readonly ridden: ReadonlySet<string>;
}

export const FRESH_WALK: Walk = { besideUsed: false, ridden: new Set() };

export function walkKey(walk: Walk): string {
  return `${walk.besideUsed ? 1 : 0}:${[...walk.ridden].sort().join(",")}`;
}

/** An enemy figure, with the spots it covers, for engagement checks. */
export interface Enemy extends Occupant {
  readonly spots: Step[];
  readonly height: number;
}

export function terrainOf(step: Step, ctx: RulesContext): TerrainRules | undefined {
  const id = ctx.board.surfaceAt(step.hex, step.elevation)?.terrain;
  return id ? ctx.terrain.get(id) : undefined;
}

/** Entering water or swamp from outside the "wet" group ends movement. */
export function stopsMovement(from: Step, to: Step, ctx: RulesContext): boolean {
  const group = terrainOf(to, ctx)?.stopGroup;
  return group !== undefined && terrainOf(from, ctx)?.stopGroup !== group;
}

/**
 * Can a figure physically step between two adjacent spots? The destination
 * must have room for the figure and no scenery, climbing needs headroom in
 * the current hex, and dropping needs headroom in the destination. A single
 * step may not climb more levels than the figure's Height.
 */
export function canStep(from: Step, to: Step, height: number, ctx: RulesContext, passing = false, climbsAny = false): boolean {
  if (!isAdjacent(from.hex, to.hex)) return false;
  // Rungs are reached and left only by the ladder (`ladderStep`).
  const dest = ctx.board.surfaceAt(to.hex, to.elevation);
  const here = ctx.board.surfaceAt(from.hex, from.elevation);
  if (!dest || !here) return false;
  const scenery = blockingScenery(ctx, to.hex, to.elevation);
  if (scenery) {
    // A closed gate lets figures out, from inside the castle, but never in.
    const gate = scenery.rules.gate !== undefined && passing && entersGate(scenery, from);
    if (!gate && !(passing && scenery.rules.climb !== undefined)) return false;
  }
  const rise = to.elevation - from.elevation;
  if (dest.clearance < Math.max(height, -rise)) return false;
  if (rise > 0 && here.clearance < rise) return false;
  if (rise > height && !climbsAny) return false;
  return true;
}

export function moverFor(state: GameState, figureId: string, ctx: RulesContext): Mover {
  const found = findFigure(state, figureId) ?? fail(`Unknown figure "${figureId}"`);
  const { unit, figure } = found;
  if (figure.destroyed || !figure.position) fail("That figure is not on the battlefield");
  const card = cardOf(unit, ctx);
  const stats = statsOf(card);
  const pos = figure.position;
  const start: Placement = { hex: pos.hex, elevation: pos.elevation, rotation: card.footprint === "1" ? 0 : pos.rotation };
  const active = state.active;
  const bonus = active && active.attacked.includes(figureId) ? active.bonusMoves[figureId] : undefined;
  const drums = bonus === undefined ? moveBonus(state, ctx, combatant(unit, figure, ctx)).bonus : 0;
  // A move made in pieces: later pieces have what the earlier ones left.
  const used = bonus === undefined ? active?.moves?.[figureId] : undefined;
  return {
    unit,
    figure,
    card,
    stats,
    footprint: card.footprint,
    start,
    startSpots: figureSpots(figure, card.footprint, stats.height, ctx),
    budget: bonus ?? stats.move + drums + glyphBonus(state, unit.id, "move", ctx) - (used?.spent ?? 0),
    bonusTerrainKept: !used?.offBonus,
    noStrikes: bonus !== undefined,
    flying: hasAbility(card, "flying"),
    trample: hasAbility(card, "trample"),
    wades: wadesThrough(card),
    pace: swimPace(card),
    lavaProof: lavaProof(card),
    sureFooted: neverSlips(card),
    bonusOnly: bonus !== undefined && hasAbility(card, "ebb-and-flow") ? "water" : null,
    returnTo: bonus !== undefined && hasAbility(card, "back-to-perch") ? perchOf(active!, figureId) : null,
    zone: !!state.config.zoneOfControl,
    walk: used ? { besideUsed: !!used.besideUsed, ridden: new Set(used.ridden ?? []) } : FRESH_WALK,
    phase: hasAbility(card, "phase-walk"),
    climbs: hasAbility(card, "mag-lock-boots"),
    treewalk: treeWalkOf(card),
    anyHex: card.footprint !== "1" && state.config.bigMoves !== undefined,
    wholeBase: card.footprint !== "1" && state.config.bigMoves === "wholeBase",
    lead: used?.lead ?? null,
    lifted: used?.lifted ?? 0,
  };
}

/** Where a figure stood when the turn began, if it was noted (`startedAt`). */
function perchOf(active: ActiveTurn, figureId: string): Placement | null {
  const began = active.startedAt?.[figureId];
  return began ? { hex: began.hex, elevation: began.elevation, rotation: began.rotation ?? 0 } : null;
}

export function enemiesOf(state: GameState, mover: Mover, ctx: RulesContext): Enemy[] {
  const result: Enemy[] = [];
  for (const unit of state.units) {
    if (unit.owner === mover.unit.owner) continue;
    const card = unitCard(unit, ctx);
    if (!card) continue;
    for (const figure of unit.figures) {
      const spots = figureSpots(figure, card.footprint, card.height, ctx);
      if (spots.length > 0) result.push({ unit, figure, spots, height: card.height });
    }
  }
  return result;
}

export function engagedIds(enemies: readonly Enemy[], spots: readonly Step[], height: number): Set<string> {
  const ids = new Set<string>();
  for (const e of enemies) if (spotsEngaged(spots, height, e.spots, e.height)) ids.add(e.figure.id);
  return ids;
}

/**
 * The enemies that make a passing strike as a figure goes from beside those in `before` to beside
 * those in `after`: the ones it leaves, and with zone of control the ones it keeps walking beside
 * after its first free step (a turn in place is no step). `trampled` are enemies it moves through now.
 */
export function strikesOn(
  mover: Mover,
  enemies: readonly Enemy[],
  before: ReadonlySet<string>,
  after: ReadonlySet<string>,
  trampled: readonly Occupant[],
  step: boolean,
  walk: Walk,
  ctx: RulesContext,
): { strikes: Enemy[]; walk: Walk } {
  let strikes: Enemy[];
  let next = walk;
  if (mover.noStrikes || mover.phase) strikes = [];
  else if (!mover.zone) strikes = enemies.filter((e) => before.has(e.figure.id) && !after.has(e.figure.id));
  else {
    // Zone of control: a figure being ridden down strikes at nobody; leaving an enemy draws a
    // strike, and so does every step beside an enemy after the first free one.
    const ridden = trampled.length > 0 ? new Set([...walk.ridden, ...trampled.map((t) => t.figure.id)]) : walk.ridden;
    const striking = enemies.filter((e) => before.has(e.figure.id) && !ridden.has(e.figure.id));
    const beside = step && striking.some((e) => after.has(e.figure.id));
    strikes = striking.filter((e) => !after.has(e.figure.id) || (beside && walk.besideUsed));
    if (beside || ridden !== walk.ridden) next = { besideUsed: walk.besideUsed || beside, ridden };
  }
  // An enemy on a ladder cannot strike at a figure walking away.
  return { strikes: strikes.filter((e) => !e.spots.some((s) => onRung(ctx, s))), walk: next };
}

export function fallDice(drop: number, height: number, ctx: RulesContext, climbs = false): number {
  if (drop < height || climbs) return 0;
  const { minorDice, majorDice } = tuningOf(ctx).falling;
  return drop >= height * 2 ? majorDice : minorDice;
}

/** The extra move a figure gets for staying on bonus terrain (road), if all of it starts there. */
export function stayOnBonus(spots: readonly Step[], ctx: RulesContext): { terrain: string; bonus: number } | null {
  const first = terrainOf(spots[0]!, ctx);
  if (!first?.stayOnBonusMove) return null;
  if (!spots.every((s) => terrainOf(s, ctx)?.id === first.id)) return null;
  return { terrain: first.id, bonus: first.stayOnBonusMove };
}

export function asPathStep(p: Placement, footprint: Footprint): PathStep {
  return footprint === "1" ? { hex: p.hex, elevation: p.elevation } : { hex: p.hex, elevation: p.elevation, rotation: p.rotation };
}

export function toPlacement(step: PathStep, current: Placement, footprint: Footprint): Placement {
  return { hex: step.hex, elevation: step.elevation, rotation: footprint === "1" ? 0 : (step.rotation ?? current.rotation) };
}

