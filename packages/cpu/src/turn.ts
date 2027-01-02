import {
  applyCommand,
  attackDice,
  attackProblem,
  baseFacing,
  cardOf,
  gateTargets,
  gatesOf,
  hasAbility,
  isPinned,
  moveOptions,
  specialActions,
  spotDistance,
  spotsEngaged,
  spotsOf,
  type Command,
  type FigureState,
  type GameState,
  type Rng,
} from "@aoh/rules";
import { withFigureAt, type Battle } from "./battle";
import { heldBack } from "./haunts";
import { actingFor, dangerAt, facingTo, ground, nearestFoe, rideOver, walkRisk, type Acting, type Place, type Strike } from "./places";
import { Elsewhere, callSquad, carryOffs, friendToCarry, friendsToCarry, powersFrom, specialValue, swapsFrom } from "./specials";
import type { Weights } from "./styles";
import { hitWorth, killChance, standing, standingFor, worthOf } from "./value";

/** How many of a figure's places are looked at closely, and how many of those have their actions tried out. */
const CLOSE_LOOKS = 9;
const TRIED = 3;
/** How many times each action is tried out with fresh dice. */
const TRIES = 10;
/** The most actions tried out from one place. */
const ACTIONS = 7;
/** How good a choice must be, next to the best one, for a CPU that slips to settle for it. */
const DECENT = 0.35;
/** How much of the danger where it attacks counts for a figure that may move on afterwards (Smoke Step). */
const SLIPS_AWAY = 0.7;
/** What Twin Cannons add to an attack made without moving: nearly a second one. */
const TWICE = 1.9;

interface Plan {
  readonly score: number;
  readonly commands: Command[];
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

  const acting = actingFor(battle, weights, rng, unit, card);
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
  const { battle, unit, card, worth, weights, rng } = acting;
  const { state, ctx } = battle;
  const active = state.active!;
  if (active.slipped?.includes(figure.id)) return [];
  const attacked = active.attacked.includes(figure.id);
  const canAttack = !attacked || (active.extraAttacks?.[figure.id] ?? 0) > 0;
  const canMove = attacked ? (active.bonusMoves[figure.id] ?? 0) > 0 : !active.moved.includes(figure.id) && !isPinned(state, figure.id);
  if (!canAttack && !canMove) return [];

  const here: Place = { option: null, at: figure.position!, spots: spotsOf(unit, figure, ctx) };
  const places: Place[] = [here];
  if (canMove) for (const option of moveOptions(state, figure.id, ctx).values()) places.push({ option, at: option.to, spots: option.spots });

  const base = ground(acting, figure, here);
  // A figure that may slip away again after it attacks does not stay for the answer.
  const slipsAway = canAttack && !attacked && hasAbility(card, "smoke-step") ? SLIPS_AWAY : 1;
  const perch = canAttack && !attacked && hasAbility(card, "back-to-perch");
  const looked = places.map((place) => {
    const strikes = canAttack ? strikesFrom(acting, figure, place) : [];
    const strike = strikes[0];
    const stand = ground(acting, figure, place) - base - walkRisk(acting, figure, place) + rideOver(acting, place);
    const danger = dangerAt(acting, figure, place, strike, false);
    const rest = stand - weights.caution * danger * (strike ? slipsAway : 1);
    return { place, strikes, stand, rest, score: (strike ? weights.attack * strike.value : 0) + rest };
  });
  const still = looked[0]!;
  looked.sort((a, b) => b.score - a.score);
  const close = looked.slice(0, CLOSE_LOOKS);
  if (!close.includes(still)) close.push(still);
  const judged = close.map((c) => {
    const danger = dangerAt(acting, figure, c.place, c.strikes[0], true);
    const rest = c.stand - weights.caution * danger * (c.strikes[0] ? slipsAway : 1);
    return { ...c, score: (c.strikes[0] ? weights.attack * c.strikes[0].value : 0) + rest, rest };
  });
  const stay = judged.find((j) => j.place === here)!.rest;
  // Back to the Perch: after the attack it may be back where it started.
  if (perch) {
    for (const j of judged) {
      const back = stay - walkRisk(acting, figure, j.place);
      if (!j.place.option || !j.strikes[0] || j.strikes[0].ability || back <= j.rest) continue;
      j.score += back - j.rest;
      j.rest = back;
    }
  }
  const elsewhere = new Elsewhere(acting);
  const friends = canMove && !attacked ? friendsToCarry(acting, figure) : [];
  const carried = new Map<Place, ReturnType<typeof friendToCarry>>();
  if (friends.length > 0) {
    for (const j of judged) {
      if (!j.place.option || j.place.option.ability) continue;
      const along = friendToCarry(acting, figure, j.place, friends, elsewhere);
      if (!along) continue;
      carried.set(j.place, along);
      j.score += along.gain;
      j.rest += along.gain;
    }
  }
  judged.sort((a, b) => b.score - a.score);

