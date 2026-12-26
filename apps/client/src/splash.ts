/**
 * The loading screen's script side. The screen itself is plain HTML and CSS in `index.html` and
 * `splash/splash.css`, on the page before this script arrives; this takes it down once the first
 * screen behind it is ready. It imports next to nothing, so it can run before the rest of the game.
 */
import { TEST_MODE } from "./testMode";

/**
 * The least time the loading screen shows, in seconds from opening the page, so the title and the
 * credit can be read when the game loads at once. Only the first time in a browser tab: a reload
 * shows it no longer than loading takes. A click or a key skips the wait, except one that starts the
 * music. The menu music's swell (`opensAt` in musicTracks.ts) breaks about as this runs out.
 */
export const LEAST_SECONDS = 5;

/** The longest wait for the War Table menu's board, in seconds: a slow graphics card never keeps a player out. */
const BOARD_SECONDS = 8;

/** Matches the fade in splash.css, with a little to spare. */
const FADE_MS = 900;

/** Remembers, for this tab, that the loading screen has had its full showing. */
const SEEN = "aoh.splash";

const splash = document.getElementById("splash");

let skipped = false;
let skip: () => void = () => {};
const skipping = new Promise<void>((resolve) => {
  skip = () => {
    skipped = true;
    resolve();
  };
});

/**
 * Most browsers hold music back until the player's first click or key. While they do, the screen says
 * so (`.muted`), and that first press starts the music instead of skipping the wait: the next one skips.
 */
let forMusic = false;
let pressed = false;
function press() {
  if (!pressed && splash?.classList.contains("muted")) forMusic = true;
  pressed = true;
}

function answer() {
  if (forMusic) forMusic = false;
  else skip();
}

/** A key skips the wait (or starts the music) and does nothing else: the game behind must not act on a key the player pressed at this screen. */
function onKey(e: KeyboardEvent) {
  if (["Shift", "Control", "Alt", "Meta"].includes(e.key)) return;
  e.stopPropagation();
  if (e.repeat) return;
  press();
  answer();
}

if (splash) {
  // On the window and set here, first of all, so it sees whether the music is held back before the press starts it.
  window.addEventListener("pointerdown", press, true);
  splash.addEventListener("click", answer);
  window.addEventListener("keydown", onKey, true);
}

const wait = (seconds: number) => new Promise<void>((resolve) => window.setTimeout(resolve, seconds * 1000));
const frame = () => new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));

/** Whether music is due but the browser is holding it back (`music.ts` keeps this up to date). */
export function setSplashMuted(muted: boolean): void {
  splash?.classList.toggle("muted", muted);
}

let boardDrawn: () => void = () => {};
const menuBoard = new Promise<void>((resolve) => (boardDrawn = resolve));

/** The War Table menu's board has drawn a frame (`screens/menu/MenuBoard.tsx`). */
export function menuBoardDrawn(): void {
  boardDrawn();
}

/** Fills the bar to `done`, from 0 to 1. Until the first call, light runs along it instead. */
export function setSplashProgress(done: number): void {
  const bar = splash?.querySelector<HTMLElement>(".sp-bar");
  bar?.classList.add("known");
  bar?.style.setProperty("--done", String(Math.min(1, Math.max(0, done))));
}

/** Whether this showing is held to `LEAST_SECONDS`: the tab's first, and not a design page or a browser test. */
function held(): boolean {
  if (TEST_MODE && !window.__aohSplash) return false;
  const query = new URLSearchParams(window.location.search);
  if (["cards", "models", "dice"].some((page) => query.has(page))) return false;
  try {
    if (sessionStorage.getItem(SEEN)) return false;
    sessionStorage.setItem(SEEN, "1");
  } catch {
    // No storage here (a private window may refuse it): show it in full each time.
  }
  return true;
}

let finishing = false;

/**
 * Takes the loading screen down: call it once the first screen has been rendered. It waits for that
 * screen's fonts and, in the War Table menu, for its board, then fades. Calling it again does nothing.
 */
export async function finishSplash(): Promise<void> {
  if (!splash || finishing) return;
  finishing = true;
  const least = held() ? wait(LEAST_SECONDS - performance.now() / 1000) : Promise.resolve();
  // One frame for the screen to be put on the page, one for it to be drawn.
  await frame();
  await frame();
  await document.fonts.ready;
  // The board is downloaded on its own, so the menu can be up before it is on the page.
  if (document.querySelector(".ms-war-table")) await Promise.race([menuBoard, wait(BOARD_SECONDS)]);
  if (!skipped) await Promise.race([least, skipping]);
  window.removeEventListener("keydown", onKey, true);
  window.removeEventListener("pointerdown", press, true);
  splash.classList.add("done");
  if (!TEST_MODE || window.__aohSplash) await wait(FADE_MS / 1000);
  splash.remove();
}
