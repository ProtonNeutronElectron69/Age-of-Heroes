import { LEVEL_HEIGHT, findFigure, hexKey, hexToWorld, type Command, type GameEvent, type GameState, type MoveOption, type RulesContext, type Step } from "@aoh/rules";
import { useCallback, useEffect, useMemo, useRef } from "react";
import type { FigureCarry, FigureMotions } from "../../scene/Figures";
import { landingBurst } from "../../scene/particles";
import { dispatch, type Session } from "../../session";
import { playSound } from "../../sfx";
import { landingSound } from "../../soundEffects";
import type { FightEffects } from "./useFightEffects";

/** The figure the pointer is dragging to a new hex; `dropped` once it has been let go there. */
export interface Drag {
  readonly id: string;
  readonly dropped: Step | null;
}

interface MovingInputs {
  readonly session: Session;
  /** The board still stands as it did before the last command, while a special action's show plays (Carry Off): the hops wait for its end. */
  readonly waiting: boolean;
  readonly state: GameState;
  readonly ctx: RulesContext;
  readonly effects: FightEffects;
  readonly drag: Drag | null;
  readonly setDrag: (d: Drag | null) => void;
  /** Whether a figure may be picked up and dragged now. */
  readonly mayDrag: (id: string) => boolean;
  readonly setSelected: (id: string) => void;
  readonly selected: string | null;
  /** A turn is being played (a move can only be made then). */
  readonly acting: boolean;
  readonly busy: boolean;
  readonly hoverOption: MoveOption | undefined;
  /** Whether the move may be made now; a risky one is asked about first (`useMoveWarnings`). */
  readonly mayMove: (figureId: string, option: MoveOption) => boolean;
  /** The move command for a figure's move option. */
  readonly moveCommand: (figureId: string, option: MoveOption) => Extract<Command, { type: "move" }>;
}

/** Moving figures: hops along their paths, landings (sound, and dust or splashes at High), and dragging a figure to its hex. */
export function useMoving({ session, waiting, state, ctx, effects, drag, setDrag, mayDrag, setSelected, selected, acting, busy, hoverOption, mayMove, moveCommand }: MovingInputs) {
  const { fx, bursts } = effects;
  /** A figure that was dragged to its hex is already there: it does not hop the path as well. */
  const carried = useRef<string | null>(null);
  const motions = useMemo<FigureMotions>(
    () => ({
      // A key of its own while the hops wait, so that the figures take them up once the show ends.
      key: session.events.length - (waiting ? 0.5 : 0),
      moves: waiting ? [] : session.lastEvents.flatMap((e) => (e.type === "figureMoved" && e.figureId !== carried.current ? [{ figureId: e.figureId, from: e.from, path: e.path }] : [])),
    }),
    [session.lastEvents, waiting],
  );
  /** Falls that rolled dice in the last command: each figure and the spot it dropped onto (a hard landing). */
  const hardLandings = useRef(new Set<string>());
  hardLandings.current = useMemo(() => {
    const out = new Set<string>();
    for (const e of session.lastEvents) {
      if (e.type !== "attackRolled" || e.source !== "fall") continue;
      const move = session.lastEvents.find((m): m is Extract<GameEvent, { type: "figureMoved" }> => m.type === "figureMoved" && m.figureId === e.targetId);
      if (!move) continue;
      // The step with the biggest drop is where it fell.
      let prev = move.from;
      let drop = 0;
      let spot: Step | null = null;
      for (const step of move.path) {
        if (prev.elevation - step.elevation > drop) {
          drop = prev.elevation - step.elevation;
          spot = step;
        }
        prev = step;
      }
      if (spot) out.add(`${e.targetId}@${hexKey(spot.hex)}@${spot.elevation}`);
    }
    return out;
  }, [session.lastEvents]);
  /** A hop's sound depends on what the figure lands on: water splashes, swamp squelches, lava flares. */
  const land = useCallback(
    (id: string, step: Step) => {
      const terrain = ctx.board.surfaceAt(step.hex, step.elevation)?.terrain;
      playSound(landingSound(terrain));
      // At high quality it also kicks up dust, splashes or embers; a hard landing from a fall, a big cloud and bits of rock.
      if (!fx) return;
      const { x, z } = hexToWorld(step.hex);
      const { kind, colors } = landingBurst(terrain);
      const at = { x, y: step.elevation * LEVEL_HEIGHT, z };
      const hard = hardLandings.current.has(`${id}@${hexKey(step.hex)}@${step.elevation}`);
      bursts.spawn(kind, hard ? { ...at, y: at.y + 0.06 } : at, { ...(colors ? { colors } : {}), ...(hard ? { scale: 2.6 } : {}) });
      if (hard) bursts.spawn("rocks", { ...at, y: at.y + 0.06 });
    },
    [ctx, fx, bursts],
  );
  // A figure dragged to its hex makes its landing sound when the move is made, as it does not hop.
  useEffect(() => {
    for (const e of session.lastEvents) {
      if (e.type === "figureMoved" && e.figureId === carried.current && e.path.length > 0) land(e.figureId, e.path[e.path.length - 1]!);
    }
  }, [session.lastEvents]);
  useEffect(() => {
    carried.current = null;
  }, [session.lastEvents, session.error]);
  // A dropped figure waits on its new hex until the move is made (online, until the server answers).
  useEffect(() => {
    if (drag?.dropped && !session.pending) setDrag(null);
  }, [drag, session.state, session.pending, session.error]);
  const onDragStart = (id: string) => {
    if (!mayDrag(id)) return;
    setSelected(id);
    setDrag({ id, dropped: null });
  };
  const onDragEnd = () => {
    if (!drag || drag.dropped) return;
    // The move options are the selected figure's, which a drag makes the dragged one.
    // A risky move is asked about first: the figure goes back to where it was until its hex is clicked.
    if (acting && hoverOption && selected === drag.id && !busy && mayMove(drag.id, hoverOption)) {
      carried.current = drag.id;
      setDrag({ id: drag.id, dropped: hoverOption.to });
      // A tutorial lesson may refuse the move: the figure goes back to where it was.
      if (!dispatch(moveCommand(drag.id, hoverOption))) carried.current = null;
    } else {
      setDrag(null);
    }
  };
  const dragFrom = drag ? findFigure(state, drag.id)?.figure.position : null;
  const carry: FigureCarry | null =
    drag && dragFrom ? { id: drag.id, from: dragFrom, to: drag.dropped ?? (selected === drag.id ? hoverOption?.to : null) ?? null, held: !drag.dropped } : null;
  return { motions, land, onDragStart, onDragEnd, carry };
}
