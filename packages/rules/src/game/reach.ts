import { hexDistance } from "../hex";
import { hasLineOfSight, type SightOptions } from "../los";
import { areaAttackOf, mindControlOf, powerOf, pullOf, specialActions } from "./abilities";
import { blockingScenery, onRung, withGates } from "./castle";
import { spotsEngaged } from "./engagement";
import { glyphBonus } from "./glyphs";
import { moveOptions } from "./movement";
import { sightBlockers, tokens } from "./sight";
import { cardOf, findFigure, occupancy, spotsOf, statsOf, stepKey } from "./queries";
import type { UnitCard } from "../schema";
import type { GameState, RulesContext, Step } from "./types";

/** The Height of the figure imagined standing on each empty hex: a common Medium one. */
const STANDING_HEIGHT = 5;

/** Where a figure could move and what it could then attack on its next turn. */
export interface FigureReach {
  /** Every spot it could end its move on. */
  readonly moves: Step[];
  /** Every spot where a figure could be attacked, from where it stands or after a move. */
  readonly strikes: Step[];
}

interface Attack {
  readonly range: number;
  readonly minRange: number;
  readonly ignoresSight: boolean;
}

/** The figure's normal attack and the special actions that wound or take a figure at a distance. */
function attacksOf(card: UnitCard, rangeBonus: number): Attack[] {
  const attacks: Attack[] = [{ range: statsOf(card).range + rangeBonus, minRange: 1, ignoresSight: false }];
  for (const { id, kind } of specialActions(card)) {
    const area = areaAttackOf(card, id);
    if (area) attacks.push({ range: area.range, minRange: area.minRange, ignoresSight: area.ignoresSight });
    const reach = mindControlOf(card, id) ?? pullOf(card, id) ?? (kind === "drain" || kind === "breath" ? powerOf(card, id) : undefined);
    if (reach) attacks.push({ range: reach.range, minRange: 1, ignoresSight: false });
  }
  return attacks;
}

/**
 * How far a figure's threat goes: where it could move on its unit's next turn with the board as it
 * stands now, and every spot it could then attack. Its facing does not matter, as a figure may turn
 * freely before it attacks. It asks nothing about a turn in progress and changes nothing; it is for
 * showing a player what an enemy could do.
 */
export function figureReach(state: GameState, figureId: string, ctx: RulesContext): FigureReach {
  const found = findFigure(state, figureId);
  if (!found || found.figure.destroyed || !found.figure.position) return { moves: [], strikes: [] };
  const { unit } = found;
  const card = cardOf(unit, ctx);
  const { height } = statsOf(card);
  ctx = withGates(state, ctx);
  // As at the start of a turn of its own: nothing moved or attacked yet.
  const fresh: GameState = {
    ...state,
    phase: "turns",
    active: { player: unit.owner, unitId: unit.id, token: "1", moved: [], attacked: [], attackLog: [], bonusMoves: {} },
  };
  const options = [...moveOptions(fresh, figureId, ctx).values()];
  const moves = new Map<string, Step>();
  // Each hex the figure could cover, now or after a move: a big figure attacks from any of its hexes.
  const stands = new Map<string, Step>();
  for (const s of spotsOf(unit, found.figure, ctx)) stands.set(stepKey(s), s);
  for (const o of options) {
    for (const s of o.spots) {
      moves.set(stepKey(s), s);
      stands.set(stepKey(s), s);
    }
  }
  const from = [...stands.values()].filter((s) => !onRung(ctx, s));

  const attacks = attacksOf(card, glyphBonus(state, unit.id, "range", ctx));
  const furthest = Math.max(...attacks.map((a) => a.range));
  const occupants = occupancy(state, ctx);
  // Whoever stands on a spot does not hide it.
  const views = new Map<string, SightOptions>();
  const viewPast = (occupant: string): SightOptions => {
    let opts = views.get(occupant);
    if (!opts) views.set(occupant, (opts = sightBlockers(state, ctx, [figureId, occupant])));
    return opts;
  };

  const strikes: Step[] = [];
  for (const hex of ctx.board.hexes()) {
    // The nearest places to attack from first: one that works settles it.
    const near = from
      .map((s) => ({ s, d: hexDistance(s.hex, hex) }))
      .filter((x) => x.d > 0 && x.d <= furthest)
      .sort((a, b) => a.d - b.d);
    if (near.length === 0) continue;
    for (const surface of ctx.board.surfaces(hex)) {
      const at: Step = { hex, elevation: surface.elevation };
      if (surface.clearance < 1 || blockingScenery(ctx, hex, surface.elevation)) continue;
      const standing = occupants.get(stepKey(at));
      const target = { ...at, height: standing ? statsOf(cardOf(standing.unit, ctx)).height : Math.min(STANDING_HEIGHT, surface.clearance) };
      const opts = viewPast(standing?.figure.id ?? "");
      const struck = near.some(({ s, d }) => {
        const able = attacks.filter((a) => d >= a.minRange && d <= a.range && (a.range > 1 || spotsEngaged([s], height, [at], target.height)));
        if (able.length === 0) return false;
        return able.some((a) => a.ignoresSight) || hasLineOfSight(ctx.board, tokens([s], height), [target], opts);
      });
      if (struck) strikes.push(at);
    }
  }
  return { moves: [...moves.values()], strikes };
}
