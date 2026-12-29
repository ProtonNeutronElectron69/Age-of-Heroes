import { CLIENT_SILENCE_MS, GAME_BUILD, HEARTBEAT_MS, type ClientMessage, type Replay, type RoomCpu, type RoomInfo, type RoomSettings, type ServerMessage } from "@aoh/protocol";
import type { Command, CpuDifficulty, MapDefinition } from "@aoh/rules";
import { useSyncExternalStore } from "react";
import { askCpu, restCpu } from "./cpu/brain";
import { builtServerUrl, normalizeServerUrl } from "./serverUrl";
import { applyServerGame, connectRemote, endOnlineSession, setSessionError } from "./session";
import { cpuPaceMs, getDisplay } from "./settings";

export { builtServerUrl, normalizeServerUrl };

/**
 * The connection to the game server: lobby state before the game, and the
 * pipe for commands and updates during it. Reconnects on its own, using the
 * secret token the server gave this player, so a dropped connection or a page
 * reload puts the player back in their seat. A beat every HEARTBEAT_MS keeps the
 * connection (and a free server) awake and finds a dead one. The host's browser
 * keeps the server's automatic saves, so a room the server loses (a restart)
 * comes back under its old code, and everyone else's seat with it.
 */

export type OnlineStatus = "idle" | "connecting" | "lobby" | "playing";

export interface OnlineState {
  readonly status: OnlineStatus;
  readonly serverUrl: string;
  readonly code: string | null;
  /** This device's player id, or null when watching. */
  readonly me: string | null;
  readonly room: RoomInfo | null;
  readonly map: MapDefinition | null;
  readonly connected: boolean;
  readonly error: string | null;
  /** This device came to play (create, join or resume), not just to watch. */
  readonly wantsSeat: boolean;
  /**
   * The latest attack show and the players still watching it (`show` is the game's event count
   * once the attack happened). The next move waits until nobody is.
   */
  readonly watching: { readonly show: number; readonly waiting: readonly string[] } | null;
  /** What a CPU player is about to do, and how it will then face; `at` is the game's event count before it happens. */
  readonly cpuNext: { readonly at: number; readonly command: Command; readonly facing: number | null } | null;
  /** The figure the acting player has chosen on their own screen (null once none can act), and the turn (`turnKey`) it was chosen in. */
  readonly chosen: { readonly turn: string; readonly figure: string | null } | null;
  /** How many times the server has sent the whole game: a new one means this device is (back) in its seat with the game going on. */
  readonly catchUps: number;
  /** What is happening to the connection, for the screen to say (the server restarting, a game coming back). */
  readonly notice: string | null;
  /** The server refused this copy of the game as a different version: offer to reload. */
  readonly outdated: boolean;
  /** Players who are not connected, and when they went (this device's clock, ms since 1970). */
  readonly away: Readonly<Record<string, number>>;
}

/** When each away player went, on this device's clock, from the room's `awayFor`. */
function awayIn(room: RoomInfo): Record<string, number> {
  const now = Date.now();
  return Object.fromEntries(room.members.filter((m) => !m.connected).map((m) => [m.playerId, now - (m.awayFor ?? 0)]));
}

const SEAT_KEY = "age-of-heroes:online:v1";
const SERVER_KEY = "age-of-heroes:server:v1";
const NAME_KEY = "age-of-heroes:name:v1";
/** Close code the server uses when a newer connection takes over the same seat. */
const REPLACED = 4000;

const AUTOSAVE_KEY = "age-of-heroes:online-autosave:v1";

interface SavedSeat {
  serverUrl: string;
  code: string;
  token: string;
  /** When this seat was last in its room (ms since 1970): only a recent seat waits for a lost room to come back. */
  seen?: number;
}

/** The host's latest automatic save of their online game, to bring it back if the server loses the room. */
interface Autosave {
  code: string;
  /** The host's player id in the game. */
  me: string;
  record: Replay;
}

/** A lost room is waited for (players) or brought back (the host) only if the seat was in it this recently. */
const RECENT_MS = 30 * 60_000;
/** How long the other players wait for the host to bring a lost room back, trying every RECOVER_RETRY_MS. */
const RECOVER_PATIENCE_MS = 3 * 60_000;
const RECOVER_RETRY_MS = 3000;

function readJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): void {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, typeof value === "string" ? value : JSON.stringify(value));
  } catch {
    // Storage unavailable: online play still works, it just cannot rejoin after a reload.
  }
}

