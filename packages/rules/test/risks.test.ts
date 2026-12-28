import { describe, expect, it } from "vitest";
import {
  NEW_GAME_RULES,
  createGame,
  hex,
  moveOptions,
  moveRisks,
  placementKey,
  riskyMoves,
  type Ability,
  type GameState,
  type RulesContext,
  type UnitCard,
} from "../src";
import { CARDS, makeCtx, rowMap, setup, testCard, turnState } from "./fixtures";

/** Warnings before a move: what `moveRisks` says of it, and that `riskyMoves` marks the same moves. */

const ab = (id: string): Ability => ({ id, name: id, text: id });
const UNITS: UnitCard[] = [
  ...CARDS,
  testCard("wader", { abilities: [ab("amphibious")] }),
  testCard("flyer", { abilities: [ab("flying")] }),
  testCard("phaser", { abilities: [ab("phase-walk")] }),
  testCard("lurker", { abilities: [ab("lurk")] }),
];
const at = (q: number, elevation = 1) => ({ q, r: 0, elevation });
const step = (q: number, elevation = 1) => ({ hex: hex(q, 0), elevation });

function game(columns: [string, number][], mover: string, positions: Record<string, ReturnType<typeof at>>, enemy = "hero"): { state: GameState; ctx: RulesContext } {
  const ctx = makeCtx(rowMap(columns), UNITS);
  const base = createGame(setup(2, { ...NEW_GAME_RULES, mapId: "test-row", armies: { p1: [mover], p2: [enemy, enemy] } }), ctx).state;
  return { ctx, state: turnState(base, "p1:0", positions) };
}

/** The risks of moving to a hex, after checking that the quick marks agree with them for every move there is. */
function risksOf({ state, ctx }: ReturnType<typeof game>, q: number, elevation = 1) {
  const options = moveOptions(state, "p1:0#1", ctx);
  const risky = riskyMoves(state, "p1:0#1", options.values(), ctx);
  for (const o of options.values()) expect(moveRisks(state, "p1:0#1", o, ctx).length > 0).toBe(risky.has(o));
  return moveRisks(state, "p1:0#1", options.get(placementKey({ ...step(q, elevation), rotation: 0 }))!, ctx);
}

const g = (n: number): [string, number][] => Array.from({ length: n }, () => ["grass", 1]);

describe("the risks of a move", () => {
  it("are none on open ground away from enemies", () => {
    expect(risksOf(game(g(8), "hero", { "p1:0#1": at(0), "p2:0#1": at(7) }), 3)).toEqual([]);
  });

  it("name each enemy that strikes as the figure leaves its side", () => {
    const s = game(g(8), "hero", { "p1:0#1": at(1), "p2:0#1": at(0) });
    expect(risksOf(s, 3)).toEqual([{ kind: "strike", at: step(1), figureId: "p2:0#1", why: "leaves" }]);
    // Phase Walk is never struck.
    expect(risksOf(game(g(8), "phaser", { "p1:0#1": at(1), "p2:0#1": at(0) }), 3)).toEqual([]);
    // A flyer is struck where it takes off, and nothing on the way counts.
    expect(risksOf(game([...g(2), ["lava", 1], ...g(3)], "flyer", { "p1:0#1": at(1), "p2:0#1": at(0) }), 3)).toEqual([{ kind: "strike", at: step(1), figureId: "p2:0#1", why: "leaves" }]);
  });

  it("tell lava, ice and a fall where they lie on the way", () => {
    expect(risksOf(game([["grass", 1], ["lava", 1], ["grass", 1]], "hero", { "p1:0#1": at(0) }), 2)).toEqual([{ kind: "lava", at: step(1), terrain: "lava" }]);
    expect(risksOf(game([["grass", 1], ["ice", 1], ["ice", 1]], "hero", { "p1:0#1": at(0) }), 2)).toEqual([
      { kind: "ice", at: step(1), terrain: "ice" },
      { kind: "ice", at: step(2), terrain: "ice" },
    ]);
    expect(risksOf(game([["rock", 7], ["grass", 1]], "hero", { "p1:0#1": at(0, 7) }), 1)).toEqual([{ kind: "fall", at: step(1), levels: 6 }]);
  });

  it("tell water that ends the move and swamp that may wound, unless the figure wades", () => {
    const wet: [string, number][] = [["grass", 1], ["water", 1], ["water", 1]];
    expect(risksOf(game(wet, "hero", { "p1:0#1": at(0) }), 1)).toEqual([{ kind: "stop", at: step(1), terrain: "water" }]);
    // Already in the water, going on through it costs Move but ends nothing.
    expect(risksOf(game(wet, "hero", { "p1:0#1": at(1) }), 2)).toEqual([]);
    const mire: [string, number][] = [["grass", 1], ["swamp", 1], ["swamp", 1]];
    expect(risksOf(game(mire, "hero", { "p1:0#1": at(0) }), 1)).toEqual([
      { kind: "stop", at: step(1), terrain: "swamp" },
      { kind: "swamp", at: step(1), terrain: "swamp" },
    ]);
    expect(risksOf(game(mire, "hero", { "p1:0#1": at(1) }), 2)).toEqual([{ kind: "swamp", at: step(2), terrain: "swamp" }]);
    expect(risksOf(game(mire, "wader", { "p1:0#1": at(0) }), 2)).toEqual([]);
    // A flyer is not stopped, but swamp it lands on may still wound it.
    expect(risksOf(game(mire, "flyer", { "p1:0#1": at(0) }), 1)).toEqual([{ kind: "swamp", at: step(1), terrain: "swamp" }]);
  });

  it("tell an enemy lurking in the water beside where the move ends", () => {
    const s = game([...g(4), ["water", 1]], "hero", { "p1:0#1": at(0), "p2:0#1": at(4) }, "lurker");
    expect(risksOf(s, 3)).toEqual([{ kind: "lurk", at: step(3), figureId: "p2:0#1" }]);
    expect(risksOf(s, 2)).toEqual([]);
    // Each strikes once a turn.
    s.state.active!.once = ["lurk:p2:0#1"];
    expect(risksOf(s, 3)).toEqual([]);
  });
});
