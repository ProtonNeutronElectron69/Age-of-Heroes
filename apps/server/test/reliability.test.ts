import { GAME_BUILD, HOST_HANDOVER_MS, ONLINE_TURN_TIMER, stateFromView, type Replay, type ServerMessage } from "@aoh/protocol";
import { moveOptions } from "@aoh/rules";
import { describe, expect, it } from "vitest";
import { WebSocket } from "ws";
import { RoomManager } from "../src/rooms";
import { startGameServer } from "../src/server";
import { connection, ctx, savedAtFirstTurn } from "./helpers";

type Saved = Extract<ServerMessage, { t: "saved" }>;
type Welcome = Extract<ServerMessage, { t: "welcome" }>;
type ErrorMessage = Extract<ServerMessage, { t: "error" }>;

const welcomeOf = (c: ReturnType<typeof connection>) => c.messages.filter((m): m is Welcome => m.t === "welcome").at(-1)!;
const errorsOf = (c: ReturnType<typeof connection>) => c.messages.filter((m): m is ErrorMessage => m.t === "error");
const autosavesOf = (c: ReturnType<typeof connection>) => c.messages.filter((m): m is Saved => m.t === "saved" && m.auto === true);

/** A saved game resumed and under way: Ana (p1) hosts, Bo (p2) plays. */
function underWay(rooms = new RoomManager()) {
  const record = savedAtFirstTurn(0);
  const host = connection();
  const guest = connection();
  rooms.handle(host, JSON.stringify({ t: "resume", record, playerId: "p1" }));
  const code = welcomeOf(host).code;
  rooms.handle(guest, JSON.stringify({ t: "join", code, name: "Bo" }));
  rooms.handle(guest, JSON.stringify({ t: "claim", playerId: "p2" }));
  rooms.handle(host, JSON.stringify({ t: "start" }));
  return { rooms, host, guest, code, hostToken: welcomeOf(host).token!, guestToken: welcomeOf(guest).token! };
}

/** Play the active figure's first move, then end its turn. */
function playATurn(rooms: RoomManager, conns: Record<string, ReturnType<typeof connection>>) {
  const view = conns.p1!.games().at(-1)!.view;
  const active = view.active!;
  const conn = conns[active.player]!;
  const state = stateFromView(view);
  const unit = state.units.find((u) => u.id === active.unitId)!;
  const figure = unit.figures.find((f) => f.position)!;
  const option = [...moveOptions(state, figure.id, ctx).values()][0];
  if (option) rooms.handle(conn, JSON.stringify({ t: "command", command: { type: "move", player: active.player, figureId: figure.id, path: option.path } }));
  rooms.handle(conn, JSON.stringify({ t: "command", command: { type: "endTurn", player: active.player } }));
}

describe("heartbeat", () => {
  it("answers a beat, in a room or not", () => {
    const rooms = new RoomManager();
    const c = connection();
    rooms.handle(c, JSON.stringify({ t: "beat" }));
    expect(c.messages).toEqual([{ t: "beat" }]);
  });

  it("cuts a connection that goes quiet, and keeps one that beats", async () => {
    const server = await startGameServer({ port: 0, host: "127.0.0.1", silenceMs: 300 });
    try {
      const open = async () => {
        const socket = new WebSocket(`ws://127.0.0.1:${server.port}/ws`);
        await new Promise((resolve, reject) => {
          socket.once("open", resolve);
          socket.once("error", reject);
        });
        return socket;
      };
      const quiet = await open();
      const beating = await open();
      const beats = setInterval(() => beating.send(JSON.stringify({ t: "beat" })), 50);
      const cut = await new Promise<boolean>((resolve) => {
        quiet.once("close", () => resolve(true));
        setTimeout(() => resolve(false), 3000);
      });
      clearInterval(beats);
      expect(cut).toBe(true);
      expect(beating.readyState).toBe(WebSocket.OPEN);
      beating.close();
    } finally {
      await server.close();
    }
  });
});

describe("version check", () => {
  it("refuses a client built from other rules, or one that does not say, and says which build it is", () => {
    const rooms = new RoomManager({ build: "abc123" });
    const old = connection();
    rooms.handle(old, JSON.stringify({ t: "create", name: "Ana", settings: { roundLimit: 3, budget: 140, map: savedAtFirstTurn(0).map } }));
    expect(errorsOf(old).at(-1)).toMatchObject({ reason: "outdated" });
    expect(old.messages.some((m) => m.t === "welcome")).toBe(false);

    const other = connection();
    rooms.handle(other, JSON.stringify({ t: "spectate", code: "ABCDE", build: "zzz999" }));
    expect(errorsOf(other).at(-1)).toMatchObject({ reason: "outdated" });

    const same = connection();
    rooms.handle(same, JSON.stringify({ t: "resume", record: savedAtFirstTurn(0), playerId: "p1", build: "abc123" }));
    expect(welcomeOf(same).build).toBe("abc123");
  });

  it("lets any client in when the server is a development build", () => {
    expect(GAME_BUILD).toBe("dev");
    const { host } = underWay();
    expect(welcomeOf(host).build).toBe("dev");
  });
});

