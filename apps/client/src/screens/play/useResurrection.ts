import { lostFigures, sameStep, summonOptions, unitCard, type FigurePlacement, type GameState, type RulesContext, type Step } from "@aoh/rules";
import { useEffect, useMemo } from "react";
import { dispatch } from "../../session";
import type { Pending } from "./types";
import type { Turn } from "./useTurn";

/** A Glyph of Resurrection being used: the unit coming back and the spots chosen so far. */
export interface Resurrect {
  readonly glyphId: string;
  readonly unitId: string;
  readonly items: Pending[];
}

/**
 * A Glyph of Resurrection being used: the figures coming back, the hexes they may take (within
 * reach of the player's figures) and the placements chosen so far, like deployment.
 */
export function useResurrection(
  state: GameState,
  ctx: RulesContext,
  turn: Turn,
  rotation: number,
  resurrect: Resurrect | null,
  setResurrect: (r: Resurrect | null | ((r: Resurrect | null) => Resurrect | null)) => void,
) {
  const { active, myTurn, turnKey } = turn;
  // A resurrection being placed belongs to this turn, and ends once its glyph has been used.
  useEffect(() => setResurrect(null), [turnKey]);
  const resurrectUnit =
    resurrect && active && myTurn && state.glyphs?.held[active.player]?.some((h) => h.id === resurrect.glyphId)
      ? (state.units.find((u) => u.id === resurrect.unitId && u.figures.some((f) => f.destroyed)) ?? null)
      : null;
  const resurrecting = resurrectUnit ? resurrect : null;
  /** The figures coming back: all of a destroyed unit, or those a squad still standing has lost. */
  const resurrectFigures = resurrectUnit ? lostFigures(resurrectUnit) : [];
  const resurrectCard = resurrectUnit ? unitCard(resurrectUnit, ctx)! : null;
  const resurrectBig = resurrectCard ? resurrectCard.footprint !== "1" : false;
  const resurrectOptions = useMemo(
    () => (resurrecting && active ? summonOptions(state, active.player, resurrecting.unitId, ctx, resurrecting.items.flatMap((p) => p.spots)) : []),
    [state, ctx, active, resurrecting],
  );
  const resurrectAt = (step: Step) =>
    resurrectOptions.find((o) => sameStep(o.placement, step) && o.placement.rotation === rotation) ??
    resurrectOptions.find((o) => sameStep(o.placement, step));
  const setResurrectItems = (items: Pending[]) => setResurrect((r) => (r ? { ...r, items } : r));
  const autoResurrect = () => {
    if (!resurrecting || !resurrectUnit || !active) return;
    const filled = [...resurrecting.items];
    while (filled.length < resurrectFigures.length) {
      const next = summonOptions(state, active.player, resurrectUnit.id, ctx, filled.flatMap((p) => p.spots))[0];
      if (!next) break;
      filled.push(next);
    }
    setResurrectItems(filled);
  };
  const confirmResurrect = () => {
    if (!resurrecting || !resurrectUnit || !active || !resurrectCard) return;
    const placements: FigurePlacement[] = resurrectFigures.map((f, i) => {
      const { hex, elevation, rotation: turn } = resurrecting.items[i]!.placement;
      return resurrectBig ? { figureId: f.id, hex, elevation, rotation: turn } : { figureId: f.id, hex, elevation };
    });
    setResurrect(null);
    dispatch({ type: "useGlyph", player: active.player, glyphId: resurrecting.glyphId, unitId: resurrectUnit.id, placements });
  };
  return { resurrectUnit, resurrecting, resurrectFigures, resurrectCard, resurrectBig, resurrectOptions, resurrectAt, setResurrectItems, autoResurrect, confirmResurrect };
}