/** The server to use: the last one typed in, else the one this build was made for (`builtServerUrl`). */
export function defaultServerUrl(): string {
  try {
    const last = localStorage.getItem(SERVER_KEY);
    if (last) return last;
  } catch {
    // ignore
  }
  return builtServerUrl();
}

/** The name this device last played under online. */
export function savedName(): string {
  try {
    return localStorage.getItem(NAME_KEY) ?? "";
  } catch {
    return "";
  }
}

let state: OnlineState = {
  status: "idle",
  serverUrl: "",
  code: null,
  me: null,
  room: null,
  map: null,
  connected: false,
  error: null,
  wantsSeat: false,
  watching: null,
  cpuNext: null,
  chosen: null,
  catchUps: 0,
  notice: null,
  outdated: false,
  away: {},
};
const listeners = new Set<() => void>();
let socket: WebSocket | null = null;
/** What to send whenever the socket (re)opens. */
let hello: ClientMessage | null = null;
let retries = 0;
let retryTimer: number | null = null;
let leaving = false;
/** True from opening a socket until the server says which room we are in. */
let awaitingWelcome = false;
/** When the current attempt to get into a room began. */
let connectStarted = 0;
/** When anything was last heard from the server on the open socket. */
let lastHeard = 0;
let heartbeat: number | null = null;
/** Waiting for the host to bring back a room the server lost: since when. */
let recoveringSince: number | null = null;
/** How long to keep trying to reach a server before giving up. A sleeping free server can take a minute to wake. */
const CONNECT_PATIENCE_MS = 90_000;

function set(patch: Partial<OnlineState>): void {
  state = { ...state, ...patch };
  for (const l of listeners) l();
}

function send(message: ClientMessage): boolean {
  if (!socket || socket.readyState !== WebSocket.OPEN) return false;
  socket.send(JSON.stringify(message));
  return true;
}

connectRemote((command) => send({ t: "command", command }));

function open(url: string, first: ClientMessage): void {
  leaving = false;
  hello = first;
  if (retryTimer !== null) window.clearTimeout(retryTimer);
  retryTimer = null;
  socket?.close();
  let ws: WebSocket;
  try {
    ws = new WebSocket(url);
  } catch {
    set({ status: "idle", error: "That server address is not valid" });
    return;
  }
  socket = ws;
  set({ serverUrl: url, connected: false, error: null, status: state.status === "idle" ? "connecting" : state.status });
  ws.onopen = () => {
    retries = 0;
    awaitingWelcome = true;
    lastHeard = Date.now();
    set({ connected: true });
    if (hello) send(hello);
    startHeartbeat(ws);
  };
  ws.onmessage = (e) => {
    lastHeard = Date.now();
    let msg: ServerMessage;
    try {
      msg = JSON.parse(String(e.data)) as ServerMessage;
    } catch {
      return;
    }
    receive(msg);
  };
  ws.onclose = (e) => {
    if (socket !== ws) return;
    dropped(url, first, e.code);
  };
}

/** Beat every HEARTBEAT_MS while the socket is open; a socket the server has gone quiet on is dropped. */
function startHeartbeat(ws: WebSocket): void {
  stopHeartbeat();
  heartbeat = window.setInterval(() => {
    if (socket !== ws || ws.readyState !== WebSocket.OPEN) return stopHeartbeat();
    if (Date.now() - lastHeard > CLIENT_SILENCE_MS) {
      // Nothing back for a long time: the connection is dead even if the browser has not noticed.
      ws.onclose = null;
      ws.close();
      dropped(state.serverUrl, hello ?? { t: "beat" }, 0);
      return;
    }
    send({ t: "beat" });
  }, Math.min(HEARTBEAT_MS, CLIENT_SILENCE_MS / 3));
}

function stopHeartbeat(): void {
  if (heartbeat !== null) window.clearInterval(heartbeat);
  heartbeat = null;
}

