import { contextFor, isCpuSeat } from "@aoh/content";
import { BASIC_RULES_GONE, CARD_DRAFT_GONE, parseReplay, stateFromView, type Replay } from "@aoh/protocol";
import {
  applyCommand,
  createGame,
  replayGame,
  turnKey,
  type Command,
  type CommandResult,
  type GameEvent,
  type GameSetup,
  type GameState,
  type MapDefinition,
  type PlayerView,
  type RulesContext,
} from "@aoh/rules";
import { useSyncExternalStore } from "react";
import { summarize, type SaveSummary } from "./saves";

/**
 * The game being played. A local (hot-seat) session runs the rules engine in
 * the browser and is saved so a reload can continue it. An online session
 * sends commands to the game server and shows what the server says this
 * player may see.
 */
export interface Session {
  readonly kind: "local" | "online";
  /** Online: the player on this device (null for a spectator). Local: null, everyone plays here. */
  readonly me: string | null;
  readonly setup: GameSetup;
  /** The map is stored with the game, so custom maps can be resumed even if edited later. */
  readonly map: MapDefinition;
  readonly ctx: RulesContext;
  readonly state: GameState;
  readonly commands: readonly Command[];
  /** Every event so far, oldest first. */
  readonly events: readonly GameEvent[];
  /** Events produced by the most recent command. */
  readonly lastEvents: readonly GameEvent[];
  readonly error: string | null;
  /** Online: a command was sent and the server has not answered yet. Always false locally. */
  readonly pending: boolean;
  /**
   * Games with a turn timer: when the turn being played runs out of time, by this device's clock
   * (`Date.now()`), or null when no turn is timed. Hot-seat, the screen ends the turn then; online,
   * the server does. Not part of the game: a game loaded again starts the turn's time afresh.
   */
  readonly turnEndsAt: number | null;
  /** Which turn `turnEndsAt` belongs to (`turnKey`). */
  readonly clockKey: string | null;
  /** A tutorial lesson's game (`tutorial/`): never saved, and the lesson has a say in each command. */
  readonly practice?: Practice;
}

/** What a tutorial lesson decides about its game. */
export interface Practice {
  /** A new one for each battlefield a lesson sets up, so the play screen starts afresh on it. */
  readonly key: string;
  /** Makes a command, or refuses it (null) when it is not what the lesson has asked for. */
  readonly play: (session: Session, command: Command) => CommandResult | null;
  /**
   * What the CPU's seat does next: the lesson's own commands, "wait" while it is the player's step,
   * or "think" where it plays as in any game.
   */
  readonly cpu: () => readonly Command[] | "wait" | "think";
}

/** Hot-seat: the turn's time runs from when the turn began here, and starts again with each new turn. */
function localClock(previous: Session | null, state: GameState): Pick<Session, "turnEndsAt" | "clockKey"> {
  const minutes = state.config.turnTimer;
  // The CPU has no clock: its turns are slowed down for people to follow.
  const key = minutes && !isCpu(state, state.active?.player) ? turnKey(state) : null;
  if (!key) return { turnEndsAt: null, clockKey: null };
  if (previous?.clockKey === key && previous.turnEndsAt !== null) return { turnEndsAt: previous.turnEndsAt, clockKey: key };
  return { turnEndsAt: Date.now() + minutes! * 60_000, clockKey: key };
}

/** Online: the server says how long the turn has left when it sends the game. */
function serverClock(state: GameState, turnEndsIn: number | undefined): Pick<Session, "turnEndsAt" | "clockKey"> {
  return turnEndsIn === undefined ? { turnEndsAt: null, clockKey: null } : { turnEndsAt: Date.now() + turnEndsIn, clockKey: turnKey(state) };
}

const SAVE_KEY = "age-of-heroes:save:v2";

let session: Session | null = null;
const listeners = new Set<() => void>();

function emit(): void {
  for (const l of listeners) l();
}

