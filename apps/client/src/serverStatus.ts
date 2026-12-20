import { useEffect, useState } from "react";
import { normalizeServerUrl } from "./serverUrl";

/**
 * Whether the game server is awake, for the Online panel. Asking its health page also wakes a
 * free server that has gone to sleep (which takes up to a minute), so by the time the players
 * have typed their names and room code it is usually ready. Some browsers block that request from
 * the game's page (Brave's Shields do) while still letting the game connect, so if the request
 * fails the panel opens a game connection instead and closes it once it is up.
 */

/**
 * "checking" at first; "waking" while a slow answer is awaited (a sleeping server answers once it
 * is up); "retrying" after a try failed outright; "awake"; "unreachable" after a long try; "none"
 * with no address.
 */
export type ServerState = "none" | "checking" | "waking" | "retrying" | "awake" | "unreachable";

/** The server's health page for a game server address (`wss://host/ws` gives `https://host/health`), or null if it is not an address. */
export function healthUrl(serverUrl: string): string | null {
  const address = normalizeServerUrl(serverUrl);
  if (!address) return null;
  try {
    const url = new URL(address);
    if (url.protocol !== "ws:" && url.protocol !== "wss:") return null;
    url.protocol = url.protocol === "wss:" ? "https:" : "http:";
    url.pathname = url.pathname.replace(/\/ws\/?$/, "") + "/health";
    url.search = "";
    url.hash = "";
    return url.toString();
  } catch {
    return null;
  }
}

/** What `probeServer` needs from the browser, so tests can stand in for it. */
export interface ProbeIo {
  readonly fetch: (url: string, init: RequestInit) => Promise<Pick<Response, "ok" | "json">>;
  readonly socket: (url: string) => Pick<WebSocket, "addEventListener" | "close">;
}

const BROWSER: ProbeIo = {
  fetch: (url, init) => fetch(url, init),
  socket: (url) => new WebSocket(url),
};

/** How long a game connection may take to open before the try counts as failed. */
const SOCKET_MS = 30_000;

/** Whether a game connection to `address` opens: the server is up and the browser lets the game reach it. */
function socketOpens(address: string, signal: AbortSignal, io: ProbeIo): Promise<boolean> {
  return new Promise((resolve) => {
    let socket: ReturnType<ProbeIo["socket"]>;
    try {
      socket = io.socket(address);
    } catch {
      return resolve(false);
    }
    let settled = false;
    const done = (up: boolean) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      signal.removeEventListener("abort", abort);
      try {
        socket.close();
      } catch {
        // already closed
      }
      resolve(up);
    };
    const abort = () => done(false);
    const timer = setTimeout(() => done(false), SOCKET_MS);
    signal.addEventListener("abort", abort);
    socket.addEventListener("open", () => done(true));
    socket.addEventListener("error", () => done(false));
    socket.addEventListener("close", () => done(false));
  });
}

/**
 * One try at the server: its health page, or, if the browser will not let the page read it, a
 * game connection. True when the server is up.
 */
export async function probeServer(serverUrl: string, signal: AbortSignal, io: ProbeIo = BROWSER): Promise<boolean> {
  const health = healthUrl(serverUrl);
  if (!health) return false;
  try {
    const res = await io.fetch(health, { cache: "no-store", signal });
    // The server answered, but not that it is well (a 404 or an error page): try again later.
    if (!res.ok) return false;
    const body = (await res.json()) as { ok?: boolean } | null;
    return body?.ok === true;
  } catch {
    if (signal.aborted) return false;
    // The request failed outright: a sleeping server, or a browser that blocks it. A game
    // connection tells the two apart, and wakes a sleeping server too.
    return socketOpens(normalizeServerUrl(serverUrl), signal, io);
  }
}

/** After this long with no answer, say the server is waking up. */
const SLOW_MS = 2500;
/** Give up after this long (a sleeping free server takes up to about a minute). */
const PATIENCE_MS = 90_000;
/** Between tries after a failed one. */
const RETRY_MS = 5000;
/** Wait for typing to stop before asking. */
const SETTLE_MS = 600;

/** The state of the server at `serverUrl`, asked (and so woken) while `active`. */
export function useServerStatus(serverUrl: string, active: boolean): ServerState {
  const health = healthUrl(serverUrl);
  const address = normalizeServerUrl(serverUrl);
  const [state, setState] = useState<ServerState>(health ? "checking" : "none");
  useEffect(() => {
    if (!health) return setState("none");
    if (!active) return;
    setState("checking");
    const stop = new AbortController();
    const started = Date.now();
    let retry: number | undefined;
    let slow: number | undefined;
    const ask = async () => {
      slow = window.setTimeout(() => setState((s) => (s === "checking" ? "waking" : s)), SLOW_MS);
      const up = await probeServer(address, stop.signal);
      window.clearTimeout(slow);
      if (stop.signal.aborted) return;
      if (up) return setState("awake");
      if (Date.now() - started > PATIENCE_MS) return setState("unreachable");
      setState("retrying");
      retry = window.setTimeout(() => void ask(), RETRY_MS);
    };
    const settle = window.setTimeout(() => void ask(), SETTLE_MS);
    return () => {
      stop.abort();
      window.clearTimeout(settle);
      window.clearTimeout(retry);
      window.clearTimeout(slow);
    };
  }, [health, address, active]);
  return state;
}

/** What the Online panel says for each state. */
export const SERVER_STATE_TEXT: Record<ServerState, string> = {
  none: "No server set",
  checking: "Checking...",
  waking: "Waking up...",
  retrying: "Not answering yet...",
  awake: "Awake",
  unreachable: "Unreachable",
};