/** The connection went away: come back to the same seat (or keep watching) after a short, growing delay. */
function dropped(url: string, first: ClientMessage, code: number): void {
  stopHeartbeat();
  set({ connected: false });
  if (leaving || state.status === "idle") return;
  if (code === REPLACED) {
    // The same seat was opened in another tab or window; let that one have it.
    disconnect(false);
    set({ error: "This seat was opened in another tab or window." });
    return;
  }
  retries += 1;
  if (state.status === "connecting" && recoveringSince === null && Date.now() - connectStarted > CONNECT_PATIENCE_MS) {
    // Never got in: the address is wrong or the server is down. Stop and say so.
    disconnect();
    set({ error: `Could not reach a game server at ${url}` });
    return;
  }
  const delay = Math.min(10000, 500 * 2 ** Math.min(retries, 5));
  retryTimer = window.setTimeout(() => open(url, hello ?? first), delay);
}

/** Try again now rather than wait out the delay: the network is back, or the player has come back to the tab. */
function reconnectNow(): void {
  if (retryTimer === null || state.connected || leaving || state.status === "idle") return;
  window.clearTimeout(retryTimer);
  retryTimer = null;
  open(state.serverUrl, hello ?? { t: "beat" });
}
if (typeof window !== "undefined") {
  window.addEventListener("online", reconnectNow);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") reconnectNow();
  });
}

/** A spot another player pointed at with the P key (board coordinates). Pings are not part of the game. */
export interface Ping {
  readonly player: string;
  readonly at: { readonly x: number; readonly y: number; readonly z: number };
}
const pingListeners = new Set<(ping: Ping) => void>();
let pingsHeard = 0;

/** Hear other players' pings; returns a function that stops listening. */
export function onPing(listener: (ping: Ping) => void): () => void {
  pingListeners.add(listener);
  return () => pingListeners.delete(listener);
}

/** Point at a spot on the board for the other players. False if this device is not in its seat to send it from. */
export function sendPing(at: Ping["at"]): boolean {
  return !awaitingWelcome && send({ t: "ping", at: { x: at.x, y: at.y, z: at.z } });
}

/**
 * Tell the other players which figure this player has chosen to act with (null once none can act).
 * Not before the server has given this device its seat (back): it would refuse, and a refusal while
 * waiting for the seat means there is none.
 */
export function sendChosen(figure: string | null): boolean {
  return !awaitingWelcome && send({ t: "chosen", figure });
}

/** Tell everyone this player has finished watching an attack show, or wants to skip it. */
export function sendWatched(show: number): boolean {
  return !awaitingWelcome && send({ t: "watched", show });
}

function receive(msg: ServerMessage): void {
  switch (msg.t) {
    case "welcome": {
      awaitingWelcome = false;
      if (msg.build !== GAME_BUILD && msg.build !== "dev" && GAME_BUILD !== "dev") {
        // A server built from other rules (perhaps not yet updated): playing on would go wrong.
        return outdated();
      }
      recoveringSince = null;
      if (msg.token) {
        write(SEAT_KEY, { serverUrl: state.serverUrl, code: msg.code, token: msg.token, seen: Date.now() } satisfies SavedSeat);
        hello = { t: "rejoin", code: msg.code, token: msg.token, build: GAME_BUILD };
      } else {
        hello = { t: "spectate", code: msg.code, build: GAME_BUILD };
      }
      write(SERVER_KEY, state.serverUrl);
      set({
        code: msg.code,
        me: msg.playerId,
        room: msg.room,
        away: awayIn(msg.room),
        map: msg.map,
        status: msg.room.started ? "playing" : "lobby",
        error: null,
        notice: null,
      });
      return;
    }
    case "room":
      set({ room: msg.room, away: awayIn(msg.room) });
      return;
    case "game":
      if (state.map) applyServerGame(state.map, state.me, msg.view, msg.events, msg.snapshot, msg.turnEndsIn);
      set({ status: "playing", ...(msg.snapshot ? { catchUps: state.catchUps + 1 } : {}) });
      return;
    case "saved":
      // Every save the host gets is kept, to bring the game back if the server loses the room.
      if (state.code && state.me) write(AUTOSAVE_KEY, { code: state.code, me: state.me, record: msg.record } satisfies Autosave);
      if (msg.auto) return;
      saveWaiter?.resolve(msg.record);
      saveWaiter = null;
      return;
    case "closing":
      set({ notice: "The game server is restarting. Your game will be back in a moment." });
      return;
    case "beat":
      return;
    case "ping":
      pingsHeard += 1;
      // For browser tests: how many pings from other players this page has heard.
      window.__aohPingsHeard = pingsHeard;
      for (const l of pingListeners) l({ player: msg.player, at: msg.at });
      return;
    case "chosen":
      set({ chosen: { turn: msg.turn, figure: msg.figure } });
      return;
    case "watching":
      set({ watching: { show: msg.show, waiting: msg.waiting } });
      return;
    case "think":
      void thinkFor(msg);
      return;
    case "cpuNext":
      set({ cpuNext: { at: msg.at, command: msg.command, facing: msg.facing } });
      return;
    case "error":
      if (msg.reason === "outdated") return outdated(msg.message);
      if (msg.reason === "noRoom" && awaitingWelcome && hello?.t === "spectate" && state.code === hello.code && knock("The game server restarted. Waiting for the game to come back...")) return;
      if (msg.reason === "noRoom" && awaitingWelcome && hello?.t === "rejoin") {
        if (recover(hello.code)) return;
        // A game left long ago, or one its host never brought back: say so plainly. A seat waited
        // on this visit is kept, so "Rejoin" in the menu can try again once the host is back.
        const waited = state.notice !== null;
        const code = hello.code;
        disconnect(!waited);
        set({
          error: waited
            ? `Room ${code} has not come back yet: its host has to reconnect first. Try "Rejoin" again later.`
            : `Your last online game (room ${code}) has ended.`,
        });
        return;
      }
      if (saveWaiter) {
        saveWaiter.reject(new Error(msg.message));
        saveWaiter = null;
        return;
      }
      if (state.status === "connecting" || awaitingWelcome) {
        // Joining failed (no such room, room full, the game was cleared...): give up rather than retry.
        disconnect();
        set({ error: msg.message });
      } else if (state.status === "playing") {
        setSessionError(msg.message);
      } else {
        set({ error: msg.message });
      }
      return;
  }
}

