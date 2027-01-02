import {
  attackDice,
  awayFrom,
  canTrample,
  centreOf,
  combatant,
  figureInSight,
  hasAbility,
  hexDistance,
  ignoresSwamp,
  isPinned,
  isSquad,
  lavaProof,
  neverSlips,
  pathRisks,
  snapFacing,
  spotDistance,
  stepKey,
  type FigureState,
  type GameState,
  type MoveOption,
  type PathStep,
  type Rng,
  type Step,
  type UnitCard,
  type UnitState,
} from "@aoh/rules";
import { withFigureAt, type Battle, type Fighter } from "./battle";
import { distances, groundFor, isFlying, terrainAt, type Ground } from "./ground";
import { haunt } from "./haunts";
import type { Weights } from "./styles";
import { hitWorth, rangeOf, woundWorth, worthOf } from "./value";

/** What places are worth to a figure: the ground itself, the way there, and what the enemy could do to it there. */

/** What a sixth of a turn away from the nearest enemy costs a figure on several hexes, as a share of its points. */
const FRONT = 0.03;
/** The Range from which a unit is wholly a shooter; one with less is partly a fighter. */
const FAR_RANGE = 6;
/** How much of a fighter's threat counts for a shooter, even if the fighter could as well strike another figure (see `Weights.share`): its wounds, and that it could no longer shoot past that enemy. */
const CHARGED = 2;
/** How much more high ground counts for a shooter, for the shots still to come from it. */
const PERCH = 3;
/** What each hex nearer the enemy than this player's own fighters costs a shooter, as a share of its points, and the most hexes that count. */
const AHEAD = 0.025;
const MOST_AHEAD = 6;
/** How far off a shooter with an enemy to shoot at would rather stand, in hexes, and what each hex nearer costs it, as a share of its points. */
const ARMS_LENGTH = 5;
const CROWDED = 0.02;

/** How many friends near enough to strike back make a figure feel wholly backed up (see `Weights.backed`). */
const BACKED_BY = 3;
/** How far apart the figures of a squad may stand at no cost, in hexes. */
const LOOSE = 3;
/** How often a CPU is in the mood for a special action, even if a plain attack should do a little better. */
const SHOWS_OFF = 0.25;

/** Where a figure could stand: where it is, or the end of a move. */
export interface Place {
  readonly option: MoveOption | null;
  readonly at: PathStep;
  readonly spots: readonly Step[];
}

/** An attack a figure could make from a place. */
export interface Strike {
  readonly targetId: string;
  readonly ability?: string;
  /** The points it should win. */
  readonly value: number;
  /** The chance it destroys the target. */
  readonly kills: number;
  readonly facing: number | undefined;
}

/** The unit whose turn it is, ready to be planned for. */
export interface Acting {
  readonly battle: Battle;
  readonly weights: Weights;
  readonly rng: Rng;
  readonly unit: UnitState;
  readonly card: UnitCard;
  readonly worth: number;
  /** How much it keeps back as a shooter does, from 0 (it fights up close) to 1 (`FAR_RANGE` or more, early in the battle). */
  readonly shooter: number;
  /** How near the enemy this player's nearest fighter is, for a shooter to stay behind. Infinity without any. */
  readonly line: number;
  /** How far the enemy is from every spot (walkers only). */
  readonly way: { ground: Ground; far: Float64Array } | null;
  /** How far the nearest glyph is from every spot (walkers only). */
  readonly toGlyph: Float64Array | null;
  readonly glyphs: ReadonlySet<string>;
  /** How much more a special action counts than the points it should win: a CPU likes to use them, now and then a good deal more. */
  readonly flair: number;
  /** The most an enemy should win by striking another of this player's figures than the one given. */
  readonly instead: (foe: Fighter, figure: FigureState) => number;
}

/** The bearing from some hexes to others, snapped to a way a figure can face. */
export function facingTo(from: readonly Step[], to: readonly Step[]): number {
  const a = centreOf(from.map((s) => s.hex));
  const b = centreOf(to.map((s) => s.hex));
  return snapFacing((Math.atan2(b.x - a.x, b.z - a.z) * 180) / Math.PI);
}

