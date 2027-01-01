import { opensShow, rollsShown } from "@aoh/content";
import type { GameEvent, GameState, RulesContext } from "@aoh/rules";
import { useEffect, useRef, useState, type MutableRefObject } from "react";
import { attackRollsIn, fightIn, playersIn, woundMarksIn } from "../../fight";
import { sendWatched, useOnline } from "../../online";
import type { FigureAnchor } from "../../scene/FightFx";
import { INTRO_SECONDS } from "../../scene/shots";
import { canControl, dispatch, type Session } from "../../session";
import type { DiceShow } from "../../settings";
import { cutSound, playSound } from "../../sfx";
import { initiativeIn } from "../../ui/RollShow";
import type { Beat, Follow } from "./types";
import type { BeatState } from "./useBeat";
import type { FightEffects } from "./useFightEffects";
import type { Wounds } from "./useWounds";

/** How long the attack intro (auras, arrow, icon) plays before the dice roll. */
const INTRO_MS = INTRO_SECONDS * 1000;
/** With a special ability's sound, the sword or bow waits this long (seconds), until the starburst has appeared. */
const STRIKE_DELAY = 0.5;
/**
 * Online, the player whose turn it is waits for everyone to finish watching an attack; but no
 * longer than this after their own show has ended, so a player who has gone quiet cannot stall the game.
 */
const HOLD_LIMIT_MS = 20000;

interface ShowInputs {
  readonly session: Session;
  readonly state: GameState;
  readonly ctx: RulesContext;
  readonly me: string | null;
  readonly dice: DiceShow;
  readonly beats: BeatState;
  readonly wounds: Wounds;
  readonly effects: FightEffects;
  readonly anchors: MutableRefObject<(id: string) => FigureAnchor | null>;
  /** A squad's next figure to follow once the attack scene closes. */
  readonly pendingFollow: MutableRefObject<string | null>;
  readonly followFigure: (id: string | null | undefined) => void;
  readonly setFollow: (f: (old: Follow | null) => Follow | null) => void;
  /** Whether the camera comes to a fight between these players. */
  readonly mayFrame: (players: ReadonlySet<string>) => boolean;
}

/**
 * The attack intro and the dice show, and the initiative d20s (presentation only). Every attack
 * opens with its intro while the camera frames the fight (an ability that makes figures roll defense dice, as Trample does, too); with Dice rolls on, the dice follow
 * under it; then the wounds float up. Online, the show ends for everyone once every player has watched or
 * skipped it (or HOLD_LIMIT_MS after this player's own show ends).
 */
