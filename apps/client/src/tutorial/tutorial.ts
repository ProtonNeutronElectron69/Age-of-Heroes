import { hopTime } from "@aoh/content";
import { applyCommand } from "@aoh/rules";
import { useSyncExternalStore } from "react";
import { currentSession, endSession, onSession, startPractice, type Practice } from "../session";
import { ADVANCED } from "./advanced";
import { LESSONS } from "./lessons";
import { BLUE, commandFor, isAction, openScene, playArranged, turnsRound, type Lesson, type Point, type Scene, type ScreenFacts, type Step } from "./scenes";

/**
 * The interactive tutorial: which lesson is being played, how far it has come, and what it lets the
 * player do. A lesson's game is an ordinary game on this device (`startPractice`) that is never
 * saved; `Practice` lets the lesson hold back every command but the one its tip asks for, arrange
 * the dice and play the enemy's turn. `TutorialGuide.tsx` draws the tips.
 */
export interface Tutorial {
  readonly lesson: Lesson;
  /** The scene and the step in it being played. */
  readonly scene: number;
  readonly step: number;
  /** The step's action has been made (its show may still be playing). */
  readonly acted: boolean;
  /** How many of the enemy's actions of this step have been made. */
  readonly enemyActs: number;
  /** Goes up each time something other than the step's action was tried, so the tip can shake. */
  readonly refused: number;
  /** The tip is folded away until the next one (a free battle, where it only advises). */
  readonly folded: boolean;
  /** The lesson is over: its closing panel shows. */
  readonly over: boolean;
}

let tutorial: Tutorial | null = null;
let screen: ScreenFacts | null = null;
/** What the player has done to the camera since the step began. */
const camera = { turned: false, moved: false, zoomed: false };
let games = 0;
const listeners = new Set<() => void>();

function tell(): void {
  for (const l of listeners) l();
}