/** A unit ready to be planned for: the one whose turn it is, or a friend it may move. */
export function actingFor(battle: Battle, weights: Weights, rng: Rng, unit: UnitState, card: UnitCard): Acting {
  const { state, me, ctx } = battle;
  const flying = isFlying(card);
  const glyphs = state.glyphs?.onBoard ?? [];
  const shooter = patience(state) * Math.min(1, (rangeOf(state, unit, card, ctx) - 1) / (FAR_RANGE - 1));
  return {
    battle,
    weights,
    rng,
    unit,
    card,
    worth: worthOf(unit, ctx),
    shooter,
    line: shooter > 0 ? Math.min(...battle.fighters.filter((f) => f.unit.owner === me && f.range <= 1).map((f) => nearest(battle, f.spots))) : Infinity,
    way: flying ? null : battle.approach(card),
    toGlyph: flying || glyphs.length === 0 ? null : distances(groundFor(state, card, ctx), glyphs.map((g) => ({ at: g, cost: 0 })), true),
    glyphs: new Set(glyphs.map(stepKey)),
    flair: rng.float() < SHOWS_OFF ? 1.6 : 1.15,
    instead: otherPrizes(battle),
  };
}

/** The spots the figure would walk on from: any it covers, or its front one in older games. */
const leads = (acting: Acting, place: Place): readonly Step[] => (acting.battle.state.config.bigMoves !== undefined ? place.spots : [place.at]);

/** What a place is worth to the acting unit for its own sake: nearer the enemy, higher, on a glyph, off the swamp. */
export function ground(acting: Acting, figure: FigureState, place: Place): number {
  const { battle, card, worth, weights, way, toGlyph, glyphs, unit, shooter, line } = acting;
  const { ctx, state } = battle;
  const range = rangeOf(state, unit, card, ctx);
  const off = nearest(battle, place.spots);
  let far: number;
  if (way) {
    far = Math.min(...leads(acting, place).map((s) => way.far[way.ground.index.get(stepKey(s)) ?? -1] ?? Infinity));
    if (!Number.isFinite(far)) far = 40 + off;
  } else far = off;
  // Being in range is enough for a unit that shoots; one that fights up close wants to be beside its enemy.
  // The way there may be longer than the shot, so a shooter that sees an enemy in range has come far enough.
  const sees = range > 1 && battle.foes.some((f) => spotDistance(place.spots, f.spots) + battle.detour(f) <= range && battle.anySight(place.spots, card.height, f.spots, f.card.height));
  const shoots = shooter > 0 && sees;
  const gap = shoots ? 0 : Math.max(0, far - (range > 1 ? range - 1 : 1));
  // Within a move of that, it can strike next turn from here: coming closer yet matters less than where it stands.
  const steps = Math.max(0, gap - card.move) + Math.max(weights.close, closing(state)) * Math.min(gap, card.move);
  let value = -weights.press * pressing(state) * worth * 0.05 * steps;
  value += weights.height * worth * 0.007 * (1 + PERCH * shooter) * Math.max(...place.spots.map((s) => s.elevation));
  // Shooters stay behind the fighters, who keep the enemy off them.
  if (Number.isFinite(line)) value -= weights.caution * shooter * worth * AHEAD * Math.min(MOST_AHEAD, Math.max(0, line + 1 - off));

  // With an enemy to shoot at, walking up to it gains a shooter nothing: it gets no dice for striking from behind, at any distance.
  if (sees) value -= worth * CROWDED * Math.max(0, Math.min(range, ARMS_LENGTH) - off);
  value += haunt(acting, figure, place);

  if (place.spots.some((s) => glyphs.has(stepKey(s)))) value += weights.glyph;
  else if (toGlyph) {
    const d = Math.min(...leads(acting, place).map((s) => toGlyph[way!.ground.index.get(stepKey(s)) ?? -1] ?? Infinity));
    if (d <= card.move * 1.5) value += (weights.glyph * 0.35 * (card.move * 1.5 - d)) / (card.move * 1.5);
  }
  // A figure on several hexes keeps its front to the enemy: it turns no other way than by moving.
  if (place.spots.length > 1) {
    const foe = nearestFoe(battle, place.spots);
    if (foe) value -= worth * FRONT * awayFrom(place.spots, centreOf(foe.spots.map((s) => s.hex)));
  }
  // Ending a turn on swamp may wound.
  const safe = ignoresSwamp(card);
  for (const s of place.spots) {
    const terrain = terrainAt(s, ctx);
    if (terrain?.endTurnRoll && !safe) {
      value -= (terrain.endTurnRoll.woundOnOrBelow / 20) * worth * (terrain.endTurnRoll.wounds / card.life) * 1.2;
      break;
    }
  }
  // A squad fights better together, but the ones still to move follow the one that leads: they do not hold it back.
  if (isSquad(card)) {
    const { active } = state;
    const waits = (id: string) => active?.unitId === unit.id && !active.moved.includes(id) && !active.attacked.includes(id);
    const mates = battle.fighters.filter((f) => f.unit === unit && f.figure.id !== figure.id && !waits(f.figure.id));
    const apart = mates.length > 0 ? mates.reduce((sum, m) => sum + Math.max(0, spotDistance(place.spots, m.spots) - LOOSE), 0) / mates.length : 0;
    value -= worth * 0.008 * apart;
  }
  return value;
}

