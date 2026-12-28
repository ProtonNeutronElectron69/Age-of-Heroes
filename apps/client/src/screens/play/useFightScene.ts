import { findFigure, unitCard, type RulesContext } from "@aoh/rules";
import { useMemo } from "react";
import type { Names } from "../../describe";
import { attackRollsIn, fightIn } from "../../fight";
import type { FigureAnchor } from "../../scene/FightFx";
import { fightEffect } from "../../scene/shots";
import { attackTitle } from "../../ui/RollShow";
import type { Beat } from "./types";
import type { BeatState } from "./useBeat";
import type { FightEffects } from "./useFightEffects";
import type { Wounds } from "./useWounds";

interface SceneInputs {
  readonly ctx: RulesContext;
  readonly names: Names;
  readonly me: string | null;
  readonly beat: Beat | null;
  readonly watching: BeatState["watching"];
  readonly seen: Wounds["seen"];
  readonly effects: FightEffects;
  /** Where a figure (or a castle gate's door) stands on the board. */
  readonly anchorFor: (id: string) => FigureAnchor | null;
}

/**
 * What the attack intro shows on the board: who strikes whom, the shot or the ability's own effect
 * at High, the title over the screen and the line on how to skip.
 */
export function useFightScene({ ctx, names, me, beat, watching, seen, effects, anchorFor }: SceneInputs) {
  const { fx, bursts } = effects;
  // Read from the game as the attack began, so a figure it destroyed still has its place.
  const fight = useMemo(() => (beat ? fightIn(beat.events, seen.current.before, ctx) : null), [beat?.stamp]);
  const intro =
    beat?.part === "intro" && fight
      ? {
          pairs: fight.pairs.flatMap((p) => {
            const from = anchorFor(p.attackerId);
            const to = anchorFor(p.targetId);
            return from && to ? [{ from, to, ranged: p.ranged, ...(p.ability ? { special: names.ability(p.attackerId, p.ability) } : {}) }] : [];
          }),
          attackers: fight.attackers.flatMap((id) => anchorFor(id) ?? []),
          targets: fight.targets.flatMap((id) => anchorFor(id) ?? []),
        }
      : null;
  const firstRoll = beat ? attackRollsIn(beat.events)[0] : undefined;
  // Battle effects: what plays after the red arc, the attacker's shot or its ability's own effect.
  const introEffect = useMemo(() => {
    const pair = fight?.pairs[0];
    if (!fx || !beat || !fight || !pair) return null;
    const hit = findFigure(seen.current.before, pair.attackerId);
    const card = hit ? unitCard(hit.unit, ctx) : undefined;
    const effect = card ? fightEffect(card, attackRollsIn(beat.events)[0]?.ability, pair.ranged) : null;
    if (!effect) return null;
    return { effect, others: fight.targets.filter((id) => id !== pair.targetId).flatMap((id) => anchorFor(id) ?? []), bursts };
  }, [beat?.stamp, fx]);
  // A blast names its first target "and 2 more".
  const fightTitle = firstRoll ? `${attackTitle(firstRoll, names)}${fight && fight.targets.length > 1 ? ` and ${fight.targets.length - 1} more` : ""}` : "";
  /** What the bottom line of the intro and the dice says: how to skip, or who the skip waits for. */
  const skipHint =
    beat?.skipped && watching?.show === beat.stamp
      ? `Waiting for ${watching.waiting.filter((p) => p !== me).map((p) => names.player(p)).join(", ")} to skip`
      : beat?.skipped
        ? "Waiting for the others to skip"
        : "Click to skip";
  return { fight, intro, introEffect, fightTitle, skipHint };
}
