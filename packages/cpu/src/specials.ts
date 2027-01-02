import {
  areaAttackOf,
  attackProblem,
  callUnits,
  carryFoes,
  carryFriends,
  carrySpots,
  hexDistance,
  hexNeighbors,
  hurlSpots,
  isUnique,
  lavaProof,
  mindControlOf,
  powerOf,
  powerProblem,
  pullOf,
  raiseUnits,
  specialActions,
  spotDistance,
  stepKey,
  swapOf,
  type Command,
  type FigureState,
  type GameState,
  type Step,
  type UnitCard,
  type UnitState,
} from "@aoh/rules";
import { withFigureAt, type Battle, type Fighter } from "./battle";
import { terrainAt } from "./ground";
import { actingFor, dangerAt, ground, promise, reach, type Acting, type Place } from "./places";
import { hitWorth, standing } from "./value";

/** Special actions: what they are worth before they are tried out, and the ones that move another figure (Carry Off, Wings of Refuge, Fae Step). */

/** A rough worth for a special action aimed at a figure, before it is tried out. 0 when it cannot reach. */
export function specialValue(acting: Acting, id: string, kind: string, foe: Fighter, prize: number, distance: number, place: Place): number {
  const { battle, card, unit } = acting;
  const small = foe.card.size === "small" || foe.card.size === "medium";
  switch (kind) {
    case "area": {
      const area = areaAttackOf(card, id)!;
      if (distance > area.range || distance < area.minRange) return 0;
      let value = hitWorth(area.dice, foe.card.defense, prize, foe.card.life, foe.figure.wounds);
      for (const f of battle.fighters) {
        if (f === foe || spotDistance(f.spots, foe.spots) > 1) continue;
        const splash = hitWorth(area.splashDice, f.card.defense, f.prize, f.card.life, f.figure.wounds);
        value += f.unit.owner === unit.owner ? -splash : splash;
      }
      return value;
    }
    case "mindControl": {
      const mind = mindControlOf(card, id)!;
      if (distance > mind.range || isUnique(foe.card) || !small) return 0;
      return ((21 - mind.needed) / 20) * foe.prize * 1.8;
    }
    case "drain": {
      const power = powerOf(card, id)!;
      return distance > power.range ? 0 : hitWorth(power.dice, foe.card.defense, prize, foe.card.life, foe.figure.wounds) * 1.15;
    }
    case "crush":
      return distance > 1 || isUnique(foe.card) || !small ? 0 : ((21 - powerOf(card, id)!.needed) / 20) * prize;
    case "pull": {
      const pull = pullOf(card, id)!;
      if (distance > pull.range || distance < 2 || !small || foe.card.footprint !== "1") return 0;
      // A pull that leaves the attack to make is worth nearly what striking it is.
      return pull.attackAfter ? 0.9 * hitWorth(card.attack, foe.card.defense, prize, foe.card.life, foe.figure.wounds) : prize * 0.05;
    }
    case "sweep": {
      // Every enemy beside it; one alone is better struck with a plain attack.
      const beside = distance > 1 ? [] : battle.foes.filter((f) => spotDistance(place.spots, f.spots) <= 1);
      return beside.length < 2 ? 0 : beside.reduce((sum, f) => sum + hitWorth(card.attack, f.card.defense, f.prize, f.card.life, f.figure.wounds), 0);
    }
    default:
      return 0;
  }
}

/** The powers a figure could use from where it would stand, as commands to try. */
export function powersFrom(acting: Acting, figure: FigureState, stood: GameState, place: Place): Command[] {
  const { battle, card } = acting;
  const { me, ctx } = battle;
  const out: Command[] = [];
  const beside = battle.foes.filter((f) => spotDistance(place.spots, f.spots) <= 1);
  for (const { id, kind } of specialActions(card)) {
    const use = { type: "power" as const, player: me, figureId: figure.id, ability: id };
    if (kind === "stomp" && beside.length > 0) out.push(use);
    else if (kind === "raise") for (const unitId of raiseUnits(stood, figure.id, ctx).slice(0, 2)) out.push({ ...use, unitId });
    else if (kind === "breath") {
      const reach = powerOf(card, id)!.range;
      if (!battle.foes.some((f) => spotDistance(place.spots, f.spots) <= reach)) continue;
      for (const hex of hexNeighbors(place.at.hex)) {
        const aim = { ...use, at: { hex, elevation: place.at.elevation } };
        if (powerProblem(stood, figure.id, id, aim, ctx) === null) out.push(aim);
      }
    } else if (kind === "throw") {
      for (const foe of beside.slice(0, 2)) {
        if (attackProblem(stood, figure.id, foe.figure.id, ctx, id) !== null) continue;
        // The worst places to land: lava first, then the longest drop.
        const landing = (s: Step) => (terrainAt(s, ctx)?.entryDestroyOnOrBelow ?? 0) * 10 - s.elevation;
        const at = hurlSpots(stood, figure.id, foe.figure.id, ctx).sort((a, b) => landing(b) - landing(a))[0];
        if (at) out.push({ ...use, targetId: foe.figure.id, at });
      }
    }
  }
  return out;
}

