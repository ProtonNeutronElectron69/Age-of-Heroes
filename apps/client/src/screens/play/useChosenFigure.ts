import { findFigure, turnKey, type GameState } from "@aoh/rules";
import { useEffect } from "react";
import { sendChosen, useOnline } from "../../online";
import { isCpu, type Session } from "../../session";
import type { Turn } from "./useTurn";

/**
 * The chosen figure, shared online: this player's choice goes to the other screens, and on another
 * player's turn this returns theirs, so everyone sees the arrow over the same figure. Until their
 * choice arrives it is the figure a turn starts with (the unit's first that can act). Null on one
 * device, on this player's own turn and on a CPU's, whose figure `useCpu` points out.
 */
export function useChosenFigure(turn: Turn, { session, state, selected }: { readonly session: Session; readonly state: GameState; readonly selected: string | null }): string | null {
  const { active, activeUnit, myTurn, canAct, mayAct } = turn;
  const { chosen, catchUps } = useOnline();
  const online = session.kind === "online";
  const key = turnKey(state);

  // Undefined while the choice is moving on (its figure has just acted): the next one follows at once.
  const mine = !online || !active || !activeUnit || !myTurn ? undefined : selected && canAct(selected) ? selected : activeUnit.figures.some((f) => canAct(f.id)) ? undefined : null;
  // Sent again after coming back to the game: a server that restarted has lost it.
  useEffect(() => {
    if (mine !== undefined) sendChosen(mine);
  }, [mine, key, catchUps]);

  if (!online || !active || !activeUnit || myTurn || isCpu(state, active.player)) return null;
  if (chosen?.turn !== key) return activeUnit.figures.find((f) => mayAct(f.id))?.id ?? null;
  return chosen.figure && findFigure(state, chosen.figure)?.figure.position ? chosen.figure : null;
}
