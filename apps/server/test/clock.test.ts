import { MAPS, contextFor } from "@aoh/content";
import { stateFromView, type Replay, type ServerMessage } from "@aoh/protocol";
import {
  applyCommand,
  createGame,
  currentDeployment,
  deploymentPlacements,
  livingUnitsOf,
  moveOptions,
  tokenIdsFor,
  tokensToPlace,
  type Command,
  type GameSetup,
  type GameState,
} from "@aoh/rules";
import { describe, expect, it } from "vitest";
import { RoomManager, type Connection } from "../src/rooms";

const map = MAPS.find((m) => m.id === "proving-grounds")!;
const { ctx } = contextFor(map);

/** A connection that keeps what the server sends it. */
function connection(): Connection & { messages: ServerMessage[]; games: () => Extract<ServerMessage, { t: "game" }>[] } {
  const messages: ServerMessage[] = [];
  return {
    messages,
    games: () => messages.filter((m): m is Extract<ServerMessage, { t: "game" }> => m.t === "game"),
    send: (m) => messages.push(m),
    close: () => {},
  };
}

/** A saved two-player game with a turn timer, played up to the first turn. */
function savedAtFirstTurn(turnTimer: number): Replay {
  const heroes = [...ctx.cards.values()].filter((c) => c.unitType.endsWith("Hero")).slice(0, 2);
  const setup: GameSetup = {
    seed: 7,
    mapId: map.id,
    roundLimit: null,
    players: [
      { id: "p1", name: "Ana", color: "#c33" },
      { id: "p2", name: "Bo", color: "#33c" },
    ],
    armies: { p1: [heroes[0]!.id], p2: [heroes[1]!.id] },
    tokenRule: "onePerUnit",
    undos: 3,
    turnTimer,
  };
  let state: GameState = createGame(setup, ctx).state;
  const commands: Command[] = [];
  while (state.phase !== "turns") {
    let command: Command;
    if (state.phase === "deploy") {
      const { player, unitId } = currentDeployment(state)!;
      const unit = state.units.find((u) => u.id === unitId)!;
      const choice = deploymentPlacements(state, player, ctx.cards.get(unit.cardId)!, ctx, [])[0]!;
      command = { type: "deployUnit", player, unitId, placements: [{ figureId: unit.figures[0]!.id, ...choice.placement }] };
    } else {
      const player = state.players.find((p) => !state.tokens[p.id])!.id;
      const unit = livingUnitsOf(state, player)[0]!.id;
      command = { type: "placeTokens", player, tokens: Object.fromEntries(tokenIdsFor(state, player).slice(0, tokensToPlace(state, player)).map((t) => [t, unit])) };
    }
    const r = applyCommand(state, command, ctx);
    if (!r.ok) throw new Error(r.error);
    state = r.state;
    commands.push(command);
  }
  return { formatVersion: 1, setup, map, commands };
}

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
