import { createServer, type Server } from "node:http";
import { SERVER_SILENCE_MS, type ServerMessage } from "@aoh/protocol";
import { WebSocketServer, type WebSocket } from "ws";
import { RoomManager, type Connection } from "./rooms";

export interface GameServerOptions {
  /** Port to listen on (0 picks a free one). */
  readonly port: number;
  readonly host?: string;
  /** Browser origins allowed to connect; empty allows any. */
  readonly allowedOrigins?: readonly string[];
  /** Cut a connection heard nothing on for this long (default SERVER_SILENCE_MS; tests shorten it). */
  readonly silenceMs?: number;
}

export interface GameServer {
  readonly port: number;
  readonly rooms: RoomManager;
  /** Shut down: each host is sent the game to keep, everyone is told, and the connections close. */
  close(): Promise<void>;
}

/** Most bytes in one message (a large custom map fits comfortably). */
const MAX_MESSAGE_BYTES = 1024 * 1024;
/** How long a shutdown waits for connections to close, so the hosts' saves get through. */
const SHUTDOWN_GRACE_MS = 1000;
/** Messages allowed per connection per second before it is cut off. */
const MAX_MESSAGES_PER_SECOND = 40;

/**
 * HTTP server with a health check at /health and the game WebSocket at /ws.
 */
export function startGameServer(options: GameServerOptions): Promise<GameServer> {
  const rooms = new RoomManager();
  const http: Server = createServer((req, res) => {
    if (req.url === "/health") {
      // Any page may read it: the game's Online panel asks it (which also wakes a sleeping server) to say whether the server is up.
      res.writeHead(200, { "content-type": "application/json", "access-control-allow-origin": "*", "cache-control": "no-store" });
      res.end(JSON.stringify({ ok: true, rooms: rooms.roomCount }));
      return;
    }
    res.writeHead(404, { "content-type": "text/plain" });
    res.end("Age of Heroes game server. Connect a WebSocket to /ws.");
  });

  const allowed = new Set(options.allowedOrigins ?? []);
  const wss = new WebSocketServer({
    server: http,
    path: "/ws",
    maxPayload: MAX_MESSAGE_BYTES,
    verifyClient: (info: { origin: string }) => allowed.size === 0 || allowed.has((info.origin ?? "").toLowerCase()),
  });

  /** When each connection last sent anything: clients send a beat every HEARTBEAT_MS. */
  const heard = new Map<WebSocket, number>();
  const silenceMs = options.silenceMs ?? SERVER_SILENCE_MS;

  wss.on("connection", (socket: WebSocket) => {
    heard.set(socket, Date.now());
    const conn: Connection = {
      send: (message: ServerMessage) => {
        if (socket.readyState === socket.OPEN) socket.send(JSON.stringify(message));
      },
      close: () => socket.close(4000, "Replaced by a newer connection"),
    };
    let windowStart = Date.now();
    let count = 0;
    socket.on("message", (data: Buffer, isBinary: boolean) => {
      const now = Date.now();
      heard.set(socket, now);
      if (now - windowStart > 1000) {
        windowStart = now;
        count = 0;
      }
      if (++count > MAX_MESSAGES_PER_SECOND) {
        socket.close(4008, "Too many messages");
        return;
      }
      if (isBinary) return;
      rooms.handle(conn, data.toString("utf8"));
    });
    socket.on("close", () => {
      heard.delete(socket);
      rooms.disconnect(conn);
    });
  });

  // A connection that has gone quiet (a sleeping laptop, a lost network) is cut, so the player
  // shows as away and their seat is free to come back to.
  const listener = setInterval(() => {
    const now = Date.now();
    for (const [socket, at] of heard) if (now - at > silenceMs) socket.terminate();
  }, Math.min(10_000, Math.max(50, silenceMs / 3)));
  listener.unref();

  const sweeper = setInterval(() => rooms.sweep(), 60 * 1000);
  sweeper.unref();
  // Turn timers: end any turn whose time has run out.
  const clock = setInterval(() => rooms.tick(), 1000);
  clock.unref();
  // CPU players: their next step, often enough that the pace they keep feels even.
  const cpus = setInterval(() => rooms.stepCpus(), 100);
  cpus.unref();

  return new Promise((resolve) => {
    http.listen(options.port, options.host ?? "0.0.0.0", () => {
      const address = http.address();
      const port = typeof address === "object" && address ? address.port : options.port;
      resolve({
        port,
        rooms,
        close: () =>
          new Promise<void>((done) => {
            clearInterval(sweeper);
            clearInterval(clock);
            clearInterval(cpus);
            clearInterval(listener);
            rooms.shutdown();
            // Close gracefully ("service restart"), so the hosts' saves reach them, then cut any left.
            for (const client of wss.clients) client.close(1012, "Server restarting");
            const finish = () => {
              for (const client of wss.clients) client.terminate();
              wss.close();
              http.close(() => done());
            };
            const waited = Date.now();
            const wait = setInterval(() => {
              if (wss.clients.size === 0 || Date.now() - waited > SHUTDOWN_GRACE_MS) {
                clearInterval(wait);
                finish();
              }
            }, 20);
          }),
      });
    });
  });
}