describe("automatic saves for the host", () => {
  it("sends the host the game as each turn begins, never anyone else, with seats but no tokens", () => {
    const { rooms, host, guest, hostToken, guestToken } = underWay();
    const first = autosavesOf(host).length;
    expect(first).toBeGreaterThan(0);
    playATurn(rooms, { p1: host, p2: guest });
    expect(autosavesOf(host).length).toBeGreaterThan(first);
    expect(guest.messages.some((m) => m.t === "saved")).toBe(false);

    const record = autosavesOf(host).at(-1)!.record;
    expect(Object.keys(record.seats ?? {}).sort()).toEqual(["p1", "p2"]);
    for (const hash of Object.values(record.seats!)) expect(hash).toMatch(/^[0-9a-f]{64}$/);
    const text = JSON.stringify(record);
    expect(text).not.toContain(hostToken);
    expect(text).not.toContain(guestToken);
  });

  it("sends the host the game, and tells everyone, as the server shuts down", () => {
    const { rooms, host, guest } = underWay();
    const before = autosavesOf(host).length;
    rooms.shutdown();
    expect(autosavesOf(host).length).toBe(before + 1);
    expect(host.messages.at(-1)).toEqual({ t: "closing" });
    expect(guest.messages.at(-1)).toEqual({ t: "closing" });
  });
});

describe("bringing a lost room back", () => {
  it("says the room is gone when it is", () => {
    const rooms = new RoomManager();
    const c = connection();
    rooms.handle(c, JSON.stringify({ t: "rejoin", code: "GONE", token: "x".repeat(24) }));
    expect(errorsOf(c).at(-1)).toMatchObject({ reason: "noRoom" });
  });

  it("reopens the room under its old code, seats each player by their old token, and carries on once all are back", () => {
    const { rooms, host, guest, code, guestToken } = underWay();
    playATurn(rooms, { p1: host, p2: guest });
    rooms.shutdown();
    const record: Replay = autosavesOf(host).at(-1)!.record;
    const playedTo = host.games().at(-1)!.view;

    // The server restarts: a new one with no rooms.
    const fresh = new RoomManager();
    const host2 = connection();
    fresh.handle(host2, JSON.stringify({ t: "resume", record, playerId: "p1", code }));
    expect(welcomeOf(host2).code).toBe(code);
    expect(welcomeOf(host2).room.started).toBe(false);

    // A token that was never a seat gets nothing.
    const stranger = connection();
    fresh.handle(stranger, JSON.stringify({ t: "rejoin", code, token: "y".repeat(24) }));
    expect(errorsOf(stranger).at(-1)?.message).toBe("That seat is not yours");

    // Bo's browser knocks with its old token and is back in their seat; the game carries on.
    const guest2 = connection();
    fresh.handle(guest2, JSON.stringify({ t: "rejoin", code, token: guestToken }));
    expect(welcomeOf(guest2).playerId).toBe("p2");
    const view = guest2.games().at(-1)!.view;
    expect(view.round).toBe(playedTo.round);
    expect(view.active).toEqual(playedTo.active);
    expect(host2.games().length).toBeGreaterThan(0);

    // The old token is spent: Bo now holds a new one, and the seat is taken.
    const again = connection();
    fresh.handle(again, JSON.stringify({ t: "rejoin", code, token: guestToken }));
    expect(errorsOf(again).at(-1)?.message).toBe("That seat is not yours");
  });

  it("takes a new code when the old one is in use, and then waits to be started as usual", () => {
    const { host } = underWay();
    const record = autosavesOf(host).at(-1)!.record;
    const fresh = new RoomManager();
    const holder = connection();
    fresh.handle(holder, JSON.stringify({ t: "resume", record, playerId: "p1" }));
    const taken = welcomeOf(holder).code;
    const other = connection();
    fresh.handle(other, JSON.stringify({ t: "resume", record, playerId: "p1", code: taken }));
    expect(welcomeOf(other).code).not.toBe(taken);
    // Not brought back after a restart: an old token does not seat anyone.
    const knock = connection();
    fresh.handle(knock, JSON.stringify({ t: "rejoin", code: welcomeOf(other).code, token: "z".repeat(24) }));
    expect(errorsOf(knock).at(-1)?.message).toBe("That seat is not yours");
  });
});

