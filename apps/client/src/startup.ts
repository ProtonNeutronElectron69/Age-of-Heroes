import { getDisplay } from "./settings";

/**
 * How the game starts: what is downloaded and got ready behind the loading screen, and what waits.
 *
 * `main.tsx` is the only script the page names, so it stays tiny. It asks for the game (`start.tsx`)
 * and, in the War Table style, the menu's 3D board side by side, and takes the loading screen down
 * once both can be seen. The other screens (`parts.ts`) are fetched after that, one at a time, so
 * they are at hand before the player opens one. No React and no three.js here.
 */

/** Past this long after the menu is up, the loading screen goes even if the board has not been drawn. */
export const BOARD_LIMIT_MS = 8000;

type Report = (done: number) => void;

let report: Report = () => {};
/** The share of the start each part is, for the loading screen's bar. */
const SHARE = { game: 0.4, boardCode: 0.3, boardArt: 0.25 } as const;
const done = { game: 0, boardCode: 0, boardArt: 0 };

/** Tells the loading screen how far along the start is (0 to 1). */
export function onProgress(to: Report): void {
  report = to;
}

export function progress(part: keyof typeof SHARE, share: number): void {
  done[part] = share;
  report(menuHasBoard() ? done.game * SHARE.game + done.boardCode * SHARE.boardCode + done.boardArt * SHARE.boardArt : done.game);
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

let drawn: () => void = () => {};
/** Settles once the menu's board has drawn its first frame. */
export const boardDrawn = new Promise<void>((resolve) => (drawn = resolve));
export function menuBoardDrawn(): void {
  drawn();
}

let up = false;
const waiting = new Set<() => void>();

/** Runs `then` once the loading screen has gone (at once if it has): for downloads that must not slow the start. */
export function afterStart(then: () => void): void {
  if (up) then();
  else waiting.add(then);
}

export function started(): void {
  up = true;
  for (const then of waiting) then();
  waiting.clear();
}
