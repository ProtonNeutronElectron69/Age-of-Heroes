import { BOARD_LIMIT_MS, boardDrawn, loadMenuBoard, menuBoardDrawn, menuHasBoard, progress, started } from "./startup";

// The menu's 3D board is fetched beside the game, not after it. If it cannot be had, nothing waits for it.
if (menuHasBoard()) loadMenuBoard().catch(menuBoardDrawn);

const { start } = await import("./start");
progress("game", 1);
await start();
// The menu's board, unless the page opened on something else (an online game) or the board is slow.
if (document.querySelector(".ms-war-table")) {
  await Promise.race([boardDrawn, new Promise((resolve) => window.setTimeout(resolve, BOARD_LIMIT_MS))]);
}
started();
