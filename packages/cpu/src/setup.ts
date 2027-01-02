import {
  awayFromMiddle,
  budgetOf,
  cardOf,
  cardSpace,
  deploymentPlacements,
  draftableCards,
  hexDistance,
  isSquad,
  livingUnitsOf,
  playerZone,
  pointsSpent,
  tokenIdsFor,
  tokensToPlace,
  unitsOf,
  zoneCapacity,
  spaceNeeded,
  BLUFF_TOKEN,
  type Command,
  type CpuArmy,
  type CpuPlayer,
  type FigurePlacement,
  type GameState,
  type PlayerId,
  type Rng,
  type RulesContext,
  type Step,
  type UnitCard,
} from "@aoh/rules";
import { Battle } from "./battle";
import { distances, groundFor, isFlying } from "./ground";
import type { Weights } from "./styles";
import { promise } from "./places";

/** With no points limit, a CPU stops drafting here unless a rival has drafted more. */
const FREE_ARMY = 800;

/** What share of an army's points each kind of army wants in ranged units and in heroes. Null: it does not mind. */
const MIX: Readonly<Record<Exclude<CpuArmy, "random">, { readonly ranged: number | null; readonly heroes: number | null }>> = {
  balanced: { ranged: 0.45, heroes: 0.45 },
  melee: { ranged: 0.1, heroes: null },
  ranged: { ranged: 0.8, heroes: null },
  squads: { ranged: null, heroes: 0.1 },
  heroes: { ranged: null, heroes: 0.9 },
};

/** Units that are better together: the ability, and who it helps. */
const FRIENDS: Readonly<Record<string, (card: UnitCard) => boolean>> = {
  "call-to-arms": (c) => isSquad(c) && c.personality === "Disciplined",
  bonecall: (c) => isSquad(c) && (c.species === "Orc" || c.species === "Undead"),
  "rally-the-line": (c) => isSquad(c) && c.range > 1,
  "field-dressing": (c) => !isSquad(c),
  "second-wind": (c) => !isSquad(c),
  "war-drums": (c) => c.range === 1,
  "herd-mother": (c) => c.species === "Beast",
};

/** Pick a card, or stop. */
export function planDraft(state: GameState, me: PlayerId, cpu: CpuPlayer, rng: Rng, ctx: RulesContext): Command {
  const open = draftableCards(state, ctx, me);
  const spent = pointsSpent(state, me, ctx);
  const budget = budgetOf(state, me);
  if (open.length === 0 || (budget === null && enoughDrafted(state, me, spent, ctx))) return { type: "draftPass", player: me };
  if (cpu.army === "random") return { type: "draftPick", player: me, cardId: open[rng.int(0, open.length - 1)]! };

  const army = unitsOf(state, me).map((u) => ctx.cards.get(u.cardId)!);
  const mix = MIX[cpu.army];
  const cheapest = Math.min(...open.map((id) => ctx.cards.get(id)!.points));
  const room = zoneCapacity(state, me, ctx) - spaceNeeded(state, me, ctx);
  let best = open[0]!;
  let most = -Infinity;
  for (const id of open) {
    const card = ctx.cards.get(id)!;
    const after = [...army, card];
    const total = after.reduce((sum, c) => sum + c.points, 0);
    const share = (is: (c: UnitCard) => boolean) => after.reduce((sum, c) => sum + (is(c) ? c.points : 0), 0) / total;
    let score = rng.float() * 0.35;
    if (mix.ranged !== null) score -= 1.6 * Math.abs(share((c) => c.range > 1) - mix.ranged);
    if (mix.heroes !== null) score -= 1.6 * Math.abs(share((c) => !isSquad(c)) - mix.heroes);
    if (army.some((c) => c.id === id)) score -= 0.3;
    for (const [a, b] of [[card, army], ...army.map((c) => [c, [card]])] as [UnitCard, UnitCard[]][]) {
      for (const ability of a.abilities) if (b.some((c) => FRIENDS[ability.id]?.(c))) score += 0.12;
    }
    if (budget !== null) {
      // Points nothing can be bought with are lost.
      const left = budget - spent - card.points;
      if (left < cheapest) score -= (3 * left) / budget;
      // Few hexes left and many points: prefer the cards that use them well.
      if (room > 0) score -= Math.max(0, cardSpace(card) / room - card.points / Math.max(1, budget - spent)) * 0.6;
    }
    if (score > most) {
      most = score;
      best = id;
    }
  }
  return { type: "draftPick", player: me, cardId: best };
}

/** With no points limit: stop once everyone else has and this army is as big as theirs, or when it is big and the biggest. */
function enoughDrafted(state: GameState, me: PlayerId, spent: number, ctx: RulesContext): boolean {
  const rivals = state.players.filter((p) => p.id !== me && !p.eliminated);
  // A CPU on Hard wants its bonus here too.
  const more = 1 + (state.players.find((p) => p.id === me)?.armyBonus ?? 0) / 100;
  const most = Math.max(0, ...rivals.map((p) => pointsSpent(state, p.id, ctx)));
  const people = rivals.filter((p) => !p.cpu);
  const passed = state.draft?.passed ?? [];
  if (people.length > 0 && people.every((p) => passed.includes(p.id))) return spent > 0 && spent >= Math.max(...people.map((p) => pointsSpent(state, p.id, ctx))) * 0.95 * more;
  return people.length === 0 && spent >= FREE_ARMY * more && spent >= most;
}

