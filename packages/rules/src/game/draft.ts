import { Rng } from "../rng";
import { isUnique } from "../schema";
import { fail } from "./errors";
import { deploymentSpots, startDeployment } from "./deploy";
import { footprintSize, tuningOf } from "./placement";
import { rollOff } from "./rounds";
import type { UnitCard } from "../schema";
import type { GameEvent, GameState, PlayerId, RulesContext, UnitState } from "./types";

/**
 * Snake draft: a d20 roll-off picks the first drafter, then picks go around
 * the table to the left and reverse direction every round of picks.
 */
export function snakeOrder(firstRound: readonly PlayerId[], rounds: number): PlayerId[] {
  const order: PlayerId[] = [];
  for (let r = 0; r < rounds; r++) {
    order.push(...(r % 2 === 0 ? firstRound : [...firstRound].reverse()));
  }
  return order;
}

/** A points draft goes on until every player has passed or cannot afford anything; this caps its length. */
const POINTS_DRAFT_ROUNDS = 40;

export function startDraft(state: GameState, events: GameEvent[]): void {
  const rng = new Rng(state.rng);
  const { order, rolls } = rollOff(state, rng);
  state.rng = rng.state;
  state.phase = "draft";
  // An open draft has no turns; the roll-off order is kept to order deployment.
  const open = state.config.draft === "open";
  state.draft = { order: open ? order : snakeOrder(order, POINTS_DRAFT_ROUNDS), index: 0, rolls, picks: [], passed: [], actions: [] };
  events.push({ type: "draftStarted", rolls, order });
}

/** Is this an open draft, where everyone picks at once? */
export function isOpenDraft(state: GameState): boolean {
  return state.config.draft === "open";
}

/** Can each card be drafted only once in the game, common ones too? Always in an open draft, and in a snake draft in new games. */
function draftedOnce(state: GameState): boolean {
  return isOpenDraft(state) || state.config.draftPool === "once";
}

/**
 * Who may pick right now: in a snake draft the one player whose pick it is;
 * in an open draft everyone still in the game who has not finished drafting.
 */
export function drafters(state: GameState): PlayerId[] {
  const d = state.draft;
  if (state.phase !== "draft" || !d) return [];
  if (!isOpenDraft(state)) {
    const p = currentDrafter(state);
    return p ? [p] : [];
  }
  return state.players.filter((p) => !p.eliminated && !d.passed.includes(p.id)).map((p) => p.id);
}

/** Points a player has spent in a points draft. */
export function pointsSpent(state: GameState, player: PlayerId, ctx: RulesContext): number {
  return state.units
    .filter((u) => u.owner === player)
    .reduce((n, u) => n + (ctx.cards.get(u.cardId)?.points ?? 0), 0);
}

/** The points a player may draft with: the game's budget and the player's own bonus on it. Null means no limit. */
export function budgetOf(state: GameState, player: PlayerId): number | null {
  const { budget } = state.config;
  const bonus = state.players.find((p) => p.id === player)?.armyBonus ?? 0;
  return budget === null ? null : Math.floor((budget * (100 + bonus)) / 100);
}

/** The faction a player is locked into in faction-pure mode, if any. */
export function lockedFaction(state: GameState, player: PlayerId, ctx: RulesContext): string | null {
  if (!state.config.factionPure) return null;
  const first = state.units.find((u) => u.owner === player);
  return first ? (ctx.cards.get(first.cardId)?.faction ?? null) : null;
}

/** Who picks next in a snake draft (null in an open draft, where anyone may: see `drafters`). */
export function currentDrafter(state: GameState): PlayerId | null {
  const d = state.draft;
  if (!d || isOpenDraft(state)) return null;
  return d.order[d.index] ?? null;
}

/**
 * How many hexes of figures a player may draft. On maps whose start zones grow
 * to fit each army, that is the tuning limit (or the zone, if bigger).
 */