/** Rounds after which even a careful CPU stops waiting for the enemy to come to it. */
const PATIENCE = 12;

/** Battles must end: the longer one lasts, the harder every CPU presses, and ever faster once its patience is gone. */
function pressing(state: GameState): number {
  return 1 + Math.max(0, state.round - 4) * 0.12 + Math.max(0, state.round - PATIENCE) ** 2 * 0.05;
}

/**
 * How much the last move's worth of ground to the enemy counts, whatever the behavior: nothing at first,
 * all of it some rounds after its patience is gone. Without it two careful armies could wait a move apart for ever.
 */
function closing(state: GameState): number {
  return Math.min(1, Math.max(0, state.round - PATIENCE) * 0.1);
}

/** How much shooters still keep back, from 1 to 0: two armies of them would otherwise wait for each other for ever. */
function patience(state: GameState): number {
  return Math.max(0, Math.min(1, 1 - (state.round - 5) / 5));
}

const nearest = (battle: Battle, spots: readonly Step[]) => Math.min(40, ...battle.foes.map((f) => spotDistance(spots, f.spots) + battle.detour(f)));

/** Trample: what riding through Small and Medium enemies on the way should win. */
export function rideOver(acting: Acting, place: Place): number {
  const { battle, card } = acting;
  if (!place.option || place.option.spin || !hasAbility(card, "trample")) return 0;
  const ridden = battle.foes.filter((f) => canTrample(card, f.card) && place.option!.path.some((p) => f.spots.some((s) => stepKey(s) === stepKey(p))));
  // Each rolls one defense die, half of whose faces are blank.
  return ridden.reduce((sum, f) => sum + 0.5 * woundWorth(f.prize, f.card.life, f.figure.wounds, 1), 0);
}

/** What walking there may cost: lava, ice, falls and passing strikes on the way. */
export function walkRisk(acting: Acting, figure: FigureState, place: Place): number {
  const { option } = place;
  if (!option || option.hazards === 0) return 0;
  const { battle, card, worth } = acting;
  let risk = 0;
  let known = 0;
  // A big figure touches more than the hexes its path names.
  const met = place.spots.length > 1 ? pathRisks(battle.state, figure.id, option, battle.ctx).filter((r) => r.kind === "lava" || r.kind === "ice").map((r) => r.at) : option.path;
  for (const step of met) {
    const terrain = terrainAt(step, battle.ctx);
    if (terrain?.entryDestroyOnOrBelow !== undefined && !lavaProof(card)) {
      risk += (terrain.entryDestroyOnOrBelow / 20) * worth;
      known += 1;
    }
    if (terrain?.slip && !neverSlips(card)) {
      risk += worth * 0.05;
      known += 1;
    }
  }
  return risk + Math.max(0, option.hazards - known) * (worth / card.life) * 0.3;
}

/**
 * How well friends back a figure up in a place, from 0 to 1: those near enough to strike back at
 * whoever comes for it there. Nobody backs up a figure that has lost half its Life.
 */
function backing({ battle, card }: Acting, figure: FigureState, place: Place): number {
  if (figure.wounds * 2 >= card.life) return 0;
  const near = battle.fighters.filter((f) => f.unit.owner === battle.me && f.figure.id !== figure.id && spotDistance(place.spots, f.spots) <= f.card.move + f.range).length;
  return Math.min(1, near / BACKED_BY);
}

/**
 * The points the enemy should take from a figure standing here before its unit acts again. A quick
 * look guesses at the shooters that would have to move first; a close one tries the spots they could
 * shoot from, which is what finds a figure a place to hide.
 */