/** Place the unit whose turn it is to deploy: fighters to the front, shooters on high ground behind them. */
export function planDeploy(state: GameState, me: PlayerId, unitId: string, weights: Weights, rng: Rng, ctx: RulesContext): Command {
  const unit = state.units.find((u) => u.id === unitId)!;
  const card = cardOf(unit, ctx);
  const battle = new Battle(state, me, ctx);
  const ground = groundFor(state, card, ctx);
  // The way to where the enemy will stand: the other players' start zones.
  const theirs = state.players
    .filter((p) => p.id !== me && !p.eliminated)
    .flatMap((p) => playerZone(state, p.id, ctx).flatMap((hex) => ctx.board.surfaces(hex).map((s): Step => ({ hex, elevation: s.elevation }))));
  const far = isFlying(card) ? null : distances(ground, theirs.map((at) => ({ at, cost: 0 })), true);
  const wayFrom = (s: Step) => {
    const d = far?.[ground.index.get(`${s.hex.q},${s.hex.r}@${s.elevation}`) ?? -1];
    return d !== undefined && Number.isFinite(d) ? d : Math.min(60, ...theirs.map((t) => hexDistance(t.hex, s.hex)));
  };
  const shoots = card.range > 1;
  // A figure on several hexes that starts with its back to the battle spends its first moves turning round.
  const straight = 3;
  const front = shoots ? 0.35 : weights.press > 0.8 ? 1 : 0.7;
  const taken: Step[] = [];
  const placements: FigurePlacement[] = [];
  for (const figure of unit.figures) {
    let best: { placement: { hex: Step["hex"]; elevation: number; rotation: number }; spots: Step[] } | null = null;
    let most = -Infinity;
    for (const option of deploymentPlacements(state, me, card, ctx, taken)) {
      const at = option.placement;
      let score = -front * wayFrom(at) + rng.float() * 0.8;
      score += (shoots ? 0.5 : 0.12) * weights.height * at.elevation;
      score -= straight * awayFromMiddle(option.spots, ctx);
      if (taken.length > 0) score -= 0.5 * Math.max(0, Math.min(...taken.map((t) => hexDistance(t.hex, at.hex))) - 1);
      // Out of the open: a place an enemy shooter already down can see and reach is a poor one.
      for (const foe of battle.foes) {
        if (foe.range <= 1 || Math.min(...option.spots.map((s) => hexDistance(s.hex, foe.spots[0]!.hex))) > foe.range + foe.card.move) continue;
        if (battle.anySight(foe.spots, foe.card.height, option.spots, card.height)) score -= 2 * weights.caution;
      }
      if (score > most) {
        most = score;
        best = option;
      }
    }
    if (!best) break;
    taken.push(...best.spots);
    const { hex, elevation, rotation } = best.placement;
    placements.push(card.footprint === "1" ? { figureId: figure.id, hex, elevation } : { figureId: figure.id, hex, elevation, rotation });
  }
  return { type: "deployUnit", player: me, unitId, placements: placements.length === unit.figures.length ? placements : packed(state, me, unitId, rng, ctx) };
}

/** Every figure of a unit placed anywhere it fits, trying again from another corner if the first tries leave no room. */
function packed(state: GameState, me: PlayerId, unitId: string, rng: Rng, ctx: RulesContext): FigurePlacement[] {
  const unit = state.units.find((u) => u.id === unitId)!;
  const card = cardOf(unit, ctx);
  let placements: FigurePlacement[] = [];
  for (let attempt = 0; attempt < 200 && placements.length < unit.figures.length; attempt++) {
    placements = [];
    const taken: Step[] = [];
    for (const figure of unit.figures) {
      const options = deploymentPlacements(state, me, card, ctx, taken);
      const pick = options[attempt === 0 ? 0 : attempt === 1 ? options.length - 1 : rng.int(0, Math.max(0, options.length - 1))];
      if (!pick) break;
      taken.push(...pick.spots);
      const { hex, elevation, rotation } = pick.placement;
      placements.push(card.footprint === "1" ? { figureId: figure.id, hex, elevation } : { figureId: figure.id, hex, elevation, rotation });
    }
  }
  return placements;
}

/** Hand out the round's tokens: the units with the most to do go first, and the bluff on one that looks as if it might. */
export function planTokens(state: GameState, me: PlayerId, weights: Weights, rng: Rng, ctx: RulesContext): Command {
  const battle = new Battle(state, me, ctx, weights.leader);
  // A CPU that slips misjudges which units have the most to do.
  const blur = weights.slips ? 1 : 0.3;
  const units = livingUnitsOf(state, me)
    .map((u) => ({ id: u.id, value: promise(battle, u.id, weights.press) * (1 - blur / 2 + blur * rng.float()) }))
    .sort((a, b) => b.value - a.value);
  const numbered = tokenIdsFor(state, me).filter((t) => t !== BLUFF_TOKEN);
  const use = [...numbered, BLUFF_TOKEN].slice(0, tokensToPlace(state, me));
  return { type: "placeTokens", player: me, tokens: Object.fromEntries(use.map((t, i) => [t, units[i % units.length]!.id])) };
}