/** The server asks this browser what a CPU player does next: it leaves the thinking to the players' own machines. */
async function thinkFor({ id, player, view, seed }: Extract<ServerMessage, { t: "think" }>): Promise<void> {
  if (!state.map) return;
  const commands = await askCpu(state.map, view, player, seed).catch((e: unknown) => {
    console.error("The CPU could not think of a move", e);
    return [];
  });
  send({ t: "thought", id, commands, pace: cpuPaceMs(), follow: getDisplay().cpuFollow });
}

/** This copy of the game and the server are different versions: stop, and offer to reload. */
function outdated(message?: string): void {
  disconnect(false);
  set({
    outdated: true,
    error:
      message ??
      "This copy of the game and the game server are different versions. Reload the page to get the latest one; if that does not help, the server is still updating, so try again in a few minutes.",
  });
}

/**
 * The room this seat was in is gone: the server lost it (a restart). The host's browser brings it
 * back from its latest automatic save, under the same code; everyone else keeps knocking until it
 * is back, then gets their seat again from their old token. Only for a seat in use lately: an old
 * game left long ago stays gone. False if there is nothing to wait for.
 */
function recover(code: string): boolean {
  const seat = savedSeat();
  if (!seat || seat.code !== code || Date.now() - (seat.seen ?? 0) > RECENT_MS) return false;
  const saved = readJson<Autosave>(AUTOSAVE_KEY);
  if (saved && saved.code === code) {
    // The host: open the room again from the save. Its old code goes with it.
    awaitingWelcome = true;
    recoveringSince ??= Date.now();
    set({ notice: "The game server restarted. Bringing your game back..." });
    hello = { t: "resume", record: saved.record, playerId: saved.me, code, build: GAME_BUILD };
    send(hello);
    return true;
  }
  return knock("The game server restarted. Waiting for the host to bring the game back...");
}

/** Knock on a lost room again shortly, on a fresh connection, until it is back or RECOVER_PATIENCE_MS has passed. */
function knock(notice: string): boolean {
  recoveringSince ??= Date.now();
  if (Date.now() - recoveringSince > RECOVER_PATIENCE_MS) {
    recoveringSince = null;
    return false;
  }
  set({ notice });
  const url = state.serverUrl;
  const again = hello!;
  socket?.close();
  socket = null;
  stopHeartbeat();
  retryTimer = window.setTimeout(() => open(url, again), RECOVER_RETRY_MS);
  return true;
}

function begin(url: string, first: ClientMessage, name?: string, wantsSeat = true): void {
  const address = normalizeServerUrl(url);
  if (!address) {
    set({ error: "Enter the game server's address first" });
    return;
  }
  if (name !== undefined) write(NAME_KEY, name);
  connectStarted = Date.now();
  retries = 0;
  recoveringSince = null;
  set({ status: "connecting", error: null, notice: null, outdated: false, wantsSeat });
  open(address, first);
}

