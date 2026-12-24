import { CPU_STYLES, contextFor } from "@aoh/content";
import { NEW_GAME_RULES, replayGame, seedFromString, unitCard, unitsOf, type GameSetup } from "@aoh/rules";
import { describe, expect, it } from "vitest";
import { FIRST_SEATS, MAX_CPU_PLAYERS, cpuSeat, type SeatChoice } from "../src/cpuSeats";
import { quickBattle } from "../src/quickBattle";

const seat: SeatChoice = { cpu: true, army: "ranged", style: "defensive" };

describe("a seat the CPU plays", () => {
  it("is named by its colour and keeps its army, behavior and difficulty", () => {
    expect(cpuSeat(1, seat, "normal")).toEqual({ name: "Blue CPU", cpu: { difficulty: "normal", army: "ranged", style: "defensive" } });
  });

  it("gets its difficulty's change to every unit's stats", () => {
    expect(cpuSeat(1, seat, "easy").edge).toEqual({ life: -1, attack: -1, defense: -1 });
    expect(cpuSeat(1, seat, "hard").edge).toEqual({ life: 1, attack: 1, defense: 1 });
  });

  it("draws a behavior by lot when it is a surprise", () => {
    const styles = CPU_STYLES.map((_, i) => cpuSeat(1, { ...seat, style: "surprise" }, "normal", () => (i + 0.5) / CPU_STYLES.length).cpu!.style);
    expect(new Set(styles).size).toBe(CPU_STYLES.length);
  });

  it("starts as every seat but the first", () => {
    expect(FIRST_SEATS).toHaveLength(MAX_CPU_PLAYERS);
    expect(FIRST_SEATS.map((s) => s.cpu)).toEqual([false, true, true, true]);
  });

  it("drafts its own kind of army in a quick battle", () => {
    const setup: Omit<GameSetup, "mapId"> = {
      seed: seedFromString("quick"),
      roundLimit: null,
      budget: 750,
      ...NEW_GAME_RULES,
      players: [
        { id: "p1", name: "Ann", color: "#fff" },
        { id: "p2", color: "#00f", ...cpuSeat(1, seat, "hard") },
      ],
    };
    let x = 7;
    const game = quickBattle(setup, () => (x = (x * 16807) % 2147483647) / 2147483647);
    const { ctx } = contextFor(game.map);
    const { state } = replayGame(game.setup, game.commands, ctx);
    const theirs = unitsOf(state, "p2").map((u) => ({ now: unitCard(u, ctx)!, card: ctx.cards.get(u.cardId)! }));
    const points = theirs.reduce((n, c) => n + c.card.points, 0);
    expect(points).toBeGreaterThan(650);
    expect(theirs.reduce((n, c) => n + (c.card.range > 1 ? c.card.points : 0), 0) / points).toBeGreaterThan(0.6);
    expect(theirs.every((c) => c.now.life === c.card.life + 1)).toBe(true);
  });
});
