import { MAPS, contextFor } from "@aoh/content";
import { type Replay, type ServerMessage } from "@aoh/protocol";
import {
  applyCommand,
  createGame,
  currentDeployment,
  deploymentPlacements,
  livingUnitsOf,
  tokenIdsFor,
  tokensToPlace,
  type Command,
  type GameSetup,
  type GameState,
} from "@aoh/rules";
import type { Connection } from "../src/rooms";

/** Shared by the server's tests that drive the RoomManager without a network. */

export const map = MAPS.find((m) => m.id === "proving-grounds")!;
export const { ctx } = contextFor(map);

/** A connection that keeps what the server sends it. */
export function connection(): Connection & { messages: ServerMessage[]; games: () => Extract<ServerMessage, { t: "game" }>[] } {
  const messages: ServerMessage[] = [];
  return {
    messages,
    games: () => messages.filter((m): m is Extract<ServerMessage, { t: "game" }> => m.t === "game"),
    send: (m) => messages.push(m),
    close: () => {},
  };
}

/** A saved two-player game with a turn timer, played up to the first turn. */
export function savedAtFirstTurn(turnTimer: number): Replay {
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
