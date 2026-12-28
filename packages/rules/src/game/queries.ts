import { hexKey } from "../hex";
import type { UnitCard } from "../schema";
import { fail } from "./errors";
import { figureSpots, tuningOf } from "./placement";
import { DEFAULT_BATTLE_SCORE } from "../tuning";
import { BLUFF_TOKEN, NUMBERED_TOKENS, type FigureState, type TokenId, type GameState, type PlayerId, type RulesContext, type StatEdge, type Step, type UnitState } from "./types";

/** A card's stats, with its Height alongside. */
export interface EffectiveStats {
  /** Wounds needed to destroy a figure. */
  readonly life: number;
  readonly move: number;
  readonly range: number;
  readonly attack: number;
  readonly defense: number;
  readonly height: number;
}

export function statsOf(card: UnitCard): EffectiveStats {
  const { life, move, range, attack, defense } = card;
  return { life, move, range, attack, defense, height: card.height };
}

export function stepKey(step: Step): string {
  return `${hexKey(step.hex)}@${step.elevation}`;
}

export function sameStep(a: Step, b: Step): boolean {
  return a.hex.q === b.hex.q && a.hex.r === b.hex.r && a.elevation === b.elevation;
}

export function isUnitAlive(unit: UnitState): boolean {
  return unit.figures.some((f) => !f.destroyed);
}

export function unitsOf(state: GameState, player: PlayerId): UnitState[] {
  return state.units.filter((u) => u.owner === player);
}

export function livingUnitsOf(state: GameState, player: PlayerId): UnitState[] {
  return unitsOf(state, player).filter(isUnitAlive);
}

/**
 * How many activation tokens a player places this round: all four, except that under the
 * "onePerUnit" rule each token needs a unit of its own, so a player with fewer living units
 * places one on each.
 */
/** How many numbered tokens a player has: three, or under `tokenAllowance: "half"` half their starting army. */
export function numberedTokenCount(state: Pick<GameState, "config" | "tokenCounts">, player: PlayerId): number {
  return state.config.tokenAllowance === "half" ? (state.tokenCounts?.[player] ?? NUMBERED_TOKENS.length) : NUMBERED_TOKENS.length;
}

/** A player's tokens: "1" up to their count, then the bluff. */
export function tokenIdsFor(state: Pick<GameState, "config" | "tokenCounts">, player: PlayerId): TokenId[] {
  return [...Array.from({ length: numberedTokenCount(state, player) }, (_, i) => String(i + 1)), BLUFF_TOKEN];
}

/** The highest numbered token any player has: the round's turns run from "1" to it. */
export function mostNumberedTokens(state: GameState): number {
  return Math.max(0, ...state.players.map((p) => numberedTokenCount(state, p.id)));
}

export function tokensToPlace(state: GameState, player: PlayerId): number {
  const all = tokenIdsFor(state, player).length;
  if (state.config.tokenRule !== "onePerUnit") return all;
  return Math.min(all, livingUnitsOf(state, player).length);
}

/**
 * Whether this player must place their tokens in order (games with `tokenOrder`): they have fewer
 * living units than tokens, so some stay off, and those must be the highest numbers (or the bluff).
 */
export function tokensInOrder(state: GameState, player: PlayerId): boolean {
  return state.config.tokenOrder === "inOrder" && tokensToPlace(state, player) < tokenIdsFor(state, player).length;
}

/** The number missing below the tokens placed when they must go down in order, or null if none is. The bluff needs a 1 before it. */
export function tokenGap(state: Pick<GameState, "config" | "tokenCounts">, player: PlayerId, placed: readonly TokenId[]): TokenId | null {
  const numbered = tokenIdsFor(state, player).filter((t) => t !== BLUFF_TOKEN);
  const first = numbered.findIndex((t) => !placed.includes(t));
  if (first < 0) return null;
  const later = numbered.slice(first + 1).some((t) => placed.includes(t));
  return later || (first === 0 && placed.includes(BLUFF_TOKEN)) ? numbered[first]! : null;
}

export function activePlayers(state: GameState): PlayerId[] {
  return state.players.filter((p) => !p.eliminated).map((p) => p.id);
}

export function findUnit(state: GameState, unitId: string): UnitState | undefined {
  return state.units.find((u) => u.id === unitId);
}

export function findFigure(state: GameState, figureId: string): { unit: UnitState; figure: FigureState } | undefined {
  for (const unit of state.units) {
    const figure = unit.figures.find((f) => f.id === figureId);
    if (figure) return { unit, figure };
  }
  return undefined;
}

/** The most an edge may add to (or take from) one stat. */
export const MAX_EDGE = 5;

/** Cards with an edge applied, made once each: the engine reads a unit's card many times a move. */
const edged = new WeakMap<UnitCard, Map<string, UnitCard>>();

/** A card with its player's edge (`StatEdge`) added to its stats. Life and Attack never fall below 1, nor Defense below 0. */
export function withEdge(card: UnitCard, edge: StatEdge | undefined): UnitCard {
  if (!edge || (!edge.life && !edge.attack && !edge.defense)) return card;
  const key = `${edge.life ?? 0},${edge.attack ?? 0},${edge.defense ?? 0}`;
  let made = edged.get(card);
  if (!made) edged.set(card, (made = new Map()));
  let result = made.get(key);
  if (!result) {
    result = {
      ...card,
      life: Math.max(1, card.life + (edge.life ?? 0)),
      attack: Math.max(1, card.attack + (edge.attack ?? 0)),
      defense: Math.max(0, card.defense + (edge.defense ?? 0)),
    };
    made.set(key, result);
  }
  return result;
}

