import { waitingOn, type GameState } from "@aoh/rules";
import { useState } from "react";
import { canControl, onlyViewer, type Session } from "../../session";

/**
 * Token placement: who still has to place their activation tokens, and whether this device's
 * panel is open. On one device the tokens are secret, so a pass screen asks for the player first,
 * unless one person plays against CPUs.
 */
export function useTokens(session: Session, state: GameState, busy: boolean) {
  const isOnline = session.kind === "online";
  const [revealedFor, setRevealedFor] = useState<string | null>(null);
  const tokenWaiting =
    state.phase === "placeTokens"
      ? state.players.filter((p) => waitingOn(state).includes(p.id)).sort((a, b) => a.seat - b.seat)
      : [];
  const tokenPlayer = tokenWaiting.find((p) => canControl(session, p.id))?.id ?? null;
  // Online, or alone against CPUs, there is nobody at this screen to hide the tokens from.
  const alone = isOnline || (tokenPlayer !== null && onlyViewer(session) === tokenPlayer);
  const tokenPanelOpen = tokenPlayer !== null && !busy && (alone || revealedFor === tokenPlayer);
  return { tokenWaiting, tokenPlayer, tokenPanelOpen, alone, setRevealedFor };
}
