import { LEVEL_HEIGHT, figureSpots, findFigure, hexToWorld, unitCard, type GameState, type RulesContext, type Step, type Vec3 } from "@aoh/rules";
import { useMemo } from "react";
import type { CameraFocusRequest } from "../../scene/BoardScene";
import type { DisplaySettings } from "../../settings";
import type { Follow } from "./types";

/** The view the camera glides to when it follows the acting figure: from the south, looking down at about 50 degrees. */
const FOLLOW_FRAME = { from: { x: 0, y: 1, z: 0.85 }, distance: 18 } as const;
/** The closest the camera frames a fight for the attack scene. */
const FIGHT_DISTANCE = 15;

/** Camera: glide to the figure being followed (or frame a fight), read when the request is made. */
export function useCameraFocus(follow: Follow | null, state: GameState, ctx: RulesContext, fallen: ReadonlyMap<string, readonly Step[]>, display: DisplaySettings): CameraFocusRequest | null {
  return useMemo((): CameraFocusRequest | null => {
    if (!follow) return null;
    const centre = (id: string): Vec3 | null => {
      const hit = findFigure(state, id);
      if (!hit) return null;
      const card = unitCard(hit.unit, ctx)!;
      // A figure the attack destroyed is still drawn where it fell.
      const spots = hit.figure.position ? figureSpots(hit.figure, card.footprint, card.height, ctx) : fallen.get(id);
      if (!spots?.length) return null;
      const at = spots.map((s) => hexToWorld(s.hex));
      const ground = Math.max(...spots.map((s) => s.elevation));
      return {
        x: at.reduce((n, p) => n + p.x, 0) / at.length,
        y: (ground + card.height * 0.4) * LEVEL_HEIGHT,
        z: at.reduce((n, p) => n + p.z, 0) / at.length,
      };
    };
    if (follow.look) {
      // Keep the player's angle and zoom; just bring the place into view.
      const point = follow.at ? { x: hexToWorld(follow.at.hex).x, y: follow.at.elevation * LEVEL_HEIGHT, z: hexToWorld(follow.at.hex).z } : centre(follow.id);
      return point ? { key: follow.key, point } : null;
    }
    const point = centre(follow.id);
    if (!point) return null;
    const other = follow.with ? centre(follow.with) : null;
    if (other) {
      // A fight: look at the middle of the two figures from across the line between them, so
      // they stand side by side on screen, and from far enough back to see both. Always, whatever
      // the Display settings: an attack is worth seeing.
      const dx = other.x - point.x;
      const dz = other.z - point.z;
      const apart = Math.hypot(dx, dz);
      const across = apart > 0.01 ? { x: (-dz / apart) * FOLLOW_FRAME.from.z, y: FOLLOW_FRAME.from.y, z: (dx / apart) * FOLLOW_FRAME.from.z } : FOLLOW_FRAME.from;
      return {
        key: follow.key,
        point: { x: (point.x + other.x) / 2, y: (point.y + other.y) / 2, z: (point.z + other.z) / 2 },
        frame: { from: across, distance: Math.max(FIGHT_DISTANCE, apart * 1.5 + 6), either: true },
      };
    }
    // Following the acting unit makes only the moves the player has ticked under Display.
    const parts = { pan: display.autoPan, rotate: display.autoRotate, zoom: display.autoZoom };
    if (!parts.pan && !parts.rotate && !parts.zoom) return null;
    return { key: follow.key, point, frame: FOLLOW_FRAME, parts };
    // Only a new follow request moves the camera; later state changes must not.
  }, [follow]);
}
