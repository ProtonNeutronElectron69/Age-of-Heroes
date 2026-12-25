import { woundDistribution } from "@aoh/content";
import {
  cardOf,
  glyphBonus,
  scoreOf,
  isPinned,
  type FigureState,
  type GameState,
  type PlayerId,
  type RulesContext,
  type UnitCard,
  type UnitState,
} from "@aoh/rules";

/** How much of a figure's worth its wounds take before it falls. The rest goes with the figure. */
const WOUND_SHARE = 0.5;

const odds = new Map<number, readonly number[]>();

/** The chance of each number of wounds, worked out once for each pair of dice. */
function oddsOf(attack: number, defense: number): readonly number[] {
  const key = Math.max(0, attack) * 100 + Math.max(0, defense);
  let made = odds.get(key);
  if (!made) odds.set(key, (made = woundDistribution(Math.max(0, attack), Math.max(0, defense))));
  return made;
}

/** The points one figure is worth: its share of its card. */
export function worthOf(unit: UnitState, ctx: RulesContext): number {
  const card = cardOf(unit, ctx);
  return card.points / card.figureCount;
}

export function standing(unit: UnitState): FigureState[] {
  return unit.figures.filter((f) => !f.destroyed && f.position !== null);
}

/** What losing this many wounds is worth, for a figure with `life` Life and `wounds` wounds already. */
export function woundWorth(worth: number, life: number, wounds: number, more: number): number {
  const left = life - wounds;
  if (more >= left) return worth * (1 - WOUND_SHARE * (wounds / life));
  return (worth * WOUND_SHARE * more) / life;
}

/** The points an attack should win on average. */
export function hitWorth(attack: number, defense: number, worth: number, life: number, wounds: number): number {
  let sum = 0;
  oddsOf(attack, defense).forEach((p, w) => {
    if (w > 0) sum += p * woundWorth(worth, life, wounds, w);
  });
  return sum;
}

/** The chance that an attack destroys the figure. */
export function killChance(attack: number, defense: number, left: number): number {
  return oddsOf(attack, defense).reduce((sum, p, w) => (w >= left ? sum + p : sum), 0);
}

/** A unit's reach with a normal attack, its glyph included. */
export function rangeOf(state: GameState, unit: UnitState, card: UnitCard, ctx: RulesContext): number {
  return card.range + glyphBonus(state, unit.id, "range", ctx);
}

/** How far ahead of the next player counts as far ahead, as a share of the average army. */
const FAR_AHEAD = 0.2;

/**
 * The rival well ahead of everyone else, if three or more are still in the game: by score when the
 * score decides the game, by the army left on the field when the last army standing wins.
 */
export function farAhead(state: GameState, me: PlayerId, ctx: RulesContext): PlayerId | null {
  const left = state.players.filter((p) => !p.eliminated);
  if (left.length < 3) return null;
  const points = (player: PlayerId, fallen: boolean) =>
    state.units.reduce((sum, u) => (u.owner === player ? sum + worthOf(u, ctx) * u.figures.filter((f) => fallen || !f.destroyed).length : sum), 0);
  const byScore = state.config.scoring === "battle" && (state.config.roundLimit !== null || state.config.pointGoal !== undefined);
  const ranked = left.map((p) => ({ id: p.id, at: byScore ? scoreOf(state, p.id, ctx) : points(p.id, false) })).sort((a, b) => b.at - a.at);
  const army = state.players.reduce((sum, p) => sum + points(p.id, true), 0) / state.players.length;
  const [first, second] = ranked;
  return first!.id !== me && first!.at - second!.at >= army * FAR_AHEAD ? first!.id : null;
}

/**
 * How the battle stands for one player, in points: their own figures less everyone else's, wounds
 * counted. Their own count for a little less, as they do in the score, and those of `prized`
 * players for more.
 */
export function standingFor(state: GameState, player: PlayerId, ctx: RulesContext, prized: (owner: PlayerId) => number = () => 1): number {
  if (state.phase === "gameOver" && state.result) return state.result.winners.includes(player) ? 1e4 : -1e4;
  let sum = 0;
  for (const unit of state.units) {
    const card = cardOf(unit, ctx);
    const worth = card.points / card.figureCount;
    const side = unit.owner === player ? 0.85 : -prized(unit.owner);
    for (const f of unit.figures) {
      if (f.destroyed) continue;
      let v = worth * (1 - (WOUND_SHARE * f.wounds) / card.life);
      if (isPinned(state, f.id)) v -= worth * 0.08;
      if (state.poisoned?.some((p) => p.figureId === f.id)) v -= worth * 0.12;
      sum += side * v;
    }
  }
  return sum;
}
