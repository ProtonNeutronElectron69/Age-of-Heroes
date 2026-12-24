import { describe, expect, it } from "vitest";
import { attackDice, createGame, replayGame, unitCard, viewFor, withEdge, type StatEdge } from "../src";
import { ctx, deployAll, setup, testCard, turnState } from "./fixtures";

const EDGE: StatEdge = { life: 1, attack: 1, defense: 1 };
const withSeat = (edge?: StatEdge) => {
  const base = setup(2);
  return { ...base, players: base.players.map((p, i) => (i === 1 && edge ? { ...p, edge, cpu: { difficulty: "hard" as const, army: "balanced" as const, style: "balanced" as const } } : p)) };
};

describe("a player's edge", () => {
  it("adds to a card's stats, and never takes Life or Attack below 1 or Defense below 0", () => {
    const card = testCard("x", { life: 1, attack: 1, defense: 0 });
    expect(withEdge(card, EDGE)).toMatchObject({ life: 2, attack: 2, defense: 1, move: card.move, range: card.range });
    expect(withEdge(card, { life: -1, attack: -1, defense: -1 })).toMatchObject({ life: 1, attack: 1, defense: 0 });
    expect(withEdge(card, undefined)).toBe(card);
    expect(withEdge(card, {})).toBe(card);
  });

  it("goes to every unit of that player and to nobody else's, in what others see too", () => {
    const { state } = createGame(withSeat(EDGE), ctx);
    for (const unit of state.units) {
      const printed = ctx.cards.get(unit.cardId)!;
      const more = unit.owner === "p2" ? 1 : 0;
      expect(unitCard(unit, ctx)).toMatchObject({ life: printed.life + more, attack: printed.attack + more, defense: printed.defense + more });
    }
    expect(viewFor(state, "p1").units.find((u) => u.owner === "p2")!.edge).toEqual(EDGE);
  });

  it("counts in the dice, and leaves games without one as they were", () => {
    const dice = (edge?: StatEdge) => {
      const base = createGame(withSeat(edge), ctx).state;
      const [mine, theirs] = ["p1", "p2"].map((p) => base.units.find((u) => u.owner === p)!.figures[0]!.id);
      const state = turnState(base, base.units.find((u) => u.owner === "p1")!.id, { [mine!]: { q: 1, r: 1, elevation: 1 }, [theirs!]: { q: 2, r: 1, elevation: 1 } });
      return { out: attackDice(state, mine!, theirs!, ctx), back: attackDice(state, theirs!, mine!, ctx) };
    };
    const [plain, edged] = [dice(), dice(EDGE)];
    expect(edged.out).toEqual({ ...plain.out, defense: plain.out.defense + 1 });
    expect(edged.back).toEqual({ ...plain.back, attack: plain.back.attack + 1 });
    expect(createGame(withSeat(), ctx).state.units.every((u) => !("edge" in u))).toBe(true);
  });

  it("replays exactly", () => {
    const start = withSeat(EDGE);
    const first = deployAll(createGame(start, ctx).state);
    expect(first.state.units.filter((u) => u.owner === "p2").every((u) => u.edge?.life === 1)).toBe(true);
    expect(replayGame(start, [], ctx).state).toEqual(createGame(start, ctx).state);
  });
});
