import {
  applyCommand,
  areaAttackOf,
  attackDice,
  attackProblem,
  awayFrom,
  baseFacing,
  callUnits,
  cardOf,
  centreOf,
  combatant,
  figureInSight,
  gateTargets,
  gatesOf,
  hexDistance,
  hexNeighbors,
  hurlSpots,
  isPinned,
  isSquad,
  isUnique,
  lavaProof,
  mindControlOf,
  moveOptions,
  neverSlips,
  pathRisks,
  powerOf,
  powerProblem,
  pullOf,
  raiseUnits,
  snapFacing,
  specialActions,
  spotDistance,
  spotsEngaged,
  spotsOf,
  stepKey,
  ignoresSwamp,
  type Command,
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
import type { Weights } from "./styles";
import { hitWorth, killChance, rangeOf, standing, standingFor, worthOf } from "./value";

/** How many of a figure's places are looked at closely, and how many of those have their actions tried out. */
const CLOSE_LOOKS = 9;
const TRIED = 3;
/** How many times each action is tried out with fresh dice. */
const TRIES = 10;
/** The most actions tried out from one place. */
const ACTIONS = 7;
/** How good a choice must be, next to the best one, for a CPU that slips to settle for it. */
const DECENT = 0.35;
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

/** Where a figure could stand: where it is, or the end of a move. */
interface Place {
  readonly option: MoveOption | null;
  readonly at: PathStep;
  readonly spots: readonly Step[];
}

/** An attack a figure could make from a place. */
interface Strike {
  readonly targetId: string;
  readonly ability?: string;
  /** The points it should win. */
  readonly value: number;
  /** The chance it destroys the target. */
  readonly kills: number;
  readonly facing: number | undefined;
}

interface Plan {
  readonly score: number;
  readonly commands: Command[];
}

/** The unit whose turn it is, ready to be planned for. */
interface Acting {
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
  /** The most an enemy should win by striking another of this player's figures than the one given. */
  readonly instead: (foe: Fighter, figure: FigureState) => number;
}

/** The bearing from some hexes to others, snapped to a way a figure can face. */
function facingTo(from: readonly Step[], to: readonly Step[]): number {
  const a = centreOf(from.map((s) => s.hex));
  const b = centreOf(to.map((s) => s.hex));
  return snapFacing((Math.atan2(b.x - a.x, b.z - a.z) * 180) / Math.PI);
}

/**
 * The next thing the acting unit should do: one figure's move, turn and attack, or a power. Empty
 * when it has nothing more worth doing.
 */
export function planTurn(battle: Battle, weights: Weights, rng: Rng): Command[] {
  const { state, me, ctx } = battle;
  const active = state.active!;
  const unit = state.units.find((u) => u.id === active.unitId)!;
  const card = cardOf(unit, ctx);
  const orders = callSquad(battle, unit, card);
  if (orders) return [orders];

  const flying = isFlying(card);
  const glyphs = state.glyphs?.onBoard ?? [];
  const ground = groundFor(state, card, ctx);
  const shooter = patience(state) * Math.min(1, (rangeOf(state, unit, card, ctx) - 1) / (FAR_RANGE - 1));
  const acting: Acting = {
    battle,
    weights,
    rng,
    unit,
    card,
    worth: worthOf(unit, ctx),
    shooter,
    line: shooter > 0 ? Math.min(...battle.fighters.filter((f) => f.unit.owner === me && f.range <= 1).map((f) => nearest(battle, f.spots))) : Infinity,
    way: flying ? null : battle.approach(card),
    toGlyph: flying || glyphs.length === 0 ? null : distances(ground, glyphs.map((g) => ({ at: g, cost: 0 })), true),
    glyphs: new Set(glyphs.map(stepKey)),
    instead: otherPrizes(battle),
  };
  const best = settle(standing(unit).flatMap((figure) => planFigure(acting, figure)), weights, rng);
  if (!best) return [];
  // The game may end, or the figure fall, part way through: whoever plays the plan asks again then.
  return best.commands.map((c) => ({ ...c, player: me }));
}

/** The best of some plans, the first of equals; now and then only a decent one, for a CPU that slips. */
function settle(plans: readonly Plan[], { slips = 0 }: Weights, rng: Rng): Plan | null {
  const best = plans.reduce<Plan | null>((top, p) => (top && p.score <= top.score ? top : p), null);
  if (!best || slips === 0 || rng.float() >= slips) return best;
  const decent = plans.filter((p) => p !== best && p.score > 0 && p.score >= best.score * DECENT);
  return decent.length > 0 ? decent[rng.int(0, decent.length - 1)]! : best;
}

/** What one figure could do now: its likeliest few places, each with the action it would take there. */
function planFigure(acting: Acting, figure: FigureState): Plan[] {
  const { battle, unit, worth, weights, rng } = acting;
  const { state, me, ctx } = battle;
  const active = state.active!;
  if (active.slipped?.includes(figure.id)) return [];
  const attacked = active.attacked.includes(figure.id);
  const canAttack = !attacked || (active.extraAttacks?.[figure.id] ?? 0) > 0;
  const canMove = attacked ? (active.bonusMoves[figure.id] ?? 0) > 0 : !active.moved.includes(figure.id) && !isPinned(state, figure.id);
  if (!canAttack && !canMove) return [];

  const here: Place = { option: null, at: figure.position!, spots: spotsOf(unit, figure, ctx) };
  const places: Place[] = [here];
  if (canMove) for (const option of moveOptions(state, figure.id, ctx).values()) places.push({ option, at: option.to, spots: option.spots });

  const base = ground(acting, here);
  const looked = places.map((place) => {
    const strikes = canAttack ? strikesFrom(acting, figure, place) : [];
    const strike = strikes[0];
    const stand = ground(acting, place) - base - walkRisk(acting, figure, place);
    const danger = dangerAt(acting, figure, place, strike, false);
    return { place, strikes, stand, score: (strike ? weights.attack * strike.value : 0) + stand - weights.caution * danger };
  });
  const still = looked[0]!;
  looked.sort((a, b) => b.score - a.score);
  const close = looked.slice(0, CLOSE_LOOKS);
  if (!close.includes(still)) close.push(still);
  const judged = close.map((c) => {
    const danger = dangerAt(acting, figure, c.place, c.strikes[0], true);
    const score = (c.strikes[0] ? weights.attack * c.strikes[0].value : 0) + c.stand - weights.caution * danger;
    return { ...c, score, rest: c.stand - weights.caution * danger };
  });
  const stay = judged.find((j) => j.place === here)!.rest;
  judged.sort((a, b) => b.score - a.score);

  const plans: Plan[] = [];
  const consider = (score: number, commands: Command[]) => {
    const noisy = score + (rng.float() - 0.5) * worth * 0.08;
    if (commands.length > 0) plans.push({ score: noisy, commands });
  };
  judged.slice(0, TRIED).forEach((j, i) => {
    const { place } = j;
    const walk: Command[] = place.option
      ? [{ type: "move", player: me, figureId: figure.id, path: place.option.path, ...(place.option.ability ? { ability: place.option.ability } : {}) }]
      : [];
    const gain = j.rest - stay;
    const action = canAttack ? bestAction(acting, figure, place, j.strikes, i === 0) : null;
    if (action) consider(weights.attack * action.score + gain, [...walk, ...action.commands]);
    else if (walk.length > 0 && gain > worth * 0.01) {
      const turn = turnTowardDanger(acting, figure, place);
      consider(gain, [...walk, ...turn]);
    }
  });
  return plans;
}

/** The spots the figure would walk on from: any it covers, or its front one in older games. */
const leads = (acting: Acting, place: Place): readonly Step[] => (acting.battle.state.config.bigMoves !== undefined ? place.spots : [place.at]);

/** What a place is worth to the acting unit for its own sake: nearer the enemy, higher, on a glyph, off the swamp. */
function ground(acting: Acting, place: Place): number {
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
  const shoots = shooter > 0 && battle.foes.some((f) => spotDistance(place.spots, f.spots) + battle.detour(f) <= range && battle.anySight(place.spots, card.height, f.spots, f.card.height));
  const gap = shoots ? 0 : Math.max(0, far - (range > 1 ? range - 1 : 1));
  // Within a move of that, it can strike next turn from here: coming closer yet matters less than where it stands.
  const steps = Math.max(0, gap - card.move) + Math.max(weights.close, closing(state)) * Math.min(gap, card.move);
  let value = -weights.press * pressing(state) * worth * 0.05 * steps;
  value += weights.height * worth * 0.007 * (1 + PERCH * shooter) * Math.max(...place.spots.map((s) => s.elevation));
  // Shooters stay behind the fighters, who keep the enemy off them.
  if (Number.isFinite(line)) value -= weights.caution * shooter * worth * AHEAD * Math.min(MOST_AHEAD, Math.max(0, line + 1 - off));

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
  // A squad fights better together.
  if (isSquad(card)) {
    const mates = battle.fighters.filter((f) => f.unit === unit && f.figure.position !== null);
    const apart = mates.length > 1 ? mates.reduce((sum, m) => sum + Math.max(0, spotDistance(place.spots, m.spots) - 2), 0) / (mates.length - 1) : 0;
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

/** What walking there may cost: lava, ice, falls and passing strikes on the way. */
function walkRisk(acting: Acting, figure: FigureState, place: Place): number {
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
 * The points the enemy should take from a figure standing here before its unit acts again. A quick
 * look guesses at the shooters that would have to move first; a close one tries the spots they could
 * shoot from, which is what finds a figure a place to hide.
 */
function dangerAt(acting: Acting, figure: FigureState, place: Place, strike: Strike | undefined, closely: boolean): number {
  const { battle, card, worth } = acting;
  const { state, ctx } = battle;
  const { height } = card;
  const stood = withFigureAt(state, figure.id, place.at, strike?.facing);
  let total = 0;
  for (const foe of battle.foes) {
    const distance = spotDistance(place.spots, foe.spots);
    let chance = 0;
    if (foe.range > 1) {
      if (distance <= foe.range && battle.anySight(foe.spots, foe.card.height, place.spots, height)) {
        chance = 1;
        if (closely) {
          const me = stood.units.find((u) => u.id === acting.unit.id)!;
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
  return Math.min(total, worth * 1.2);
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

/** The attacks a figure could make from a place, best first; only the first is sure to be allowed. */
function strikesFrom(acting: Acting, figure: FigureState, place: Place): Strike[] {
  const { battle, card, unit } = acting;
  const { state, ctx } = battle;
  const mine = battle.fighters.find((f) => f.figure === figure)!;
  const specials = specialActions(card);
  // A figure that has attacked and not moved since cannot turn for an extra attack.
  const fixed = state.active!.attacked.includes(figure.id) && !place.option;
  const found: { strike: Strike; seen: GameState }[] = [];
  for (const foe of battle.foes) {
    const distance = spotDistance(place.spots, foe.spots);
    const engaged = distance === 1 && spotsEngaged(place.spots, card.height, foe.spots, foe.card.height);
    const facing = state.config.facing
      ? fixed
        ? figure.facing
        : card.footprint === "1"
        ? facingTo(place.spots, foe.spots)
        : baseFacing(card.footprint, place.at.hex, place.at.rotation ?? 0)
      : undefined;
    const prize = foe.prize * (1 + 0.15 * foe.ready + (foe.figure.wounds > 0 ? acting.weights.finish : 0));
    let seen: GameState | null = null;
    const see = () => (seen ??= withFigureAt(state, figure.id, place.at, facing));
    if (mine.range > 1 ? distance <= mine.range : engaged) {
      const dice = attackDice(see(), figure.id, foe.figure.id, ctx);
      const left = foe.card.life - foe.figure.wounds;
      found.push({
        seen: see(),
        strike: { targetId: foe.figure.id, value: hitWorth(dice.attack, dice.defense, prize, foe.card.life, foe.figure.wounds), kills: killChance(dice.attack, dice.defense, left), facing },
      });
    }
    if (state.active!.attacked.includes(figure.id)) continue;
    for (const { id, kind } of specials) {
      const value = specialValue(acting, id, kind, foe, prize, distance, unit);
      if (value > 0) found.push({ seen: see(), strike: { targetId: foe.figure.id, ability: id, value, kills: 0, facing } });
    }
  }
  found.sort((a, b) => b.strike.value - a.strike.value);
  // The first allowed one leads; the rest wait to be checked if they are tried out.
  const first = found.findIndex((f) => attackProblem(f.seen, figure.id, f.strike.targetId, ctx, f.strike.ability) === null);
  return first < 0 ? [] : found.slice(first).map((f) => f.strike);
}

/** A rough worth for a special action aimed at a figure, before it is tried out. 0 when it cannot reach. */
function specialValue(acting: Acting, id: string, kind: string, foe: Fighter, prize: number, distance: number, unit: UnitState): number {
  const { battle, card } = acting;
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
    default:
      return 0;
  }
}

/**
 * The best action from a place, found by trying the likeliest ones on a copy of the game with fresh
 * dice. That judges every ability by what it does, strikes back included, without a rule for each.
 */
function bestAction(acting: Acting, figure: FigureState, place: Place, strikes: readonly Strike[], thorough: boolean): Plan | null {
  const { battle, card, unit, rng } = acting;
  const { state, me, ctx } = battle;
  const single = card.footprint === "1";
  const facing = strikes[0]?.facing ?? (single && state.config.facing ? facingToFoes(battle, place) : undefined);
  const stood = withFigureAt(state, figure.id, place.at, facing);
  const tried: { state: GameState; facing: number | undefined; command: Command }[] = [];
  for (const s of strikes.slice(0, thorough ? 4 : 2)) {
    const from = s.facing === facing ? stood : withFigureAt(state, figure.id, place.at, s.facing);
    if (attackProblem(from, figure.id, s.targetId, ctx, s.ability) !== null) continue;
    tried.push({ state: from, facing: s.facing, command: { type: "attack", player: me, figureId: figure.id, targetId: s.targetId, ...(s.ability ? { ability: s.ability } : {}) } });
  }
  if (!state.active!.attacked.includes(figure.id)) for (const command of powersFrom(acting, figure, stood, place)) tried.push({ state: stood, facing, command });

  const before = standingFor(state, me, ctx, battle.prized);
  const plans: Plan[] = [];
  // The same dice for each action, so luck does not choose between them.
  const seeds = Array.from({ length: TRIES }, () => rng.int(1, 2 ** 31 - 1));
  for (const t of tried.slice(0, ACTIONS)) {
    let sum = 0;
    let legal = true;
    for (const seed of seeds) {
      let result = applyCommand({ ...t.state, rng: seed }, t.command, ctx);
      if (!result.ok) {
        legal = false;
        break;
      }
      // A pull that comes before an attack is judged with the attack it sets up.
      if (t.command.type === "attack" && t.command.ability && pullOf(card, t.command.ability)?.attackAfter) {
        const { ability: _pull, ...strike } = t.command;
        const struck = applyCommand(result.state, strike, ctx);
        if (struck.ok) result = struck;
      }
      sum += standingFor(result.state, me, ctx, battle.prized) - before;
    }
    if (!legal) continue;
    const strike = strikes.find((s) => t.command.type === "attack" && s.targetId === t.command.targetId && s.ability === t.command.ability);
    // Half what the tries say, half what the dice say on average, which steadies a handful of tries.
    const value = strike && !strike.ability ? (sum / TRIES + strike.value) / 2 : sum / TRIES;
    if (value <= acting.worth * 0.005) continue;
    const turn: Command[] = single && t.facing !== undefined && t.facing !== facingAfter(figure, place) ? [{ type: "face", player: me, figureId: figure.id, facing: t.facing }] : [];
    plans.push({ score: value, commands: [...turn, t.command] });
  }
  const best = settle(plans, acting.weights, rng);
  if (best) return best;
  // Nothing to fight from here: break down a gate that bars the way.
  if (gatesOf(ctx).length > 0 && !state.active!.attacked.includes(figure.id)) {
    for (const gate of gatesOf(ctx)) {
      const at = facingTo(place.spots, gate.cells.map((hex) => ({ hex, elevation: gate.placement.elevation })));
      const from = single && state.config.facing ? withFigureAt(state, figure.id, place.at, at) : stood;
      if (!gateTargets(from, figure.id, ctx).includes(gate.placement.id)) continue;
      const turn: Command[] = single && state.config.facing ? [{ type: "face", player: me, figureId: figure.id, facing: at }] : [];
      return { score: worthOf(unit, ctx) * 0.06, commands: [...turn, { type: "attackGate", player: me, figureId: figure.id, gateId: gate.placement.id }] };
    }
  }
  return null;
}

/** Turning to a way it may already face costs nothing, so a plan only skips the turn when the figure has not moved. */
const facingAfter = (figure: FigureState, place: Place) => (place.option ? undefined : figure.facing);

/** The powers a figure could use from where it would stand, as commands to try. */
function powersFrom(acting: Acting, figure: FigureState, stood: GameState, place: Place): Command[] {
  const { battle, card } = acting;
  const { me, ctx } = battle;
  const out: Command[] = [];
  const beside = battle.foes.filter((f) => spotDistance(place.spots, f.spots) <= 1);
  for (const { id, kind } of specialActions(card)) {
    const use = { type: "power" as const, player: me, figureId: figure.id, ability: id };
    if (kind === "stomp" && beside.length > 0) out.push(use);
    else if (kind === "sweep" && beside.length > 1) out.push({ type: "attack", player: me, figureId: figure.id, targetId: beside[0]!.figure.id, ability: id });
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

const nearestFoe = (battle: Battle, spots: readonly Step[]): Fighter | undefined =>
  battle.foes.reduce<Fighter | undefined>((best, f) => (best && spotDistance(spots, best.spots) <= spotDistance(spots, f.spots) ? best : f), undefined);

const facingToFoes = (battle: Battle, place: Place): number | undefined => {
  const foe = nearestFoe(battle, place.spots);
  return foe && facingTo(place.spots, foe.spots);
};

/** After a move that ends without an attack: keep the nearest enemy in front, so it cannot strike from behind. */
function turnTowardDanger(acting: Acting, figure: FigureState, place: Place): Command[] {
  const { battle, card } = acting;
  if (!battle.state.config.facing || card.footprint !== "1") return [];
  const facing = facingToFoes(battle, place);
  return facing === undefined ? [] : [{ type: "face", player: battle.me, figureId: figure.id, facing }];
}

/** Call to Arms: the squad best placed to use another turn. */
function callSquad(battle: Battle, unit: UnitState, card: UnitCard): Command | null {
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
function reach(battle: Battle, from: Fighter, to: Fighter, distance: number): number {
  if (from.range > 1) {
    if (distance <= from.range && battle.anySight(from.spots, from.card.height, to.spots, to.card.height)) return 1;
    return distance <= from.range + from.card.move ? 0.7 : 0;
  }
  return distance <= from.card.move + 1 && battle.reaches(from, to.spots, to.card.height) ? 1 : 0;
}
