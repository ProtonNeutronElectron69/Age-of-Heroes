import { useRef, useState } from "react";
import { useBattleMusic } from "../../music";
import { useOnline } from "../../online";
import type { Session } from "../../session";
import type { Beat } from "./types";

/**
 * Attacks are shown before play goes on: the attack being shown (`beat`), who else is still
 * watching one online, and whether the screen may send anything (`busy`). The show itself is
 * run by `useAttackShow`; this holds what every section reads.
 */
export function useBeat(session: Session, me: string | null) {
  const isOnline = session.kind === "online";
  const [beat, setBeat] = useState<Beat | null>(null);
  const beatRef = useRef(beat);
  beatRef.current = beat;
  // The battle music comes in with an attack and stays a while after it.
  useBattleMusic(beat !== null);
  const online = useOnline();
  const watching = isOnline ? online.watching : null;
  /** The show whose wait has run out (HOLD_LIMIT_MS in `useAttackShow`). */
  const [holdLapsed, setHoldLapsed] = useState(-1);
  /** Online: the other players still watching the attack that was the last thing to happen. */
  const othersWatching =
    watching && watching.show === session.events.length && holdLapsed !== watching.show ? watching.waiting.filter((p) => p !== me) : [];
  /**
   * Nothing else may be sent: online, the server has not answered the last command yet, or an attack
   * is still being shown, here or on another player's screen.
   */
  const busy = session.pending || beat !== null || othersWatching.length > 0;
  return { beat, setBeat, beatRef, watching, othersWatching, setHoldLapsed, busy };
}

export type BeatState = ReturnType<typeof useBeat>;
