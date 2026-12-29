import { attackTargets, faceProblem, findFigure, gateTargets, moveOptions, specialActions, unitCard, type GameState, type RulesContext } from "@aoh/rules";
import { useEffect, type MutableRefObject } from "react";
import { opensShow } from "@aoh/content";
import { canControl, dispatch, isCpu, type Session } from "../../session";

interface TurnInputs {
  readonly session: Session;
  readonly state: GameState;
  readonly ctx: RulesContext;
  readonly busy: boolean;
  readonly selected: string | null;
  readonly setSelected: (id: string | null) => void;
  readonly eyeView: boolean;
  readonly setEyeView: (on: boolean) => void;
  /** A resurrection is being placed: R turns the figure being placed instead. */
  readonly resurrecting: boolean;
}

interface SelectionInputs {
  readonly session: Session;
  readonly state: GameState;
  readonly selected: string | null;
  readonly setSelected: (id: string | null) => void;
  readonly setEyeView: (on: boolean) => void;
  readonly followFigure: (id: string | null | undefined) => void;
  /** A squad's next figure to follow once the attack scene closes. */
  readonly pendingFollow: MutableRefObject<string | null>;
}

/**
 * Turns: who may act, which figures may still turn, move on and attack, undos, and keeping the
 * chosen figure right as a turn starts and as a squad's figures act in turn.
 */
export function useTurn({ session, state, ctx, busy, selected, setSelected, eyeView, setEyeView, resurrecting }: TurnInputs) {
  const active = state.phase === "turns" ? state.active : null;
  const activeUnit = active ? state.units.find((u) => u.id === active.unitId)! : null;
  const activeCard = activeUnit ? unitCard(activeUnit, ctx)! : null;
  const myTurn = canControl(session, active?.player);
  // A figure can act until it has attacked (moving first is optional); Smoke Step allows a move after.
  /** A figure of the acting unit that may be turned now (games with facing): before or after it moves, until it attacks. */
  const canTurn = (id: string) => !!state.config.facing && !!active && faceProblem(state, active.player, id, 0, ctx) === null;
  /**
   * The figure R turns: the chosen one if it may turn, else the last of the unit's figures to move
   * that may still turn (a squad hands the choice on to its next figure after each move).
   */
  const turning = (): string | null => {
    // While a resurrected unit is being placed, R turns the figure being placed instead.
    if (!active || !myTurn || resurrecting) return null;
    if (selected && canTurn(selected)) return selected;
    return [...(active.turnable ?? [])].reverse().find((id) => canTurn(id) && findFigure(state, id)?.figure.position) ?? null;
  };
  const turner = turning();
  /** Normal attacks a figure may still make after its first this turn (Blood Surge, Second Arrow, Twin Cannons). */
  const extraAttacks = (id: string): number => active?.extraAttacks?.[id] ?? 0;
  const mayAct = (id: string) =>
    !!active &&
    !!activeUnit?.figures.some((f) => f.id === id && !f.destroyed && f.position) &&
    (!active.attacked.includes(id) || (active.bonusMoves[id] ?? 0) > 0 || extraAttacks(id) > 0);
  /** Can this device pick the figure to act with? */
  const canAct = (id: string) => myTurn && mayAct(id);
  /** A figure of the acting unit that has moved, not attacked, and has movement left for another piece. */
  const canMoveOn = (id: string): boolean => {
    if (!active || !active.moved.includes(id) || active.attacked.includes(id)) return false;
    try {
      return [...moveOptions(state, id, ctx).values()].some((o) => !o.spin);
    } catch {
      return false;
    }
  };
  /** A figure of the acting unit that has not attacked and has a target, now or once turned to face it. */
  const canAttack = (id: string): boolean => {
    if (!active || !activeCard) return false;
    if (active.attacked.includes(id)) {
      if (extraAttacks(id) === 0) return false;
      try {
        return attackTargets(state, id, ctx).length > 0;
      } catch {
        return false;
      }
    }
    // With facing, a figure that may still turn (a big one can always change ends) can face any target in range and sight.
    const sight = state.config.facing && (canTurn(id) || (state.config.bigMoves && activeCard.footprint !== "1")) ? { ...state, config: { ...state.config, facing: false } } : state;
    const modes = [undefined, ...specialActions(activeCard).map((sp) => sp.id)];
    try {
      return modes.some((mode) => attackTargets(sight, id, ctx, mode).length > 0) || gateTargets(sight, id, ctx).length > 0;
    } catch {
      return false;
    }
  };

  // Pick the first figure that can still act when a turn starts or a figure finishes.
  const turnKey = active ? `${state.round}:${active.token}:${active.player}` : "";
  // Undos (games with them): the acting player may take back their latest moves, a few times a game.
  const undosLeft = active && state.config.undos ? (state.undosLeft?.[active.player] ?? 0) : null;
  const canUndo = !!active && myTurn && !busy && !eyeView && (active.undoable ?? 0) > 0 && (undosLeft ?? 0) > 0;
  const undoMove = () => {
    if (active && canUndo) dispatch({ type: "undoMove", player: active.player });
  };
  // A move taken back leaves its figure chosen, to move again.
  useEffect(() => {
    if (!myTurn) return;
    for (const e of session.lastEvents) if (e.type === "moveUndone") setSelected(e.figureId);
  }, [session.lastEvents]);
  // Eye view belongs to one figure's turn; a new turn (or the end of the round) starts outside it.
  useEffect(() => setEyeView(false), [turnKey]);
  return { active, activeUnit, activeCard, myTurn, canTurn, turning, turner, extraAttacks, mayAct, canAct, canMoveOn, canAttack, turnKey, undosLeft, canUndo, undoMove };
}

