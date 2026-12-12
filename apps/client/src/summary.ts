import {
  DEFAULT_BATTLE_SCORE,
  countFaces,
  tuningOf,
  type DamageSource,
  type GameEvent,
  type GameState,
  type PlayerId,
  type RulesContext,
  type UnitCard,
} from "@aoh/rules";

/**
 * The after-game summary (`ui/BattleSummary.tsx`): the score through the game, each unit's record,
 * the award cards, dice luck and a few facts. Pure: worked out from the finished game and its whole
 * event log, which every screen has (hot-seat, online, a spectator and a loaded save alike).
 */
export interface BattleSummary {
  /** Battle scoring: scores are points won less points lost. Older games score the points left. */
  readonly battle: boolean;
  /** The score a player needed to win, if the game had a point goal. */
  readonly goal: number | null;
  /** The scores at the start, then after every turn (and as the game ended, if that was mid-turn). */
  readonly timeline: readonly TimelinePoint[];
  readonly units: readonly UnitRecord[];
  readonly awards: readonly Award[];
  readonly luck: readonly PlayerLuck[];
  readonly facts: Facts;
}

export interface TimelinePoint {
  /** 0 for the start, then each turn in order. */
  readonly turn: number;
  readonly round: number;
  /** Whose turn it was and which unit took it (null at the start and for the end of the game). */
  readonly player: PlayerId | null;
  readonly unitId: string | null;
  readonly scores: Readonly<Record<PlayerId, number>>;
  /** Figures that fell during this turn: their unit and how. */
  readonly fell: readonly { readonly unitId: string; readonly cause: DamageSource }[];
}

export interface UnitRecord {
  readonly id: string;
  readonly owner: PlayerId;
  readonly cardId: string;
  /** The card's name, numbered when a player has two of the same card ("Briar Sprites II"). */
  readonly label: string;
  readonly faction: string;
  readonly figures: number;
  /** Wounds its attacks dealt, and enemy figures they destroyed. */
  dealt: number;
  kills: number;
  /** Battle scoring: its share of the points won, by the wounds its attacks dealt each fallen enemy. */
  won: number;
  /** The worth of the enemy figures its attacks destroyed (shown for older games). */
  destroyed: number;
  /** Wounds its figures took from attacks, attacks they lived through and skulls they blocked. */
  taken: number;
  survived: number;
  blocked: number;
  /** Its own figures still standing with it, and still standing on another side (mind control). */
  alive: number;
  lostToControl: number;
  /** The round its last figure fell, if none is left. */
  lostRound: number | null;
}

export type AwardKind = "mvp" | "deadly" | "tough" | "lucky" | "unlucky";

export type Award =
  | { readonly kind: "mvp"; readonly unitId: string }
  | { readonly kind: "tough"; readonly unitId: string }
  | { readonly kind: "deadly"; readonly unitId: string; readonly targetId: string; readonly wounds: number; readonly round: number }
  | { readonly kind: "lucky" | "unlucky"; readonly unitId: string; readonly roll: Roll };

/** One handful of dice: attack dice looking for skulls, or defense dice looking for shields. */
export interface Roll {
  readonly unitId: string;
  readonly face: "skull" | "shield";
  readonly dice: number;
  readonly rolled: number;
  readonly round: number;
  /** How likely a roll at least this good (lucky) or this poor (unlucky) was, 0 to 1. */
  readonly chance: number;
}

export interface PlayerLuck {
  readonly player: PlayerId;
  readonly skulls: { readonly dice: number; readonly rolled: number };
  readonly shields: { readonly dice: number; readonly rolled: number };
}

export interface Facts {
  readonly rounds: number;
  readonly turns: number;
  readonly attacks: number;
  readonly passingStrikes: number;
  readonly figuresLost: Readonly<Record<PlayerId, number>>;
  readonly glyphsTaken: Readonly<Record<PlayerId, number>>;
  readonly undos: Readonly<Record<PlayerId, number>>;
}

const ROMAN = ["", "I", "II", "III", "IV", "V", "VI"];

/** The chance that `dice` fair 50/50 dice show at least `k` of a face. */
export function chanceAtLeast(dice: number, k: number): number {
  let ways = 0;
  let pick = 1; // dice choose i, built up as i grows
  for (let i = 0; i <= dice; i++) {
    if (i >= k) ways += pick;
    pick = (pick * (dice - i)) / (i + 1);
  }
  return ways / 2 ** dice;
}

/** Whole-number odds for a chance: 0.125 is "1 in 8". */
export function oneIn(chance: number): number {
  return Math.max(1, Math.round(1 / chance));
}

