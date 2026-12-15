import { MAPS, contextFor } from "@aoh/content";
import { describe, expect, it } from "vitest";
import type { GameState } from "@aoh/rules";
import { boardBounds, tokensOnCards } from "../src/scene/tableData";
import { BENCH_DECOR, FELT_DECOR, TABLE_CARD, TAVERN_DECOR, cardBox, cardSlot, layoutTable, placeDecor, type Bounds, type TablePlayer } from "../src/scene/tableLayout";

const BOARD: Bounds = { minX: -15, maxX: 15, minZ: -12, maxZ: 12 };
/** A row of cards and the clear table round it: the least band on any side. */
const TABLE_CARD_ROW = TABLE_CARD.depth + 1.2;

function players(count: number, units: number, homes: readonly ({ x: number; z: number } | null)[]): TablePlayer[] {
  return Array.from({ length: count }, (_, p) => ({
    id: `p${p + 1}`,
    home: homes[p] ?? null,
    units: Array.from({ length: units }, (_, u) => `p${p + 1}:${u}`),
  }));
}

const box = cardBox;

const overlap = (a: Bounds, b: Bounds) => a.minX < b.maxX - 1e-6 && b.minX < a.maxX - 1e-6 && a.minZ < b.maxZ - 1e-6 && b.minZ < a.maxZ - 1e-6;
const inside = (a: Bounds, b: Bounds) => a.minX >= b.minX - 1e-6 && a.maxX <= b.maxX + 1e-6 && a.minZ >= b.minZ - 1e-6 && a.maxZ <= b.maxZ + 1e-6;

