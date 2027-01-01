import { rollsShown, specialIn } from "@aoh/content";
import { findFigure, unitCard, type RulesContext } from "@aoh/rules";
import { useMemo } from "react";
import type { Names } from "../../describe";
import { fightIn, type Fight } from "../../fight";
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

/** "Kenzo: Lantern Gaze on Barrow Legion 2", for a special action that rolls no attack dice. A squad called to arms is named whole. */
function specialTitle({ attackers, targets, ability, friendly }: Fight, names: Names, more: string): string {
  const title = `${names.figure(attackers[0]!)}: ${names.ability(attackers[0]!, ability!)}`;
  if (!targets[0]) return title;
  if (friendly) return `${title} with ${targets.length > 1 ? names.cardOfFigure(targets[0])!.name : names.figure(targets[0])}`;
  return `${title} on ${names.figure(targets[0])}${more}`;
}

/**
 * What the attack intro shows on the board: who strikes whom, the shot or the ability's own effect
 * at High, the title over the screen and the line on how to skip.
 */
export function useFightScene({ ctx, names, me, beat, watching, seen, effects, anchorFor }: SceneInputs) {
  const { fx, bursts } = effects;
  // Read from the game as the attack began, so a figure it destroyed still has its place.
  const fight = useMemo(() => (beat ? fightIn(beat.events, seen.current.before, ctx) : null), [beat?.stamp]);
  // It stays up while the dice are thrown, until the wounds float up.
  const intro =
    beat && fight
      ? {
          pairs: fight.pairs.flatMap((p) => {
            const from = anchorFor(p.attackerId);
            const to = anchorFor(p.targetId);
            return from && to ? [{ from, to, ranged: p.ranged }] : [];
          }),
          attackers: fight.attackers.flatMap((id) => anchorFor(id) ?? []),
          targets: fight.targets.flatMap((id) => anchorFor(id) ?? []),
          friendly: fight.friendly ?? false,
          ...(fight.ability ? { special: names.ability(fight.attackers[0]!, fight.ability) } : {}),
        }
      : null;
  // A special action's intro is about its user, whatever blows it draws.
  const firstRoll = beat && !specialIn(beat.events) ? rollsShown(beat.events)[0] : undefined;
  // Battle effects: what plays after the arc, the attacker's shot or its ability's own effect.
  const introEffect = useMemo(() => {
    const pair = fight?.pairs[0];
    if (!fx || !beat || !fight) return null;
    const hit = findFigure(seen.current.before, fight.attackers[0]!);
    const card = hit ? unitCard(hit.unit, ctx) : undefined;
    const effect = card ? fightEffect(card, fight.ability, pair?.ranged ?? false) : null;
    if (!effect) return null;
    return { effect, others: fight.targets.filter((id) => id !== pair?.targetId).flatMap((id) => anchorFor(id) ?? []), bursts };
  }, [beat?.stamp, fx]);
  // A blast names its first target "and 2 more".
  const more = fight && fight.targets.length > 1 ? ` and ${fight.targets.length - 1} more` : "";
  const fightTitle = firstRoll?.type === "attackRolled" ? `${attackTitle(firstRoll, names)}${more}` : fight?.ability ? specialTitle(fight, names, more) : "";
  /** What the bottom line of the intro and the dice says: how to skip, or who the skip waits for. */
  const skipHint =
    beat?.skipped && watching?.show === beat.stamp
      ? `Waiting for ${watching.waiting.filter((p) => p !== me).map((p) => names.player(p)).join(", ")} to skip`
      : beat?.skipped
        ? "Waiting for the others to skip"
        : "Click to skip";
  return { fight, intro, introEffect, fightTitle, skipHint };
}
