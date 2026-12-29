import {
  DIRECTIONS,
  areaAttackOf,
  attackProblem,
  attackTargets,
  blastSpots,
  breathLine,
  centreOf,
  endFacing,
  figureSpots,
  findFigure,
  gateTargets,
  hurlSpots,
  moveOptions,
  placementKey,
  riskyMoves,
  sameStep,
  specialActions,
  turnsInPlace,
  type GameState,
  type MoveOption,
  type RulesContext,
  type Step,
  unitCard,
} from "@aoh/rules";
import { useMemo } from "react";
import type { Turn } from "./useTurn";

interface MoveInputs {
  readonly state: GameState;
  readonly ctx: RulesContext;
  readonly turn: Turn;
  readonly selected: string | null;
  /** A resurrection is being placed: the chosen figure has no moves or targets meanwhile. */
  readonly resurrecting: boolean;
  /** Which action an attack uses: null for a normal attack, or a special action's id. */
  readonly attackMode: string | null;
  /** Hurl: the enemy picked up, while the player picks where to throw it. */
  readonly throwing: string | null;
  /** Carry Off: the flight is chosen, and the player picks where to set the enemy down. */
  readonly dropping: boolean;
  /** A blast at a figure covering several hexes waits here while the player picks the hex to aim at. */
  readonly aiming: string | null;
  /** The way a big figure should face at the end of its move, picked with R (its rotation), or null for the natural one. */
  readonly endRotation: number | null;
  readonly hoverStep: Step | null;
  /** The pointer is on the chosen figure itself: R turns a big one where it stands. */
  readonly pointingAtIt: boolean;
}

/**
 * What the chosen figure may do: its moves (and the one the pointer is over), its targets, the
 * castle gates in its reach, and for powers the hexes to throw onto, breathe through or blast.
 */