describe("the gaming table", () => {
  it("seats each player on the side nearest their start zone", () => {
    const layout = layoutTable(BOARD, players(4, 2, [{ x: 0, z: 11 }, { x: 0, z: -11 }, { x: 14, z: 0 }, { x: -14, z: 0 }]));
    const side = (p: string) => new Set(layout.cards.filter((c) => c.player === p).map((c) => c.side));
    expect([...side("p1")]).toEqual(["south"]);
    expect([...side("p2")]).toEqual(["north"]);
    expect([...side("p3")]).toEqual(["east"]);
    expect([...side("p4")]).toEqual(["west"]);
  });

  it("gives up to four players a side each, even when two start zones face the same side", () => {
    // A wide board with a start zone in each corner: by nearest side alone, two would share south and two north.
    const corners = [{ x: -14, z: 10 }, { x: 14, z: 10 }, { x: 14, z: -10 }, { x: -14, z: -10 }];
    for (const count of [3, 4]) {
      const layout = layoutTable(BOARD, players(count, 2, corners.slice(0, count)));
      const sides = Array.from({ length: count }, (_, i) => new Set(layout.cards.filter((c) => c.player === `p${i + 1}`).map((c) => c.side)));
      for (const s of sides) expect(s.size).toBe(1);
      expect(new Set(sides.map((s) => [...s][0])).size).toBe(count);
    }
    // Each still sits on a side next to their corner.
    const four = layoutTable(BOARD, players(4, 2, corners));
    const sideOf = (p: string) => four.cards.find((c) => c.player === p)!.side;
    expect(["south", "west"]).toContain(sideOf("p1"));
    expect(["south", "east"]).toContain(sideOf("p2"));
    expect(["north", "east"]).toContain(sideOf("p3"));
    expect(["north", "west"]).toContain(sideOf("p4"));
  });

  it("puts at most two players on a side when five or six play", () => {
    for (const count of [5, 6]) {
      const homes = Array.from({ length: count }, () => ({ x: 0, z: 11 }));
      const layout = layoutTable(BOARD, players(count, 1, homes));
      const perSide = new Map<string, Set<string>>();
      for (const c of layout.cards) perSide.set(c.side, (perSide.get(c.side) ?? new Set()).add(c.player));
      for (const ps of perSide.values()) expect(ps.size).toBeLessThanOrEqual(2);
    }
  });

  it("lays every card on the table, clear of the board and of each other", () => {
    for (const count of [2, 3, 4, 5, 6]) {
      for (const units of [1, 4, 9]) {
        // With and without start zones, and with every player crowded onto one side.
        const homes = [
          Array.from({ length: count }, () => null),
          Array.from({ length: count }, (_, i) => ({ x: Math.cos(i * 1.1) * 13, z: Math.sin(i * 1.1) * 10 })),
          Array.from({ length: count }, (_, i) => ({ x: -10 + i * 4, z: 11 })),
        ];
        for (const home of homes) {
          const layout = layoutTable(BOARD, players(count, units, home));
          expect(layout.cards).toHaveLength(count * units);
          const boxes = layout.cards.map(box);
          for (const [i, b] of boxes.entries()) {
            expect(inside(b, layout.table), `card ${i} is on the table`).toBe(true);
            expect(overlap(b, layout.mat), `card ${i} is clear of the board`).toBe(false);
            for (const other of boxes.slice(i + 1)) expect(overlap(b, other)).toBe(false);
          }
        }
      }
    }
  });

  it("is a rectangle the shape of the board, with a band at least a row of cards deep on every side", () => {
    for (const board of [BOARD, { minX: -8, maxX: 8, minZ: -20, maxZ: 20 }, { minX: -30, maxX: 30, minZ: -10, maxZ: 10 }]) {
      for (const count of [2, 3, 4, 6]) {
        const { table, mat } = layoutTable(board, players(count, 4, []));
        const bands = [mat.minX - table.minX, table.maxX - mat.maxX, mat.minZ - table.minZ, table.maxZ - mat.maxZ];
        for (const band of bands) expect(band).toBeGreaterThanOrEqual(TABLE_CARD_ROW - 1e-9);
        // Opposite sides match, so the board is in the middle.
        expect(bands[0]).toBeCloseTo(bands[1]!);
        expect(bands[2]).toBeCloseTo(bands[3]!);
        // With a row of cards a side, the band is even all round: the table is the board's shape.
        if (board === BOARD && count <= 4) {
          for (const band of bands) expect(band).toBeCloseTo(TABLE_CARD_ROW);
        }
      }
    }
  });

  it("places each style's decorations only where they fit: never on the board, a card or each other, always with the rulebook", () => {
    const boards = [BOARD, { minX: -8, maxX: 8, minZ: -20, maxZ: 20 }, ...MAPS.map((m) => boardBounds(contextFor(m).ctx.board))];
    for (const board of boards) {
      for (const count of [2, 3, 4, 5, 6]) {
        for (const units of [3, 8]) {
          const layout = layoutTable(board, players(count, units, []));
          for (const [style, items] of [["tavern", TAVERN_DECOR], ["felt", FELT_DECOR], ["bench", BENCH_DECOR]] as const) {
            const decor = placeDecor(layout, items);
            const what = `${style}: ${JSON.stringify(board)} ${count} players, ${units} units`;
            expect(decor.some((d) => d.id === "rulebook"), what).toBe(true);
            for (const d of decor) {
              expect(inside(d.box, layout.table), `${d.id} ${what}`).toBe(true);
              expect(overlap(d.box, board), `${d.id} on the board, ${what}`).toBe(false);
              for (const c of layout.cards) expect(overlap(d.box, box(c)), `${d.id} on a card, ${what}`).toBe(false);
              for (const e of decor) if (e !== d) expect(overlap(d.box, e.box), `${d.id} on ${e.id}, ${what}`).toBe(false);
            }
          }
        }
      }
    }
    // With four players' cards round the table, the corners still hold every decoration.
    const four = layoutTable(BOARD, players(4, 4, []));
    for (const items of [TAVERN_DECOR, FELT_DECOR, BENCH_DECOR]) {
      expect(placeDecor(four, items).map((d) => d.id)).toEqual(items.map((d) => d.id));
      // The same table always places them the same.
      expect(placeDecor(four, items)).toEqual(placeDecor(four, items));
    }
  }, 180000);

  it("grows with the board, which stays in the middle", () => {
    const small = layoutTable(BOARD, players(2, 3, []));
    const large = layoutTable({ minX: -30, maxX: 30, minZ: -24, maxZ: 24 }, players(2, 3, []));
    expect(large.table.maxX - large.table.minX).toBeGreaterThan(small.table.maxX - small.table.minX);
    expect(large.table.maxZ - large.table.minZ).toBeGreaterThan(small.table.maxZ - small.table.minZ);
    for (const t of [small.table, large.table]) {
      expect(t.minX + t.maxX).toBeCloseTo(0);
      expect(t.minZ + t.maxZ).toBeCloseTo(0);
    }
  });

  it("holds every premade map", () => {
    for (const map of MAPS) {
      const board = boardBounds(contextFor(map).ctx.board);
      const layout = layoutTable(board, players(2, 5, []));
      expect(inside(board, layout.mat), map.name).toBe(true);
      expect(inside(layout.mat, layout.table), map.name).toBe(true);
    }
  });

  it("gives each figure of a squad its own hex of the card", () => {
    expect(cardSlot(0, 1)).toEqual({ x: 0, z: 0 });
    const slots = [0, 1, 2, 3].map((i) => cardSlot(i, 4));
    for (const [i, a] of slots.entries()) {
      expect(Math.abs(a.x)).toBeLessThan(TABLE_CARD.width / 2);
      expect(Math.abs(a.z)).toBeLessThan(TABLE_CARD.depth / 2);
      for (const b of slots.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(1.7);
    }
  });
});

describe("tokens on the cards", () => {
  const state = {
    players: [{ id: "p1" }, { id: "p2" }],
    tokens: { p1: { "1": "p1:0", "2": "p1:1", X: "p1:2" }, p2: { "1": "p2:0", X: "p2:1" } },
    revealed: { p1: [], p2: ["1"] },
  } as unknown as GameState;

  it("shows the viewer's own numbers and revealed ones; the rest lie face down", () => {
    const seen = tokensOnCards(state, "p1");
    expect(seen.get("p1:0")).toEqual([{ player: "p1", label: "1" }]);
    expect(seen.get("p1:2")).toEqual([{ player: "p1", label: "X" }]);
    expect(seen.get("p2:0")).toEqual([{ player: "p2", label: "1" }]);
    expect(seen.get("p2:1")).toEqual([{ player: "p2", label: null }]);
    expect(tokensOnCards(state, null).get("p1:0")).toEqual([{ player: "p1", label: null }]);
    expect(tokensOnCards(state, "all").get("p2:1")).toEqual([{ player: "p2", label: "X" }]);
  });

  it("places another player's tokens from an online view, where only their units are known", () => {
    const online = { ...state, tokens: { ...state.tokens, p2: { "1": "p2:0", X: "" } }, hiddenTokens: { p2: ["p2:1"] } } as unknown as GameState;
    expect(tokensOnCards(online, "p1").get("p2:1")).toEqual([{ player: "p2", label: null }]);
    expect(tokensOnCards(online, "p1").get("p2:0")).toEqual([{ player: "p2", label: "1" }]);
  });
});