  const plans: Plan[] = [];
  const consider = (score: number, commands: Command[]) => {
    const noisy = score + (rng.float() - 0.5) * worth * 0.08;
    if (commands.length > 0) plans.push({ score: noisy, commands });
  };
  judged.slice(0, TRIED).forEach((j, i) => {
    const { place } = j;
    const walk = walkTo(acting, figure, place, carried.get(place)?.carry);
    const gain = j.rest - stay;
    const action = canAttack ? bestAction(acting, figure, place, j.strikes, i === 0) : null;
    if (action) consider(weights.attack * action.score + gain, [...walk, ...action.commands]);
    else if (walk.length > 0 && gain > worth * 0.01) {
      const turn = turnTowardDanger(acting, figure, place);
      consider(gain, [...walk, ...turn]);
    }
  });
  if (canAttack && !attacked) {
    const danger = (place: Place) => weights.caution * dangerAt(acting, figure, place, undefined, true);
    const stands = new Map(looked.map((l) => [l.place, l.stand]));
    for (const c of canMove ? carryOffs(acting, figure, looked, elsewhere) : []) {
      const score = weights.attack * acting.flair * c.score + stands.get(c.place)! - danger(c.place) - stay;
      if (score > worth * 0.01) consider(score, walkTo(acting, figure, c.place, c.carry));
    }
    for (const s of swapsFrom(acting, figure, looked, elsewhere)) {
      const end = ground(acting, figure, s.end) - base - walkRisk(acting, figure, s.place) - danger(s.end);
      const score = acting.flair * s.score + end - stay;
      if (score > worth * 0.01) consider(score, [...walkTo(acting, figure, s.place), s.command]);
    }
  }
  return plans;
}

/** The move to a place, if it is not where the figure stands already. */
function walkTo({ battle }: Acting, figure: FigureState, { option }: Place, carry?: Extract<Command, { type: "move" }>["carry"]): Command[] {
  if (!option) return [];
  return [{ type: "move", player: battle.me, figureId: figure.id, path: option.path, ...(option.ability ? { ability: option.ability } : {}), ...(carry ? { carry } : {}) }];
}

/** Does standing here mean that the figure has moved? Turning round on its own hexes is no move. */
const walks = (place: Place): boolean => place.option !== null && !place.option.spin;

/** The attacks a figure could make from a place, best first; only the first is sure to be allowed. */
function strikesFrom(acting: Acting, figure: FigureState, place: Place): Strike[] {
  const { battle, card } = acting;
  const { state, ctx } = battle;
  const mine = battle.fighters.find((f) => f.figure === figure)!;
  const specials = specialActions(card);
  // A figure that has attacked and not moved since cannot turn for an extra attack.
  const fixed = state.active!.attacked.includes(figure.id) && !place.option;
  const twice = hasAbility(card, "twin-cannons") && !walks(place) && !state.active!.moved.includes(figure.id) && !state.active!.attacked.includes(figure.id) ? TWICE : 1;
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
    const see = () => (seen ??= withFigureAt(state, figure.id, place.at, facing, walks(place)));
    if (mine.range > 1 ? distance <= mine.range : engaged) {
      const dice = attackDice(see(), figure.id, foe.figure.id, ctx);
      const left = foe.card.life - foe.figure.wounds;
      found.push({
        seen: see(),
        strike: { targetId: foe.figure.id, value: twice * hitWorth(dice.attack, dice.defense, prize, foe.card.life, foe.figure.wounds), kills: killChance(dice.attack, dice.defense, left), facing },
      });
    }
    if (state.active!.attacked.includes(figure.id)) continue;
    for (const { id, kind } of specials) {
      const value = specialValue(acting, id, kind, foe, prize, distance, place);
      if (value > 0) found.push({ seen: see(), strike: { targetId: foe.figure.id, ability: id, value, kills: 0, facing } });
    }
  }
  found.sort((a, b) => b.strike.value - a.strike.value);
  // The first allowed one leads; the rest wait to be checked if they are tried out.
  const first = found.findIndex((f) => attackProblem(f.seen, figure.id, f.strike.targetId, ctx, f.strike.ability) === null);
  return first < 0 ? [] : found.slice(first).map((f) => f.strike);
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
  const stood = withFigureAt(state, figure.id, place.at, facing, walks(place));
  const tried: { state: GameState; facing: number | undefined; command: Command }[] = [];
  const likeliest = strikes.slice(0, thorough ? 4 : 2);
  // The best of the special actions is tried out too, even if plain attacks look better.
  const special = strikes.find((s) => s.ability);
  if (special && !likeliest.includes(special)) likeliest.push(special);
  for (const s of likeliest) {
    const from = s.facing === facing ? stood : withFigureAt(state, figure.id, place.at, s.facing, walks(place));
    if (attackProblem(from, figure.id, s.targetId, ctx, s.ability) !== null) continue;
    tried.push({ state: from, facing: s.facing, command: { type: "attack", player: me, figureId: figure.id, targetId: s.targetId, ...(s.ability ? { ability: s.ability } : {}) } });
  }
  if (!state.active!.attacked.includes(figure.id)) for (const command of powersFrom(acting, figure, stood, place)) tried.push({ state: stood, facing, command });

  const before = standingFor(state, me, ctx, battle.prized);
  const held = heldBack(acting);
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
      // A pull or the first of two attacks is judged with the attack that follows it, if one does.
      if (t.command.type === "attack" && (result.state.active?.extraAttacks?.[figure.id] ?? 0) > 0) {
        const { ability: _first, ...again } = t.command;
        for (const targetId of new Set([again.targetId, ...strikes.slice(0, 3).map((s) => s.targetId)])) {
          const struck = applyCommand(result.state, { ...again, targetId }, ctx);
          if (!struck.ok) continue;
          result = struck;
          break;
        }
      }
      sum += standingFor(result.state, me, ctx, battle.prized) - before;
    }
    if (!legal) continue;
    const strike = strikes.find((s) => t.command.type === "attack" && s.targetId === t.command.targetId && s.ability === t.command.ability);
    // Half what the tries say, half what the dice say on average, which steadies a handful of tries.
    const won = strike && !strike.ability ? (sum / TRIES + strike.value) / 2 : sum / TRIES;
    const value = (won > 0 && "ability" in t.command ? won * acting.flair : won) - held;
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