export function dangerAt(acting: Acting, figure: FigureState, place: Place, strike: Strike | undefined, closely: boolean): number {
  const { battle, card, worth } = acting;
  const { state, ctx } = battle;
  const { height } = card;
  const stood = withFigureAt(state, figure.id, place.at, strike?.facing);
  const me = stood.units.find((u) => u.id === acting.unit.id)!;
  let total = 0;
  for (const foe of battle.foes) {
    const distance = spotDistance(place.spots, foe.spots);
    let chance = 0;
    if (foe.range > 1) {
      if (distance <= foe.range && battle.anySight(foe.spots, foe.card.height, place.spots, height)) {
        chance = 1;
        if (closely) {
          const target = combatant(me, me.figures.find((f) => f.id === figure.id)!, ctx);
          if (!figureInSight(stood, ctx, combatant(foe.unit, foe.figure, ctx), target)) chance = 0.6;
        }
      } else if (distance <= foe.range + foe.card.move) {
        chance = closely ? (canFindShot(battle, foe, place, height) ? 0.65 : 0.05) : 0.35;
      }
    } else if (distance <= foe.card.move + 1 && battle.reaches(foe, place.spots, height)) chance = 0.9;
    if (chance === 0) continue;
    const dice = attackDice(stood, foe.figure.id, figure.id, ctx);
    const hurt = hitWorth(dice.attack, dice.defense, worth, card.life, figure.wounds);
    const alive = strike && strike.targetId === foe.figure.id ? 1 - strike.kills : 1;
    // An enemy strikes one figure a turn: with a friend it would rather strike, standing here costs little more.
    const here = hurt * chance;
    const elsewhere = acting.instead(foe, figure);
    const { share } = acting.weights;
    const counts = foe.range > 1 ? share : share + acting.shooter * (CHARGED - share);
    total += (Math.max(0, here - elsewhere) * Math.max(1, counts) + counts * Math.min(here, elsewhere)) * foe.ready * alive;
  }
  return Math.min(total, worth * 1.2) * (1 - (acting.weights.backed ?? 0) * backing(acting, figure, place));
}

/** Could a shooter move somewhere it would see this place from? Tries the likeliest few spots: the highest, and the nearest to it. */
function canFindShot(battle: Battle, foe: Fighter, place: Place, height: number): boolean {
  const spots = battle.walks(foe).filter((s) => place.spots.some((p) => hexDistance(p.hex, s.hex) <= foe.range));
  if (spots.length === 0) return false;
  const near = (s: Step) => Math.min(...foe.spots.map((f) => hexDistance(f.hex, s.hex)));
  const high = [...spots].sort((a, b) => b.elevation - a.elevation || near(a) - near(b)).slice(0, 3);
  const closest = [...spots].sort((a, b) => near(b) - near(a) || b.elevation - a.elevation).slice(0, 3);
  return [...high, ...closest].some((s) => battle.anySight([s], foe.card.height, place.spots, height));
}
export const nearestFoe = (battle: Battle, spots: readonly Step[]): Fighter | undefined =>
  battle.foes.reduce<Fighter | undefined>((best, f) => (best && spotDistance(spots, best.spots) <= spotDistance(spots, f.spots) ? best : f), undefined);

/** What a unit could do with a turn now, in points: the attacks it could reach, what it would escape, and its way forward. */
export function promise(battle: Battle, unitId: string, press: number): number {
  const { state, ctx } = battle;
  let sum = 0;
  for (const f of battle.fighters) {
    if (f.unit.id !== unitId) continue;
    let best = 0;
    let danger = 0;
    for (const foe of battle.foes) {
      const distance = spotDistance(f.spots, foe.spots);
      const strikes = reach(battle, f, foe, distance);
      if (strikes > 0) best = Math.max(best, strikes * hitWorth(f.card.attack, foe.card.defense, foe.prize, foe.card.life, foe.figure.wounds));
      const struck = reach(battle, foe, f, distance);
      if (struck > 0) danger = Math.max(danger, struck * hitWorth(foe.card.attack, f.card.defense, f.worth, f.card.life, f.figure.wounds));
    }
    if (isPinned(state, f.figure.id)) best *= 0.7;
    sum += best + 0.3 * danger + press * 0.02 * f.worth * Math.min(f.card.move, 7);
  }
  return sum + worthOf(state.units.find((u) => u.id === unitId)!, ctx) * 0.01;
}

/** For each enemy, the most it should win from any of this player's figures where they stand, one of them left out. */
function otherPrizes(battle: Battle): Acting["instead"] {
  const prizes = new Map<Fighter, { figure: FigureState; value: number }[]>();
  return (foe, figure) => {
    let made = prizes.get(foe);
    if (!made) {
      made = battle.fighters
        .filter((f) => f.unit.owner === battle.me)
        .map((f) => ({
          figure: f.figure,
          value: reach(battle, foe, f, spotDistance(foe.spots, f.spots)) * hitWorth(foe.card.attack, f.card.defense, f.worth, f.card.life, f.figure.wounds),
        }))
        .sort((a, b) => b.value - a.value)
        .slice(0, 2);
      prizes.set(foe, made);
    }
    return made.find((p) => p.figure !== figure)?.value ?? 0;
  };
}

/** How surely one figure could attack another on its next turn, from 0 to 1. */
export function reach(battle: Battle, from: Fighter, to: Fighter, distance: number): number {
  if (from.range > 1) {
    if (distance <= from.range && battle.anySight(from.spots, from.card.height, to.spots, to.card.height)) return 1;
    return distance <= from.range + from.card.move ? 0.7 : 0;
  }
  return distance <= from.card.move + 1 && battle.reaches(from, to.spots, to.card.height) ? 1 : 0;
}