export function useMoves({ state, ctx, turn, selected, resurrecting, attackMode, throwing, dropping, aiming, endRotation, hoverStep, pointingAtIt }: MoveInputs) {
  const { active, activeCard } = turn;
  // Call to Arms is not used instead of attacking: it has a control of its own.
  const allSpecials = activeCard ? specialActions(activeCard) : [];
  const specials = allSpecials.filter((s) => s.kind !== "orders");
  const orders = allSpecials.find((s) => s.kind === "orders");
  const modeKind = specials.find((s) => s.id === attackMode)?.kind ?? null;
  const blast = activeCard && attackMode ? areaAttackOf(activeCard, attackMode) : undefined;

  const options = useMemo<Map<string, MoveOption>>(() => {
    if (!active || !selected || resurrecting) return new Map();
    // Aiming Fire Breath, a throw or a drop: the red and orange hexes are for that, not for moving.
    if (modeKind === "breath" || throwing || dropping) return new Map();
    const bonus = active.attacked.includes(selected) && (active.bonusMoves[selected] ?? 0) > 0;
    // A figure that has moved may move on with what it has left, until it attacks.
    if (!bonus && active.attacked.includes(selected)) return new Map();
    try {
      return moveOptions(state, selected, ctx);
    } catch {
      return new Map();
    }
  }, [state, ctx, active, selected, resurrecting, modeKind, throwing, dropping]);
  /** The moves that risk something: they are marked, and ask for a second click (`useMoveWarnings`). */
  const risky = useMemo(() => (selected && options.size > 0 ? riskyMoves(state, selected, options.values(), ctx) : new Set<MoveOption>()), [state, ctx, selected, options]);
  const targets = useMemo(() => {
    if (!active || !selected || resurrecting) return new Set<string>();
    // After its first attack, a figure with an extra attack may make another normal one.
    if (active.attacked.includes(selected) && (attackMode || (active.extraAttacks?.[selected] ?? 0) === 0)) return new Set<string>();
    // Powers aimed at a place or a squad have no figure to click.
    if (modeKind === "stomp" || modeKind === "breath" || modeKind === "raise") return new Set<string>();
    return new Set(attackTargets(state, selected, ctx, attackMode ?? undefined));
  }, [state, ctx, active, selected, attackMode, modeKind, resurrecting]);
  /** Castle gates the chosen figure may attack with a normal attack. */
  const gatesInReach = useMemo(() => {
    if (!active || !selected || resurrecting || attackMode) return [];
    if (active.attacked.includes(selected) && (active.extraAttacks?.[selected] ?? 0) === 0) return [];
    return gateTargets(state, selected, ctx);
  }, [state, ctx, active, selected, attackMode, resurrecting]);
  /** Hurl: where the picked-up enemy may be thrown. */
  const throwSpots = useMemo<Step[]>(() => (throwing && selected ? hurlSpots(state, selected, throwing, ctx) : []), [throwing, selected, state, ctx]);
  /** Fire Breath: the hexes next to the figure it may breathe through, each with the row it would burn. */
  const breaths = useMemo(() => {
    if (modeKind !== "breath" || !selected || !active || active.attacked.includes(selected)) return [];
    const here = findFigure(state, selected)?.figure.position;
    if (!here) return [];
    return DIRECTIONS.flatMap((d) => {
      const first = { q: here.hex.q + d.q, r: here.hex.r + d.r };
      const line = breathLine(state, selected, first, ctx);
      const top = Math.max(...ctx.board.surfaces(first).map((s) => s.elevation));
      return line && Number.isFinite(top) ? [{ first: { hex: first, elevation: top }, line }] : [];
    });
  }, [modeKind, selected, active, state, ctx]);
  const moveBig = activeCard ? activeCard.footprint !== "1" : false;
  /** The hexes of the aimed-at figure a blast may land on. */
  const aimSpots = useMemo<Step[]>(() => {
    if (!aiming || !selected || !attackMode) return [];
    const unit = state.units.find((u) => u.figures.some((f) => f.id === aiming));
    const f = unit?.figures.find((x) => x.id === aiming);
    if (!unit || !f) return [];
    const card = unitCard(unit, ctx)!;
    return figureSpots(f, card.footprint, card.height, ctx).filter(
      (s) => attackProblem(state, selected, aiming, ctx, attackMode, s.hex) === null,
    );
  }, [aiming, selected, attackMode, state, ctx]);
  /** Empty hexes a blast that may be aimed at a hex can land on. */
  const blastHexes = useMemo<Step[]>(() => {
    if (!blast?.hexTarget || !active || !selected || !attackMode || active.attacked.includes(selected)) return [];
    return blastSpots(state, selected, ctx, attackMode);
  }, [blast, active, selected, attackMode, state, ctx]);

  /** Where the chosen figure stands now, and the hexes it covers. */
  const moverAt = selected ? (findFigure(state, selected)?.figure.position ?? null) : null;
  const moverSpots = useMemo(() => {
    const found = selected ? findFigure(state, selected) : undefined;
    if (!found || !moverAt) return [];
    const card = unitCard(found.unit, ctx)!;
    return figureSpots(found.figure, card.footprint, card.height, ctx);
  }, [state, ctx, selected]);
  /** The way the chosen figure would face after a move. */
  const facingAfter = (o: MoveOption): number => (moverAt && activeCard ? endFacing(activeCard.footprint, moverAt.hex, o.path) : null) ?? 0;
  /** Every way a big figure may end a move with its front on this hex, in turning order (R steps through them). */
  const optionsAt = (step: Step | null): MoveOption[] =>
    step && moveBig ? [...options.values()].filter((o) => sameStep(o.to, step)).sort((a, b) => facingAfter(a) - facingAfter(b)) : [];
  /**
   * The move option for a hex. A big figure may end its move facing several ways: the one picked
   * with R if it can, else the safest, then the one facing most nearly the way it travels (from
   * where it stands to where it ends), then the one nearest its present facing, then the cheapest.
   */
  const optionAt = (step: Step | null): MoveOption | undefined => {
    if (!step) return undefined;
    if (!moveBig) return options.get(placementKey(step));
    const here = optionsAt(step);
    const picked = endRotation === null ? undefined : here.find((o) => (o.to.rotation ?? 0) === endRotation);
    if (picked || here.length === 0) return picked;
    const from = moverSpots.length > 0 ? centreOf(moverSpots.map((s) => s.hex)) : null;
    const now = selected ? (findFigure(state, selected)?.figure.facing ?? null) : null;
    const apart = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);
    const score = (o: MoveOption) => {
      const to = centreOf(o.spots.map((s) => s.hex));
      const travel = from && Math.hypot(to.x - from.x, to.z - from.z) > 1e-6 ? (Math.atan2(to.x - from.x, to.z - from.z) * 180) / Math.PI : null;
      return [risky.has(o) ? 1 : 0, o.hazards, travel === null ? 0 : apart(facingAfter(o), travel), now === null ? 0 : apart(facingAfter(o), now), o.cost];
    };
    const ranked = here.map((o) => ({ o, key: score(o) }));
    ranked.sort((a, b) => {
      const i = a.key.findIndex((v, j) => v !== b.key[j]);
      return i < 0 ? 0 : a.key[i]! - b.key[i]!;
    });
    return ranked[0]!.o;
  };
  /** The ways the chosen big figure may turn without taking a step, by rotation (R with the pointer on the figure steps through them). */
  const turns = useMemo(
    () => (moveBig && activeCard && moverAt ? turnsInPlace(options.values(), activeCard.footprint, moverAt) : new Map<number, MoveOption>()),
    [options, moveBig, activeCard, moverAt],
  );
  const turnOption = pointingAtIt && !hoverStep && endRotation !== null ? turns.get(endRotation) : undefined;
  /** The move a click would make now: to the hex under the pointer, or a turn in place picked with R on the figure itself. */
  const hoverOption = optionAt(hoverStep) ?? turnOption;
  return { specials, orders, modeKind, blast, options, risky, targets, gatesInReach, throwSpots, breaths, moveBig, aimSpots, blastHexes, moverAt, facingAfter, optionsAt, optionAt, turns, turnOption, hoverOption };
}

export type Moves = ReturnType<typeof useMoves>;
