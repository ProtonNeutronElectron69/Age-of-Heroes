import { finishSplash, menuBoardDrawn } from "./splash";
import { loadMenuBoard, menuDownloaded, menuHasBoard, progress } from "./startup";

// Let the loading screen be drawn first: on a fast connection the game would arrive, and keep the page
// busy, before the browser had shown anything. A hidden tab draws no frames, so do not wait long.
await new Promise<void>((resolve) => {
  requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  setTimeout(resolve, 100);
});

// The menu's 3D board is fetched beside the game, not after it. If it cannot be had, nothing waits for it.
const board = menuHasBoard() ? loadMenuBoard().catch(menuBoardDrawn) : null;

const { start } = await import("./start");
progress("game", 1);
await start();
// The loading screen (index.html) fades once the first screen is drawn behind it, its board too.
void finishSplash();
await board;
menuDownloaded();
