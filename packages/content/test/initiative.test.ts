import type { RollOff } from "@aoh/rules";
import { describe, expect, it } from "vitest";
import { highestFirst, initiativeLinger, initiativeTime, rollTotals } from "../src/index";

const order = (rolls: RollOff[]) => highestFirst(rolls).map((r) => r.player);

describe("showing an initiative roll", () => {
  it("lists the players from highest to lowest, bonuses counted and equal rolls in seat order", () => {
    expect(order([{ player: "p1", values: [4] }, { player: "p2", values: [17] }, { player: "p3", values: [11], bonus: 8 }, { player: "p4", values: [4] }])).toEqual(["p3", "p2", "p1", "p4"]);
  });

  it("keeps players who tied for the highest above the rest, whatever they rolled next", () => {
    expect(order([{ player: "p1", values: [15] }, { player: "p2", values: [18, 3] }, { player: "p3", values: [18, 9, 2] }, { player: "p4", values: [18, 9, 6] }])).toEqual(["p4", "p3", "p2", "p1"]);
  });

  it("gives every roll a player made, tie-breakers after the first and the bonus counted in each", () => {
    expect(rollTotals({ player: "p1", values: [15, 3] })).toEqual([15, 3]);
    expect(rollTotals({ player: "p1", values: [7, 12], bonus: 8 })).toEqual([15, 20]);
  });

  it("keeps the result up 1.5 seconds for each player, and waits longer for a tie", () => {
    expect([2, 4, 6].map(initiativeLinger)).toEqual([3000, 6000, 9000]);
    const event = (...rolls: RollOff[]) => ({ type: "initiativeRolled" as const, rolls, order: rolls.map((r) => r.player) });
    const plain = initiativeTime(event({ player: "p1", values: [4] }, { player: "p2", values: [9] }));
    const tied = initiativeTime(event({ player: "p1", values: [9, 4] }, { player: "p2", values: [9, 12] }));
    expect(plain).toBeGreaterThan(3000);
    expect(tied).toBeGreaterThan(plain);
  });
});
