import { MAPS, contextFor } from "@aoh/content";
import { GLYPH_KINDS, NEW_GAME_RULES, applyCommand, createGame, hexDistance, hexKey, type Command, type GameSetup } from "@aoh/rules";
import { describe, expect, it } from "vitest";
import { deployAll, randomDraft } from "../src/quickBattle";

/** The same numbers from 0 to 1 every run. */
function numbers(seed: number): () => number {
  let x = seed;
  return () => (x = (x * 16807) % 2147483647) / 2147483647;
}

describe("glyphs on the premade maps, once armies are deployed", () => {
  for (const map of MAPS) {
    // The fullest game the map hosts leaves the least room, its zones grown to fit the armies.
    const players = Math.min(6, map.startZones.length);
    it(`lays every glyph more than 3 hexes from a start zone: ${map.name}, ${players} players`, () => {
      const { ctx } = contextFor(map);
      const setup: GameSetup = {
        seed: 7,
        mapId: map.id,
        roundLimit: null,
        budget: 500,
        ...NEW_GAME_RULES,
        glyphs: GLYPH_KINDS.length,
        players: Array.from({ length: players }, (_, i) => ({ id: `p${i + 1}`, name: `P${i + 1}`, color: "#fff" })),
      };
      let { state } = createGame(setup, ctx);
      const run = (commands: readonly Command[]) => {
        for (const c of commands) {
          const r = applyCommand(state, c, ctx);
          if (!r.ok) throw new Error(r.error);
          state = r.state;
        }
      };
      run(randomDraft(state, ctx, numbers(99)));
      run(deployAll(state, ctx));
      const laid = state.glyphs!.onBoard;
      expect(new Set(laid.map((g) => hexKey(g.hex))).size).toBe(GLYPH_KINDS.length);
      const zones = state.players.flatMap((p) => state.zones?.[p.id] ?? ctx.board.startZone(p.zone!));
      for (const g of laid) expect(Math.min(...zones.map((z) => hexDistance(z, g.hex)))).toBeGreaterThan(3);
    });
  }
});
