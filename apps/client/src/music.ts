import { useEffect } from "react";
import { Jukebox } from "./jukebox";
import { MOODS, PLAYLISTS, type Mood } from "./musicTracks";
import { getDisplay, subscribe } from "./settings";
import { setSplashMuted } from "./splash";

/** What the screen in front of the player calls for. */
export type MusicScene = "menu" | "play" | "victory";

/** How long the battle music stays after an attack's show ends, so attacks close together share it. */
export const BATTLE_LINGER_MS = 12000;
/** How often the player moves its fades on. */
const TICK_MS = 50;

declare global {
  interface Window {
    /** The menu music, started by `index.html` with the loading screen. */
    __aohOpening?: { readonly audio: HTMLAudioElement; readonly blocked: boolean };
    /** The music now, for the browser tests. */
    __aohMusic?: () => { scene: MusicScene; mood: Mood | null; track: string | null; playing: boolean; at: number; level: number; blocked: boolean };
  }
}

const files = Object.fromEntries(
  MOODS.map((m) => [m, PLAYLISTS[m].map((t) => `${import.meta.env.BASE_URL}music/${t.file}.mp3`)]),
) as unknown as Record<Mood, string[]>;

/** Where each mood's first track starts, the first time it plays. */
const opensAt = Object.fromEntries(MOODS.map((m) => [m, PLAYLISTS[m][0]?.opensAt ?? 0]));

/** How much of the opening music to have loaded, in seconds, before the page gets too busy to load more. */
const OPENING_AHEAD = 6;
/** The longest the game waits for the opening music, in milliseconds. */
const OPENING_WAIT_MS = 1500;

/**
 * Waits until the music `index.html` started is playing, with enough of it loaded to play on by itself:
 * drawing the first screen can keep the page busy for seconds, and no sound starts meanwhile. It
 * waits for nothing when there is no such music or the browser holds it back.
 */
export async function openingUnderWay(): Promise<void> {
  const opening = window.__aohOpening;
  if (!opening) return;
  const { audio } = opening;
  const until = performance.now() + OPENING_WAIT_MS;
  const ready = () => {
    if (audio.readyState < HTMLMediaElement.HAVE_FUTURE_DATA || audio.seeking) return false;
    const { buffered, currentTime } = audio;
    return buffered.length > 0 && buffered.end(buffered.length - 1) >= currentTime + OPENING_AHEAD;
  };
  while (!opening.blocked && !audio.error && !ready() && performance.now() < until) {
    await new Promise((resolve) => window.setTimeout(resolve, 20));
  }
}

let jukebox: Jukebox | null = null;
let scene: MusicScene = "menu";
let attacking = false;
let battleUntil = 0;

function mood(now: number): Mood | null {
  if (!getDisplay().music || document.hidden) return null;
  if (scene === "play" && (attacking || now < battleUntil)) return "battle";
  return scene;
}

function tick(): void {
  if (!jukebox) return;
  const now = performance.now();
  const v = getDisplay().musicVolume;
  // The slider is squared so its lower half is not all of the change.
  jukebox.setVolume(v * v);
  jukebox.setMood(mood(now));
  jukebox.tick(now);
  // The loading screen says so while the browser holds the music back.
  const { mood: due, blocked } = jukebox.status();
  setSplashMuted(due !== null && blocked);
}

/** Starts the player the first time a screen asks for music. */
function ensure(): void {
  if (jukebox || typeof window === "undefined") return;
  const opening = window.__aohOpening;
  jukebox = new Jukebox(files, () => {
    const audio = new Audio();
    audio.preload = "auto";
    return audio;
  }, opensAt, opening && !opening.audio.error ? { mood: "menu", ...opening } : undefined);
  window.setInterval(tick, TICK_MS);
  subscribe(tick);
  document.addEventListener("visibilitychange", tick);
  // Browsers let sound start only after the player's first click or key (on a touch screen, once the finger lifts).
  const unblock = () => {
    jukebox?.unblock();
    tick();
  };
  window.addEventListener("pointerdown", unblock, true);
  window.addEventListener("click", unblock, true);
  window.addEventListener("keydown", unblock, true);
  window.__aohMusic = () => ({ scene, ...jukebox!.status() });
}

/** Sets the music for the screen that calls it. */
export function useMusicScene(next: MusicScene): void {
  useEffect(() => {
    ensure();
    if (next !== "play") {
      attacking = false;
      battleUntil = 0;
    }
    scene = next;
    tick();
  }, [next]);
}

/** The play screen: battle music while an attack is shown, and for BATTLE_LINGER_MS after. */
export function useBattleMusic(active: boolean): void {
  useEffect(() => {
    if (!active) return;
    attacking = true;
    tick();
    return () => {
      attacking = false;
      battleUntil = performance.now() + BATTLE_LINGER_MS;
    };
  }, [active]);
}
