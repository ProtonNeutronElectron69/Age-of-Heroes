import { getDisplay } from "./settings";
import { setSplashProgress } from "./splash";

/**
 * How the game starts: what is downloaded and got ready behind the loading screen, and what waits.
 *
 * `main.tsx` is the only script the page names, so it stays tiny. It asks for the game (`start.tsx`)
 * and, in the War Table style, the menu's 3D board side by side; `splash.ts` takes the loading screen
 * down once both can be seen. The other screens (`parts.tsx`) are fetched once those two are here, one
 * at a time, so they are at hand before the player opens one. No three.js here.
 */

/** The share of the start each part is, for the loading screen's bar; the rest is the board's first frame. */
const SHARE = { game: 0.4, boardCode: 0.3, boardArt: 0.25 } as const;
const done = { game: 0, boardCode: 0, boardArt: 0 };

/** One part of the start is this far along (0 to 1); the loading screen's bar shows them all together. */
export function progress(part: keyof typeof SHARE, share: number): void {
  done[part] = share;
  setSplashProgress(menuHasBoard() ? done.game * SHARE.game + done.boardCode * SHARE.boardCode + done.boardArt * SHARE.boardArt : done.game);
}

/** Whether the menu the player will see has the live board behind it. */
export function menuHasBoard(): boolean {
  return getDisplay().menu === "war-table";
}

let board: Promise<typeof import("./screens/menu/MenuBoard").MenuBoard> | null = null;

/** The War Table menu's board: its code, and its textures, painted a piece at a time while the code downloads. */
export function loadMenuBoard(): NonNullable<typeof board> {
  board ??= Promise.all([
    import("./screens/menu/MenuBoard").then((m) => {
      progress("boardCode", 1);
      return m.MenuBoard;
    }),
    import("./scene/paintAhead").then((m) => m.paintAhead((share) => progress("boardArt", share))),
  ]).then(([MenuBoard]) => MenuBoard);
  // A failed download may be asked for again (the style is picked later, say).
  board.catch(() => (board = null));
  return board;
}

let here = false;
const waiting = new Set<() => void>();

/** Runs `then` once all the menu needs is downloaded (at once if it is): for downloads that must not slow the start. */
export function afterMenu(then: () => void): void {
  if (here) then();
  else waiting.add(then);
}

export function menuDownloaded(): void {
  here = true;
  for (const then of waiting) then();
  waiting.clear();
}