function save(): void {
  if (session?.kind === "online") return; // online games live on the server
  if (session?.practice) return; // a lesson leaves the unfinished game kept here alone
  try {
    if (session) {
      const saved: SavedGame = {
        setup: session.setup,
        map: session.map,
        commands: [...session.commands],
        summary: summarize(session.state, session.map),
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(saved));
    } else {
      localStorage.removeItem(SAVE_KEY);
    }
  } catch {
    // Storage can be unavailable (private mode); the game still works.
  }
}

export function startGame(setup: GameSetup, map: MapDefinition): void {
  const ctx = contextFor(map).ctx;
  const { state, events } = createGame(setup, ctx);
  session = {
    kind: "local",
    me: null,
    setup,
    map,
    ctx,
    state,
    commands: [],
    events,
    lastEvents: events,
    error: null,
    pending: false,
    ...localClock(null, state),
  };
  save();
  emit();
}

/** Start a tutorial lesson's game, set up as the lesson wants it. The unfinished game kept in the browser stays as it is. */
export function startPractice(setup: GameSetup, map: MapDefinition, ctx: RulesContext, state: GameState, practice: Practice): void {
  if (session?.kind === "online") return;
  session = { kind: "local", me: null, setup, map, ctx, state, commands: [], events: [], lastEvents: [], error: null, pending: false, turnEndsAt: null, clockKey: null, practice };
  emit();
}

// ---------------------------------------------------------------------------
// Online sessions (driven by online.ts)

let remoteSend: ((command: Command) => boolean) | null = null;

/** online.ts registers how commands reach the server (false when there is no connection). */
export function connectRemote(send: (command: Command) => boolean): void {
  remoteSend = send;
}

/**
 * Apply a game update from the server: one move's events, or (for a snapshot after
 * joining or reconnecting) the whole log so far, which replaces the one shown.
 */
export function applyServerGame(
  map: MapDefinition,
  me: string | null,
  view: PlayerView,
  events: GameEvent[],
  snapshot = false,
  turnEndsIn?: number,
): void {
  const state = stateFromView(view);
  if (!session || session.kind !== "online") {
    const ctx = contextFor(map).ctx;
    const setup: GameSetup = {
      seed: 0,
      mapId: map.id,
      roundLimit: state.config.roundLimit,
      players: state.players.map((p) => ({ id: p.id, name: p.name, color: p.color })),
    };
    session = {
      kind: "online",
      me,
      setup,
      map,
      ctx,
      state,
      commands: [],
      events,
      // A catch-up is history: do not replay its dice.
      lastEvents: snapshot ? [] : events,
      error: null,
      pending: false,
      ...serverClock(state, turnEndsIn),
    };
  } else {
    session = {
      ...session,
      me,
      state,
      events: snapshot ? events : [...session.events, ...events],
      lastEvents: snapshot ? [] : events,
      error: null,
      pending: false,
      ...serverClock(state, turnEndsIn),
    };
  }
  emit();
}

export function setSessionError(message: string): void {
  if (!session) return;
  session = { ...session, error: message, pending: false };
  emit();
}

/** Is this seat played by the computer? */
export const isCpu = isCpuSeat;

/** May the people at this device act for `player`? On one device yes, but for the seats the CPU plays. */
export function canControl(s: Session, player: string | null | undefined): boolean {
  if (!player) return false;
  return s.kind === "local" ? !isCpu(s.state, player) : s.me === player;
}

/**
 * The one person this screen belongs to: online this device's player; on one device the only
 * person in a game against CPUs, who has nobody to hide anything from. Null when the screen is
 * passed round, or for a spectator.
 */
export function onlyViewer(s: Session): string | null {
  if (s.kind === "online") return s.me;
  const people = s.state.players.filter((p) => !p.cpu);
  return people.length === 1 ? people[0]!.id : null;
}

/** The full record of a game on this device, for a save. (Online, the host asks the server for it: `requestSave`.) */
export function recordOf(s: Session): Replay {
  return { formatVersion: 1, setup: s.setup, map: s.map, commands: [...s.commands] };
}

