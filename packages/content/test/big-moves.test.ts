import { describe, expect, it } from "vitest";
import {
  NEW_GAME_RULES,
  Rng,
  applyCommand,
  createGame,
  deepClone,
  hexDistance,
  moveOptions,
  pathRisks,
  placementSpots,
  spotsOf,
  stepKey,
  type GameState,
  type RulesContext,
} from "@aoh/rules";
import { CARD_CATALOG, MAPS, contextFor } from "../src";

const BIG = [...CARD_CATALOG.values()].filter((c) => c.footprint !== "1");

/** A figure of each big card's own turn at a random place on a map, with two enemies about. */
function stood(mapIndex: number, id: string, rng: Rng): { state: GameState; ctx: RulesContext; figureId: string } {
  const map = MAPS[mapIndex]!;
  const { ctx } = contextFor(map);
  const card = CARD_CATALOG.get(id)!;
  const players = ["p1", "p2"].map((p) => ({ id: p, name: p, color: "#fff" }));
  const base = createGame({ ...NEW_GAME_RULES, seed: rng.int(1, 1e6), mapId: map.id, players, armies: { p1: [id], p2: ["dame-rowena"] } }, ctx).state;
  const state = deepClone(base) as GameState;
  state.phase = "turns";
  state.deploy = null;
  const hexes = ctx.board.hexes();
  const taken = new Set<string>();
  const place = (footprint: typeof card.footprint, height: number, near?: { q: number; r: number }) => {
    for (;;) {
      const hex = hexes[rng.int(0, hexes.length - 1)]!;
      if (near && hexDistance(hex, near) > 3) continue;
      const elevation = ctx.board.topSurface(hex)!.elevation;
      const at = { hex, elevation, rotation: footprint === "1" ? 0 : rng.int(0, 5) };
      const spots = placementSpots(footprint, height, at, ctx);
      if (!spots || spots.some((s) => taken.has(stepKey(s)))) continue;
      for (const s of spots) taken.add(stepKey(s));
      return at;
    }
  };
  const [mine, theirs] = state.units as [GameState["units"][number], GameState["units"][number]];
  for (const f of mine.figures) f.destroyed = true;
  const figure = mine.figures[0]!;
  figure.destroyed = false;
  figure.position = place(card.footprint, card.height);
  const foe = theirs.figures[0]!;
  foe.destroyed = false;
  foe.position = place("1", 5, figure.position.hex);
  state.active = { player: "p1", unitId: mine.id, token: "1", moved: [], attacked: [], attackLog: [], bonusMoves: {} };
  return { state, ctx, figureId: figure.id };
}

describe("big figures' moves on the premade maps", () => {
  it("offers only moves the rules take, at the cost and with the dangers it says, and never further than its Move", { timeout: 20_000 }, () => {
    const rng = new Rng(164);
    for (const card of BIG) {
      for (let m = 0; m < MAPS.length; m++) {
        const { state, ctx, figureId } = stood(m, card.id, rng);
        const start = spotsOf(state.units[0]!, state.units[0]!.figures[0]!, ctx);
        const options = [...moveOptions(state, figureId, ctx).values()];
        for (const o of options.filter((_, i) => i % 25 === 0)) {
          const where = `${card.id} on ${MAPS[m]!.id}: ${JSON.stringify(o.path)}`;
          const done = applyCommand(state, { type: "move", player: "p1", figureId, path: o.path, ...(o.ability ? { ability: o.ability } : {}) }, ctx);
          expect(done.ok, `${where} ${done.ok ? "" : done.error}`).toBe(true);
          if (!done.ok) continue;
          expect(pathRisks(state, figureId, o, ctx).filter((r) => r.kind !== "stop"), where).toHaveLength(o.hazards);
          const active = done.state.active;
          if (o.spin) expect(active?.moved, where).toEqual([]);
          else if (active && !o.ability) expect(active.moves![figureId]!.spent, where).toBeCloseTo(o.cost);
          if (card.id === "saltjaw-crocodiles") continue;
          // No hex of its base ends further off than the Move it used.
          const furthest = Math.max(...o.spots.map((s) => Math.min(...start.map((f) => hexDistance(f.hex, s.hex)))));
          expect(furthest, where).toBeLessThanOrEqual(o.cost);
          if (o.ability) continue;
          if (!o.hazards) expect(done.state.units[0]!.figures[0]!.position, where).toEqual({ hex: o.to.hex, elevation: o.to.elevation, rotation: o.to.rotation });
        }
      }
    }
  });
});
