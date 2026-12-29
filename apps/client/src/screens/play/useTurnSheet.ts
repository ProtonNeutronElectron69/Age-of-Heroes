import { combatant, figureShareInSight, findFigure, hasHitZones, sightShareNeeded, type GameState, type RulesContext } from "@aoh/rules";
import { useMemo } from "react";
import type { Names } from "../../describe";
import type { Pill } from "../../ui/Ledger";
import type { Moves } from "./useMoves";
import type { Turn } from "./useTurn";

interface SheetInputs {
  readonly state: GameState;
  readonly ctx: RulesContext;
  readonly names: Names;
  readonly turn: Turn;
  readonly moves: Moves;
  readonly selected: string | null;
  readonly eyeView: boolean;
  readonly aiming: string | null;
  readonly throwing: string | null;
  /** Carry Off: the enemy to take along on the next flight, if any, and whether that flight is chosen and waits for a drop hex. */
  readonly prey: string | null;
  readonly dropping: boolean;
  readonly hoveredFigure: string | null;
  /** A risky move waits for a second click on its hex (`useMoveWarnings`). */
  readonly asking: boolean;
  /** How many enemies a figure of the acting unit is engaged with. */
  readonly engagedCount: (figureId: string) => number;
}

/** The turn sheet: each figure's state, the chosen figure's pills and one line of help. */
export function useTurnSheet({ state, ctx, names, turn, moves, selected, eyeView, aiming, throwing, prey, dropping, hoveredFigure, asking, engagedCount }: SheetInputs) {
  const { active, activeUnit, myTurn, extraAttacks, canMoveOn, canAct, turner } = turn;
  const { options, targets, modeKind, blastHexes, breaths, blast, moveBig, hoverOption, turns, turnOption } = moves;
  /** Moves that take the chosen figure somewhere: turning a big one round where it stands is no move. */
  const walks = [...options.values()].some((o) => !o.spin);
  const figureState = (id: string): string => {
    if (!active) return "";
    if (active.attacked.includes(id)) return extraAttacks(id) > 0 ? "may attack again" : (active.bonusMoves[id] ?? 0) > 0 ? "may still move" : "done";
    if (active.moved.includes(id)) return canMoveOn(id) ? "moved, can move on" : "moved";
    return "";
  };
  const figurePills = (id: string): Pill[] => {
    if (!active) return [];
    const pills: Pill[] = [];
    const attacked = active.attacked.includes(id);
    if (walks) pills.push({ text: active.moved.includes(id) ? "Can move on" : "Can move", tone: "good" });
    else if (attacked && extraAttacks(id) > 0) pills.push({ text: "May attack again", tone: "good" });
    else if (attacked) pills.push({ text: "Has attacked" });
    else if (active.moved.includes(id)) pills.push({ text: "Has moved" });
    if (!attacked) {
      const n = targets.size;
      if (modeKind === "swap") pills.push(n > 0 ? { text: `${n} to swap with`, tone: "good" } : { text: "No friend in range" });
      else if (n > 0) pills.push({ text: n === 1 ? "1 target" : `${n} targets`, tone: "good" });
      else if (blastHexes.length === 0) pills.push({ text: "No target in range" });
    }
    if (attacked && extraAttacks(id) > 0 && targets.size > 0) pills.push({ text: targets.size === 1 ? "1 target" : `${targets.size} targets`, tone: "good" });
    if (engagedCount(id) > 0) pills.push({ text: "Engaged", tone: "warn" });
    if (state.pinned?.includes(id)) pills.push({ text: "Pinned", tone: "warn" });
    const poison = state.poisoned?.find((p) => p.figureId === id);
    if (poison) pills.push({ text: `Poisoned (${poison.turnsLeft} turn${poison.turnsLeft === 1 ? "" : "s"})`, tone: "warn" });
    return pills;
  };
  /** Hit zones: how much of the hovered enemy's body the chosen figure sees, or null. */
  const shareSeen = useMemo(() => {
    if (!hasHitZones(state) || !selected || !hoveredFigure || hoveredFigure === selected) return null;
    const a = findFigure(state, selected);
    const t = findFigure(state, hoveredFigure);
    if (!a?.figure.position || !t?.figure.position || a.unit.owner === t.unit.owner) return null;
    return figureShareInSight(state, ctx, combatant(a.unit, a.figure, ctx), combatant(t.unit, t.figure, ctx));
  }, [state, ctx, selected, hoveredFigure]);

  /** What to do now, in a sentence, then what the hovered move costs and what R does. */
  const turnHint = (): string => {
    if (!active) return "";
    if (!myTurn) return `Waiting for ${names.player(active.player)} to play this turn.`;
    if (eyeView) return "Drag or use the arrow keys to look around. Click an enemy to face it, or right-click a red-ringed one to attack. Exit eye view to end the turn.";
    if (!selected) return "This unit has finished: end the turn.";
    if (aiming) return "Right-click a red hex to aim the blast; figures next to it are hit too. Esc picks another target.";
    if (throwing) return `Right-click an orange hex to throw ${names.figure(throwing)} there. Esc picks another enemy.`;
    if (prey && dropping) return `Click an orange hex to set ${names.figure(prey)} down there. Esc picks another landing.`;
    if (prey) return `Click where to land, then pick a hex beside it to set ${names.figure(prey)} down.`;
    if (modeKind === "throw") return targets.size > 0 ? "Right-click an enemy beside the figure to pick it up." : "No Small or Medium enemy beside it to throw.";
    if (modeKind === "breath") return breaths.length > 0 ? "Right-click a red hex beside the figure to breathe fire that way; hover one to see the row it burns." : "There is no way in front of it to breathe fire.";
    if (modeKind === "stomp") return "Press the button below to stamp: every figure beside it, friend or foe, may be wounded.";
    if (modeKind === "raise") return "Choose a squad below to call back one of its fallen.";
    if (modeKind === "sweep") return targets.size > 0 ? "Right-click any enemy beside the figure: it strikes every one of them." : "No enemy beside it.";
    if (asking) return `Click the ${turnOption ? "figure" : "hex"} again to make this move, or pick another. Esc cancels.`;
    const canMove = walks;
    const hits = targets.size > 0;
    let first: string;
    if (modeKind === "swap") first = hits ? "Right-click a ringed friend to swap places with it." : "No friend in range to swap with.";
    else if (blastHexes.length > 0) first = hits ? "Right-click a red ring or a red hex to aim the blast." : "Right-click a red hex to aim the blast.";
    else if (turnOption) first = "Click the figure to turn it this way.";
    else if (canMove && hits) first = "Click a hex in the green outline to move, or right-click a red ring to attack.";
    else if (canMove) first = "Click a hex in the green outline to move there, or drag the figure.";
    else if (hits) first = blast ? "Right-click a red ring to attack; on a big figure, then pick the hex to aim at." : "Right-click a red ring to attack.";
    else if (turns.size > 0) first = "It can only turn where it stands.";
    else if (activeUnit?.figures.some((f) => f.id !== selected && canAct(f.id))) first = "This figure is done: pick another, or end the turn.";
    else first = "Nothing left to do: end the turn.";
    const more: string[] = [];
    if (hoverOption) more.push(hoverOption.ability === "pounce" ? "A leap, in place of its move." : hoverOption.cost === 0 ? "Turning is free." : `Costs ${hoverOption.cost} Move.`);
    if (shareSeen !== null && hoveredFigure) {
      const need = sightShareNeeded(ctx);
      const pct = Math.round(shareSeen * 100);
      more.push(`${pct}% of ${names.figure(hoveredFigure)} in sight${shareSeen < need - 1e-9 ? `; it needs ${Math.round(need * 100)}%` : ""}.`);
    }
    if (moveBig && (canMove || turns.size > 0)) more.push(hoverOption || turns.size === 0 ? "R picks the way it faces." : "Point at it and press R to turn it on the spot.");
    else if (turner) more.push(`R turns ${names.figure(turner)}.`);
    return [first, ...more].join(" ");
  };
  return { figureState, figurePills, turnHint };
}