/** Call to Arms: the squad best placed to use another turn. */
export function callSquad(battle: Battle, unit: UnitState, card: UnitCard): Command | null {
  const { state, me, ctx } = battle;
  const power = specialActions(card).find((s) => s.kind === "orders");
  const figure = standing(unit)[0];
  if (!power || !figure || state.active!.callUnit) return null;
  const squads = callUnits(state, figure.id, ctx)
    .filter((unitId) => powerProblem(state, figure.id, power.id, { unitId }, ctx) === null)
    .map((unitId) => ({ unitId, value: promise(battle, unitId, 0) }))
    .sort((a, b) => b.value - a.value);
  return squads[0] ? { type: "power", player: me, figureId: figure.id, ability: power.id, unitId: squads[0].unitId } : null;
}

/** Moving a friend must win this share of its points to be worth doing. */
const WORTH_MOVING = 0.04;
/** How many of the likeliest landings and swaps are looked at closely. */
const LIKELIEST = 4;

/** A place with what it is worth to the acting figure, less the danger there: a quick guess for all of them. */
export interface Rest {
  readonly place: Place;
  readonly rest: number;
}

/** What standing on a spot is worth to each friend, and each enemy's standing there to this player, worked out once a decision. */
export class Elsewhere {
  private readonly friends = new Map<string, Acting>();
  private readonly worths = new Map<string, number>();

  constructor(private readonly acting: Acting) {}

  /** What a friend gains by standing on another spot: what it could strike from there on its own turn, nearer the enemy or out of danger. */
  friend(f: Fighter, to: Step): number {
    return this.posted(f, to) - this.posted(f, f.figure.position!);
  }

  private posted(f: Fighter, at: Step): number {
    return this.once(f, at, () => {
      const { battle, weights, rng } = this.acting;
      let theirs = this.friends.get(f.unit.id);
      if (!theirs) this.friends.set(f.unit.id, (theirs = actingFor(battle, weights, rng, f.unit, f.card)));
      const place: Place = { option: null, at, spots: [at] };
      const there = moved(f, at);
      const best = Math.max(0, ...battle.foes.map((foe) => reach(battle, there, foe, spotDistance(there.spots, foe.spots)) * hitWorth(f.card.attack, foe.card.defense, foe.prize, foe.card.life, foe.figure.wounds)));
      return f.ready * weights.attack * best + ground(theirs, f.figure, place) - weights.caution * dangerAt(theirs, f.figure, place, undefined, false);
    });
  }

  /** What this player gains by an enemy standing on another spot: lava under it, more of their figures about to strike it, and fewer for it to strike. */
  foe(f: Fighter, to: Step): number {
    return this.exposed(f, to, true) - this.exposed(f, f.figure.position!, false);
  }

  private exposed(f: Fighter, at: Step, lands: boolean): number {
    return this.once(f, at, () => {
      const { battle, unit } = this.acting;
      const there = moved(f, at);
      const mine = battle.fighters.filter((m) => m.unit.owner === battle.me);
      const blows = mine
        .filter((m) => m.unit !== unit)
        .map((m) => m.ready * reach(battle, m, there, spotDistance(m.spots, there.spots)) * hitWorth(m.card.attack, f.card.defense, f.prize, f.card.life, f.figure.wounds))
        .sort((a, b) => b - a);
      const strikes = mine.map((m) => reach(battle, there, m, spotDistance(there.spots, m.spots)) * hitWorth(f.card.attack, m.card.defense, m.worth, m.card.life, m.figure.wounds));
      const burns = lands && !lavaProof(f.card) ? ((terrainAt(at, battle.ctx)?.entryDestroyOnOrBelow ?? 0) / 20) * f.prize : 0;
      return burns + Math.min(f.prize, (blows[0] ?? 0) + (blows[1] ?? 0)) - f.ready * Math.max(0, ...strikes);
    });
  }