describe("online game flow", () => {
  type Room = Extract<ServerMessage, { t: "room" }>["room"];
  const lastRoom = (c: ReturnType<typeof connection>): Room =>
    c.messages.filter((m): m is Extract<ServerMessage, { t: "room" } | { t: "welcome" }> => m.t === "room" || m.t === "welcome").at(-1)!.room;

  /** A lobby with Ana hosting and Bo in it, on a server whose clock the test moves. */
  function lobby(turnTimer = 0) {
    let now = 5_000_000;
    const rooms = new RoomManager({ now: () => now });
    const host = connection();
    const guest = connection();
    rooms.handle(host, JSON.stringify({ t: "create", name: "Ana", settings: { roundLimit: 3, budget: 140, turnTimer, map: savedAtFirstTurn(0).map } }));
    const code = welcomeOf(host).code;
    rooms.handle(guest, JSON.stringify({ t: "join", code, name: "Bo" }));
    return { rooms, host, guest, advance: (ms: number) => (now += ms) };
  }

  it("gives every online game a turn timer: the host's choice, or ONLINE_TURN_TIMER", () => {
    expect(welcomeOf(lobby(0).host).room.turnTimer).toBe(ONLINE_TURN_TIMER);
    expect(welcomeOf(lobby(5).host).room.turnTimer).toBe(5);
  });

  it("says how long a player has been away", () => {
    const { rooms, host, guest, advance } = lobby();
    rooms.disconnect(guest);
    advance(4000);
    // The next room message (here, a spectator coming in) carries the time away.
    const other = connection();
    rooms.handle(other, JSON.stringify({ t: "spectate", code: welcomeOf(host).code }));
    const bo = lastRoom(host).members.find((m) => m.name === "Bo")!;
    expect(bo.connected).toBe(false);
    expect(bo.awayFor).toBe(4000);
    expect(lastRoom(host).members.find((m) => m.name === "Ana")!.awayFor).toBeUndefined();
  });

  it("hands the host's role on when the host has been away from the lobby for HOST_HANDOVER_MS", () => {
    const { rooms, host, guest, advance } = lobby();
    rooms.disconnect(host);
    advance(HOST_HANDOVER_MS - 1);
    rooms.tick();
    expect(lastRoom(guest).members.find((m) => m.name === "Ana")!.host).toBe(true);
    advance(1);
    rooms.tick();
    const members = lastRoom(guest).members;
    expect(members.find((m) => m.name === "Bo")!.host).toBe(true);
    expect(members.find((m) => m.name === "Ana")!.host).toBe(false);
    // Bo may now start the game.
    rooms.handle(guest, JSON.stringify({ t: "start" }));
    expect(guest.games().length).toBeGreaterThan(0);
  });

  it("keeps the host's role in a game under way", () => {
    const { rooms, host, guest } = underWay(new RoomManager({ now: () => 1 }));
    rooms.disconnect(host);
    rooms.tick();
    expect(lastRoom(guest).members.find((m) => m.playerId === "p1")!.host).toBe(true);
  });
});

describe("the figure a player has chosen", () => {
  const chosenOf = (c: ReturnType<typeof connection>) => c.messages.filter((m) => m.t === "chosen");

  it("goes to everyone else once, and to a player or spectator who comes later", () => {
    const { rooms, host, guest, code, hostToken, guestToken } = underWay();
    const active = host.games().at(-1)!.view.active!;
    const [actor, other, otherToken] = active.player === "p1" ? [host, guest, guestToken] : [guest, host, hostToken];
    const figure = host.games().at(-1)!.view.units.find((u) => u.id === active.unitId)!.figures[0]!.id;
    const choose = (c: typeof host, id: string | null) => rooms.handle(c, JSON.stringify({ t: "chosen", figure: id }));

    choose(actor, figure);
    choose(actor, figure);
    expect(chosenOf(other)).toEqual([{ t: "chosen", turn: expect.any(String), figure }]);
    expect(chosenOf(actor)).toEqual([]);

    const late = connection();
    rooms.handle(late, JSON.stringify({ t: "spectate", code }));
    const back = connection();
    rooms.handle(back, JSON.stringify({ t: "rejoin", code, token: otherToken }));
    for (const c of [late, back]) expect(chosenOf(c)).toEqual(chosenOf(other));

    // Only the acting player chooses, and only a figure of the unit that acts.
    choose(back, figure);
    choose(late, figure);
    choose(actor, "nobody");
    expect(chosenOf(late)).toHaveLength(1);
    expect(chosenOf(actor)).toEqual([]);

    // None left that can act.
    choose(actor, null);
    expect(chosenOf(late).at(-1)).toMatchObject({ figure: null });
  });

  it("is dropped without an error from a player who is not in a room", () => {
    const c = connection();
    new RoomManager().handle(c, JSON.stringify({ t: "chosen", figure: "p1:1#1" }));
    expect(c.messages).toEqual([]);
  });

  it("is forgotten when the turn passes", () => {
    const { rooms, host, guest, code } = underWay();
    const active = host.games().at(-1)!.view.active!;
    const figure = host.games().at(-1)!.view.units.find((u) => u.id === active.unitId)!.figures[0]!.id;
    const actor = active.player === "p1" ? host : guest;
    rooms.handle(actor, JSON.stringify({ t: "chosen", figure }));
    rooms.handle(actor, JSON.stringify({ t: "command", command: { type: "endTurn", player: active.player } }));
    const late = connection();
    rooms.handle(late, JSON.stringify({ t: "spectate", code }));
    expect(chosenOf(late)).toEqual([]);
  });
});