export function zoneCapacity(state: GameState, player: PlayerId, ctx: RulesContext): number {
  const drawn = deploymentSpots(state, player, 1, ctx).length;
  return ctx.board.growsZones() ? Math.max(drawn, tuningOf(ctx).grownZoneSize ?? 40) : drawn;
}

/** Hexes a card's figures take up: figure count times footprint size. */
export function cardSpace(card: UnitCard): number {
  return card.figureCount * footprintSize(card.footprint);
}

/** Hexes a player's army takes up. */
export function spaceNeeded(state: GameState, player: PlayerId, ctx: RulesContext): number {
  return state.units
    .filter((u) => u.owner === player)
    .reduce((n, u) => n + (ctx.cards.get(u.cardId) ? cardSpace(ctx.cards.get(u.cardId)!) : u.figures.length), 0);
}

/**
 * Cards that can be drafted right now: those nobody has taken yet (in older snake
 * drafts, any common card too). With a player given, only cards whose figures still fit in
 * that player's start zone, that they can afford (points draft), and of their
 * faction (faction-pure mode).
 */
export function draftableCards(state: GameState, ctx: RulesContext, player?: PlayerId): string[] {
  return [...ctx.cards.keys()].filter((id) => pickProblem(state, ctx, id, player) === null);
}

/** Why a card cannot be drafted, or null if it can. */
export function pickProblem(state: GameState, ctx: RulesContext, cardId: string, player?: PlayerId): string | null {
  const card = ctx.cards.get(cardId);
  if (!card) return `Unknown card "${cardId}"`;
  if (draftedOnce(state) && state.units.some((u) => u.cardId === cardId)) {
    return `${card.name} has already been drafted`;
  }
  if (isUnique(card) && state.units.some((u) => u.cardId === cardId)) {
    return `${card.name} is unique and has already been drafted`;
  }
  if (!player) return null;
  const room = zoneCapacity(state, player, ctx) - spaceNeeded(state, player, ctx);
  if (cardSpace(card) > room) return `Your start zone only has room for ${room} more hexes of figures`;
  const budget = budgetOf(state, player);
  if (budget !== null) {
    const left = budget - pointsSpent(state, player, ctx);
    if (card.points > left) return `${card.name} costs ${card.points} points; you have ${left} left`;
  }
  const faction = lockedFaction(state, player, ctx);
  if (faction && card.faction !== faction) return `Your army is ${faction} only`;
  return null;
}

export function createUnit(state: GameState, player: PlayerId, cardId: string, ctx: RulesContext): UnitState {
  const card = ctx.cards.get(cardId) ?? fail(`Unknown card "${cardId}"`);
  const index = state.units.filter((u) => u.owner === player).length;
  const unitId = `${player}:${index}`;
  const edge = state.players.find((p) => p.id === player)?.edge;
  const unit: UnitState = {
    id: unitId,
    cardId,
    owner: player,
    ...(edge ? { edge } : {}),
    figures: Array.from({ length: card.figureCount }, (_, f) => ({
      id: `${unitId}#${f + 1}`,
      wounds: 0,
      destroyed: false,
      position: null,
    })),
  };
  state.units.push(unit);
  return unit;
}

export function draftPick(
  state: GameState,
  player: PlayerId,
  cardId: string,
  events: GameEvent[],
  ctx: RulesContext,
): void {
  if (state.phase !== "draft" || !state.draft) fail("The draft is over");
  if (!drafters(state).includes(player)) fail(isOpenDraft(state) ? "You have finished drafting" : "It is not your pick");
  const problem = pickProblem(state, ctx, cardId, player);
  if (problem) fail(problem);
  const unit = createUnit(state, player, cardId, ctx);
  state.draft.picks.push({ player, cardId, unitId: unit.id });
  state.draft.actions.push({ player, unitId: unit.id, index: state.draft.index });
  events.push({ type: "cardDrafted", player, cardId, unitId: unit.id });
  if (!isOpenDraft(state)) state.draft.index += 1;
  continueDraft(state, events, ctx);
}

