import { combatant, ignoresSwamp } from "./abilities";
import { withGates } from "./castle";
import { lurkersBeside } from "./combat";
import { pathRisks, type MoveOption, type MoveRisk } from "./movement";
import { cardOf, findFigure } from "./queries";
import type { GameState, RulesContext, Step } from "./types";

/**
 * What a move would meet, for the warnings shown before it is made. Everything here follows from
 * what is on the board for all to see, and says only what may happen, never how likely it is.
 */

/** The game as it would stand with the figure at the end of the move. */
function movedTo(state: GameState, figureId: string, option: MoveOption): GameState {
  const { hex, elevation, rotation = 0 } = option.to;
  return {
    ...state,
    units: state.units.map((u) =>
      u.figures.some((f) => f.id === figureId)
        ? { ...u, figures: u.figures.map((f) => (f.id === figureId ? { ...f, position: { hex, elevation, rotation } } : f)) }
        : u,
    ),
  };
}

/** Enemies with Lurk that would strike as the move ends beside them. */
function lurkersAt(state: GameState, figureId: string, option: MoveOption, ctx: RulesContext): string[] {
  const after = movedTo(state, figureId, option);
  const { unit, figure } = findFigure(after, figureId)!;
  return lurkersBeside(after, combatant(unit, figure, ctx), ctx).map((l) => l.figure.id);
}

/** The first of the spots on swamp that may wound this figure when its turn ends, if any. */
function swampUnder(state: GameState, figureId: string, spots: readonly Step[], ctx: RulesContext): { at: Step; terrain: string } | null {
  if (ignoresSwamp(cardOf(findFigure(state, figureId)!.unit, ctx))) return null;
  for (const { hex, elevation } of spots) {
    const id = ctx.board.surfaceAt(hex, elevation)?.terrain;
    const rules = id ? ctx.terrain.get(id) : undefined;
    if (id && (state.config.swampRoll === "d20" ? rules?.endTurnRoll : rules?.endTurnSelfAttack)) return { at: { hex, elevation }, terrain: id };
  }
  return null;
}

/** Everything a move risks, in the order it happens: passing strikes, falls, lava, ice, water and swamp, and Lurk. */
export function moveRisks(state: GameState, figureId: string, option: MoveOption, ctx: RulesContext): MoveRisk[] {
  ctx = withGates(state, ctx);
  // Turning round where it stands is not a move: it meets nothing.
  if (option.spin) return [];
  const risks = pathRisks(state, figureId, option, ctx);
  const at = { hex: option.to.hex, elevation: option.to.elevation };
  for (const id of lurkersAt(state, figureId, option, ctx)) risks.push({ kind: "lurk", at, figureId: id });
  const swamp = swampUnder(state, figureId, option.spots, ctx);
  if (swamp) risks.push({ kind: "swamp", ...swamp });
  return risks;
}

/** Of a figure's move options, those with any risk (`moveRisks` says which), worked out quickly for all of them. */
export function riskyMoves(state: GameState, figureId: string, options: Iterable<MoveOption>, ctx: RulesContext): Set<MoveOption> {
  ctx = withGates(state, ctx);
  const risky = new Set<MoveOption>();
  for (const o of options) {
    if (o.spin) continue;
    if (o.hazards > 0 || o.stops || swampUnder(state, figureId, o.spots, ctx) || lurkersAt(state, figureId, o, ctx).length > 0) risky.add(o);
  }
  return risky;
}
