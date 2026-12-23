import { describe, expect, it } from "vitest";
import { attackTargets, createGame, deepClone, figureReach, moveOptions, type GameState, type RulesContext } from "../src";
import { CARDS, apply, makeCtx, rowMap, setup, testCard, turnState } from "./fixtures";

const at = (q: number, elevation = 1) => ({ q, r: 0, elevation });
const flat = (n: number): [string, number][] => Array.from({ length: n }, () => ["grass", 1]);
const onRow = (steps: readonly { hex: { q: number; r: number } }[]) =>
  steps
    .filter((s) => s.hex.r === 0)
    .map((s) => s.hex.q)
    .sort((a, b) => a - b);

/** p2's figures stand on a row map while p1's hero takes its turn. */
function game(columns: [string, number][], starts: Record<string, { q: number; r: number; elevation: number }>, cards = CARDS): { ctx: RulesContext; state: GameState } {
  const ctx = makeCtx(rowMap(columns), cards);
  const base = createGame(setup(2, { mapId: "test-row" }), ctx).state;
  return { ctx, state: turnState(base, "p1:0", starts) };
}

describe("a figure's reach", () => {
  it("is where it could move on its own turn, and what it could attack from there", () => {
    // Move 5, Range 1, on another player's turn.
    const { ctx, state } = game(flat(12), { "p1:0#1": at(11), "p2:0#1": at(0) });
    const before = deepClone(state);
    const reach = figureReach(state, "p2:0#1", ctx);
    expect(onRow(reach.moves)).toEqual([1, 2, 3, 4, 5]);
    expect(onRow(reach.strikes)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(state).toEqual(before);
  });

  it("adds a shooter's Range, and stops where the view is blocked", () => {
    const open = game(flat(14), { "p1:0#1": at(13), "p2:1#1": at(0) });
    expect(Math.max(...onRow(figureReach(open.state, "p2:1#1", open.ctx).strikes))).toBe(11);
    const wall = flat(14);
    wall[3] = ["rock", 14];
    const blocked = game(wall, { "p1:0#1": at(13), "p2:1#1": at(0) });
    const reach = figureReach(blocked.state, "p2:1#1", blocked.ctx);
    expect(Math.max(...onRow(reach.moves))).toBe(2);
    expect(onRow(reach.strikes).filter((q) => q > 3)).toEqual([]);
  });

  it("holds every target the figure could in fact attack after a move", () => {
    const { ctx, state } = game(flat(12), { "p1:0#1": at(8), "p2:1#1": at(0) });
    const strikes = new Set(onRow(figureReach(state, "p1:0#1", ctx).strikes));
    for (const option of moveOptions(state, "p1:0#1", ctx).values()) {
      const moved = apply(state, { type: "move", player: "p1", figureId: "p1:0#1", path: option.path }, ctx).state;
      if (attackTargets(moved, "p1:0#1", ctx).length > 0) expect(strikes.has(0)).toBe(true);
    }
  });

  it("counts a special action that reaches further than the normal attack", () => {
    const cards = CARDS.map((c) =>
      c.id === "hero" ? testCard("hero", { move: 1, abilities: [{ id: "mortar-barrage", name: "Barrage", text: "", params: { range: 6, minRange: 2, ignoresSight: 1 } }] }) : c,
    );
    const { ctx, state } = game(flat(12), { "p1:0#1": at(11), "p2:0#1": at(0) }, cards);
    expect(Math.max(...onRow(figureReach(state, "p2:0#1", ctx).strikes))).toBe(7);
  });

  it("is empty for a figure off the board", () => {
    const { ctx, state } = game(flat(6), { "p1:0#1": at(0) });
    expect(figureReach(state, "p2:0#1", ctx)).toEqual({ moves: [], strikes: [] });
  });
});