export function battleSummary(state: GameState, events: readonly GameEvent[], ctx: RulesContext): BattleSummary {
  const battle = state.config.scoring === "battle";
  const players = state.players.map((p) => p.id);
  const zero = () => Object.fromEntries(players.map((p) => [p, 0])) as Record<PlayerId, number>;
  const cardOf = (unitId: string): UnitCard | undefined => {
    const unit = state.units.find((u) => u.id === unitId);
    return unit ? ctx.cards.get(unit.cardId) : undefined;
  };
  const worth = (unitId: string) => {
    const card = cardOf(unitId);
    return card ? card.points / card.figureCount : 0;
  };
  const kill = (tuningOf(ctx).battleScore ?? DEFAULT_BATTLE_SCORE).kill;

  // ---- Units, named as the players know them ----
  const units: UnitRecord[] = [];
  const named = new Map<string, number>();
  for (const unit of state.units) {
    const card = ctx.cards.get(unit.cardId);
    if (!card) continue;
    const key = `${unit.owner}|${card.id}`;
    named.set(key, (named.get(key) ?? 0) + 1);
  }
  const seen = new Map<string, number>();
  for (const unit of state.units) {
    const card = ctx.cards.get(unit.cardId);
    if (!card) continue;
    const key = `${unit.owner}|${card.id}`;
    const n = (seen.get(key) ?? 0) + 1;
    seen.set(key, n);
    units.push({
      id: unit.id,
      owner: unit.owner,
      cardId: card.id,
      label: (named.get(key) ?? 0) > 1 ? `${card.name} ${ROMAN[n] ?? n}` : card.name,
      faction: card.faction,
      figures: card.figureCount,
      dealt: 0,
      kills: 0,
      won: 0,
      destroyed: 0,
      taken: 0,
      survived: 0,
      blocked: 0,
      alive: 0,
      lostToControl: 0,
      lostRound: null,
    });
  }
  const byId = new Map(units.map((u) => [u.id, u]));
  const ownerOf = (unitId: string) => byId.get(unitId)?.owner ?? null;

  // Which unit each figure belonged to as the game went: mind control moves a figure to another
  // unit, so start from the end and undo each change, then replay them in order.
  const home = new Map<string, string>();
  for (const unit of state.units) for (const f of unit.figures) home.set(f.id, unit.id);
  for (let i = events.length - 1; i >= 0; i--) {
    const e = events[i]!;
    if (e.type === "figureControlled") home.set(e.figureId, e.fromUnitId);
  }
  const firstUnit = new Map(home);
  const unitNow = new Map(home);

  // ---- Walk the log ----
  const timeline: TimelinePoint[] = [];
  const start = battle ? zero() : Object.fromEntries(players.map((p) => [p, units.filter((u) => u.owner === p).reduce((s, u) => s + (cardOf(u.id)?.points ?? 0), 0)]));
  timeline.push({ turn: 0, round: 1, player: null, unitId: null, scores: start, fell: [] });
  let round = 1;
  let fell: { unitId: string; cause: DamageSource }[] = [];
  const rolls: Roll[] = [];
  const luck = new Map(players.map((p) => [p, { skulls: { dice: 0, rolled: 0 }, shields: { dice: 0, rolled: 0 } }]));
  const figuresLost = zero();
  const glyphsTaken = zero();
  const undos = zero();
  let attacks = 0;
  let passingStrikes = 0;
  let turns = 0;
  /** Wounds each unit's attacks dealt each figure since it was last whole: who shares its worth if it falls. */
  const credit = new Map<string, { unitId: string; wounds: number }[]>();
  /** The latest attack and whether it destroyed its target. */
  let last: { unitId: string; targetId: string; targetUnit: string; killed: boolean } | null = null;
  let deadliest: Extract<Award, { kind: "deadly" }> | null = null;
  /** The latest attack is over: a target it did not destroy lived through it. */
  const closeAttack = () => {
    const done = last;
    last = null;
    if (!done || done.killed) return;
    const target = byId.get(done.targetUnit);
    if (target) target.survived++;
  };

  for (const e of events) {
    switch (e.type) {
      case "roundStarted":
        round = e.round;
        break;
      case "figureControlled":
        unitNow.set(e.figureId, e.toUnitId);
        break;
      case "attackRolled": {
        closeAttack();
        if (!e.attackerId || e.gate) break;
        const by = unitNow.get(e.attackerId);
        const target = unitNow.get(e.targetId);
        const attacker = by ? byId.get(by) : undefined;
        const defender = target ? byId.get(target) : undefined;
        if (!attacker || !defender) break;
        attacks++;
        if (e.source === "passingStrike") passingStrikes++;
        attacker.dealt += e.wounds;
        defender.taken += e.wounds;
        defender.blocked += Math.max(0, e.hits - e.wounds);
        if (e.wounds > 0) {
          const list = credit.get(e.targetId) ?? [];
          list.push({ unitId: attacker.id, wounds: e.wounds });
          credit.set(e.targetId, list);
        }
        if (!deadliest || e.wounds > deadliest.wounds) deadliest = { kind: "deadly", unitId: attacker.id, targetId: defender.id, wounds: e.wounds, round };
        last = { unitId: attacker.id, targetId: e.targetId, targetUnit: defender.id, killed: false };
        // Dice luck: each die is a 50/50, so the odds of any roll are exact.
        const skulls = countFaces(e.attack, "skull");
        const shields = countFaces(e.defense, "shield");
        const mine = luck.get(attacker.owner);
        const theirs = luck.get(defender.owner);
        if (mine) {
          mine.skulls.dice += e.attack.length;
          mine.skulls.rolled += skulls;
        }
        if (theirs) {
          theirs.shields.dice += e.defense.length;
          theirs.shields.rolled += shields;
        }
        rolls.push({ unitId: attacker.id, face: "skull", dice: e.attack.length, rolled: skulls, round, chance: 1 });
        rolls.push({ unitId: defender.id, face: "shield", dice: e.defense.length, rolled: shields, round, chance: 1 });
        break;
      }
      case "figureDestroyed": {
        const unitId = unitNow.get(e.figureId) ?? e.unitId;
        const owner = ownerOf(unitId);
        if (owner) figuresLost[owner] = (figuresLost[owner] ?? 0) + 1;
        fell.push({ unitId, cause: e.cause });
        const value = worth(unitId);
        if (last && last.targetId === e.figureId && !last.killed) {
          last.killed = true;
          const attacker = byId.get(last.unitId)!;
          attacker.kills++;
          attacker.destroyed += value;
        }
        // Its worth is shared by the wounds each unit's attacks dealt it, up to its Life.
        let left = cardOf(unitId)?.life ?? 1;
        const life = left;
        for (const c of credit.get(e.figureId) ?? []) {
          const share = Math.min(c.wounds, left);
          left -= share;
          const u = byId.get(c.unitId);
          if (u && u.owner !== owner) u.won += (kill * value * share) / life;
        }
        credit.delete(e.figureId);
        const u = byId.get(firstUnit.get(e.figureId) ?? unitId);
        if (u) u.lostRound = round;
        break;
      }
      case "figureHealed":
        if (e.total === 0) credit.delete(e.figureId);
        break;
      case "figureRevived":
        credit.delete(e.figureId);
        break;
      case "glyphTaken":
        if (!e.trap) glyphsTaken[e.player] = (glyphsTaken[e.player] ?? 0) + 1;
        break;
      case "moveUndone":
        undos[e.player] = (undos[e.player] ?? 0) + 1;
        break;
      case "turnEnded":
        closeAttack();
        turns++;
        timeline.push({ turn: turns, round, player: e.player, unitId: e.unitId, scores: e.scores ?? timeline[timeline.length - 1]!.scores, fell });
        fell = [];
        break;
      case "gameOver": {
        closeAttack();
        const prev = timeline[timeline.length - 1]!;
        const changed = players.some((p) => prev.scores[p] !== e.result.scores[p]);
        if (changed || fell.length > 0) timeline.push({ turn: turns + 1, round, player: null, unitId: null, scores: e.result.scores, fell });
        fell = [];
        break;
      }
      default:
        break;
    }
  }
  closeAttack();

  // ---- Who is left ----
  for (const unit of state.units) {
    for (const f of unit.figures) {
      if (f.destroyed) continue;
      const first = byId.get(firstUnit.get(f.id) ?? unit.id);
      if (!first) continue;
      if (first.id === unit.id) first.alive++;
      else first.lostToControl++;
    }
  }
  for (const u of units) if (u.alive > 0) u.lostRound = null;

  // ---- Awards ----
  const awards: Award[] = [];
  const best = (score: (u: UnitRecord) => number, tie: (u: UnitRecord) => number) =>
    units.reduce<UnitRecord | null>((b, u) => (!b || score(u) > score(b) || (score(u) === score(b) && tie(u) > tie(b)) ? u : b), null);
  const mvp = battle ? best((u) => u.won, (u) => u.dealt) : best((u) => u.dealt, (u) => u.kills);
  if (mvp && (battle ? mvp.won : mvp.dealt) > 0) awards.push({ kind: "mvp", unitId: mvp.id });
  const top = deadliest as Extract<Award, { kind: "deadly" }> | null;
  if (top && top.wounds > 0) awards.push(top);
  const tough = best((u) => u.survived, (u) => u.blocked);
  if (tough && tough.survived > 0) awards.push({ kind: "tough", unitId: tough.id });
  const pick = (chance: (r: Roll) => number | null) => {
    let found: Roll | null = null;
    for (const r of rolls) {
      const c = chance(r);
      if (c === null) continue;
      if (!found || c < found.chance || (c === found.chance && r.dice > found.dice)) found = { ...r, chance: c };
    }
    return found;
  };
  const lucky = pick((r) => (r.dice >= 2 && r.rolled > r.dice / 2 ? chanceAtLeast(r.dice, r.rolled) : null));
  if (lucky) awards.push({ kind: "lucky", unitId: lucky.unitId, roll: lucky });
  const unlucky = pick((r) => (r.dice >= 2 && r.rolled < r.dice / 2 ? chanceAtLeast(r.dice, r.dice - r.rolled) : null));
  if (unlucky) awards.push({ kind: "unlucky", unitId: unlucky.unitId, roll: unlucky });

  return {
    battle,
    goal: battle && state.pointGoal ? state.pointGoal : null,
    timeline,
    units,
    awards,
    luck: players.map((p) => ({ player: p, ...luck.get(p)! })),
    facts: { rounds: state.round, turns, attacks, passingStrikes, figuresLost, glyphsTaken, undos },
  };
}
