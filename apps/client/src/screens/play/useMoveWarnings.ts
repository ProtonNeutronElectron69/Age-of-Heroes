import { moveRisks, placementKey, type GameState, type MoveOption, type RulesContext, type Step } from "@aoh/rules";
import { useMemo, useState } from "react";
import type { Names } from "../../describe";
import { warningLines, warningSpots } from "../../moveWarnings";
import type { Moves } from "./useMoves";

interface WarningInputs {
  readonly state: GameState;
  readonly ctx: RulesContext;
  readonly names: Names;
  readonly moves: Moves;
  readonly selected: string | null;
  /** Commands and events so far: a move asked about before the last of them is forgotten. */
  readonly stamp: string;
  /** The spots a figure covers now. */
  readonly spotsOfFigure: (figureId: string) => Step[];
}

const keyOf = (o: MoveOption) => placementKey({ hex: o.to.hex, elevation: o.to.elevation, rotation: o.to.rotation ?? 0 });

/**
 * Warnings before a risky move. A move with any risk (`riskyMoves`: passing strikes, falls, lava, ice,
 * entering water or swamp, ending on swamp, an enemy with Lurk) is only made on a second click on its hex:
 * the first asks (`asked`), and its path and warning stay up while the pointer is off the other moves.
 */
export function useMoveWarnings({ state, ctx, names, moves, selected, stamp, spotsOfFigure }: WarningInputs) {
  const { options, risky, hoverOption } = moves;
  const [ask, setAsk] = useState<{ readonly stamp: string; readonly figure: string; readonly key: string } | null>(null);
  const asked = ask && ask.stamp === stamp && ask.figure === selected ? (options.get(ask.key) ?? null) : null;
  /** The move whose path shows: the one under the pointer, else the one asked about. */
  const shownOption = hoverOption ?? asked ?? undefined;
  const warning = useMemo(() => {
    if (!selected || !shownOption || !risky.has(shownOption)) return null;
    const risks = moveRisks(state, selected, shownOption, ctx);
    return { to: shownOption.to, lines: warningLines(risks, names, state.config.iceSlip === "stop"), spots: warningSpots(risks, spotsOfFigure) };
  }, [state, ctx, names, selected, shownOption, risky]);
  /** Whether a move may be made now. A risky one is asked about first, and may be made the next time. */
  const mayMove = (figureId: string, option: MoveOption): boolean => {
    if (!risky.has(option) || (asked && asked === option)) return true;
    setAsk({ stamp, figure: figureId, key: keyOf(option) });
    return false;
  };
  return { asked, shownOption, warning, mayMove, cancelAsk: () => setAsk(null) };
}