/** A unit's card as it plays, with its edge if it has one; undefined if the card is unknown. */
export function unitCard(unit: Pick<UnitState, "cardId" | "edge">, ctx: Pick<RulesContext, "cards">): UnitCard | undefined {
  const card = ctx.cards.get(unit.cardId);
  return card && unit.edge ? withEdge(card, unit.edge) : card;
}

export function cardOf(unit: UnitState, ctx: RulesContext): UnitCard {
  return unitCard(unit, ctx) ?? fail(`Unknown card "${unit.cardId}"`);
}

export interface Occupant {
  readonly unit: UnitState;
  readonly figure: FigureState;
}

/** Every figure on the battlefield, keyed by each spot it covers (big figures cover several). */
export function occupancy(state: GameState, ctx: RulesContext): Map<string, Occupant> {
  const map = new Map<string, Occupant>();
  for (const unit of state.units) {
    const card = unitCard(unit, ctx);
    for (const figure of unit.figures) {
      if (figure.destroyed || !figure.position) continue;
      const spots = card ? figureSpots(figure, card.footprint, card.height, ctx) : [figure.position];
      for (const s of spots) map.set(stepKey(s), { unit, figure });
    }
  }
  return map;
}

/** The spots a figure covers right now. */
export function spotsOf(unit: UnitState, figure: FigureState, ctx: RulesContext): Step[] {
  const card = cardOf(unit, ctx);
  return figureSpots(figure, card.footprint, card.height, ctx);
}

/**
 * A player's score. Battle scoring (`config.scoring`): points won for enemy figures destroyed,
 * less points lost for their own figures fallen (see `battleTally`), each rounded to a whole number.
 * Older games: what the player still has on the board, squads counting in proportion to their
 * surviving figures.
 */
export function scoreOf(state: GameState, player: PlayerId, ctx: RulesContext): number {
  if (state.config.scoring === "battle") {
    const tally = battleTally(state, ctx)[player];
    // Each side is rounded on its own, so the score always matches the whole points won and lost shown with it.
    return tally ? Math.round(tally.won) - Math.round(tally.lost) : 0;
  }
  let score = 0;
  for (const unit of unitsOf(state, player)) {
    const alive = unit.figures.filter((f) => !f.destroyed).length;
    if (alive === 0) continue;
    // Each figure is worth its share of the card's points (a controlled squad figure counts once).
    const card = unitCard(unit, ctx);
    if (card) score += Math.floor((card.points * alive) / card.figureCount);
  }
  return score;
}

/** Battle scoring: what each player has won and lost, before rounding. */
export interface BattleTally {
  readonly won: number;
  readonly lost: number;
}

/**
 * Battle scoring, worked out from the figures as they stand, so a figure brought back undoes what
 * its fall won and lost. Each figure is worth its card's points shared among its figures.
 * - A fallen figure costs its owner `loss` times its worth.
 * - Its worth is shared among the players who brought it down, by the wounds each dealt it; any Life
 *   it had left when it was destroyed outright (lava, Constrict, a curse) goes to whoever destroyed
 *   it. Wounds from no one (terrain, traps) and from its own side win nothing.
 * - A unit that had no room to deploy costs nothing.
 * - A figure taken by mind control costs the player it was taken from `loss` times its worth and
 *   wins the taker its worth, for as long as the taker holds it.
 */
export function battleTally(state: GameState, ctx: RulesContext): Record<PlayerId, BattleTally> {
  const { kill, loss } = tuningOf(ctx).battleScore ?? DEFAULT_BATTLE_SCORE;
  const won: Record<PlayerId, number> = Object.fromEntries(state.players.map((p) => [p.id, 0]));
  const lost: Record<PlayerId, number> = Object.fromEntries(state.players.map((p) => [p.id, 0]));
  const gain = (player: PlayerId | null, points: number) => {
    if (player !== null && player in won) won[player]! += points;
  };
  for (const unit of state.units) {
    const card = unitCard(unit, ctx);
    if (!card) continue;
    const worth = card.points / card.figureCount;
    for (const f of unit.figures) {
      if (f.takenFrom !== undefined && f.takenFrom !== unit.owner && f.takenFrom in lost) {
        lost[f.takenFrom]! += loss * worth;
        gain(unit.owner, kill * worth);
      }
      // A unit with no room to deploy sat the game out: it never fell, so it costs nothing.
      if (!f.destroyed || f.killedBy === undefined) continue;
      lost[unit.owner]! += loss * worth;
      const parts = (f.hurtBy ?? []).map((w) => ({ by: w.by, wounds: w.wounds }));
      const left = card.life - f.wounds;
      if (left > 0) parts.push({ by: f.killedBy ?? null, wounds: left });
      const total = parts.reduce((sum, w) => sum + w.wounds, 0);
      if (total <= 0) continue;
      for (const w of parts) if (w.by !== unit.owner) gain(w.by, (kill * worth * w.wounds) / total);
    }
  }
  return Object.fromEntries(state.players.map((p) => [p.id, { won: won[p.id]!, lost: lost[p.id]! }]));
}

/**
 * Which turn is being played, or null when none is. A new key means a new turn (turn timers
 * start the turn's time again); taking back a move keeps the key.
 */
export function turnKey(state: GameState): string | null {
  const a = state.active;
  if (state.phase !== "turns" || !a) return null;
  return [state.round, state.pointer?.token, state.pointer?.orderIndex, a.player, a.unitId, a.called ? "called" : ""].join(":");
}
