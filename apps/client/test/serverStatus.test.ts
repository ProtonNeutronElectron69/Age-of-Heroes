import { describe, expect, it } from "vitest";
import { probeServer, type ProbeIo } from "../src/serverStatus";

/** A stand-in for the browser: what the health page answers (or that the request is blocked), and whether a game connection opens. */
function browser(health: { ok: boolean; body?: unknown } | "blocked", socket: "opens" | "fails" | "none" = "none") {
  const made: string[] = [];
  let closed = 0;
  const io: ProbeIo = {
    fetch: async () => {
      if (health === "blocked") throw new TypeError("Failed to fetch");
      return { ok: health.ok, json: async () => health.body ?? null };
    },
    socket: (url) => {
      made.push(url);
      const listeners: Record<string, (() => void)[]> = {};
      queueMicrotask(() => {
        if (socket === "opens") listeners.open?.forEach((f) => f());
        if (socket === "fails") listeners.error?.forEach((f) => f());
      });
      return {
        addEventListener: (type: string, f: () => void) => void (listeners[type] ??= []).push(f),
        close: () => void (closed += 1),
      } as unknown as WebSocket;
    },
  };
  return { io, made, closed: () => closed };
}

const SERVER = "wss://game-server.example/ws";

describe("asking whether the game server is up", () => {
  it("reads the health page, and opens no game connection when it answers", async () => {
    const b = browser({ ok: true, body: { ok: true, rooms: 0 } });
    expect(await probeServer(SERVER, new AbortController().signal, b.io)).toBe(true);
    expect(b.made).toEqual([]);
  });

  it("counts an answer that is not the health page's as not up yet", async () => {
    const b = browser({ ok: false });
    expect(await probeServer(SERVER, new AbortController().signal, b.io)).toBe(false);
    expect(b.made).toEqual([]);
  });

  it("opens a game connection when the browser blocks the health page, and closes it once it is up", async () => {
    const b = browser("blocked", "opens");
    expect(await probeServer(SERVER, new AbortController().signal, b.io)).toBe(true);
    expect(b.made).toEqual([SERVER]);
    expect(b.closed()).toBe(1);
  });

  it("is not up when neither the health page nor a game connection gets through", async () => {
    const b = browser("blocked", "fails");
    expect(await probeServer(SERVER, new AbortController().signal, b.io)).toBe(false);
  });

  it("tries nothing more once the panel has closed, or without an address", async () => {
    const stop = new AbortController();
    stop.abort();
    const b = browser("blocked", "opens");
    expect(await probeServer(SERVER, stop.signal, b.io)).toBe(false);
    expect(await probeServer("", new AbortController().signal, b.io)).toBe(false);
    expect(b.made).toEqual([]);
  });
});
