import { ATTACK_DIE, countFaces, rollDice } from "../dice";
import { DIRECTIONS, hexAdd, hexDistance, hexEquals, hexSub, isAdjacent, type Hex } from "../hex";
import { Rng } from "../rng";
import { isUnique, type UnitCard } from "../schema";
import { footprintCells, type Footprint } from "../shapes";
import { moveCostOf, type TerrainRules } from "../terrain";
import { abilityOf, canTrample, combatant, hasAbility, isPinned, lavaProof, miasmaProblem, moveBonus, neverSlips, param, swimPace, targetingProblem, trampleRoll, wadesThrough } from "./abilities";
import { spotsEngaged } from "./engagement";
import { fail } from "./errors";
import { baseFacing, faceAfterMove, shiftsForward } from "./facing";
import { figureSpots, placementKey, placementSpots, standingElevation, tuningOf, type Placement } from "./placement";
import { glyphBonus, pickUpGlyphs } from "./glyphs";
import { blockingScenery, entersGate, insideGate, ladderNext, ladderStep, onRung, withGates } from "./castle";
import { cardOf, findFigure, occupancy, sameStep, statsOf, stepKey, unitCard, type EffectiveStats, type Occupant } from "./queries";
import { checkGameOver, destroyFigure, woundFigure } from "./rounds";
import { sightBlockers } from "./sight";
import { hasLineOfSight } from "../los";
import { loseNerve, resolve } from "./strike";
import type { ActiveTurn, FigureState, GameEvent, GameState, PathStep, PlayerId, RulesContext, Step, UnitState } from "./types";

/** A reachable destination and the path the engine suggests to get there. */
export interface MoveOption {
  /** Where the front hex ends up, and the facing for multi-hex figures. */
  readonly to: PathStep;
  /** Every spot the figure covers at the destination. */
  readonly spots: Step[];
  /** Steps after the start, ending at `to`. */
  readonly path: PathStep[];
  readonly cost: number;
  /** Risky moments on the path: lava and ice rolls, falls and passing strikes. */
  readonly hazards: number;
  /** It ends by stepping into water or swamp, which ends the figure's movement for the turn. */
  readonly stops?: true;
  /** A move by an ability rather than walking, sent with the move command ("blink", "pounce"). */
  readonly ability?: string;
}

interface Mover {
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
}

