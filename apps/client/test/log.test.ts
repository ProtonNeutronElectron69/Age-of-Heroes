import { CARDS, MAPS, contextFor } from "@aoh/content";
import { createGame, hex, type GameEvent } from "@aoh/rules";
import { describe, expect, it } from "vitest";
import { Names, logEntry } from "../src/describe";
import { clampDrawer } from "../src/ui/Ledger";
import { formatClock } from "../src/ui/panels";

const map = MAPS.find((m) => m.id === "proving-grounds")!;
const { ctx } = contextFor(map);
const heroes = CARDS.filter((c) => c.unitType.endsWith("Hero")).slice(0, 2);
const { state } = createGame(
  {
    seed: 1,
    mapId: map.id,
    roundLimit: null,
    players: [
      { id: "p1", name: "Ana", color: "#c33" },
      { id: "p2", name: "Bo", color: "#33c" },
    ],
    armies: { p1: [heroes[0]!.id], p2: [heroes[1]!.id] },
  },
  ctx,
);
const names = new Names(state, ctx);
const a = "p1:0#1";
const b = "p2:0#1";

describe("the game log", () => {
  it("heads each round", () => {
    expect(logEntry({ type: "roundStarted", round: 3 }, names)).toEqual({ kind: "round", text: "Round 3" });
  });

  it("gives a line the player who acted, and the place it happened", () => {
    const move: GameEvent = { type: "figureMoved", figureId: a, from: { hex: hex(0, 0), elevation: 1 }, path: [{ hex: hex(1, 0), elevation: 1 }, { hex: hex(2, 0), elevation: 2 }] };
    expect(logEntry(move, names)).toMatchObject({ kind: "move", player: "p1", look: { at: { hex: hex(2, 0), elevation: 2 }, figures: [a] } });
    const attack: GameEvent = { type: "attackRolled", source: "attack", attackerId: b, targetId: a, attack: [], defense: [], hits: 1, blocks: 0, wounds: 1, attackBonus: 0, defenseBonus: 0 };
    // Look at the target first, and at the attacker if the target has gone.
    expect(logEntry(attack, names)).toMatchObject({ kind: "attack", player: "p2", look: { figures: [a, b] } });
    expect(logEntry({ type: "figureDestroyed", figureId: a, unitId: "p1:0", cause: "attack" }, names)).toMatchObject({ kind: "attack", player: "p1" });
    expect(logEntry({ type: "moveUndone", player: "p2", figureId: b, undosLeft: 1 }, names)).toMatchObject({
      kind: "move",
      text: "Bo takes back " + names.figure(b) + "'s move (1 undo left).",
      player: "p2",
    });
    expect(logEntry({ type: "turnTimedOut", player: "p1", unitId: "p1:0" }, names)).toMatchObject({ kind: "other", player: "p1" });
    expect(logEntry({ type: "deploymentEnded" }, names)).toMatchObject({ kind: "other", player: null, look: null });
  });

  it("leaves out what it never shows", () => {
    expect(logEntry({ type: "turnStarted", player: "p1", token: "1", unitId: "p1:0" }, names)).toBeNull();
  });
});

describe("the turn timer", () => {
  it("shows minutes and seconds, rounding up", () => {
    expect(formatClock(15 * 60_000)).toBe("15:00");
    expect(formatClock(65_001)).toBe("1:06");
    expect(formatClock(-5)).toBe("0:00");
  });
});

describe("the drawer's size", () => {
  it("stays within the window", () => {
    const window = { innerWidth: 1400, innerHeight: 860 };
    expect(clampDrawer({ w: 400, h: 300 }, window)).toEqual({ w: 400, h: 300 });
    expect(clampDrawer({ w: 10, h: 10 }, window)).toEqual({ w: 260, h: 90 });
    expect(clampDrawer({ w: 5000, h: 5000 }, window)).toEqual({ w: 760, h: 559 });
    expect(clampDrawer({ w: 5000, h: 5000 }, { innerWidth: 800, innerHeight: 600 })).toEqual({ w: 440, h: 390 });
  });
});
