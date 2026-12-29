import { useEffect, useRef } from "react";
import type { GameEvent } from "@aoh/rules";
import { SOUND_IDS, SOUNDS, pickFile, type SoundId } from "./soundEffects";
import { getDisplay } from "./settings";

/**
 * Plays the sound effects through the Web Audio API, so short sounds start at once and may
 * overlap. Browsers allow no sound before the player's first click or key, so the audio
 * starts then and the files load; a sound asked for before that is not heard.
 */

declare global {
  interface Window {
    /** How many times each sound has been asked for while sounds are on, for the browser tests. */
    __aohSfx?: () => Partial<Record<SoundId, number>>;
  }
}

const url = (file: string) => `${import.meta.env.BASE_URL}sfx/${file}.mp3`;

/** How long a sound cut short takes to fade. */
const CUT_SECONDS = 0.15;

let audio: AudioContext | null = null;
const buffers = new Map<string, AudioBuffer>();
const lastFile = new Map<SoundId, number>();
const lastAt = new Map<SoundId, number>();
const playing = new Map<SoundId, { readonly source: AudioBufferSourceNode; readonly gain: GainNode }>();
const asked: Partial<Record<SoundId, number>> = {};

function load(ctx: AudioContext): void {
  for (const id of SOUND_IDS) {
    for (const f of SOUNDS[id].files) {
      fetch(url(f.file))
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.statusText))))
        .then((data) => ctx.decodeAudioData(data))
        .then((buffer) => void buffers.set(f.file, buffer))
        .catch(() => {
          // A sound that will not load is left out; the game goes on without it.
        });
    }
  }
}

/** Starts the audio on the player's first click or key. */
function wake(): void {
  if (!audio) {
    try {
      audio = new AudioContext();
    } catch {
      return;
    }
    load(audio);
  }
  if (audio.state === "suspended") void audio.resume().catch(() => {});
}

/** Plays one of a sound's files, `delay` seconds from now, if sounds are on (and the tab is in view, unless `evenHidden`). */
export function playSound(id: SoundId, options: { readonly evenHidden?: boolean; readonly delay?: number } = {}): void {
  const settings = getDisplay();
  if (!settings.sounds) return;
  const sound = SOUNDS[id];
  const now = performance.now();
  if (now - (lastAt.get(id) ?? -Infinity) < sound.gapMs) return;
  lastAt.set(id, now);
  asked[id] = (asked[id] ?? 0) + 1;
  // A hidden tab stays quiet, but for a sound meant to call the player back to it (their turn).
  if (!audio || audio.state !== "running" || (document.hidden && !options.evenHidden)) return;
  const index = pickFile(sound.files.length, lastFile.get(id) ?? -1, Math.random);
  lastFile.set(id, index);
  const buffer = buffers.get(sound.files[index]!.file);
  if (!buffer) return;
  if (sound.exclusive) playing.get(id)?.source.stop();
  const source = audio.createBufferSource();
  source.buffer = buffer;
  const gain = audio.createGain();
  // The slider is squared so its lower half is not all of the change.
  gain.gain.value = sound.gain * settings.soundsVolume * settings.soundsVolume;
  source.connect(gain).connect(audio.destination);
  source.onended = () => {
    if (playing.get(id)?.source === source) playing.delete(id);
  };
  playing.set(id, { source, gain });
  source.start(audio.currentTime + (options.delay ?? 0));
}

/** Fades a sound out at once; one still waiting for its `delay` is not heard. */
export function cutSound(id: SoundId): void {
  const now = playing.get(id);
  if (!now || !audio) return;
  now.gain.gain.setTargetAtTime(0, audio.currentTime, CUT_SECONDS / 4);
  now.source.stop(audio.currentTime + CUT_SECONDS);
}

/** Mouse over: menu buttons and the unit cards in the draft and the gallery. */
const HOVER = ".main-menu button:not(:disabled), .draft-card, .unit-gallery-card";

let started = false;
/** Listens for the first click or key, and plays the hover and click sounds everywhere. */
export function startSounds(): void {
  if (started || typeof window === "undefined") return;
  started = true;
  window.addEventListener("pointerdown", wake, true);
  window.addEventListener("keydown", wake, true);
  document.addEventListener(
    "pointerover",
    (e) => {
      if (e.pointerType === "touch") return;
      const target = e.target instanceof Element ? e.target.closest(HOVER) : null;
      if (!target) return;
      // Moving between the parts of one button or card is not a new hover.
      if (e.relatedTarget instanceof Node && target.contains(e.relatedTarget)) return;
      playSound("hover");
    },
    true,
  );
  document.addEventListener(
    "click",
    (e) => {
      const button = e.target instanceof Element ? e.target.closest("button") : null;
      if (button && !button.disabled) playSound("click");
    },
    true,
  );
  window.__aohSfx = () => ({ ...asked });
}

/**
 * Sounds for what a game command did that need no timing of their own: a new round, and a
 * unit drafted or deployed. A game that has just been opened or loaded plays nothing for the
 * events it arrived with.
 */
export function useEventSounds(events: readonly GameEvent[] | null, count: number | null): void {
  const seen = useRef<number | null>(null);
  useEffect(() => {
    if (events === null || count === null) {
      seen.current = null;
      return;
    }
    const before = seen.current;
    seen.current = count;
    if (before === null || count <= before) return;
    if (events.some((e) => e.type === "roundStarted")) playSound("round");
    if (events.some((e) => e.type === "cardDrafted" || e.type === "unitDeployed")) playSound("placed");
    // Glyphs: picked up or used like a card laid down; a pit trap wounds, a curse destroys.
    if (events.some((e) => (e.type === "glyphTaken" && !e.trap) || e.type === "glyphUsed")) playSound("placed");
    if (events.some((e) => e.type === "glyphTaken" && e.trap === "pit")) playSound("wounds");
    if (events.some((e) => e.type === "curseStruck")) playSound("destroyed");
  }, [events, count]);
}
