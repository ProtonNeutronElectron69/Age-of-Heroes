import { waitingOn, type GameState } from "@aoh/rules";
import { useState } from "react";
import { canControl, type Session } from "../../session";

/**
 * Token placement: who still has to place their activation tokens, and whether this device's
 * panel is open. On one device the tokens are secret, so a pass screen asks for the player first.
 */
export function useTokens(session: Session, state: GameState, busy: boolean) {
  const isOnline = session.kind === "online";
  const [revealedFor, setRevealedFor] = useState<string | null>(null);
  const tokenWaiting =
    state.phase === "placeTokens"
      ? state.players.filter((p) => waitingOn(state).includes(p.id)).sort((a, b) => a.seat - b.seat)
      : [];
  const tokenPlayer = tokenWaiting.find((p) => canControl(session, p.id))?.id ?? null;
  // Online there is nobody to hide the tokens from: each device only ever sees its own.
  const tokenPanelOpen = tokenPlayer !== null && !busy && (isOnline || revealedFor === tokenPlayer);
  return { tokenWaiting, tokenPlayer, tokenPanelOpen, setRevealedFor };
}
