import { useState } from "react";
import { pauseCpus, useOnline } from "../online";
import type { Session } from "../session";

/** The pause on the CPU players' actions: a person can look round the board and read cards meanwhile. */
export interface CpuPause {
  readonly paused: boolean;
  /** Online: who paused them, if it was another player. */
  readonly by: string | null;
  /** Pause them, or let them go on; null for a spectator, who only watches. */
  readonly toggle: (() => void) | null;
}

/**
 * Pausing the CPU players, in a game that has any left (else null). On one device this screen keeps
 * the pause, and a game loaded again plays on. Online the server holds it for everyone, and any
 * player may start or end it. It is no part of the game: never saved or replayed.
 */
export function useCpuPause(session: Session): CpuPause | null {
  const [here, setHere] = useState(false);
  const { room } = useOnline();
  const { state, kind, me } = session;
  if (state.phase === "gameOver" || !state.players.some((p) => p.cpu && !p.eliminated)) return null;
  if (kind === "local") return { paused: here, by: null, toggle: () => setHere(!here) };
  const by = room?.cpusPausedBy ?? null;
  return { paused: by !== null, by: by === me ? null : by, toggle: me === null ? null : () => pauseCpus(by === null) };
}
