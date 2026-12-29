import { findFigure, gateById, unitCard, type GameEvent, type GameState, type RulesContext } from "@aoh/rules";
import { useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import { attackRollsIn, fallenSpots, woundMarksIn } from "../../fight";
import { anchorOf, type FigureAnchor, type WoundNumber } from "../../scene/FightFx";
import type { FigureReactions, FigureShake } from "../../scene/Figures";
import { TOPPLE_DOWN } from "../../scene/reactions";
import type { Session } from "../../session";
import { playSound } from "../../sfx";
import type { Batch, Ghost } from "./types";
import type { FightEffects } from "./useFightEffects";

/** A figure taken by mind control: purple motes rise round it. */
const MIND_COLORS = ["#ffffff", "#e2d2ff", "#b48cff", "#8a5cf0"] as const;

/** A direction across the board for a figure with nobody to fall away from (a fall into lava): any, but always the same. */
function anyWay(id: string): { x: number; z: number } {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const angle = (h % 360) * (Math.PI / 180);
  return { x: Math.sin(angle), z: Math.cos(angle) };
}

const ghostKey = (g: { stamp: number; id: string }) => `${g.stamp}:${g.id}`;

/**
 * Wounds: numbers float up, then destroyed figures shake (or topple) and leave the board. A
 * figure destroyed a moment ago stays drawn where it fell (a ghost) until it has gone.
 * `anchors` gives where a figure stands on the board, from the figures the screen draws.
 */
export function useWounds(
  session: Session,
  state: GameState,
  ctx: RulesContext,
  { fx, bursts, react }: FightEffects,
  anchors: MutableRefObject<(id: string) => FigureAnchor | null>,
  followFigure: (id: string | null | undefined) => void,
) {
  /** The figure that attacked this one in a command, if any. */
  const attackerOf = (events: readonly GameEvent[], figureId: string) => attackRollsIn(events).find((r) => r.targetId === figureId)?.attackerId ?? null;
  /** Away from the figure's attacker, across the board. */
  const awayFrom = (events: readonly GameEvent[], figureId: string, at: FigureAnchor) => {
    const by = attackerOf(events, figureId);
    const from = by && by !== figureId ? anchors.current(by) : null;
    return from && Math.hypot(at.x - from.x, at.z - from.z) > 1e-3 ? { x: at.x - from.x, z: at.z - from.z } : null;
  };

  // The state before the last command, to find where destroyed figures fell.
  const seen = useRef({ events: session.lastEvents, state, before: state });
  if (seen.current.events !== session.lastEvents) seen.current = { events: session.lastEvents, state, before: seen.current.state };
  else seen.current.state = state;
  const fallen = useMemo(() => fallenSpots(seen.current.before, session.lastEvents, ctx), [session.lastEvents]);
  const [ghostList, setGhostList] = useState<readonly Ghost[]>([]);
  const [retired, setRetired] = useState<ReadonlySet<string>>(() => new Set());
  useEffect(() => {
    if (fallen.size === 0) return;
    const stamp = session.events.length;
    setGhostList((g) => [...g, ...[...fallen].map(([id, spots]) => ({ stamp, id, spots }))]);
  }, [fallen]);
  // The figures that fell to the last command are drawn from the first frame, before the effect above records them.
  const ghosts = [...ghostList, ...[...fallen].map(([id, spots]) => ({ stamp: session.events.length, id, spots }))].filter(
    (g, i, all) => !retired.has(ghostKey(g)) && all.findIndex((x) => ghostKey(x) === ghostKey(g)) === i,
  );
  const [batches, setBatches] = useState<readonly Batch[]>([]);
  const [shake, setShake] = useState<FigureShake | null>(null);
  /** A squad's next figure to follow once the attack's wounds have floated up (and any destroyed figure has gone). */
  const followAfter = useRef<{ stamp: number; id: string } | null>(null);
  /** Float a command's wounds (once its show, if any, is over). */
  const release = (stamp: number, events: readonly GameEvent[]) => {
    const marks = woundMarksIn(events);
    if (marks.some((m) => (m.wounds ?? 0) > 0)) playSound("wounds");
    if (events.some((e) => e.type === "figureHealed" || e.type === "figureRevived")) playSound("healed");
    if (marks.length > 0) setBatches((list) => [...list.filter((b) => b.stamp !== stamp), { stamp, marks, events }]);
    // A figure healed, or back from the dead, glows as green motes rise round it. A figure poisoned
    // (or bitten by its poison) gives off a small green cloud; one taken by mind control, purple motes.
    if (!fx) return;
    for (const e of events) {
      const poisoned = e.type === "abilityUsed" && (e.ability === "caustic-spores" || e.ability === "festering-touch") ? e.targetId : e.type === "abilityRoll" && e.ability === "caustic-spores" ? e.figureId : null;
      const id = e.type === "figureHealed" || e.type === "figureRevived" || e.type === "figureControlled" ? e.figureId : poisoned;
      // A figure called back by Bonecall is drawn only once the show has ended, a moment after this.
      const back = e.type === "figureRevived" ? findFigure(state, e.figureId) : undefined;
      const a = (id && anchors.current(id)) || (e.type === "figureRevived" && back ? anchorOf({ spots: [e.at], height: unitCard(back.unit, ctx)!.height }) : null);
      if (!a) continue;
      if (poisoned) bursts.spawn("poison", { x: a.x, y: a.base + (a.top - a.base) * 0.4, z: a.z }, { scale: a.radius / 0.62 });
      else if (e.type === "figureControlled") bursts.spawn("heal", { x: a.x, y: a.base, z: a.z }, { scale: a.radius / 0.62, colors: MIND_COLORS });
      else bursts.spawn("heal", { x: a.x, y: a.base, z: a.z }, { scale: a.radius / 0.62 });
    }
  };
  /** As the wound numbers rise: sparks fly from each wound (a glint off a blocked blow) and the wounded reel back. */
  const batchStarted = (b: Batch) => {
    if (!fx) return;
    const recoils: FigureReactions["list"][number][] = [];
    for (const m of b.marks) {
      const a = m.wounds === null ? null : anchors.current(m.figureId);
      if (!a) continue;
      const dir = awayFrom(b.events, m.figureId, a);
      const at = { x: a.x, y: a.base + (a.top - a.base) * 0.55, z: a.z };
      // A castle gate: splinters fly where it is struck, and a broken door bursts into planks and dust.
      if (gateById(ctx, m.figureId)) {
        const broken = b.events.some((e) => e.type === "gateBroken" && e.gateId === m.figureId);
        if ((m.wounds ?? 0) > 0 || broken) bursts.spawn("splinters", at, dir ? { toward: { x: -dir.x, z: -dir.z } } : {});
        else bursts.spawn("glint", at);
        if (broken) {
          bursts.spawn("planks", { x: a.x, y: a.base + 0.1, z: a.z }, { scale: a.radius / 0.62 });
          bursts.spawn("dust", { x: a.x, y: a.base + 0.1, z: a.z }, { scale: 2.2 });
        }
        continue;
      }
      if ((m.wounds ?? 0) > 0) {
        bursts.spawn("sparks", at, { scale: Math.min(2, 0.75 + m.wounds! * 0.25), ...(dir ? { toward: dir } : {}) });
        if (dir) recoils.push({ id: m.figureId, kind: "recoil", dir });
      } else bursts.spawn("glint", at, dir ? { toward: { x: -dir.x, z: -dir.z } } : {});
    }
    react(recoils);
  };
  const destroyedIn = (b: Batch) => b.marks.filter((m) => m.destroyed).map((m) => m.figureId);
  const batchFloated = (b: Batch) => {
    const ids = destroyedIn(b);
    if (ids.length === 0) return;
    playSound("destroyed");
    if (!fx) return setShake((x) => ({ key: (x?.key ?? 0) + 1, ids }));
    // At high quality a destroyed figure topples away from its attacker instead of shaking, then
    // sinks into the ground where it lies, raising a little dust as it goes.
    const falls = ids.map((id) => {
      const a = anchors.current(id);
      const dir = (a && awayFrom(b.events, id, a)) || anyWay(id);
      if (a) {
        const length = Math.hypot(dir.x, dir.z) || 1;
        const lie = (a.top - a.base) * 0.45;
        const at = { x: a.x + (dir.x / length) * lie, y: a.base + 0.08, z: a.z + (dir.z / length) * lie };
        window.setTimeout(() => bursts.spawn("dust", at, { scale: 1.4 * (a.radius / 0.62) }), TOPPLE_DOWN * 1000);
      }
      return { id, kind: "topple" as const, dir };
    });
    react(falls);
  };
  const batchDone = (b: Batch) => {
    setBatches((list) => list.filter((x) => x.stamp !== b.stamp));
    if (followAfter.current?.stamp === b.stamp) followFigure(followAfter.current.id);
    followAfter.current = null;
    const gone = destroyedIn(b).map((id) => ghostKey({ stamp: b.stamp, id }));
    if (gone.length === 0) return;
    setRetired((r) => new Set([...r, ...gone]));
    setGhostList((list) => list.filter((g) => !gone.includes(ghostKey(g))));
  };
  /** The numbers a batch floats up, each over its figure. */
  const numbersOf = (b: Batch): WoundNumber[] =>
    b.marks.flatMap((m) => {
      const a = m.wounds === null ? null : anchors.current(m.figureId);
      return a && m.wounds !== null ? [{ figureId: m.figureId, wounds: m.wounds, at: { x: a.x, y: a.top, z: a.z } }] : [];
    });
  return { seen, fallen, ghosts, batches, shake, followAfter, release, batchStarted, batchFloated, batchDone, destroyedIn, numbersOf };
}

export type Wounds = ReturnType<typeof useWounds>;
