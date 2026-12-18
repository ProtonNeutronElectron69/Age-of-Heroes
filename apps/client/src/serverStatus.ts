import { useEffect, useState } from "react";
import { normalizeServerUrl } from "./serverUrl";

/**
 * Whether the game server is awake, for the Online panel. Asking its health page also wakes a
 * free server that has gone to sleep (which takes up to a minute), so by the time the players
 * have typed their names and room code it is usually ready.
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
      try {
        const res = await fetch(health, { cache: "no-store", signal: stop.signal });
        const body = res.ok ? ((await res.json()) as { ok?: boolean }) : null;
        window.clearTimeout(slow);
        if (body?.ok) return setState("awake");
      } catch {
        window.clearTimeout(slow);
        if (stop.signal.aborted) return;
      }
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
  }, [health, active]);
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
