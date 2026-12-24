import { useEffect, useRef } from "react";

/** A press that moves further than this many pixels is a drag of the camera, not a click. */
const STILL = 6;

/**
 * While a CPU's attack plays, its scene lets the pointer through to the board, so the camera stays
 * free. A plain click on the board still skips the scene, as it does for a player's own attacks.
 */
export function useClickThrough(on: boolean, onSkip: () => void): void {
  const skip = useRef(onSkip);
  skip.current = onSkip;
  useEffect(() => {
    if (!on) return;
    let from: { x: number; y: number } | null = null;
    const down = (e: PointerEvent) => void (from = { x: e.clientX, y: e.clientY });
    const click = (e: MouseEvent) => {
      const moved = from ? Math.hypot(e.clientX - from.x, e.clientY - from.y) : Infinity;
      if (moved > STILL || !(e.target instanceof HTMLCanvasElement)) return;
      // The click was for the scene: the board must not take it as well.
      e.stopPropagation();
      skip.current();
    };
    window.addEventListener("pointerdown", down, true);
    window.addEventListener("click", click, true);
    return () => {
      window.removeEventListener("pointerdown", down, true);
      window.removeEventListener("click", click, true);
    };
  }, [on]);
}