function set(next: Tutorial | null): void {
  if (next?.step !== tutorial?.step || next?.scene !== tutorial?.scene) Object.assign(camera, { turned: false, moved: false, zoomed: false });
  tutorial = next;
  tell();
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

export const useTutorial = (): Tutorial | null => useSyncExternalStore(subscribe, () => tutorial);
/** What the play screen shows; null on the draft. */
export const useScreenFacts = (): ScreenFacts | null => useSyncExternalStore(subscribe, () => screen);

export const sceneOf = (t: Tutorial): Scene => t.lesson.scenes[t.scene]!;
export const stepOf = (t: Tutorial): Step => sceneOf(t).steps[t.step]!;
/** A step that waits for the player to do something, rather than only being read. */
export const isTask = (s: Step): boolean => !!(s.action || s.until || s.enemy);

/** What the tip says and points at now. */
export interface Hint {
  readonly point?: Point;
  /** Put before the step's own words: a way back when the player has wandered off (another figure chosen, say). */
  readonly first?: string;
}

const EYE_VIEW: Point = { ui: ['[data-guide="eye-view"]'] };

export function hintFor(t: Tutorial, shows: Pick<ScreenFacts, "selected" | "eyeView" | "mode"> | null): Hint {
  const step = stepOf(t);
  const action = sceneOf(t).free ? undefined : step.action;
  const own = step.point ? { point: step.point } : {};
  if (!action || !shows) return own;
  if (shows.eyeView) return { point: EYE_VIEW, first: "Leave **Eye view** first: press [E]." };
  if ("figure" in action && shows.selected !== action.figure) return { point: { figure: action.figure }, first: "First choose this figure: **left-click** it." };
  if ((action.type === "attack" || action.type === "power") && shows.mode !== (action.ability ?? null)) {
    return action.ability
      ? { point: { ui: [`[data-guide="${action.ability}"]`] }, first: "First press the ability's button on the turn sheet." }
      : { point: { ui: ['[data-guide="attack"]'] }, first: "First press **Attack** on the turn sheet, for a normal attack." };
  }
  return own;
}

// ---------------------------------------------------------------------------
// Playing a lesson

function open(lesson: Lesson, scene: number): void {
  // Blue thinks for itself in a free battle, so each one is new.
  const seed = lesson.scenes[scene]!.free ? Math.floor(Math.random() * 2 ** 31) : 1;
  const { setup, map, ctx, state } = openScene(lesson.scenes[scene]!, seed);
  screen = null;
  set({ lesson, scene, step: 0, acted: false, enemyActs: 0, refused: 0, folded: false, over: false });
  startPractice(setup, map, ctx, state, practice(`lesson-${++games}`));
}

/** Start a lesson from its beginning, in place of any other being played. Not over an online game. */
export function startLesson(id: string): void {
  const lesson = [...LESSONS, ...ADVANCED].find((l) => l.id === id);
  if (lesson && currentSession()?.kind !== "online") open(lesson, 0);
}

function practice(key: string): Practice {
  return {
    key,
    play: (session, command) => {
      const t = tutorial;
      if (!t || t.over) return null;
      const step = stepOf(t);
      const theirs = command.player === BLUE;
      // A big figure left looking the wrong way may turn round before the attack a tip asks for.
      if (step.action?.type === "attack" && !t.acted && !theirs && turnsRound(command, session.state, session.ctx)) return applyCommand(session.state, command, session.ctx);
      if (!sceneOf(t).free && !theirs && !(step.action && !t.acted && isAction(step.action, command, session.state, session.ctx))) {
        set({ ...t, refused: t.refused + 1 });
        return null;
      }
      const result = playArranged(session.state, command, session.ctx, sceneOf(t).free ? undefined : step.want);
      if (result.ok) set(theirs ? { ...t, enemyActs: t.enemyActs + 1 } : { ...t, acted: true });
      return result;
    },
    cpu: () => {
      const t = tutorial;
      const session = currentSession();
      if (!t || t.over || !session) return "wait";
      if (sceneOf(t).free) return "think";
      const next = stepOf(t).enemy?.[t.enemyActs];
      const command = next && commandFor(next, BLUE, session.state, session.ctx);
      return command ? [command] : "wait";
    },
  };
}

// ---------------------------------------------------------------------------
// From step to step

/** Go on to the next step, the lesson's next battlefield, or its end. */
export function nextStep(): void {
  const t = tutorial;
  if (!t || t.over) return;
  window.clearTimeout(waiting);
  waiting = undefined;
  if (t.step + 1 < sceneOf(t).steps.length) {
    // A free battle ends its lesson, which counts once it is over, however its panel is closed.
    if (sceneOf(t).free && currentSession()?.state.phase === "gameOver") finished(t.lesson.id);
    set({ ...t, step: t.step + 1, acted: false, enemyActs: 0, refused: 0, folded: false });
    // A step whose goal is met already (the next figure chosen by the game itself) is passed at once.
    return checkStep();
  }
  if (t.scene + 1 < t.lesson.scenes.length) return open(t.lesson, t.scene + 1);
  finished(t.lesson.id);
  set({ ...t, over: true });
}

let waiting: number | undefined;

/** The play screen is not up (or not yet). */
const NOTHING: ScreenFacts = { at: -1, quiet: false, selected: null, eyeView: false, reach: null, mode: null, hexTip: false };

/** Has the step been done, with nothing still being shown? */
function stepDone(t: Tutorial): boolean {
  const session = currentSession();
  const step = stepOf(t);
  if (!session?.practice || !isTask(step)) return false;
  const facts = { ...(screen ?? NOTHING), camera, draftCards: typeof document !== "undefined" && document.querySelector(".draft-cards") !== null };
  // A free battle's tips follow the game, on the draft's screen too.
  if (sceneOf(t).free) return step.until?.(facts, session) ?? false;
  if (!facts.quiet || facts.at !== session.commands.length) return false;
  if (step.action) return t.acted;
  if (step.enemy) return t.enemyActs >= step.enemy.length;
  return step.until!(facts, session);
}

/** Moves on once the step is done and its figures have landed. The guide asks a few times a second. */
export function checkStep(): void {
  const t = tutorial;
  const session = currentSession();
  if (!t || !session || t.over || waiting !== undefined || !stepDone(t)) return;
  // Figures land before the next tip points anywhere.
  const landing = !sceneOf(t).free && (t.acted || t.enemyActs > 0) ? hopTime(session.lastEvents) : 0;
  if (landing === 0) return nextStep();
  waiting = window.setTimeout(() => {
    waiting = undefined;
    if (tutorial === t) nextStep();
  }, landing);
}

/** The play screen says what it shows, and null as it closes. */
export function publishScreen(next: ScreenFacts | null): void {
  screen = next;
  tell();
}

/** The camera was turned, moved or zoomed by the player (`TutorialBoard`). */
export function publishCamera(done: Partial<typeof camera>): void {
  Object.assign(camera, done);
}

export function foldTip(folded: boolean): void {
  if (tutorial) set({ ...tutorial, folded });
}

/** Leave the lesson for the main menu. */
export function leaveTutorial(): void {
  if (tutorial) endSession();
}

// However the lesson's game is closed (the Quit button, the game over panel), the lesson goes with it.
onSession(() => {
  if (tutorial && !currentSession()?.practice) {
    window.clearTimeout(waiting);
    waiting = undefined;
    set(null);
  }
});

// ---------------------------------------------------------------------------
// What the player has finished, kept in the browser

const KEY = "age-of-heroes:tutorial:v1";

interface Progress {
  readonly done: readonly string[];
  /** The menu has offered the tutorial to a new player. */
  readonly offered: boolean;
}

/** Nothing of the game's is in this browser yet: its player is new here. Read before the game keeps anything. */
const newcomer = (() => {
  try {
    return !Object.keys(localStorage).some((k) => /^(aoh\.|age-of-heroes:)/.test(k));
  } catch {
    // No storage: it could not remember having asked, and would ask every time.
    return false;
  }
})();

let progress: Progress = (() => {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<Progress> | null;
    return { done: Array.isArray(kept?.done) ? kept.done.filter((id) => typeof id === "string") : [], offered: kept?.offered === true };
  } catch {
    return { done: [], offered: false };
  }
})();

function keep(next: Progress): void {
  progress = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Kept for this visit only.
  }
  tell();
}

function finished(id: string): void {
  if (!progress.done.includes(id)) keep({ ...progress, done: [...progress.done, id] });
}

/** The lessons finished in this browser. */
export const useFinishedLessons = (): readonly string[] => useSyncExternalStore(subscribe, () => progress.done);

/** The first lesson not finished yet, or the first of all. */
export const nextLesson = (done: readonly string[]): Lesson => LESSONS.find((l) => !done.includes(l.id)) ?? LESSONS[0]!;

/** The first advanced lesson not finished yet, other than this one. */
export const nextAdvanced = (done: readonly string[], but?: Lesson): Lesson | undefined => ADVANCED.find((l) => l !== but && !done.includes(l.id));

/** Every lesson of the tutorial itself; the advanced ones are extra. */
export const allLessonsDone = (): boolean => LESSONS.every((l) => progress.done.includes(l.id));

/** Should the menu offer the tutorial? Only to a new player, and only once. */
export const mayOffer = (): boolean => newcomer && !progress.offered && progress.done.length === 0;
export const noteOffered = (): void => keep({ ...progress, offered: true });
