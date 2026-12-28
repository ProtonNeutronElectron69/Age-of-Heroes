import { useEffect } from "react";

/** Where the browser's menu is still wanted: boxes a player types in, for paste and spelling. */
const TYPED_IN = 'input:not([type="checkbox"], [type="radio"], [type="range"], [type="button"]), textarea, [contenteditable="true"]';

/**
 * Keeps the browser's own right-click menu shut on the whole page while a game is open. The board
 * keeps it off itself (`scene/RightClicks.tsx`), but a right drag that ends over a panel, or a right
 * click that lands on one, would still open it.
 */
export function useNoBrowserMenu(playing: boolean) {
  useEffect(() => {
    if (!playing) return;
    const menu = (e: MouseEvent) => {
      if (e.target instanceof Element && e.target.closest(TYPED_IN)) return;
      e.preventDefault();
    };
    window.addEventListener("contextmenu", menu, true);
    return () => window.removeEventListener("contextmenu", menu, true);
  }, [playing]);
}