export function dispatch(command: Command): boolean {
  if (!session) return false;
  if (session.kind === "online") {
    if (session.pending) return false;
    if (!remoteSend?.(command)) {
      session = { ...session, error: "Not connected to the game server. Try again once the connection is back." };
      emit();
      return false;
    }
    session = { ...session, pending: true, error: null };
    emit();
    return true;
  }
  const result = session.practice ? session.practice.play(session, command) : applyCommand(session.state, command, session.ctx);
  if (!result) return false;
  if (!result.ok) {
    session = { ...session, error: result.error };
    emit();
    return false;
  }
  session = {
    ...session,
    state: result.state,
    commands: [...session.commands, command],
    events: [...session.events, ...result.events],
    lastEvents: result.events,
    error: null,
    ...localClock(session, result.state),
  };
  save();
  emit();
  return true;
}

export function clearError(): void {
  if (session?.error) {
    session = { ...session, error: null };
    emit();
  }
}

/** Close a hot-seat game (and drop its save). Online games are left through online.ts, and a tutorial lesson leaves the save alone. */
export function endSession(): void {
  if (session?.kind === "online") return endOnlineSession();
  if (session?.practice) {
    session = null;
    return emit();
  }
  session = null;
  save();
  emit();
}

/** Drop the online game from this device (the server keeps running it). */
export function endOnlineSession(): void {
  if (session?.kind !== "online") return;
  session = null;
  emit();
}

interface SavedGame {
  setup: GameSetup;
  map: MapDefinition;
  commands: Command[];
  /** Absent in saves from before named saves existed. */
  summary?: SaveSummary;
}

/** The unfinished hot-seat game from an earlier visit (kept automatically), if there is one. */
export function savedGame(): SavedGame | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    const saved = raw ? (JSON.parse(raw) as SavedGame) : null;
    // A game kept from the Basic rules, which are no longer in the game, cannot be continued.
    if (saved && (saved.setup as { mode?: string }).mode === "basic") return null;
    return saved;
  } catch {
    return null;
  }
}

/** Continue the game kept automatically from an earlier visit. */
export function resumeSavedGame(): boolean {
  const saved = savedGame();
  if (!saved) return false;
  if (loadGame(saved) === null) return true;
  // It no longer replays (made by an older version of the rules): drop it.
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // ignore
  }
  emit();
  return false;
}

/**
 * Start playing a game from its record (a named save, a save file or a
 * replay): every command is replayed, so it picks up exactly where it was.
 * The loaded game becomes the one kept automatically. Returns an error
 * message, or null when it worked.
 */
export function loadGame(given: { setup: GameSetup; map: MapDefinition; commands: readonly Command[] }): string | null {
  try {
    // Read it as a game file, which refuses games from rules that are no longer in the game.
    const record = parseReplay({ formatVersion: 1, setup: given.setup, map: given.map, commands: given.commands });
    const ctx = contextFor(record.map).ctx;
    const { state, events } = replayGame(record.setup, record.commands, ctx);
    session = {
      kind: "local",
      me: null,
      setup: record.setup,
      map: record.map,
      ctx,
      state,
      commands: [...record.commands],
      events,
      lastEvents: [],
      error: null,
      pending: false,
      ...localClock(null, state),
    };
    save();
    emit();
    return null;
  } catch (e) {
    const detail = e instanceof Error ? e.message : String(e);
    if (detail === BASIC_RULES_GONE || detail === CARD_DRAFT_GONE) return detail;
    return `This game could not be loaded. It may come from an older version of the rules. (${detail})`;
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The game being played now, for code outside React. */
export const currentSession = (): Session | null => session;

/** Hear of every change to the session; returns a function that stops it. */
export const onSession = subscribe;

export function useSession(): Session | null {
  return useSyncExternalStore(subscribe, () => session);
}