export function createRoom(url: string, name: string, settings: RoomSettings): void {
  begin(url, { t: "create", name, settings, build: GAME_BUILD }, name);
}

export function joinRoom(url: string, code: string, name: string): void {
  begin(url, { t: "join", code, name, build: GAME_BUILD }, name);
}

export function spectateRoom(url: string, code: string): void {
  begin(url, { t: "spectate", code, build: GAME_BUILD }, undefined, false);
}

/** Open a room for a saved game, playing `playerId`'s army. Others join with the code and pick theirs. */
export function resumeRoom(url: string, record: Replay, playerId: string): void {
  begin(url, { t: "resume", record, playerId, build: GAME_BUILD });
}

/** In a resumed room: take one of the saved armies. */
export function claimArmy(playerId: string): void {
  if (!send({ t: "claim", playerId })) set({ error: "Not connected to the game server" });
}

let saveWaiter: { resolve: (record: Replay) => void; reject: (err: Error) => void } | null = null;

/** Host only: ask the server for the whole game, to download and resume later. */
export function requestSave(): Promise<Replay> {
  return new Promise((resolve, reject) => {
    if (saveWaiter) return reject(new Error("Already saving"));
    if (!send({ t: "save" })) return reject(new Error("Not connected to the game server"));
    const timer = window.setTimeout(() => {
      saveWaiter = null;
      reject(new Error("The server did not answer; try again"));
    }, 15000);
    saveWaiter = {
      resolve: (record) => {
        window.clearTimeout(timer);
        resolve(record);
      },
      reject: (err) => {
        window.clearTimeout(timer);
        reject(err);
      },
    };
  });
}

/** Is this device the host of the online game it is in? */
export function isOnlineHost(s: OnlineState = state): boolean {
  return s.me !== null && (s.room?.members.some((m) => m.host && m.playerId === s.me) ?? false);
}

/** A seat from an earlier visit, if any. */
export function savedSeat(): SavedSeat | null {
  return readJson<SavedSeat>(SEAT_KEY);
}

export function rejoinSaved(): boolean {
  const seat = savedSeat();
  if (!seat) return false;
  begin(seat.serverUrl, { t: "rejoin", code: seat.code, token: seat.token, build: GAME_BUILD });
  return true;
}

/** Host only: the CPU players in the game, in place of the ones there were. */
export function setRoomCpus(seats: readonly RoomCpu[], difficulty: CpuDifficulty): void {
  if (!send({ t: "cpus", seats: [...seats], difficulty })) set({ error: "Not connected to the game server" });
}

/** Hold the CPU players' actions, or let them go on, for everyone in the game. */
export function pauseCpus(on: boolean): void {
  send({ t: "pauseCpus", on });
}

export function startRoom(): void {
  if (!send({ t: "start" })) set({ error: "Not connected to the game server" });
}

function disconnect(forgetSeat = true): void {
  leaving = true;
  awaitingWelcome = false;
  if (retryTimer !== null) window.clearTimeout(retryTimer);
  retryTimer = null;
  socket?.close();
  socket = null;
  hello = null;
  retries = 0;
  recoveringSince = null;
  stopHeartbeat();
  if (forgetSeat) write(SEAT_KEY, null);
  set({ status: "idle", code: null, me: null, room: null, map: null, connected: false, error: null, watching: null, cpuNext: null, chosen: null, notice: null, outdated: false, away: {} });
  restCpu();
  endOnlineSession();
}

/** Leave the room (conceding if the game is under way) and forget the seat and the host's automatic save. */
export function leaveOnline(): void {
  send({ t: "leave" });
  write(AUTOSAVE_KEY, null);
  disconnect();
}

/** Back to the menu after a finished game, without conceding anything. */
export function closeOnline(): void {
  write(AUTOSAVE_KEY, null);
  disconnect();
}

/**
 * The host's latest automatic save of an online game this browser hosted and did not leave, if
 * any: the menu offers to resume it in a new room (when the server lost it and it did not come
 * back by itself).
 */
export function lastOnlineSave(): Replay | null {
  return readJson<Autosave>(AUTOSAVE_KEY)?.record ?? null;
}

export function clearOnlineError(): void {
  set({ error: null });
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useOnline(): OnlineState {
  return useSyncExternalStore(subscribe, () => state);
}
