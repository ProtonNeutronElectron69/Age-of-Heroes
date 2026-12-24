import { HEX_SIZE, LEVEL_HEIGHT, findFigure, unitCard, type GameState, type RulesContext, type Step } from "@aoh/rules";
import { useEffect, useRef, useState } from "react";
import type { GlyphPickup } from "../../scene/Glyphs";
import { canControl, isCpu, onlyViewer, type Session } from "../../session";

/**
 * Glyphs picked up: the tile lifts off and shows its face (`GlyphPickups`), and which players'
 * held glyphs this device shows face up.
 */
export function useGlyphPickups(session: Session, state: GameState, ctx: RulesContext, me: string | null) {
  const isOnline = session.kind === "online";
  const active = state.phase === "turns" ? state.active : null;
  const myTurn = canControl(session, active?.player);
  /**
   * Players whose held glyphs this device shows face up: online its own, alone against CPUs the
   * person's, and on a shared device those of the player whose turn it is.
   */
  const alone = isOnline ? me : onlyViewer(session);
  const glyphsShown = alone ? [alone] : !isOnline && active && myTurn ? [active.player] : [];
  /** The Glyphs tab: shown while the game has glyphs on the board, held or in play; its badge counts the viewer's own. */
  const glyphsInPlay =
    !!state.glyphs &&
    (state.glyphs.onBoard.length > 0 || Object.values(state.glyphs.held).some((h) => h.length > 0) || state.glyphs.boosts.length > 0 || state.glyphs.curses.length > 0);
  const glyphsHeld = glyphsShown.reduce((n, p) => n + (state.glyphs?.held[p]?.length ?? 0), 0);
  const [pickups, setPickups] = useState<(GlyphPickup & { glyphId: string })[]>([]);
  /** Where each glyph on the board lay before the latest command, to lift it from there. */
  const glyphSpots = useRef(new Map<string, Step>());
  useEffect(() => {
    const taken = session.lastEvents.flatMap((e) => (e.type === "glyphTaken" ? [e] : []));
    if (taken.length === 0) return;
    const fresh = taken.flatMap((e) => {
      const spot = glyphSpots.current.get(e.glyphId) ?? findFigure(state, e.figureId)?.figure.position;
      if (!spot) return [];
      const found = findFigure(state, e.figureId);
      const height = found ? (unitCard(found.unit, ctx)?.height ?? 5) : 5;
      // A trap shows itself to everyone; a glyph kept is known to its holder only.
      const held = state.glyphs?.held[e.player]?.find((h) => h.id === e.glyphId)?.kind ?? null;
      // Picked up as a turn ends (`glyphPickup: "turnEnd"`), on one device the turn has already passed
      // on: the player who ended it is still at the screen, so it shows its face to them.
      const endedHere = !isOnline && !isCpu(state, e.player) && session.lastEvents.some((x) => x.type === "turnEnded" && x.player === e.player);
      const kind = e.trap ?? (glyphsShown.includes(e.player) || endedHere ? held : null);
      return [{ key: `${session.events.length}:${e.glyphId}`, glyphId: e.glyphId, hex: spot.hex, elevation: spot.elevation, kind, lift: height * LEVEL_HEIGHT + 2.5 * HEX_SIZE }];
    });
    setPickups((list) => [...list, ...fresh]);
  }, [session.lastEvents]);
  // After the pickups above have read it, so it still held the glyphs as they were.
  useEffect(() => {
    glyphSpots.current = new Map((state.glyphs?.onBoard ?? []).map((g) => [g.id, { hex: g.hex, elevation: g.elevation }]));
  }, [state]);
  return { glyphsShown, glyphsInPlay, glyphsHeld, pickups, setPickups };
}
