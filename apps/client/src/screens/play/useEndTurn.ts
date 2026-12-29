import { moveOptions, type GameState, type RulesContext } from "@aoh/rules";
import { useEffect, useState } from "react";
import { dispatch } from "../../session";
import type { Turn } from "./useTurn";

/**
 * Ending a turn, with a reminder: if some of the unit's figures have not moved or attacked and still
 * could, the first press only says so (`reminder`, how many), and the second ends the turn. Doing
 * anything else in between takes the reminder away.
 */
export function useEndTurn(turn: Turn, state: GameState, ctx: RulesContext, selected: string | null) {
  const { active, activeUnit, canAct, canAttack } = turn;
  const [reminder, setReminder] = useState(0);
  useEffect(() => setReminder(0), [state, selected]);
  const canMove = (id: string): boolean => {
    try {
      return [...moveOptions(state, id, ctx).values()].some((o) => !o.spin);
    } catch {
      return false;
    }
  };
  const endTurn = () => {
    if (!active) return;
    const idle = (activeUnit?.figures ?? []).filter(
      (f) => canAct(f.id) && !active.moved.includes(f.id) && !active.attacked.includes(f.id) && !active.slipped?.includes(f.id) && (canMove(f.id) || canAttack(f.id)),
    ).length;
    if (reminder === 0 && idle > 0) return setReminder(idle);
    dispatch({ type: "endTurn", player: active.player });
  };
  return { reminder, endTurn };
}