  private once(f: Fighter, at: Step, work: () => number): number {
    const key = `${f.figure.id}@${stepKey(at)}`;
    let worth = this.worths.get(key);
    if (worth === undefined) this.worths.set(key, (worth = work()));
    return worth;
  }
}

/** A figure as it would be on another spot. Its id says so, so that where it could walk from there is worked out afresh. */
const moved = (f: Fighter, at: Step): Fighter => ({ ...f, figure: { ...f.figure, id: `${f.figure.id}@${stepKey(at)}` }, spots: [at] });

type Carry = NonNullable<Extract<Command, { type: "move" }>["carry"]>;

/** Wings of Refuge: the friend best taken along on a flight and where to set it down, if any gains by it. */
export function friendToCarry({ battle }: Acting, figure: FigureState, place: Place, friends: readonly string[], elsewhere: Elsewhere): { gain: number; carry: Carry } | null {
  let best: { gain: number; carry: Carry } | null = null;
  for (const id of friends) {
    const friend = battle.fighters.find((f) => f.figure.id === id)!;
    for (const to of carrySpots(battle.state, figure.id, id, place.at, battle.ctx)) {
      const gain = elsewhere.friend(friend, to);
      if (gain > friend.worth * WORTH_MOVING && (!best || gain > best.gain)) best = { gain, carry: { figureId: id, to } };
    }
  }
  return best;
}

/** The friends a figure could carry on a flight now (Wings of Refuge). */
export const friendsToCarry = ({ battle }: Acting, figure: FigureState): string[] => carryFriends(battle.state, figure.id, battle.ctx);

/** Carry Off: the flights that take an enemy along, with what each should win and what its landing is worth. */
export function carryOffs({ battle, card }: Acting, figure: FigureState, rests: readonly Rest[], elsewhere: Elsewhere): (Rest & { readonly score: number; readonly carry: Carry })[] {
  const foes = carryFoes(battle.state, figure.id, battle.ctx);
  const ability = card.abilities.find((a) => a.id === "carry-off");
  if (foes.length === 0 || !ability) return [];
  const grip = (21 - (ability.params?.needed ?? 11)) / 20;
  const found = rests.flatMap(({ place, rest }) => {
    if (!place.option || place.option.spin) return [];
    return foes.flatMap((id) => {
      const foe = battle.fighters.find((f) => f.figure.id === id)!;
      let best: { score: number; carry: Carry } | null = null;
      for (const to of carrySpots(battle.state, figure.id, id, place.at, battle.ctx)) {
        const score = grip * elsewhere.foe(foe, to);
        if (score > 0 && (!best || score > best.score)) best = { score, carry: { figureId: id, to } };
      }
      return best ? [{ place, rest, ...best }] : [];
    });
  });
  return found.sort((a, b) => b.score + b.rest - a.score - a.rest).slice(0, LIKELIEST);
}

/**
 * Fae Step: the swaps worth making. The figure may move first, so a friend ends up where it then
 * stands, and the figure where the friend is now: a fighter brought forward, or one pulled out of trouble.
 */
export function swapsFrom(acting: Acting, figure: FigureState, rests: readonly Rest[], elsewhere: Elsewhere): { place: Place; score: number; end: Place; command: Command }[] {
  const { battle, card, unit } = acting;
  const { state, me, ctx } = battle;
  const swap = specialActions(card).find((s) => s.kind === "swap");
  if (!swap) return [];
  const { range } = swapOf(card, swap.id)!;
  const found = battle.fighters
    .filter((f) => f.unit.owner === me && f.unit !== unit && f.card.footprint === "1")
    .flatMap((friend) => {
      const at = friend.figure.position!;
      const end: Place = { option: null, at, spots: [at] };
      return rests
        .filter(({ place }) => hexDistance(place.at.hex, at.hex) <= range)
        .map(({ place }) => ({ friend, place, end, score: elsewhere.friend(friend, { hex: place.at.hex, elevation: place.at.elevation }) }))
        .filter((s) => s.score > friend.worth * WORTH_MOVING);
    });
  found.sort((a, b) => b.score - a.score);
  return found
    .filter(({ friend, place }) => attackProblem(withFigureAt(state, figure.id, place.at, undefined), figure.id, friend.figure.id, ctx, swap.id) === null)
    .slice(0, LIKELIEST)
    .map(({ friend, place, end, score }) => ({ place, end, score, command: { type: "attack", player: me, figureId: figure.id, targetId: friend.figure.id, ability: swap.id } }));
}
