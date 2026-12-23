import {
  NEW_GAME_RULES, combatant, createGame, deepClone, figureInSight, hex, hexDistance, hexToWorld,
  type GameSetup, type MapDefinition, type PlacedPiece,
} from "@aoh/rules";
import { describe, expect, it } from "vitest";
import { CARDS, SCENERY_TABLE, contextFor } from "../src";

/** A grass field with one wall along the row at r 0, and two start zones far off. */
function wallMap(kind: string): MapDefinition {
  const pieces: PlacedPiece[] = [];
  for (let q = -9; q <= 9; q++) for (let r = -9; r <= 9; r++) pieces.push({ id: `g${q}_${r}`, shape: "single", terrain: "grass", origin: hex(q, r), rotation: 0, layer: 0 });
  return {
    formatVersion: 1, id: "wall", name: "Wall", description: "", pieces,
    scenery: [{ id: "w", kind, hex: hex(0, 0), elevation: 1 }],
    startZones: [{ seat: 0, hexes: [-9, -8, -7, -6, -5, -4].map((q) => hex(q, 9)) }, { seat: 1, hexes: [9, 8, 7, 6, 5, 4].map((q) => hex(q, -9)) }],
    layouts: {},
  };
}

/**
 * The one-hex units that a Height 5 shooter across the wall can never target, from the given rows
 * beyond it, with every figure right behind the wall and facing it. Odd rows put the shooter
 * exactly in line with the join between two wall hexes.
 */
function safeUnits(kind: string, rules: Partial<GameSetup> = NEW_GAME_RULES, rows = [-1, -2, -3, -4, -5, -6]): Set<string> {
  const map = wallMap(kind);
  const { ctx } = contextFor(map);
  const cells = ctx.board.scenery()[0]!.cells;
  const middle = cells.reduce((t, c) => t + hexToWorld(c, 1).x, 0) / cells.length;
  /** The hex of a row nearest the line straight through the wall's middle. */
  const across = (r: number) => {
    const row = Array.from({ length: 19 }, (_, i) => hex(i - 9, r));
    return row.reduce((a, b) => (Math.abs(hexToWorld(b, 1).x - middle) < Math.abs(hexToWorld(a, 1).x - middle) ? b : a));
  };
  const safe = new Set<string>();
  for (const card of CARDS) {
    if (card.footprint !== "1") continue;
    const shooterCard = card.id === "lady-suzume" ? "marisol-vance" : "lady-suzume";
    const setup: GameSetup = {
      seed: 1, mapId: "wall", roundLimit: null, players: [{ id: "a", name: "A", color: "#f00" }, { id: "b", name: "B", color: "#00f" }],
      armies: { a: [shooterCard], b: [card.id] }, ...rules,
    };
    const state = deepClone(createGame(setup, ctx).state);
    const [shooter, unit] = state.units;
    const eye = shooter!.figures[0]!;
    const seen = unit!.figures.some((figure) => {
      figure.position = { hex: across(1), elevation: 1, rotation: 0 };
      figure.facing = 180;
      const found = rows.some((r) => {
        eye.position = { hex: across(r), elevation: 1, rotation: 0 };
        expect(hexDistance(across(r), across(1))).toBeGreaterThan(1);
        return figureInSight(state, ctx, combatant(shooter!, eye, ctx), combatant(unit!, figure, ctx));
      });
      figure.position = null;
      return found;
    });
    if (!seen) safe.add(card.id);
  }
  return safe;
}

const oneHex = CARDS.filter((c) => c.footprint === "1");
const share = (safe: Set<string>) => safe.size / oneHex.length;

describe("walls as shelter from a Height 5 shooter", () => {
  it("the small ruined wall protects some units: the small ones, and part of the Height 5 ones", () => {
    expect(SCENERY_TABLE.get("small-ruin")).toMatchObject({ height: 4, oldHeight: 5 });
    const safe = safeUnits("small-ruin");
    for (const c of oneHex) if (c.height <= 4) expect(safe.has(c.id), c.id).toBe(true);
    expect(share(safe)).toBeGreaterThan(0.2);
    expect(share(safe)).toBeLessThan(0.6);
  });

  it("the large wall protects nearly all of them, but not the biggest", () => {
    expect(SCENERY_TABLE.get("large-wall")).toMatchObject({ height: 6, oldHeight: 7 });
    const safe = safeUnits("large-wall");
    expect(share(safe)).toBeGreaterThan(0.9);
    expect(safe.has("mossback-treefolk")).toBe(false);
  });

  it("no shot slips through the join between two wall hexes; older games let it", () => {
    // Fen Leapers are 3 tall: every line to one passes well below the top of a large wall.
    expect(safeUnits("large-wall", NEW_GAME_RULES, [-1, -3, -5]).has("fen-leapers")).toBe(true);
    const { wallJoins: _, ...older } = NEW_GAME_RULES;
    expect(safeUnits("large-wall", older, [-1, -3, -5]).has("fen-leapers")).toBe(false);
    expect(safeUnits("large-wall", older, [-2, -4, -6]).has("fen-leapers")).toBe(true);
  });

  it("games saved before the walls were lowered keep them at 5 and 7 levels", () => {
    const { wallHeights: _, ...older } = NEW_GAME_RULES;
    expect(share(safeUnits("small-ruin", older))).toBeGreaterThan(0.8);
    expect(safeUnits("large-wall", older).has("mossback-treefolk")).toBe(true);
  });
});