/** A long step from one hex of a terrain to another hex of it within reach, for 1 Move (Treewalk, Current Walk). */
interface TreeWalk {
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
interface Walk {
  readonly besideUsed: boolean;
  readonly ridden: ReadonlySet<string>;
}

const FRESH_WALK: Walk = { besideUsed: false, ridden: new Set() };

function walkKey(walk: Walk): string {
  return `${walk.besideUsed ? 1 : 0}:${[...walk.ridden].sort().join(",")}`;
}

/** An enemy figure, with the spots it covers, for engagement checks. */
interface Enemy extends Occupant {
  readonly spots: Step[];
  readonly height: number;
}

function terrainOf(step: Step, ctx: RulesContext): TerrainRules | undefined {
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

function moverFor(state: GameState, figureId: string, ctx: RulesContext): Mover {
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
  };
}

/** Where a figure stood when the turn began, if it was noted (`startedAt`). */
function perchOf(active: ActiveTurn, figureId: string): Placement | null {
  const began = active.startedAt?.[figureId];
  return began ? { hex: began.hex, elevation: began.elevation, rotation: began.rotation ?? 0 } : null;
}

/** Note where a figure stands before its first move of the turn, if one of its abilities asks later (Stampede, Back to the Perch). */
function noteStart(active: ActiveTurn, mover: Mover): void {
  if (!hasAbility(mover.card, "stampede") && !hasAbility(mover.card, "back-to-perch")) return;
  (active.startedAt ??= {})[mover.figure.id] ??= asPathStep(mover.start, mover.footprint);
}

function enemiesOf(state: GameState, mover: Mover, ctx: RulesContext): Enemy[] {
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

function engagedIds(enemies: readonly Enemy[], spots: readonly Step[], height: number): Set<string> {
  const ids = new Set<string>();
  for (const e of enemies) if (spotsEngaged(spots, height, e.spots, e.height)) ids.add(e.figure.id);
  return ids;
}

/** Is any of these spots on scenery (a low wall being climbed across, or a closed gate passed through)? */
function endsOnScenery(spots: readonly Step[], ctx: RulesContext): boolean {
  return spots.some((s) => blockingScenery(ctx, s.hex, s.elevation) !== undefined);
}

/** What happens on one step of a move. */
interface StepInfo {
  readonly to: Placement;
  readonly spots: Step[];
  readonly cost: number;
  readonly stops: boolean;
  /** Spots newly covered on this step. */
  readonly entered: Step[];
  readonly lava: number;
  readonly ice: number;
  /** Levels dropped (positive) by the figure's highest hex. */
  readonly drop: number;
  /** Enemies that make a passing strike: those the figure walks away from, or keeps walking beside. */
  readonly strikes: Enemy[];
  /** Enemies the figure is still engaged with after the step. */
  readonly beside: ReadonlySet<string>;
  /** Zone of control: the walk after this step. */
  readonly walk: Walk;
  /** Enemies the figure moves through with Trample. */
  readonly trampled: Occupant[];
}

function fallDice(drop: number, height: number, ctx: RulesContext, climbs = false): number {
  if (drop < height || climbs) return 0;
  const { minorDice, majorDice } = tuningOf(ctx).falling;
  return drop >= height * 2 ? majorDice : minorDice;
}

function hazardsOf(info: StepInfo, mover: Mover, ctx: RulesContext): number {
  return info.lava + info.ice + info.strikes.length + (fallDice(info.drop, mover.stats.height, ctx, mover.climbs) > 0 ? 1 : 0);
}

/**
 * Where a multi-hex figure stands once it has turned about: its front and back swapped, on the very
 * hexes it covers now. Null if it cannot stand that way round (its new front is too far above or
 * below another of its hexes).
 */
function turnedAbout(from: Placement, fromSpots: readonly Step[], footprint: Footprint, height: number, ctx: RulesContext): Placement | null {
  if (footprint === "1") return null;
  const rotation = (from.rotation + 3) % 6;
  for (const s of fromSpots) {
    const to: Placement = { hex: s.hex, elevation: s.elevation, rotation };
    const spots = placementSpots(footprint, height, to, ctx, true);
    if (spots?.every((a) => fromSpots.some((b) => sameStep(a, b)))) return to;
  }
  return null;
}

/**
 * Work out one step from `from` to `to`: either a move of the front hex to an
 * adjacent hex (keeping the facing), or, for multi-hex figures, a turn of 60
 * degrees round its front hex, or a turn right about on the hexes it covers.
 * Returns a reason string when the step is not allowed.
 *
 * Turning about covers no new ground, so nothing round the figure can stop it.
 * It counts as a step, in Move and for zone of control: otherwise a figure
 * could walk for free by swinging round one end and then the other.
 */
function evaluateStep(
  mover: Mover,
  from: Placement,
  fromSpots: readonly Step[],
  to: Placement,
  occ: Map<string, Occupant>,
  enemies: readonly Enemy[],
  ctx: RulesContext,
  walk: Walk = FRESH_WALK,
): StepInfo | string {
  const single = mover.footprint === "1";
  const turning = hexEquals(from.hex, to.hex) && from.elevation === to.elevation;
  const about = !single && !turning && to.rotation === (from.rotation + 3) % 6;
  // Up or down a ladder: single-hex figures only, at half the cost of climbing, with no falls.
  const ladder = single && !turning ? ladderStep(ctx, from, to) : null;
  const treeStep = !turning && !about && !ladder && !isAdjacent(from.hex, to.hex) && isTreeStep(mover, from, to, ctx);
  if (ladder) {
    // Checked below: room for the figure where it goes.
  } else if (turning) {
    const diff = (((to.rotation - from.rotation) % 6) + 6) % 6;
    if (single || (diff !== 1 && diff !== 5)) return "The figure cannot move that way";
  } else if (about) {
    const back = turnedAbout(from, fromSpots, mover.footprint, mover.stats.height, ctx);
    if (!back || placementKey(back) !== placementKey(to)) return "The figure cannot move that way";
  } else if ((!isAdjacent(from.hex, to.hex) && !treeStep) || to.rotation !== from.rotation) {
    return "The figure cannot move that way";
  }
  const height = mover.stats.height;
  // Passing over a low wall is allowed on the way; ending a move on one is not (see `endsOnScenery`).
  const spots = placementSpots(mover.footprint, height, to, ctx, true);
  if (!spots) return "The figure does not fit there";
  if (!turning && !about && !treeStep && !ladder) {
    for (let i = 0; i < spots.length; i++) {
      if (!canStep(fromSpots[i]!, spots[i]!, height, ctx, true, mover.climbs)) return "The figure cannot move that way";
    }
  }
  // A figure turning in place swings into a closed gate's door only from inside it (shifts are checked by `canStep`).
  if (turning) {
    for (const s of spots) {
      const gate = blockingScenery(ctx, s.hex, s.elevation);
      if (gate?.rules.gate && !fromSpots.some((f) => hexEquals(f.hex, s.hex)) && !insideGate(gate, from)) return "The figure cannot move that way";
    }
  }
  const trampled: Occupant[] = [];
  for (const s of spots) {
    const o = occ.get(stepKey(s));
    // Phase Walk: through any figure, friend or foe.
    if (o && o.figure.id !== mover.figure.id && o.unit.owner !== mover.unit.owner && !mover.phase) {
      const victim = unitCard(o.unit, ctx);
      if (!victim || !canTrample(mover.card, victim)) return "The path goes through an enemy figure";
      if (!fromSpots.some((f) => hexEquals(f.hex, s.hex)) && !trampled.some((t) => t.figure.id === o.figure.id)) {
        trampled.push(o);
      }
    }
  }

  const entered = spots.filter((s) => !fromSpots.some((f) => hexEquals(f.hex, s.hex)));
  // Long Strides, Ebb and Flow and Current Walk: a wading figure treats its terrain as open ground.
  const wet = (s: Step) => mover.wades.has(terrainOf(s, ctx)?.id ?? "");
  const extra = Math.max(0, ...entered.filter((s) => !wet(s)).map((s) => moveCostOf(terrainOf(s, ctx)) - 1));
  // Mag-Lock Boots: climbing costs no extra Move.
  // Nor does turning about, which leaves every hex of the base where it was.
  const climb = mover.climbs || about ? 0 : Math.max(0, ...spots.map((s, i) => s.elevation - fromSpots[i]!.elevation));
  // Climbing onto a low wall costs extra.
  const overWall = Math.max(0, ...entered.map((s) => ctx.board.sceneryAt(s.hex, s.elevation)?.rules.climb ?? 0));
  // Turning about costs what a step over the hexes it stands on would.
  // A Swimmer covers more than one hex of water or swamp for 1 Move.
  const step = turning ? 0 : (about ? spots : entered).every(wet) ? 1 / mover.pace : 1;
  const stops = spots.some((s, i) => entered.includes(s) && !wet(s) && stopsMovement(fromSpots[i]!, s, ctx));
  const before = engagedIds(enemies, fromSpots, height);
  const after = engagedIds(enemies, spots, height);
  let strikes: Enemy[];
  let nextWalk = walk;
  if (mover.noStrikes || mover.phase) strikes = [];
  else if (!mover.zone) strikes = enemies.filter((e) => before.has(e.figure.id) && !after.has(e.figure.id));
  else {
    // Zone of control: a figure being ridden down strikes at nobody; leaving an enemy draws a
    // strike, and so does every step beside an enemy after the first free one.
    const ridden = trampled.length > 0 ? new Set([...walk.ridden, ...trampled.map((t) => t.figure.id)]) : walk.ridden;
    const striking = enemies.filter((e) => before.has(e.figure.id) && !ridden.has(e.figure.id));
    const beside = !turning && striking.some((e) => after.has(e.figure.id));
    strikes = striking.filter((e) => !after.has(e.figure.id) || (beside && walk.besideUsed));
    if (beside || ridden !== walk.ridden) nextWalk = { besideUsed: walk.besideUsed || beside, ridden };
  }
  // An enemy on a ladder cannot strike at a figure walking away.
  strikes = strikes.filter((e) => !e.spots.some((s) => onRung(ctx, s)));
  return {
    to,
    spots,
    cost: ladder ? ladder.cost + extra : treeStep ? TREE_STEP_COST : step + extra + climb + overWall,
    stops,
    entered,
    lava: mover.lavaProof ? 0 : entered.filter((s) => terrainOf(s, ctx)?.entryDestroyOnOrBelow !== undefined).length,
    ice: single && !mover.sureFooted ? entered.filter((s) => terrainOf(s, ctx)?.slip !== undefined).length : 0,
    // A figure climbing down a ladder does not fall.
    drop: ladder ? 0 : standingElevation(fromSpots) - standingElevation(spots),
    strikes,
    beside: after,
    walk: nextWalk,
    trampled,
  };
}

/** Treewalk: a step from forest to forest costs this much Move, however far it reaches (Current Walk too, from water to water). */
const TREE_STEP_COST = 1;

const isOn = (s: Step, terrain: string, ctx: RulesContext) => terrainOf(s, ctx)?.id === terrain;

/** Is this a Treewalk (or Current Walk) step: from its terrain to another hex of it within reach? */
function isTreeStep(mover: Mover, from: Step, to: Step, ctx: RulesContext): boolean {
  const walk = mover.treewalk;
  return walk !== null && isOn(from, walk.terrain, ctx) && isOn(to, walk.terrain, ctx) && hexDistance(from.hex, to.hex) <= walk.range;
}

/**
 * Placements reachable in one step: shifts in all six directions, and turns (60 degrees, or right about) for multi-hex figures.
 * A figure with Treewalk standing on forest may also step to any forest hex within its reach.
 */
function nextPlacements(from: Placement, fromSpots: readonly Step[], footprint: Footprint, height: number, ctx: RulesContext, treewalk: TreeWalk | null = null): Placement[] {
  const result: Placement[] = [];
  if (footprint === "1") {
    for (const s of ladderNext(ctx, from)) result.push({ ...s, rotation: 0 });
    // On a rung, the ladder is the only way on.
    if (onRung(ctx, from)) return result;
  }
  for (const d of DIRECTIONS) {
    const hex = hexAdd(from.hex, d);
    for (const s of ctx.board.surfaces(hex)) result.push({ hex, elevation: s.elevation, rotation: from.rotation });
  }
  if (footprint !== "1") {
    result.push({ ...from, rotation: (from.rotation + 1) % 6 }, { ...from, rotation: (from.rotation + 5) % 6 });
    const about = turnedAbout(from, fromSpots, footprint, height, ctx);
    if (about) result.push(about);
  }
  if (treewalk && isOn(from, treewalk.terrain, ctx)) {
    for (const hex of ctx.board.hexes()) {
      const d = hexDistance(from.hex, hex);
      if (d < 2 || d > treewalk.range) continue;
      for (const s of ctx.board.surfaces(hex)) {
        const to = { hex, elevation: s.elevation, rotation: 0 };
        if (isOn(to, treewalk.terrain, ctx)) result.push(to);
      }
    }
  }
  return result;
}

/** The extra move a figure gets for staying on bonus terrain (road), if all of it starts there. */
function stayOnBonus(spots: readonly Step[], ctx: RulesContext): { terrain: string; bonus: number } | null {
  const first = terrainOf(spots[0]!, ctx);
  if (!first?.stayOnBonusMove) return null;
  if (!spots.every((s) => terrainOf(s, ctx)?.id === first.id)) return null;
  return { terrain: first.id, bonus: first.stayOnBonusMove };
}

function asPathStep(p: Placement, footprint: Footprint): PathStep {
  return footprint === "1" ? { hex: p.hex, elevation: p.elevation } : { hex: p.hex, elevation: p.elevation, rotation: p.rotation };
}

interface Label {
  /** Its place in the search's best labels; null for the start. */
  readonly key: string | null;
  readonly placement: Placement;
  readonly spots: Step[];
  readonly cost: number;
  readonly hazards: number;
  /** A multi-hex figure's steps that were not straight ahead: shifts sideways or back, then turns. */
  readonly sideways: number;
  readonly turns: number;
  readonly stopped: boolean;
  readonly walk: Walk;
  readonly prev: Label | null;
}

/** Turning right about on the spot, counted in turns: it looks better than three turns that swing the base all the way round. */
const ABOUT_WEIGHT = 2;

/** How awkward a sideways or backward step of a multi-hex figure looks, counted in turns. */
const SIDEWAYS_WEIGHT = 2;

/**
 * Of two paths as risky and as long, the more natural one for a multi-hex figure: few turns and
 * few steps sideways or back, a step aside counting as two turns. So a figure shuffles back a hex
 * or two but turns round to walk further, and turns to face where it goes rather than crabbing
 * across the board. Turning is free, so without this the path found first won, whatever it looked like.
 */
function better(a: Pick<Label, "hazards" | "sideways" | "turns">, b: Pick<Label, "hazards" | "sideways" | "turns">): boolean {
  if (a.hazards !== b.hazards) return a.hazards < b.hazards;
  const awkward = (l: Pick<Label, "sideways" | "turns">) => l.sideways * SIDEWAYS_WEIGHT + l.turns;
  if (awkward(a) !== awkward(b)) return awkward(a) < awkward(b);
  return a.turns < b.turns;
}

/** Whether a step of a multi-hex figure is a turn, a forward shift or neither. */
function stepShape(from: Placement, to: Placement, footprint: Footprint): { sideways: number; turns: number } {
  if (footprint === "1") return { sideways: 0, turns: 0 };
  if (hexEquals(from.hex, to.hex)) return { sideways: 0, turns: 1 };
  if (from.rotation !== to.rotation) return { sideways: 0, turns: ABOUT_WEIGHT };
  return { sideways: shiftsForward(baseFacing(footprint, from.hex, from.rotation), from.hex, to.hex) ? 0 : 1, turns: 0 };
}

/**
 * Search every placement the figure can reach within `budget`. For each
 * placement keep, per cost, the path with the fewest hazards, so a slightly
 * longer path that avoids lava or a passing strike is still offered.
 */
function search(
  state: GameState,
  mover: Mover,
  budget: number,
  onlyTerrain: string | null,
  ctx: RulesContext,
): Map<string, MoveOption> {
  const occ = occupancy(state, ctx);
  const enemies = enemiesOf(state, mover, ctx);
  const labels = new Map<string, Label>();
  // One bucket for each cost: whole Moves, or for a Swimmer parts of one.
  const parts = mover.pace;
  const buckets: Label[][] = Array.from({ length: Math.max(0, Math.floor(budget * parts)) + 1 }, () => []);
  // The same step comes up once for every cost and walk that reaches its start: work each out once.
  const steps = new Map<string, StepInfo | string>();
  const nexts = new Map<string, { readonly to: Placement; readonly key: string }[]>();
  buckets[0]!.push({ key: null, placement: mover.start, spots: mover.startSpots, cost: 0, hazards: 0, sideways: 0, turns: 0, stopped: false, walk: mover.walk, prev: null });

  for (let i = 0; i <= budget * parts; i++) {
    const c = i / parts;
    // Turning costs nothing, so labels can be appended to the bucket being read.
    for (const label of buckets[i]!) {
      if (label.stopped) continue;
      // A better way to the same place at the same cost has been found since: it is waiting in the bucket too.
      if (label.key !== null && labels.get(label.key) !== label) continue;
      const from = placementKey(label.placement);
      let around = nexts.get(from);
      if (!around) {
        around = nextPlacements(label.placement, label.spots, mover.footprint, mover.stats.height, ctx, mover.treewalk).map((to) => ({ to, key: placementKey(to) }));
        nexts.set(from, around);
      }
      const walked = mover.zone ? walkKey(label.walk) : "";
      for (const { to, key: toKey } of around) {
        const stepId = `${from}>${toKey}|${walked}`;
        let info = steps.get(stepId);
        if (info === undefined) {
          info = evaluateStep(mover, label.placement, label.spots, to, occ, enemies, ctx, label.walk);
          steps.set(stepId, info);
        }
        if (typeof info === "string") continue;
        if (onlyTerrain && !info.spots.every((s) => terrainOf(s, ctx)?.id === onlyTerrain)) continue;
        const cost = c + info.cost;
        if (cost > budget) continue;
        const shape = stepShape(label.placement, to, mover.footprint);
        const key = `${toKey}|${cost}|${info.stops}${mover.zone ? `|${walkKey(info.walk)}` : ""}`;
        const next: Label = {
          key,
          placement: to,
          spots: info.spots,
          cost,
          hazards: label.hazards + hazardsOf(info, mover, ctx),
          sideways: label.sideways + shape.sideways,
          turns: label.turns + shape.turns,
          stopped: info.stops,
          walk: info.walk,
          prev: label,
        };
        // Under zone of control, paths that leave the figure in a different state are kept apart.
        const existing = labels.get(key);
        if (existing && !better(next, existing)) continue;
        labels.set(key, next);
        buckets[Math.round(cost * parts)]!.push(next);
      }
    }
  }

  const startKey = placementKey(mover.start);
  const best = new Map<string, MoveOption & { shape: Label }>();
  for (const label of labels.values()) {
    const key = placementKey(label.placement);
    if (key === startKey) continue;
    // A figure cannot end its move on a wall it is climbing across.
    if (endsOnScenery(label.spots, ctx)) continue;
    // A figure cannot end its move on another figure.
    if (label.spots.some((s) => {
      const o = occ.get(stepKey(s));
      return o !== undefined && o.figure.id !== mover.figure.id;
    })) {
      continue;
    }
    const current = best.get(key);
    if (current && (current.hazards < label.hazards || (current.hazards === label.hazards && current.cost < label.cost))) continue;
    if (current && current.hazards === label.hazards && current.cost === label.cost && !better(label, current.shape)) continue;
    const path: PathStep[] = [];
    for (let l: Label | null = label; l && l.prev; l = l.prev) path.unshift(asPathStep(l.placement, mover.footprint));
    best.set(key, {
      to: asPathStep(label.placement, mover.footprint),
      spots: label.spots,
      path,
      cost: label.cost,
      hazards: label.hazards,
      ...(label.stopped ? { stops: true as const } : {}),
      shape: label,
    });
  }
  return new Map([...best].map(([key, { shape: _, ...option }]) => [key, option]));
}

/**
 * The spots a flight comes down on: all of them, unless a figure on several hexes only turns in
 * place, which covers new ground just where it swings round (as a turn on foot does).
 */
function landedOn(mover: Mover, spots: readonly Step[]): Step[] {
  const turning = mover.footprint !== "1" && hexEquals(spots[0]!.hex, mover.start.hex) && spots[0]!.elevation === mover.start.elevation;
  return turning ? spots.filter((s) => !mover.startSpots.some((f) => hexEquals(f.hex, s.hex))) : [...spots];
}

/**
 * Flying: every free spot within Move hexes (counted straight across), at
 * any height. Terrain and figures in between do not matter; only where the
 * figure lands does.
 */
function flightOptions(state: GameState, mover: Mover, ctx: RulesContext): Map<string, MoveOption> {
  const occ = occupancy(state, ctx);
  const enemies = enemiesOf(state, mover, ctx);
  const before = engagedIds(enemies, mover.startSpots, mover.stats.height);
  const options = new Map<string, MoveOption>();
  const rotations = mover.footprint === "1" ? [0] : [0, 1, 2, 3, 4, 5];
  for (const hex of ctx.board.hexes()) {
    const cost = hexDistance(mover.start.hex, hex);
    if (mover.returnTo ? !hexEquals(hex, mover.returnTo.hex) : cost > mover.budget) continue;
    for (const s of ctx.board.surfaces(hex)) {
      for (const rotation of rotations) {
        const to: Placement = { hex, elevation: s.elevation, rotation };
        if (mover.returnTo && placementKey(to) !== placementKey(mover.returnTo)) continue;
        if (placementKey(to) === placementKey(mover.start)) continue;
        const spots = placementSpots(mover.footprint, mover.stats.height, to, ctx);
        if (!spots) continue;
        if (spots.some((at) => (occ.get(stepKey(at))?.figure.id ?? mover.figure.id) !== mover.figure.id)) continue;
        const after = engagedIds(enemies, spots, mover.stats.height);
        const strikes = mover.noStrikes ? 0 : [...before].filter((id) => !after.has(id)).length;
        const lava = mover.lavaProof ? 0 : landedOn(mover, spots).filter((at) => terrainOf(at, ctx)?.entryDestroyOnOrBelow !== undefined).length;
        const dest = asPathStep(to, mover.footprint);
        options.set(placementKey(to), { to: dest, spots, path: [dest], cost, hazards: strikes + lava });
      }
    }
  }
  return options;
}

/** Every placement the figure could move to this turn, keyed by placementKey, with a suggested path. */
export function moveOptions(state: GameState, figureId: string, ctx: RulesContext): Map<string, MoveOption> {
  if (isPinned(state, figureId)) return new Map();
  ctx = withGates(state, ctx);
  const mover = moverFor(state, figureId, ctx);
  if (mover.flying) return flightOptions(state, mover, ctx);
  if (state.active?.moves?.[figureId]?.ended || state.active?.slipped?.includes(figureId)) return new Map();
  const options = search(state, mover, mover.budget, mover.bonusOnly, ctx);
  if (mover.bonusOnly) return options;
  // Blink and Pounce: where walking cannot reach, a teleport or a leap can (before the figure has moved).
  // A leap is also the better way where the walk is the riskier one.
  for (const [key, opt] of leapOptions(state, mover, ctx)) {
    const walk = options.get(key);
    if (!walk || (opt.ability === "pounce" && walk.hazards > opt.hazards)) options.set(key, opt);
  }
  const bonus = mover.noStrikes || !mover.bonusTerrainKept ? null : stayOnBonus(mover.startSpots, ctx);
  if (bonus) {
    for (const [key, opt] of search(state, mover, mover.budget + bonus.bonus, bonus.terrain, ctx)) {
      const current = options.get(key);
      if (!current || opt.hazards < current.hazards || (opt.hazards === current.hazards && opt.cost < current.cost)) {
        options.set(key, opt);
      }
    }
  }
  return options;
}

/** How many of these hexes are not among those. */
const fresh = (now: readonly Hex[], before: readonly Hex[]) => now.filter((h) => !before.some((b) => hexEquals(b, h))).length;

/** Whether a step of a figure's path only turns it right about: its front moves, but its base covers the same hexes. */
export function turnsAbout(footprint: Footprint, from: PathStep, to: PathStep): boolean {
  if (footprint === "1" || (from.rotation ?? 0) === (to.rotation ?? 0)) return false;
  return fresh(footprintCells(footprint, to.hex, to.rotation ?? 0), footprintCells(footprint, from.hex, from.rotation ?? 0)) === 0;
}

/**
 * The ways a multi-hex figure may turn without taking a step, from its move options: one for each
 * way its base can end up lying, by rotation. Of several, the safest, then the one that covers the
 * least new ground (turning about covers none), then the cheapest.
 */
export function turnsInPlace(options: Iterable<MoveOption>, footprint: Footprint, start: Placement): Map<number, MoveOption> {
  const cells = (p: Placement) => footprintCells(footprint, p.hex, p.rotation);
  const here = cells(start);
  const turns = new Map<number, { readonly option: MoveOption; readonly rank: readonly number[] }>();
  for (const option of options) {
    let from = start;
    const onlyTurns = option.path.every((raw) => {
      const to = toPlacement(raw, from, footprint);
      const turn = hexEquals(from.hex, to.hex) || turnsAbout(footprint, from, to);
      from = to;
      return turn;
    });
    if (!onlyTurns || from.rotation === start.rotation) continue;
    const rank = [option.hazards, option.stops ? 1 : 0, fresh(cells(from), here), option.cost];
    const best = turns.get(from.rotation);
    const i = best ? rank.findIndex((v, n) => v !== best.rank[n]) : 0;
    if (!best || (i >= 0 && rank[i]! < best.rank[i]!)) turns.set(from.rotation, { option, rank });
  }
  return new Map([...turns].sort(([a], [b]) => a - b).map(([rotation, { option }]) => [rotation, option]));
}

/** Something that may happen to a figure on a move, and the spot it happens at. */
export type MoveRisk =
  /** An enemy's passing strike, as the figure leaves its side or takes another step beside it. */
  | { readonly kind: "strike"; readonly at: Step; readonly figureId: string; readonly why: "leaves" | "beside" }
  /** An enemy with Lurk strikes as the move ends beside it. */
  | { readonly kind: "lurk"; readonly at: Step; readonly figureId: string }
  /** Lava may destroy it; ice may make it slip. */
  | { readonly kind: "lava" | "ice"; readonly at: Step; readonly terrain: string }
  /** A drop far enough to hurt. */
  | { readonly kind: "fall"; readonly at: Step; readonly levels: number }
  /** Water or swamp ends its movement for the turn. */
  | { readonly kind: "stop"; readonly at: Step; readonly terrain: string }
  /** Swamp may wound it if it is still there when its turn ends. */
  | { readonly kind: "swamp"; readonly at: Step; readonly terrain: string };

const asStep = (s: Step): Step => ({ hex: s.hex, elevation: s.elevation });

/** What a move would meet on its way, step by step, by the same rules that play the move. See `moveRisks` for all of it. */
export function pathRisks(state: GameState, figureId: string, option: MoveOption, ctx: RulesContext): MoveRisk[] {
  ctx = withGates(state, ctx);
  const mover = moverFor(state, figureId, ctx);
  const enemies = enemiesOf(state, mover, ctx);
  const risks: MoveRisk[] = [];
  const lava = (spots: readonly Step[]) => {
    for (const s of spots) {
      const t = terrainOf(s, ctx);
      if (!mover.lavaProof && t?.entryDestroyOnOrBelow !== undefined) risks.push({ kind: "lava", at: asStep(s), terrain: t.id });
    }
  };
  if (mover.flying || option.ability !== undefined) {
    if (mover.flying && !mover.noStrikes) {
      const landed = engagedIds(enemies, option.spots, mover.stats.height);
      for (const id of engagedIds(enemies, mover.startSpots, mover.stats.height)) {
        if (!landed.has(id)) risks.push({ kind: "strike", at: asStep(mover.start), figureId: id, why: "leaves" });
      }
    }
    lava(landedOn(mover, option.spots));
    return risks;
  }
  const occ = occupancy(state, ctx);
  let from = mover.start;
  let fromSpots = mover.startSpots;
  let walk = mover.walk;
  for (const raw of option.path) {
    const to = toPlacement(raw, from, mover.footprint);
    const info = evaluateStep(mover, from, fromSpots, to, occ, enemies, ctx, walk);
    if (typeof info === "string") break; // the option was made from these steps; cannot happen
    for (const e of info.strikes) {
      risks.push({ kind: "strike", at: asStep(from), figureId: e.figure.id, why: info.beside.has(e.figure.id) ? "beside" : "leaves" });
    }
    if (fallDice(info.drop, mover.stats.height, ctx, mover.climbs) > 0) risks.push({ kind: "fall", at: asStep(to), levels: info.drop });
    lava(info.entered);
    if (info.ice > 0) risks.push({ kind: "ice", at: asStep(to), terrain: terrainOf(to, ctx)!.id });
    if (info.stops) {
      const wet = info.entered.find((s) => terrainOf(s, ctx)?.stopGroup !== undefined) ?? to;
      risks.push({ kind: "stop", at: asStep(wet), terrain: terrainOf(wet, ctx)!.id });
    }
    walk = info.walk;
    from = to;
    fromSpots = info.spots;
  }
  return risks;
}

/** Why a figure that slipped on ice (games with `iceSlip: "stop"`) cannot act again this turn. */
export const SLIPPED = "That figure slipped on ice and can do nothing more this turn";

/** Can this figure act now? Returns the active turn and mover, or throws. */
function activeMover(state: GameState, player: PlayerId, figureId: string, ctx: RulesContext) {
  const active = state.active;
  if (state.phase !== "turns" || !active) fail("No turn is in progress");
  if (active.player !== player) fail("It is not your turn");
  const mover = moverFor(state, figureId, ctx);
  if (mover.unit.id !== active.unitId) fail("Only the activated unit can act this turn");
  if (isPinned(state, figureId)) fail("That figure is pinned and cannot move this turn");
  if (active.slipped?.includes(figureId)) fail(SLIPPED);
  if (active.attacked.includes(figureId)) {
    // Smoke Step allows one short move after attacking, even after moving before.
    if (!active.bonusMoves[figureId]) fail("A figure cannot move after attacking");
  } else if (active.moved.includes(figureId) && active.moves?.[figureId]?.ended) {
    fail("That figure's movement has ended this turn");
  }
  return { active, mover };
}

function toPlacement(step: PathStep, current: Placement, footprint: Footprint): Placement {
  return { hex: step.hex, elevation: step.elevation, rotation: footprint === "1" ? 0 : (step.rotation ?? current.rotation) };
}

/** Check a requested path step by step: its cost, and whether it kept to bonus terrain throughout. */
function validatePath(state: GameState, mover: Mover, path: readonly PathStep[], ctx: RulesContext): { cost: number; keptBonus: boolean } {
  if (path.length === 0) fail("The path is empty");
  if (mover.flying) {
    if (path.length !== 1) fail("A flying figure moves straight to where it lands");
    const dest = toPlacement(path[0]!, mover.start, mover.footprint);
    const option = flightOptions(state, mover, ctx).get(placementKey(dest));
    if (!option) {
      const cost = hexDistance(mover.start.hex, dest.hex);
      if (cost > mover.budget) fail(`That move costs ${cost} but the figure only has ${Math.max(0, mover.budget)}`);
      fail("The figure cannot land there");
    }
    return { cost: hexDistance(mover.start.hex, dest.hex), keptBonus: false };
  }
  const occ = occupancy(state, ctx);
  const enemies = enemiesOf(state, mover, ctx);
  let from = mover.start;
  let fromSpots = mover.startSpots;
  let cost = 0;
  let allBonusTerrain = true;
  const bonus = mover.bonusTerrainKept ? stayOnBonus(mover.startSpots, ctx) : null;
  let walk = mover.walk;
  path.forEach((raw, i) => {
    const to = toPlacement(raw, from, mover.footprint);
    const info = evaluateStep(mover, from, fromSpots, to, occ, enemies, ctx, walk);
    if (typeof info === "string") fail(info);
    walk = info.walk;
    if (info.stops && i < path.length - 1) fail("Entering water or swamp ends movement");
    if (mover.bonusOnly && !info.spots.every((s) => terrainOf(s, ctx)?.id === mover.bonusOnly)) fail(`This move may only go through ${mover.bonusOnly}`);
    if (bonus && !info.spots.every((s) => terrainOf(s, ctx)?.id === bonus.terrain)) allBonusTerrain = false;
    cost += info.cost;
    from = to;
    fromSpots = info.spots;
  });
  for (const s of fromSpots) {
    const o = occ.get(stepKey(s));
    if (o && o.figure.id !== mover.figure.id) fail("A figure cannot end its move on another figure");
  }
  if (endsOnScenery(fromSpots, ctx)) fail("A figure cannot end its move on a wall");
  if (placementKey(from) === placementKey(mover.start)) fail("The figure must end somewhere new");
  const budget = mover.budget + (bonus && allBonusTerrain && !mover.noStrikes ? bonus.bonus : 0);
  if (cost > budget) fail(`That move costs ${cost} but the figure only has ${Math.max(0, budget)}`);
  return { cost, keptBonus: bonus !== null && allBonusTerrain };
}

/** Roll attack dice against a figure with no defense roll (falls and passing strikes). */
function unblockable(
  state: GameState,
  rng: Rng,
  dice: number,
  mover: Mover,
  source: "fall" | "passingStrike",
  attacker: { readonly figureId: string; readonly owner: PlayerId } | null,
  events: GameEvent[],
): void {
  const attackerId = attacker?.figureId ?? null;
  const attack = rollDice(rng, ATTACK_DIE, dice);
  const hits = countFaces(attack, "skull");
  events.push({
    type: "attackRolled",
    source,
    attackerId,
    targetId: mover.figure.id,
    attack,
    defense: [],
    hits,
    blocks: 0,
    wounds: hits,
    attackBonus: 0,
    defenseBonus: 0,
  });
  woundFigure(state, mover.unit, mover.figure, hits, mover.stats.life, source, attacker?.owner ?? null, events);
}

export function moveFigure(
  state: GameState,
  player: PlayerId,
  figureId: string,
  path: readonly PathStep[],
  events: GameEvent[],
  ctx: RulesContext,
  ability?: string,
  carry?: { readonly figureId: string; readonly to: Step },
): void {
  const { active, mover } = activeMover(state, player, figureId, ctx);
  if (ability !== undefined) {
    if (!isLeap(ability)) fail("That is not a way to move");
    leap(state, active, mover, ability, path, events, ctx);
    return;
  }
  if (carry && !mover.flying) fail("Only a flying figure can carry another");
  const piece = validatePath(state, mover, path, ctx);
  const carried = carry ? carriedBy(state, mover, toPlacement(path[0]!, mover.start, mover.footprint), carry, ctx) : null;
  noteStart(active, mover);
  if (!active.moved.includes(figureId)) active.moved.push(figureId);
  // What this piece of the move used; a later piece has the rest (not for a bonus move after attacking).
  const record = mover.noStrikes ? null : ((active.moves ??= {})[figureId] ??= { spent: 0, ended: false, offBonus: false });
  if (record) {
    record.spent += piece.cost;
    if (!piece.keptBonus) record.offBonus = true;
  }
  if (mover.noStrikes) delete active.bonusMoves[figureId];

  const rng = new Rng(state.rng);
  const { figure, unit } = mover;
  const single = mover.footprint === "1";
  const occ = occupancy(state, ctx);
  const enemies = enemiesOf(state, mover, ctx);
  const traversed: PathStep[] = [];
  const after: GameEvent[] = [];
  let from = mover.start;
  let fromSpots = mover.startSpots;

  const lavaRolls = (spots: readonly Step[]): boolean => {
    if (mover.lavaProof) return false;
    for (const s of spots) {
      const t = terrainOf(s, ctx);
      if (t?.entryDestroyOnOrBelow === undefined) continue;
      const roll = rng.d20();
      const destroyed = roll <= t.entryDestroyOnOrBelow;
      after.push({ type: "terrainRoll", figureId, terrain: t.id, roll, outcome: destroyed ? "destroyed" : "safe" });
      if (destroyed) {
        destroyFigure(state, unit, figure, "lava", null, after);
        return true;
      }
    }
    return false;
  };

  if (mover.flying) {
    // Carry Off is the flyer's attack for the turn, whether or not it gets a grip.
    const grip: GameEvent[] = [];
    const held = carried !== null && (carried.unit.owner === unit.owner || getsGrip(state, active, mover, carried, rng, grip, ctx));
    // A figure in its talons cannot strike at it as it leaves.
    const watching = held ? enemies.filter((e) => e.figure.id !== carried.figure.id) : enemies;
    flyTo(state, mover, toPlacement(path[0]!, from, mover.footprint), rng, watching, after, traversed, lavaRolls, ctx);
    // The carried figure is set down beside where the flyer lands.
    if (held && carry && !figure.destroyed) setDown(state, mover, carried, carry.to, rng, after, ctx);
    faceMoved(state, mover, traversed);
    if (state.config.glyphPickup !== "turnEnd") pickUpGlyphs(state, unit, figure, after, ctx);
    state.rng = rng.state;
    events.push(...grip, { type: "figureMoved", figureId, from: asPathStep(mover.start, mover.footprint), path: traversed }, ...after);
    checkGameOver(state, events, ctx);
    return;
  }

  const trampledSoFar = new Set<string>();
  const self = { unit, figure, card: mover.card, spots: fromSpots };
  let walk = mover.walk;
  for (const raw of path) {
    const to = toPlacement(raw, from, mover.footprint);
    const info = evaluateStep(mover, from, fromSpots, to, occ, enemies, ctx, walk);
    if (typeof info === "string") break; // validated above; cannot happen
    walk = info.walk;

    // 1. Enemies left behind strike as the figure walks away.
    for (const e of info.strikes) {
      passingStrike(state, rng, e, mover, from, fromSpots, after, ctx);
      if (figure.destroyed) break;
    }
    if (figure.destroyed) break;

    // 2. Move, trampling anything small in the way.
    figure.position = { hex: to.hex, elevation: to.elevation, rotation: to.rotation };
    traversed.push(asPathStep(to, mover.footprint));
    for (const victim of info.trampled) {
      if (trampledSoFar.has(victim.figure.id) || victim.figure.destroyed) continue;
      trampledSoFar.add(victim.figure.id);
      trampleRoll(state, rng, { ...self, spots: info.spots }, victim, ctx, after);
    }

    // 3. Falling.
    const dice = fallDice(info.drop, mover.stats.height, ctx, mover.climbs);
    if (dice > 0) {
      unblockable(state, rng, dice, mover, "fall", null, after);
      if (figure.destroyed) break;
    }

    // 4. Lava.
    if (lavaRolls(info.entered)) break;

    // Water or swamp ends the figure's movement for the turn, not just this piece of it.
    if (info.stops && record) record.ended = true;

    // 5. Ice (single-hex figures only).
    if (info.ice > 0) {
      const t = terrainOf(info.spots[0]!, ctx)!;
      const stops = state.config.iceSlip === "stop";
      const roll = rng.d20();
      const slipped = roll <= (stops ? (t.slip!.stopOnOrBelow ?? t.slip!.onOrBelow) : t.slip!.onOrBelow);
      after.push({ type: "terrainRoll", figureId, terrain: t.id, roll, outcome: slipped ? "slipped" : "safe" });
      if (slipped && stops) {
        // The figure stays on the ice and is done for the turn: no more moving, turning, attacks or abilities.
        if (record) record.ended = true;
        const slippedIds = (active.slipped ??= []);
        if (!slippedIds.includes(figureId)) slippedIds.push(figureId);
        delete active.bonusMoves[figureId];
        break;
      }
      if (slipped) {
        if (record) record.ended = true;
        const slide = slideTarget(mover, fromSpots[0]!, info.spots[0]!, occ, ctx);
        if (slide) {
          after.push({ type: "figureSlid", figureId, to: slide });
          figure.position = { hex: slide.hex, elevation: slide.elevation, rotation: 0 };
          lavaRolls([slide]); // a slide can carry a figure into lava, but never slips twice
        }
        break;
      }
    }
    from = to;
    fromSpots = info.spots;
  }

  // A slip can leave a single-hex figure on a spot it was only passing through.
  if (single && !figure.destroyed && figure.position) {
    const here = occ.get(stepKey(figure.position));
    if (here && here.figure.id !== figure.id) {
      const fallback = [...traversed].reverse().find((s) => {
        const o = occ.get(stepKey(s));
        return !o || o.figure.id === figure.id;
      });
      const back = fallback ?? mover.start;
      figure.position = { hex: back.hex, elevation: back.elevation, rotation: 0 };
      after.push({ type: "figureSlid", figureId, to: { hex: back.hex, elevation: back.elevation } });
    }
  }

  // Zone of control: later pieces of the move carry on from here.
  if (record && mover.zone) {
    if (walk.besideUsed) record.besideUsed = true;
    if (walk.ridden.size > 0) record.ridden = [...walk.ridden];
  }
  faceMoved(state, mover, traversed);
  // Ending the move on a glyph picks it up (in games that pick glyphs up as a turn ends, `endTurn` does).
  if (state.config.glyphPickup !== "turnEnd") pickUpGlyphs(state, unit, figure, after, ctx);
  state.rng = rng.state;
  events.push({ type: "figureMoved", figureId, from: asPathStep(mover.start, mover.footprint), path: traversed }, ...after);
  checkGameOver(state, events, ctx);
}

/**
 * After a move (games with facing): the figure faces along its last step, and a single-hex
 * figure may be turned until it attacks.
 */
function faceMoved(state: GameState, mover: Mover, traversed: readonly PathStep[]): void {
  const { figure } = mover;
  if (!state.config.facing || figure.destroyed || !figure.position) return;
  const route = [mover.start.hex, ...traversed.map((t) => t.hex)];
  if (!route.some((h) => hexEquals(h, figure.position!.hex))) route.push(figure.position.hex);
  faceAfterMove(state, figure, mover.footprint, route);
  const active = state.active!;
  if (mover.footprint === "1" && !active.slipped?.includes(figure.id)) {
    const turnable = (active.turnable ??= []);
    if (!turnable.includes(figure.id)) turnable.push(figure.id);
  }
}

/** A flight: passing strikes on take-off, then only the landing hex matters (lava). */
function flyTo(
  state: GameState,
  mover: Mover,
  to: Placement,
  rng: Rng,
  enemies: readonly Enemy[],
  after: GameEvent[],
  traversed: PathStep[],
  lavaRolls: (spots: readonly Step[]) => boolean,
  ctx: RulesContext,
): void {
  const spots = placementSpots(mover.footprint, mover.stats.height, to, ctx)!;
  if (!mover.noStrikes) {
    const before = engagedIds(enemies, mover.startSpots, mover.stats.height);
    const landed = engagedIds(enemies, spots, mover.stats.height);
    for (const e of enemies) {
      if (!before.has(e.figure.id) || landed.has(e.figure.id)) continue;
      passingStrike(state, rng, e, mover, mover.start, mover.startSpots, after, ctx);
      if (mover.figure.destroyed) return;
    }
  }
  mover.figure.position = { hex: to.hex, elevation: to.elevation, rotation: to.rotation };
  traversed.push(asPathStep(to, mover.footprint));
  lavaRolls(landedOn(mover, spots));
}

/**
 * Where a slipping figure slides: one hex further in its direction of travel,
 * onto the highest surface there that is not above it, if it fits and is free.
 */
function slideTarget(mover: Mover, from: Step, at: Step, occ: Map<string, Occupant>, ctx: RulesContext): Step | null {
  const dir = hexSub(at.hex, from.hex);
  const hex = hexAdd(at.hex, dir);
  const candidates = ctx.board
    .surfaces(hex)
    .filter((s) => s.elevation <= at.elevation)
    .sort((a, b) => b.elevation - a.elevation);
  const s = candidates[0];
  if (!s) return null;
  const step = { hex, elevation: s.elevation };
  if (ctx.board.sceneryAt(hex, s.elevation)) return null;
  if (s.clearance < Math.max(mover.stats.height, at.elevation - s.elevation)) return null;
  const occupant = occ.get(stepKey(step));
  if (occupant && occupant.figure.id !== mover.figure.id) return null;
  return step;
}

/**
 * Put a single-hex figure somewhere it did not walk to (shoved or pulled by an
 * ability). It falls if it drops far enough, and rolls for lava where it lands;
 * there are no passing strikes and no slips.
 */
export function forcedMove(
  state: GameState,
  unit: UnitState,
  figure: FigureState,
  to: Step,
  by: PlayerId,
  rng: Rng,
  events: GameEvent[],
  ctx: RulesContext,
): void {
  const card = cardOf(unit, ctx);
  const stats = statsOf(card);
  const from = figure.position;
  if (!from) return;
  figure.position = { hex: to.hex, elevation: to.elevation, rotation: 0 };
  const dice = fallDice(from.elevation - to.elevation, stats.height, ctx, hasAbility(card, "mag-lock-boots"));
  if (dice > 0) {
    const attack = rollDice(rng, ATTACK_DIE, dice);
    const hits = countFaces(attack, "skull");
    events.push({
      type: "attackRolled",
      source: "fall",
      attackerId: null,
      targetId: figure.id,
      attack,
      defense: [],
      hits,
      blocks: 0,
      wounds: hits,
      attackBonus: 0,
      defenseBonus: 0,
    });
    woundFigure(state, unit, figure, hits, stats.life, "fall", by, events);
    if (figure.destroyed) return;
  }
  const t = terrainOf(to, ctx);
  if (t?.entryDestroyOnOrBelow !== undefined && !lavaProof(card)) {
    const roll = rng.d20();
    const destroyed = roll <= t.entryDestroyOnOrBelow;
    events.push({ type: "terrainRoll", figureId: figure.id, terrain: t.id, roll, outcome: destroyed ? "destroyed" : "safe" });
    if (destroyed) destroyFigure(state, unit, figure, "lava", by, events);
  }
}

/** Can a single-hex figure of this height stand at the spot, free of other figures? */
export function freeSpotFor(state: GameState, spot: Step, height: number, ctx: RulesContext, ignore?: string): boolean {
  if (!placementSpots("1", height, { ...spot, rotation: 0 }, ctx)) return false;
  const o = occupancy(state, ctx).get(stepKey(spot));
  return !o || o.figure.id === ignore;
}

// ---------------------------------------------------------------------------
// Passing strikes, Blink, Pounce, Wings of Refuge and Carry Off

/**
 * An enemy strikes at a figure walking away from it: the passing strike's dice with no defense,
 * or, for an enemy with Harry, a full normal attack (the mover defends as usual).
 */
function passingStrike(state: GameState, rng: Rng, e: Enemy, mover: Mover, from: Placement, fromSpots: readonly Step[], after: GameEvent[], ctx: RulesContext): void {
  const card = unitCard(e.unit, ctx);
  const harry = card ? abilityOf(card, "harry") : undefined;
  if (!card || !harry) {
    unblockable(state, rng, tuningOf(ctx).passingStrikeDice, mover, "passingStrike", { figureId: e.figure.id, owner: e.unit.owner }, after);
    return;
  }
  after.push({ type: "abilityUsed", ability: harry.id, figureId: e.figure.id, targetId: mover.figure.id, detail: `${harry.name}: ${card.name} attacks as ${mover.card.name} pulls away` });
  // The mover is struck where it stood as it began to leave.
  const here = mover.figure.position;
  mover.figure.position = { hex: from.hex, elevation: from.elevation, rotation: from.rotation };
  const striker = combatant(e.unit, e.figure, ctx);
  resolve(state, ctx, rng, striker, { unit: mover.unit, figure: mover.figure, card: mover.card, spots: [...fromSpots] }, statsOf(card).attack, harry.id, after);
  if (!mover.figure.destroyed) mover.figure.position = here;
}

/** The ways to move that go straight to where the figure lands, instead of walking there. */
const LEAPS = ["blink", "pounce"] as const;
type Leap = (typeof LEAPS)[number];
const isLeap = (ability: string): ability is Leap => (LEAPS as readonly string[]).includes(ability);

/**
 * Blink and Pounce: every free spot the figure could teleport or leap to, before it has moved this
 * turn. Blink needs to see it; Pounce goes over anything, but only so far up or down (`levels`).
 */
function leapOptions(state: GameState, mover: Mover, ctx: RulesContext): Map<string, MoveOption> {
  const options = new Map<string, MoveOption>();
  const id = LEAPS.find((l) => hasAbility(mover.card, l));
  if (!id || mover.noStrikes || state.active?.moved.includes(mover.figure.id)) return options;
  if (id === "blink" && mover.footprint !== "1") return options;
  const ability = abilityOf(mover.card, id);
  const range = param(ability, "range", 4);
  const levels = id === "pounce" ? param(ability, "levels", 4) : Infinity;
  const occ = occupancy(state, ctx);
  const blockers = sightBlockers(state, ctx, [mover.figure.id]);
  const eyes = mover.startSpots.map((s) => ({ ...s, height: mover.stats.height }));
  const rotations = mover.footprint === "1" ? [0] : [0, 1, 2, 3, 4, 5];
  for (const hex of ctx.board.hexes()) {
    const cost = hexDistance(mover.start.hex, hex);
    if (cost < 1 || cost > range) continue;
    for (const s of ctx.board.surfaces(hex)) {
      if (Math.abs(s.elevation - mover.start.elevation) > levels) continue;
      for (const rotation of rotations) {
        const to: Placement = { hex, elevation: s.elevation, rotation };
        const spots = placementSpots(mover.footprint, mover.stats.height, to, ctx);
        if (!spots) continue;
        if (spots.some((at) => (occ.get(stepKey(at))?.figure.id ?? mover.figure.id) !== mover.figure.id)) continue;
        if (id === "blink" && !hasLineOfSight(ctx.board, eyes, [{ hex, elevation: s.elevation, height: 1 }], blockers)) continue;
        const lava = mover.lavaProof ? 0 : spots.filter((at) => terrainOf(at, ctx)?.entryDestroyOnOrBelow !== undefined).length;
        const dest = asPathStep(to, mover.footprint);
        options.set(placementKey(to), { to: dest, spots, path: [dest], cost, hazards: lava, ability: id });
      }
    }
  }
  return options;
}

/**
 * Blink (vanish and reappear on a free spot in sight) or Pounce (leap there). It is the figure's
 * whole move for the turn: no passing strikes and no fall, and lava where it lands.
 */
function leap(state: GameState, active: ActiveTurn, mover: Mover, id: Leap, path: readonly PathStep[], events: GameEvent[], ctx: RulesContext): void {
  const ability = abilityOf(mover.card, id);
  if (!ability) fail(id === "blink" ? "That figure cannot teleport" : "That figure cannot leap");
  if (active.attacked.includes(mover.figure.id)) fail("A figure cannot move after attacking");
  if (active.moved.includes(mover.figure.id)) fail(`${ability.name} is instead of moving: this figure has already moved`);
  if (path.length !== 1) fail(`${ability.name} goes straight to where the figure ${id === "blink" ? "reappears" : "lands"}`);
  const to = toPlacement(path[0]!, mover.start, mover.footprint);
  const option = leapOptions(state, mover, ctx).get(placementKey(to));
  if (!option) fail(`${ability.name} cannot reach there: a free hex within ${param(ability, "range", 4)} hexes${id === "blink" ? ", in sight" : ""}`);
  const { figure, unit } = mover;
  noteStart(active, mover);
  active.moved.push(figure.id);
  const record = ((active.moves ??= {})[figure.id] ??= { spent: 0, ended: false, offBonus: false });
  record.spent = mover.budget;
  record.ended = true;
  record.offBonus = true;
  const rng = new Rng(state.rng);
  const after: GameEvent[] = [
    { type: "abilityUsed", ability: ability.id, figureId: figure.id, detail: `${ability.name}: ${id === "blink" ? `${mover.card.name} vanishes and reappears` : "leaps instead of walking"}` },
  ];
  figure.position = { hex: to.hex, elevation: to.elevation, rotation: to.rotation };
  if (!mover.lavaProof) {
    for (const s of option.spots) {
      const t = terrainOf(s, ctx);
      if (t?.entryDestroyOnOrBelow === undefined) continue;
      const roll = rng.d20();
      const destroyed = roll <= t.entryDestroyOnOrBelow;
      after.push({ type: "terrainRoll", figureId: figure.id, terrain: t.id, roll, outcome: destroyed ? "destroyed" : "safe" });
      if (!destroyed) continue;
      destroyFigure(state, unit, figure, "lava", null, after);
      break;
    }
  }
  const traversed = [asPathStep(to, mover.footprint)];
  faceMoved(state, mover, traversed);
  if (state.config.glyphPickup !== "turnEnd") pickUpGlyphs(state, unit, figure, after, ctx);
  state.rng = rng.state;
  events.push({ type: "figureMoved", figureId: figure.id, from: asPathStep(mover.start, mover.footprint), path: traversed }, ...after);
  checkGameOver(state, events, ctx);
}

/** Wings of Refuge: friendly figures the flyer could carry now: Small or Medium, on one hex, next to it, and not pinned. */
export function carryFriends(state: GameState, figureId: string, ctx: RulesContext): string[] {
  const found = findFigure(state, figureId);
  if (!found?.figure.position) return [];
  const card = cardOf(found.unit, ctx);
  if (!hasAbility(card, "wings-of-refuge") || !hasAbility(card, "flying")) return [];
  const here = found.figure.position;
  const result: string[] = [];
  for (const unit of state.units) {
    if (unit.owner !== found.unit.owner) continue;
    const c = cardOf(unit, ctx);
    if (c.footprint !== "1" || (c.size !== "small" && c.size !== "medium")) continue;
    for (const f of unit.figures) {
      if (f.id === figureId || f.destroyed || !f.position || isPinned(state, f.id)) continue;
      if (hexDistance(f.position.hex, here.hex) === 1) result.push(f.id);
    }
  }
  return result;
}

/**
 * Carry Off: enemy figures the flyer could try to take with it now, instead of attacking: Small or
 * Medium, on one hex, not unique, and engaged with it. What stops a special action stops this too.
 */
export function carryFoes(state: GameState, figureId: string, ctx: RulesContext): string[] {
  const found = findFigure(state, figureId);
  if (!found?.figure.position || state.active?.moved.includes(figureId) || state.active?.attacked.includes(figureId)) return [];
  const card = cardOf(found.unit, ctx);
  if (!hasAbility(card, "carry-off") || !hasAbility(card, "flying")) return [];
  const flyer = combatant(found.unit, found.figure, ctx);
  if (miasmaProblem(state, ctx, flyer)) return [];
  const result: string[] = [];
  for (const unit of state.units) {
    if (unit.owner === found.unit.owner) continue;
    const c = cardOf(unit, ctx);
    if (c.footprint !== "1" || (c.size !== "small" && c.size !== "medium") || isUnique(c)) continue;
    for (const f of unit.figures) {
      if (f.destroyed || !f.position) continue;
      const prey = combatant(unit, f, ctx);
      if (!spotsEngaged(flyer.spots, card.height, prey.spots, c.height)) continue;
      if (targetingProblem(state, ctx, flyer, prey, 1) === null) result.push(f.id);
    }
  }
  return result;
}

/** Free spots next to where the flyer lands that the figure it carries (Wings of Refuge, Carry Off) could be set down on. */
export function carrySpots(state: GameState, figureId: string, carriedId: string, landing: Step, ctx: RulesContext): Step[] {
  const carried = findFigure(state, carriedId);
  if (!carried) return [];
  const height = cardOf(carried.unit, ctx).height;
  const occ = occupancy(state, ctx);
  const spots: Step[] = [];
  for (const d of DIRECTIONS) {
    const hex = hexAdd(landing.hex, d);
    for (const s of ctx.board.surfaces(hex)) {
      const at = { hex, elevation: s.elevation };
      if (!placementSpots("1", height, { ...at, rotation: 0 }, ctx)) continue;
      const o = occ.get(stepKey(at));
      if (o && o.figure.id !== carriedId && o.figure.id !== figureId) continue;
      spots.push(at);
    }
  }
  return spots;
}

/** The friend (Wings of Refuge) or enemy (Carry Off) this flight takes along, or a refusal. */
function carriedBy(state: GameState, mover: Mover, landing: Placement, carry: { readonly figureId: string; readonly to: Step }, ctx: RulesContext): { unit: UnitState; figure: FigureState } {
  const able = [...carryFriends(state, mover.figure.id, ctx), ...carryFoes(state, mover.figure.id, ctx)];
  if (!able.includes(carry.figureId)) fail("That figure cannot be carried");
  if (!carrySpots(state, mover.figure.id, carry.figureId, landing, ctx).some((s) => hexEquals(s.hex, carry.to.hex) && s.elevation === carry.to.elevation)) {
    fail("The carried figure must be set down on a free hex next to where the flyer lands");
  }
  const found = findFigure(state, carry.figureId)!;
  return { unit: found.unit, figure: found.figure };
}

/** Carry Off: a d20 for whether the flyer takes the enemy with it. It uses the flyer's attack either way. */
function getsGrip(state: GameState, active: ActiveTurn, mover: Mover, prey: { unit: UnitState; figure: FigureState }, rng: Rng, events: GameEvent[], ctx: RulesContext): boolean {
  const ability = abilityOf(mover.card, "carry-off")!;
  active.attacked.push(mover.figure.id);
  active.attackLog.push({ attackerId: mover.figure.id, targetId: prey.figure.id });
  if (loseNerve(state, ctx, rng, combatant(mover.unit, mover.figure, ctx), events)) return false;
  const roll = rng.d20();
  const needed = param(ability, "needed", 11);
  events.push({ type: "abilityRoll", ability: ability.id, figureId: mover.figure.id, targetId: prey.figure.id, roll, needed, success: roll >= needed });
  return roll >= needed;
}

function setDown(state: GameState, mover: Mover, carried: { unit: UnitState; figure: FigureState }, to: Step, rng: Rng, after: GameEvent[], ctx: RulesContext): void {
  const foe = carried.unit.owner !== mover.unit.owner;
  const ability = abilityOf(mover.card, foe ? "carry-off" : "wings-of-refuge")!;
  const from = carried.figure.position!;
  carried.figure.position = { hex: to.hex, elevation: to.elevation, rotation: 0 };
  const card = cardOf(carried.unit, ctx);
  after.push({ type: "abilityUsed", ability: ability.id, figureId: mover.figure.id, targetId: carried.figure.id, detail: `${ability.name}: carries ${card.name}` });
  after.push({ type: "figureMoved", figureId: carried.figure.id, from: { hex: from.hex, elevation: from.elevation }, path: [{ hex: to.hex, elevation: to.elevation }] });
  const t = terrainOf(to, ctx);
  if (t?.entryDestroyOnOrBelow !== undefined && !lavaProof(card)) {
    const roll = rng.d20();
    const destroyed = roll <= t.entryDestroyOnOrBelow;
    after.push({ type: "terrainRoll", figureId: carried.figure.id, terrain: t.id, roll, outcome: destroyed ? "destroyed" : "safe" });
    if (destroyed) destroyFigure(state, carried.unit, carried.figure, "lava", foe ? mover.unit.owner : null, after);
  }
}