/** Points draft only: a player stops drafting for the rest of the draft. */
export function draftPass(state: GameState, player: PlayerId, events: GameEvent[], ctx: RulesContext): void {
  if (state.phase !== "draft" || !state.draft) fail("The draft is over");
  if (!drafters(state).includes(player)) fail(isOpenDraft(state) ? "You have finished drafting" : "It is not your pick");
  state.draft.passed.push(player);
  state.draft.actions.push({ player, unitId: null, index: state.draft.index });
  events.push({ type: "draftPassed", player });
  if (!isOpenDraft(state)) state.draft.index += 1;
  continueDraft(state, events, ctx);
}

/**
 * What a player may take back now: their latest pick (its unit) or "Done drafting" (`unitId` null),
 * or null for nothing. In a snake draft only the latest pick of all can be, by whoever made it, so
 * nobody's choice is changed after another player has answered it. In an open draft each player may
 * take back their own latest. Once the draft has ended nothing can be.
 */
export function undoableDraft(state: GameState, player: PlayerId): { unitId: string | null } | null {
  const d = state.draft;
  if (state.phase !== "draft" || !d) return null;
  const last = isOpenDraft(state) ? d.actions.findLast((a) => a.player === player) : d.actions.at(-1);
  return last?.player === player ? { unitId: last.unitId } : null;
}

/** Take back a player's latest pick or "Done drafting": the unit leaves their army and it is their pick again. */
export function draftUndo(state: GameState, player: PlayerId, events: GameEvent[], ctx: RulesContext): void {
  const d = state.draft;
  if (state.phase !== "draft" || !d) fail("The draft is over");
  if (!undoableDraft(state, player)) fail("You have no pick to take back: only the latest pick can be, before anyone picks after it");
  const [action] = d.actions.splice(d.actions.findLastIndex((a) => a.player === player), 1);
  const { unitId, index } = action!;
  if (unitId !== null) {
    d.picks = d.picks.filter((p) => p.unitId !== unitId);
    events.push({ type: "draftUndone", player, cardId: state.units.find((u) => u.id === unitId)!.cardId });
    state.units = state.units.filter((u) => u.id !== unitId);
  } else {
    events.push({ type: "draftUndone", player, cardId: null });
  }
  if (!isOpenDraft(state)) {
    d.passed = d.passed.filter((p) => p !== player || unitId !== null);
    d.index = index;
    return;
  }
  // Players counted as done only because nothing was left for them may be able to draft again.
  const were = d.passed;
  d.passed = were.filter((p) => d.actions.some((a) => a.player === p && a.unitId === null));
  const settled: GameEvent[] = [];
  continueDraft(state, settled, ctx);
  events.push(...settled.filter((e) => e.type !== "draftPassed" || !were.includes(e.player)));
}

/**
 * Move past picks that cannot happen (the player has left the game or
 * passed, or no card fits their zone, budget and faction any more), and end
 * the draft when nobody can pick.
 */
export function continueDraft(state: GameState, events: GameEvent[], ctx: RulesContext): void {
  const d = state.draft;
  if (!d) return;
  if (isOpenDraft(state)) {
    // A player with nothing left they can draft is done, as if they had pressed "Done drafting".
    for (const p of state.players) {
      if (p.eliminated || d.passed.includes(p.id) || draftableCards(state, ctx, p.id).length > 0) continue;
      d.passed.push(p.id);
      events.push({ type: "draftPassed", player: p.id });
    }
    if (drafters(state).length > 0) return;
    events.push({ type: "draftEnded" });
    startDeployment(state, events, ctx);
    return;
  }
  const canPick = new Set(
    state.players
      .filter((p) => !p.eliminated && !d.passed.includes(p.id) && draftableCards(state, ctx, p.id).length > 0)
      .map((p) => p.id),
  );
  while (d.index < d.order.length && canPick.size > 0) {
    if (canPick.has(d.order[d.index]!)) return;
    d.index += 1;
  }
  d.index = d.order.length;
  events.push({ type: "draftEnded" });
  startDeployment(state, events, ctx);
}
