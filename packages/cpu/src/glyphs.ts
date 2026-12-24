import {
  cardOf,
  glyphOn,
  glyphProblem,
  isSquad,
  lostFigures,
  summonPlacements,
  type Command,
  type GameState,
  type PlayerId,
  type RulesContext,
  type UnitState,
} from "@aoh/rules";
import { standing, woundWorth, worthOf } from "./value";

/** The least points a glyph that acts once should win before it is used. */
const WORTH_USING = 18;

/** Use a held glyph if there is a good moment for one: the first that has it, or null. */
export function planGlyph(state: GameState, me: PlayerId, ctx: RulesContext): Command | null {
  const active = state.active;
  if (!active) return null;
  const alive = (u: UnitState) => standing(u).length * worthOf(u, ctx);
  for (const held of state.glyphs?.held[me] ?? []) {
    const { kind } = held;
    if (!kind) continue;
    const value = (u: UnitState): number => {
      const card = cardOf(u, ctx);
      switch (kind) {
        case "attack":
        case "defense":
          return alive(u) * (u.id === active.unitId ? 1.4 : 1);
        case "range":
          return alive(u) * (u.id === active.unitId ? 1.4 : 1);
        case "move":
          return alive(u) * (card.range === 1 ? 1.5 : 1);
        case "initiative":
          // Any unit will do, so spare the ones a better glyph may suit.
          return 1000 - alive(u);
        case "heal":
          return standing(u).reduce((sum, f) => sum + (worthOf(u, ctx) * f.wounds) / card.life, 0);
        case "summon":
          return lostFigures(u).length * worthOf(u, ctx) * 0.5;
        case "wound":
          return standing(u).reduce((sum, f) => {
            const wounds = isSquad(card) ? 1 : Math.max(1, Math.floor((card.life - f.wounds) / 2));
            return sum + woundWorth(worthOf(u, ctx), card.life, f.wounds, wounds);
          }, 0);
        case "negate":
          return glyphOn(state, u.id) ? alive(u) : 0;
        default:
          return 0;
      }
    };
    const targets = state.units
      .filter((u) => glyphProblem(state, me, held.id, u.id, ctx) === null)
      .map((u) => ({ id: u.id, value: value(u) }))
      .filter((t) => t.value >= WORTH_USING)
      .sort((a, b) => b.value - a.value);
    for (const { id } of targets) {
      if (kind !== "summon") return { type: "useGlyph", player: me, glyphId: held.id, unitId: id };
      const placements = summonPlacements(state, me, id, ctx);
      if (placements) return { type: "useGlyph", player: me, glyphId: held.id, unitId: id, placements };
    }
  }
  return null;
}
