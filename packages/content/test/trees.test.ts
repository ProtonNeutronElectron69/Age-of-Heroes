import { NEW_GAME_RULES, combatant, createGame, deepClone, figureInSight, hex, hexDistance, type GameSetup, type MapDefinition, type PlacedPiece } from "@aoh/rules";
import { describe, expect, it } from "vitest";
import { SCENERY_TABLE, contextFor } from "../src";

/** Six trees round the middle hex of a grass field, and two start zones far off. */
function ringMap(): MapDefinition {
  const pieces: PlacedPiece[] = [];
  for (let q = -9; q <= 9; q++) for (let r = -8; r <= 8; r++) pieces.push({ id: `g${q}_${r}`, shape: "single", terrain: "grass", origin: hex(q, r), rotation: 0, layer: 0 });
  const ring = [[1, 0], [-1, 0], [0, -1], [1, -1], [-1, 1], [0, 1]];
  return {
    formatVersion: 1, id: "ring", name: "Ring", description: "", pieces,
    scenery: ring.map(([q, r], i) => ({ id: `t${i}`, kind: "tree", hex: hex(q!, r!), elevation: 1 })),
    startZones: [{ seat: 0, hexes: [-9, -8].map((q) => hex(q, 8)) }, { seat: 1, hexes: [9, 8].map((q) => hex(q, -8)) }],
    layouts: {},
  };
}

/** From how many hexes 2 to 7 away an archer sees a swordsman standing inside the ring of trees. */
function seenFrom(rules: Partial<GameSetup>): number {
  const map = ringMap();
  const { ctx } = contextFor(map);
  const setup: GameSetup = { seed: 1, mapId: "ring", roundLimit: null, players: [{ id: "a", name: "A", color: "#f00" }, { id: "b", name: "B", color: "#00f" }], armies: { a: ["lady-suzume"], b: ["dame-rowena"] }, ...rules };
  const state = deepClone(createGame(setup, ctx).state);
  const [archer, sword] = state.units;
  sword!.figures[0]!.position = { hex: hex(0, 0), elevation: 1, rotation: 0 };
  const trees = new Set(map.scenery.map((s) => `${s.hex.q},${s.hex.r}`));
  let seen = 0;
  for (let q = -7; q <= 7; q++) {
    for (let r = -7; r <= 7; r++) {
      const d = hexDistance(hex(0, 0), hex(q, r));
      if (d < 2 || d > 7 || trees.has(`${q},${r}`)) continue;
      archer!.figures[0]!.position = { hex: hex(q, r), elevation: 1, rotation: 0 };
      if (figureInSight(state, ctx, combatant(archer!, archer!.figures[0]!, ctx), combatant(sword!, sword!.figures[0]!, ctx))) seen++;
    }
  }
  return seen;
}

describe("trees", () => {
  it("have leaves that reach over their neighbours, and large trees 14 levels tall (12 in older games)", () => {
    expect(SCENERY_TABLE.get("tree")).toMatchObject({ height: 9, canopy: { leavesRadius: 1.2 } });
    expect(SCENERY_TABLE.get("large-tree")).toMatchObject({ height: 14, oldHeight: 12, canopy: { leavesRadius: 1.73 } });
  });

  it("hide a figure in a ring of six from every hex around in new games; older games see it through the gaps", () => {
    expect(NEW_GAME_RULES.treeShapes).toBe("canopy");
    expect(seenFrom(NEW_GAME_RULES)).toBe(0);
    const { treeShapes: _, ...older } = NEW_GAME_RULES;
    expect(seenFrom(older)).toBeGreaterThan(50);
  });
});