export function useAttackShow({ session, state, ctx, me, dice, beats, wounds, effects, anchors, pendingFollow, followFigure, setFollow, mayFrame }: ShowInputs) {
  const isOnline = session.kind === "online";
  const { beat, setBeat, beatRef, watching, othersWatching, setHoldLapsed, busy } = beats;
  const { release, seen, followAfter } = wounds;
  const [show, setShow] = useState<{ stamp: number; kind: "initiative"; events: readonly GameEvent[] } | null>(null);
  /** Online: the show this device has told the others it is done with, so it tells them once. */
  const reported = useRef(-1);
  /** The event count of the last command whose show has ended; until it ends, what the command did is held back (`held`). */
  const [doneStamp, setDoneStamp] = useState(-1);
  /** How many attack intros a click has skipped, for the browser tests (`__aohUi.introsSkipped`). */
  const introsSkipped = useRef(0);
  const reportWatched = (stamp: number) => {
    if (me === null || reported.current === stamp) return;
    reported.current = stamp;
    sendWatched(stamp);
  };
  /** Stop showing the attack; its wounds float up. */
  const dropBeat = () => {
    const b = beatRef.current;
    if (!b) return null;
    beatRef.current = null;
    setBeat(null);
    setDoneStamp((d) => Math.max(d, b.stamp));
    release(b.stamp, b.events);
    return b;
  };
  const endBeat = () => {
    const b = dropBeat();
    if (!b) return;
    const next = pendingFollow.current;
    pendingFollow.current = null;
    if (next && woundMarksIn(b.events).length > 0) followAfter.current = { stamp: b.stamp, id: next };
    else if (next) followFigure(next);
  };
  const toDice = (b: Beat) => {
    const next = { ...b, part: "dice" as const };
    beatRef.current = next;
    setBeat(next);
  };
  /** The dice follow this intro: a special action may roll none. */
  const hasDice = (b: Beat) => b.part === "intro" && dice !== "none" && rollsShown(b.events).length > 0;
  /** The intro, or the dice, played to the end. */
  const beatPlayed = () => {
    const b = beatRef.current;
    if (!b) return;
    if (hasDice(b)) return toDice(b);
    reportWatched(b.stamp);
    endBeat();
  };
  /**
   * A click on the intro or the dice. Locally it skips what is showing. Online it skips the rest
   * of the show, but only once every player has clicked (or their show has ended); until then this
   * player's show plays on and says who it is waiting for. Spectators skip for themselves.
   */
  const skipBeat = () => {
    const b = beatRef.current;
    if (!b) return;
    if (b.part === "intro") introsSkipped.current++;
    if (!isOnline) {
      if (hasDice(b)) toDice(b);
      else endBeat();
      return;
    }
    if (me === null) return endBeat();
    reportWatched(b.stamp);
    const known = watching?.show === b.stamp;
    if (known && watching.waiting.every((p) => p === me)) return endBeat();
    const next = { ...b, skipped: true };
    beatRef.current = next;
    setBeat(next);
  };
  // Online: everyone has finished or skipped the show, so it ends on every screen.
  useEffect(() => {
    const b = beatRef.current;
    if (b && watching && watching.show === b.stamp && watching.waiting.length === 0) endBeat();
  }, [watching]);
  // Online: a player who switches away from the game is not watching; nobody waits for them.
  useEffect(() => {
    if (!isOnline) return;
    const away = () => {
      const b = beatRef.current;
      if (!document.hidden || !b) return;
      reportWatched(b.stamp);
      endBeat();
    };
    document.addEventListener("visibilitychange", away);
    return () => document.removeEventListener("visibilitychange", away);
  }, [isOnline]);
  // The player whose turn it is waits for the others' shows, but not for ever.
  useEffect(() => {
    if (beat || othersWatching.length === 0 || !watching) return;
    const showKey = watching.show;
    const t = window.setTimeout(() => setHoldLapsed(showKey), HOLD_LIMIT_MS);
    return () => window.clearTimeout(t);
  }, [beat === null, watching]);
  useEffect(() => {
    const events = session.lastEvents;
    if (events.length === 0) return;
    const stamp = session.events.length;
    // Something new happened: a show still running ends, though its wounds still float up.
    const old = beatRef.current;
    if (old) {
      reportWatched(old.stamp);
      dropBeat();
    }
    if (initiativeIn(events)) {
      if (dice !== "none") setShow({ stamp, kind: "initiative", events });
      else setDoneStamp((d) => Math.max(d, stamp)); // so switching the dice on later does not open it
      return;
    }
    const fight = opensShow(events) ? fightIn(events, seen.current.before, ctx) : null;
    if (fight) {
      const players = playersIn(fight, events, seen.current.before);
      // Every attack and special action opens with its intro, whatever Dice rolls says, and the camera frames the fight.
      const next: Beat = { stamp, events, part: "intro", skipped: false, special: fight.ability !== undefined, framed: mayFrame(players), wide: [...players].some((p) => canControl(session, p)) };
      const pair = fight.pairs[0];
      const struck = attackRollsIn(events).length > 0;
      if (fight.ability) playSound("special");
      if (struck) playSound(pair?.ranged ? "ranged" : "melee", fight.ability ? { delay: STRIKE_DELAY } : {});
      // At high quality the attacker lunges at its target (or kicks back as it shoots) as the arrow flies.
      const from = pair ? anchors.current(pair.attackerId) : null;
      const to = pair ? anchors.current(pair.targetId) : null;
      if (struck && pair && from && to) effects.react([{ id: pair.attackerId, kind: pair.ranged ? "kick" : "lunge", dir: { x: to.x - from.x, z: to.z - from.z } }]);
      beatRef.current = next;
      setBeat(next);
      // The camera frames the two; a special with nobody to point at is brought into view where it is used.
      if (next.framed) setFollow((f) => ({ id: fight.attackers[0]!, ...(pair ? { with: pair.targetId } : { look: true }), key: (f?.key ?? 0) + 1 }));
      return;
    }
    // Wounds without an attack (a fall, lava, an ability) float up straight away.
    release(stamp, events);
  }, [session.lastEvents]);
  useEffect(() => {
    if (beat?.part !== "intro") return;
    const { special } = beat;
    let played = false;
    const t = window.setTimeout(() => {
      played = true;
      beatPlayed();
    }, INTRO_MS);
    return () => {
      window.clearTimeout(t);
      // A special's sound builds up to its strike, so a skipped intro does not leave it to strike over the dice.
      if (special && !played) for (const id of ["special", "melee", "ranged"] as const) cutSound(id);
    };
  }, [beat?.stamp, beat?.part]);
  useEffect(() => {
    if (dice !== "none") return;
    setShow(null);
    if (beatRef.current?.part === "dice") beatPlayed();
  }, [dice]);
  // Online, each player rolls their own initiative and the rules roll once everyone has (`initiative: "players"`).
  const together = state.config.initiative === "players";
  /** The event count when the initiative dice were last closed, so a closed show does not open again. */
  const closedInitiative = useRef(-1);
  const closeShow = () => {
    closedInitiative.current = session.events.length;
    setDoneStamp((d) => Math.max(d, session.events.length));
    setShow(null);
    if (pendingFollow.current) followFigure(pendingFollow.current);
    pendingFollow.current = null;
  };
  // With the dice show off, this device rolls for its players at once. Another player's roll may arrive before the
  // answer to its own, so it remembers having sent it; a lost connection may have lost the roll too, so then it asks again.
  const rolled = useRef("");
  const { connected } = useOnline();
  useEffect(() => {
    if (!connected) rolled.current = "";
  }, [connected]);
  useEffect(() => {
    if (!together || state.phase !== "initiative" || dice !== "none" || busy) return;
    const next = state.players.find((p) => !p.eliminated && !(state.initiativeReady ?? []).includes(p.id) && canControl(session, p.id));
    const roll = `${state.round}:${next?.id}`;
    if (next && rolled.current !== roll && dispatch({ type: "rollInitiative", player: next.id }) && session.kind === "online") rolled.current = roll;
  }, [state, dice, busy]);
  // The initiative dice: waiting for every roll, then the result. The roll arrives a moment before the show
  // records it, so read it from the last events meanwhile: the dice cover the board from the first frame, and
  // the same dice stay on screen throughout.
  const closed = together ? closedInitiative.current === session.events.length : doneStamp >= session.events.length;
  const freshInitiative = closed ? null : initiativeIn(session.lastEvents);
  const initiativeEvent = show?.kind === "initiative" ? initiativeIn(show.events) : freshInitiative;
  const initiativeOpen = dice !== "none" && ((together && state.phase === "initiative") || initiativeEvent !== null);
  /**
   * The last command has a show (an attack, a special action, or initiative with Dice rolls on) that has not ended yet.
   * Until it ends the screen keeps back what the command did (its log lines, Life, scores), so
   * nothing gives the result away before the dice land. Read from the command itself, so it holds
   * from the first frame, before the show's effect has started it.
   */
  const stamp = session.events.length;
  const hasShow = opensShow(session.lastEvents) || (dice !== "none" && initiativeIn(session.lastEvents) !== null);
  const held = hasShow && doneStamp < stamp;
  return { show, beatPlayed, skipBeat, introsSkipped, together, closeShow, initiativeEvent, initiativeOpen, held };
}