export type Turn = ReturnType<typeof useTurn>;

/**
 * The chosen figure as turns go: a new turn brings the camera to the unit that acts and shows
 * its card; a squad's selection moves on to its next figure after each one acts. Called after
 * `useResurrection`, in the order the screen has always run these.
 */
export function useTurnSelection(
  turn: Turn,
  { session, state, selected, setSelected, setEyeView, followFigure, pendingFollow }: SelectionInputs,
) {
  const { active, activeUnit, myTurn, turnKey, canAct, mayAct, canMoveOn, canAttack } = turn;
  // A new turn brings the camera to the unit that acts, on every player's turn. A folded unit card stays folded.
  useEffect(() => {
    if (!active || !activeUnit) return;
    const living = activeUnit.figures.filter((f) => !f.destroyed && f.position);
    const first = (living.find((f) => canAct(f.id)) ?? living[0])?.id;
    // The turn starts with this figure chosen, so the arrow and the camera agree.
    if (first && canAct(first)) setSelected(first);
    pendingFollow.current = null;
    // A CPU's figures are followed as it points them out (`useCpu`), not before it has chosen one.
    if (!isCpu(state, active.player)) followFigure(first);
  }, [turnKey]);
  useEffect(() => {
    if (!active || !activeUnit) {
      setSelected(null);
      setEyeView(false);
      return;
    }
    if (selected && canAct(selected)) return;
    setSelected(activeUnit.figures.find((f) => canAct(f.id))?.id ?? null);
  }, [turnKey, state]);
  // Squads: after a figure moves or attacks, move the selection on to the next figure that can act.
  useEffect(() => {
    if (!active || !activeUnit || !myTurn || activeUnit.figures.length < 2) return;
    const ids = new Set(activeUnit.figures.map((f) => f.id));
    let actor: { id: string; attacked: boolean } | null = null;
    for (const e of session.lastEvents) {
      if (e.type === "figureMoved" && ids.has(e.figureId)) actor = { id: e.figureId, attacked: false };
      if (e.type === "attackRolled" && e.source === "attack" && e.attackerId && ids.has(e.attackerId)) {
        actor = { id: e.attackerId, attacked: true };
      }
      if (e.type === "abilityRoll" && ids.has(e.figureId) && e.figureId !== e.targetId) actor = { id: e.figureId, attacked: true };
    }
    if (!actor) return;
    // A figure that may still move after attacking (Smoke Step) keeps the selection for that move.
    if (actor.attacked && (active.bonusMoves[actor.id] ?? 0) > 0 && mayAct(actor.id)) return setSelected(actor.id);
    // A move may be made in pieces: a figure with movement left keeps the selection for the next piece,
    // and so does one with something to attack (turning first if it must), or a big one that only turned round.
    if (!actor.attacked && mayAct(actor.id) && (!active.moved.includes(actor.id) || canMoveOn(actor.id) || canAttack(actor.id))) return setSelected(actor.id);
    const living = activeUnit.figures.filter((f) => !f.destroyed && f.position).map((f) => f.id);
    const start = living.indexOf(actor.id);
    const after = [...living.slice(start + 1), ...living.slice(0, Math.max(start, 0))];
    const fresh = after.find((id) => canAct(id) && !active.moved.includes(id) && !active.attacked.includes(id));
    const next = fresh ?? after.find((id) => canAct(id)) ?? (canAct(actor.id) ? actor.id : null);
    if (next) setSelected(next);
    // The camera follows the selection to the squad's next figure; after the attack scene, if one plays.
    if (next && next !== actor.id) {
      if (opensShow(session.lastEvents)) pendingFollow.current = next;
      else followFigure(next);
    }
  }, [session.lastEvents]);
}
