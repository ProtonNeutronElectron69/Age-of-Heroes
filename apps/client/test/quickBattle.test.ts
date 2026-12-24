import { contextFor } from "@aoh/content";
import { NEW_GAME_RULES, awayFromMiddle, lockedFaction, pointsSpent, replayGame, seedFromString, spotsOf, type GameSetup } from "@aoh/rules";
import { describe, expect, it } from "vitest";
import { deployAll, quickBattle, quickMaps } from "../src/quickBattle";

/** The same numbers from 0 to 1 every run. */
function numbers(seed: number): () => number {
  let x = seed;
  return () => (x = (x * 16807) % 2147483647) / 2147483647;
}

const setup = (players: number, extra: Partial<GameSetup> = {}): Omit<GameSetup, "mapId"> => ({
  seed: seedFromString("quick"),
  roundLimit: null,
  budget: 500,
  ...NEW_GAME_RULES,
  glyphs: 4,
  players: Array.from({ length: players }, (_, i) => ({ id: `p${i + 1}`, name: `P${i + 1}`, color: "#fff" })),
  ...extra,
});

describe("a quick battle", () => {
  for (const players of [2, 3, 4, 5, 6]) {
    it(`opens ${players} players at deployment with random armies that fit`, () => {
      const game = quickBattle(setup(players), numbers(players * 1009));
      expect(quickMaps(players)).toContain(game.map);
      expect(game.setup.mapId).toBe(game.map.id);
      const { ctx } = contextFor(game.map);
      const { state } = replayGame(game.setup, game.commands, ctx);
      expect(state.phase).toBe("deploy");
      for (const p of game.setup.players) {
        expect(state.units.some((u) => u.owner === p.id)).toBe(true);
        expect(pointsSpent(state, p.id, ctx)).toBeLessThanOrEqual(500);
      }
      // Every unit finds room.
      const placed = replayGame(game.setup, [...game.commands, ...deployAll(state, ctx)], ctx).state;
      expect(placed.phase).not.toBe("deploy");
      // Big figures look at the battlefield, not off its edge.
      for (const u of placed.units) for (const f of u.figures) if (f.position) expect(awayFromMiddle(spotsOf(u, f, ctx), ctx), f.id).toBeLessThanOrEqual(1);
    });
  }

  it("keeps each army to one faction when asked", () => {
    const game = quickBattle(setup(2, { factionPure: true }), numbers(77));
    const { ctx } = contextFor(game.map);
    const { state } = replayGame(game.setup, game.commands, ctx);
    for (const p of ["p1", "p2"]) {
      const factions = new Set(state.units.filter((u) => u.owner === p).map((u) => ctx.cards.get(u.cardId)!.faction));
      expect([...factions]).toEqual([lockedFaction(state, p, ctx)]);
    }
  });

  it("differs from one battle to the next", () => {
    const names = new Set([1, 2, 3, 4, 5, 6, 7, 8].map((n) => quickBattle(setup(2), numbers(n * 7919)).map.id));
    expect(names.size).toBeGreaterThan(1);
  });
});
