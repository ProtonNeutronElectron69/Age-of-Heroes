import { stateFromView, type ServerMessage } from "@aoh/protocol";
import { moveOptions } from "@aoh/rules";
import { describe, expect, it } from "vitest";
import { RoomManager } from "../src/rooms";
import { connection, ctx, savedAtFirstTurn } from "./helpers";

/** Resume the saved game in a room on a server whose clock the test moves. */
function resumed(turnTimer: number) {
  let now = 1_000_000;
  const rooms = new RoomManager({ now: () => now });
  const record = savedAtFirstTurn(turnTimer);
  const host = connection();
  const guest = connection();
  rooms.handle(host, JSON.stringify({ t: "resume", record, playerId: "p1" }));
  const code = (host.messages.find((m) => m.t === "welcome") as Extract<ServerMessage, { t: "welcome" }>).code;
  rooms.handle(guest, JSON.stringify({ t: "join", code, name: "Bo" }));
  rooms.handle(guest, JSON.stringify({ t: "claim", playerId: "p2" }));
  rooms.handle(host, JSON.stringify({ t: "start" }));
  const view = () => host.games().at(-1)!.view;
  return { rooms, host, guest, view, advance: (ms: number) => (now += ms), conn: (player: string) => (player === "p1" ? host : guest) };
}

describe("turn timer", () => {
  it("tells each screen how long the turn has left and ends the turn when it runs out", () => {
    const { rooms, host, guest, view, advance } = resumed(5);
    const first = view().active!;
    expect(host.games().at(-1)!.turnEndsIn).toBe(5 * 60_000);
    expect(guest.games().at(-1)!.turnEndsIn).toBe(5 * 60_000);

    advance(5 * 60_000 - 1);
    rooms.tick();
    expect(view().active).toEqual(first);

    advance(1);
    rooms.tick();
    const last = host.games().at(-1)!;
    expect(last.events[0]).toEqual({ type: "turnTimedOut", player: first.player, unitId: first.unitId });
    expect(last.view.active!.player).not.toBe(first.player);
    // The next turn has its full time.
    expect(last.turnEndsIn).toBe(5 * 60_000);

    // The ended turn is saved like any other move.
    const saved = host.messages.length;
    rooms.handle(host, JSON.stringify({ t: "save" }));
    const record = (host.messages.slice(saved).find((m) => m.t === "saved") as Extract<ServerMessage, { t: "saved" }>).record;
    expect(record.commands.at(-1)).toEqual({ type: "endTurn", player: first.player, timedOut: true });
  });

  it("does not start the turn's time again when a move is taken back", () => {
    const { rooms, view, advance, conn } = resumed(10);
    const active = view().active!;
    const figure = view().units.find((u) => u.id === active.unitId)!.figures[0]!;
    const state = stateFromView(view());
    const option = [...moveOptions(state, figure.id, ctx).values()][0]!;
    const player = conn(active.player);
    advance(60_000);
    rooms.handle(player, JSON.stringify({ t: "command", command: { type: "move", player: active.player, figureId: figure.id, path: option.path } }));
    expect(player.games().at(-1)!.view.active!.undoable).toBe(1);
    rooms.handle(player, JSON.stringify({ t: "command", command: { type: "undoMove", player: active.player } }));
    const last = player.games().at(-1)!;
    expect(last.events[0]).toMatchObject({ type: "moveUndone", undosLeft: 2 });
    expect(last.turnEndsIn).toBe(9 * 60_000);
  });

  it("lets only the server end a turn for its time", () => {
    const { rooms, view, conn } = resumed(5);
    const active = view().active!;
    const player = conn(active.player);
    rooms.handle(player, JSON.stringify({ t: "command", command: { type: "endTurn", player: active.player, timedOut: true } }));
    expect(player.messages.at(-1)).toEqual({ t: "error", message: "Only the server can end a turn for its time" });
  });

  it("keeps no time in a game without a timer", () => {
    const { rooms, host, advance } = resumed(0);
    expect(host.games().at(-1)!.turnEndsIn).toBeUndefined();
    const before = host.messages.length;
    advance(60 * 60_000);
    rooms.tick();
    expect(host.messages.length).toBe(before);
  });
});
