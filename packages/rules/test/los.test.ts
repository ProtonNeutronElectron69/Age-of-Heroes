import { describe, expect, it } from "vitest";
import { Board, HEX_SIZE, hexToWorld, shareInSight, hasLineOfSight, hex, sceneryTable, segmentHitsCone, terrainTable, segmentHitsCylinder, segmentHitsHexPrism, type PlacedPiece, type Token } from "../src";
import { TERRAIN, rowMap } from "./fixtures";

const board = (columns: [string, number][]) => Board.fromMap(rowMap(columns)).board;
const token = (q: number, elevation: number, height = 5): Token => ({ hex: hex(q, 0), elevation, height });

describe("segment tests", () => {
  it("detects a segment crossing a hex prism", () => {
    expect(segmentHitsHexPrism({ x: -2, y: 0.5, z: 0 }, { x: 2, y: 0.5, z: 0 }, 0, 0, 0, 1)).toBe(true);
    expect(segmentHitsHexPrism({ x: -2, y: 1.5, z: 0 }, { x: 2, y: 1.5, z: 0 }, 0, 0, 0, 1)).toBe(false);
    expect(segmentHitsHexPrism({ x: -2, y: 0.5, z: 2 }, { x: 2, y: 0.5, z: 2 }, 0, 0, 0, 1)).toBe(false);
  });

  it("detects a segment crossing a cylinder", () => {
    expect(segmentHitsCylinder({ x: -2, y: 0.5, z: 0 }, { x: 2, y: 0.5, z: 0 }, 0, 0, 0.5, 0, 1)).toBe(true);
    expect(segmentHitsCylinder({ x: -2, y: 0.5, z: 0.6 }, { x: 2, y: 0.5, z: 0.6 }, 0, 0, 0.5, 0, 1)).toBe(false);
    expect(segmentHitsCylinder({ x: -2, y: 2, z: 0 }, { x: 2, y: 2, z: 0 }, 0, 0, 0.5, 0, 1)).toBe(false);
  });

  it("detects a segment crossing a cone, which narrows to its top", () => {
    // A cone 1 across at y 0, coming to a point at y 2.
    expect(segmentHitsCone({ x: -2, y: 0.1, z: 0.8 }, { x: 2, y: 0.1, z: 0.8 }, 0, 0, 1, 0, 2)).toBe(true);
    expect(segmentHitsCone({ x: -2, y: 1.5, z: 0.8 }, { x: 2, y: 1.5, z: 0.8 }, 0, 0, 1, 0, 2)).toBe(false);
    expect(segmentHitsCone({ x: -2, y: 1.5, z: 0.1 }, { x: 2, y: 1.5, z: 0.1 }, 0, 0, 1, 0, 2)).toBe(true);
    expect(segmentHitsCone({ x: -2, y: 2.5, z: 0 }, { x: 2, y: 2.5, z: 0 }, 0, 0, 1, 0, 2)).toBe(false);
    // A sloping shot that only grazes the cone near its top.
    expect(segmentHitsCone({ x: -2, y: 0.2, z: 0.5 }, { x: 2, y: 2.4, z: 0.5 }, 0, 0, 1, 0, 2)).toBe(false);
    expect(segmentHitsCone({ x: -2, y: 0.2, z: 0.3 }, { x: 2, y: 0.6, z: 0.3 }, 0, 0, 1, 0, 2)).toBe(true);
  });
});

describe("trees with leaves (treeShapes)", () => {
  const KINDS = sceneryTable([
    { id: "tree", name: "Tree", height: 9, shape: "cylinder", radius: 0.55, color: "#2e7d32", canopy: { trunkRadius: 0.35, leavesFrom: 2.16, leavesRadius: 1.2 } },
    { id: "large-tree", name: "Large tree", height: 14, oldHeight: 12, shape: "cylinder", radius: 0.8, color: "#2f7a3b", footprint: "2x2", canopy: { trunkRadius: 0.36, leavesFrom: 0.84, leavesRadius: 1.73 } },
  ]);
  /** Two rows of grass, q 0 to 6 at r 0 and r 1, with the given trees. */
  function grove(trees: { kind: string; q: number; r: number }[]) {
    const extra: PlacedPiece[] = Array.from({ length: 7 }, (_, q) => ({ id: `r1q${q}`, shape: "single", terrain: "grass", origin: hex(q, 1), rotation: 0, layer: 0 }));
    const map = rowMap(Array.from({ length: 7 }, () => ["grass", 1] as [string, number]), extra);
    const placed = { ...map, scenery: trees.map((t, i) => ({ id: `t${i}`, kind: t.kind, hex: hex(t.q, t.r), elevation: 1 })) };
    const built = Board.fromMap(placed, terrainTable(TERRAIN), KINDS);
    // The start zones sit on a strip of their own, so detached pieces are fine here.
    expect(built.issues.filter((i) => i.code !== "detached")).toEqual([]);
    return built.board;
  }
  const at = (q: number, r: number, height = 5): Token => ({ hex: hex(q, r), elevation: 1, height });

  it("lets the leaves hide a shot that passes beside the trunk", () => {
    // The shot runs from row 0 to row 1, past the tree's trunk but through its wide leaves.
    const b = grove([{ kind: "tree", q: 2, r: 0 }]);
    expect(hasLineOfSight(b, [at(0, 0)], [at(5, 1)])).toBe(true);
    expect(hasLineOfSight(b, [at(0, 0)], [at(5, 1)], { canopies: true })).toBe(false);
  });

  it("blocks low down with the trunk and sees over the point of the leaves", () => {
    const b = grove([{ kind: "tree", q: 2, r: 0 }]);
    expect(hasLineOfSight(b, [at(0, 0, 2)], [at(4, 0, 2)], { canopies: true })).toBe(false);
    expect(hasLineOfSight(b, [at(0, 0, 12)], [at(4, 0, 12)], { canopies: true })).toBe(true);
  });

  it("sees a large tree as one cone of leaves over the middle of its block, not a column in each hex", () => {
    const b = grove([{ kind: "large-tree", q: 2, r: 0 }]);
    // Tall figures look along a row of the block, past the narrowing top of its leaves; older
    // games' columns, one in each hex, block them.
    expect(hasLineOfSight(b, [at(0, 0, 12)], [at(5, 0, 12)])).toBe(false);
    expect(hasLineOfSight(b, [at(0, 0, 12)], [at(5, 0, 12)], { canopies: true })).toBe(true);
    // Figures of ordinary height cannot see through it either way.
    expect(hasLineOfSight(b, [at(0, 0)], [at(5, 1)], { canopies: true })).toBe(false);
  });
});

describe("line of sight", () => {
  it("is clear across flat ground", () => {
    const b = board([["grass", 1], ["grass", 1], ["grass", 1], ["grass", 1]]);
    expect(hasLineOfSight(b, token(0, 1), token(3, 1))).toBe(true);
  });

  it("is blocked by a tall wall and clear over a low one", () => {
    const tall = board([["grass", 1], ["rock", 9], ["grass", 1]]);
    expect(hasLineOfSight(tall, token(0, 1), token(2, 1))).toBe(false);
    const low = board([["grass", 1], ["rock", 3], ["grass", 1]]);
    expect(hasLineOfSight(low, token(0, 1), token(2, 1))).toBe(true);
  });

  it("lets a figure on a cliff see a figure at its foot", () => {
    const b = board([["rock", 10], ["grass", 1]]);
    expect(hasLineOfSight(b, token(0, 10), token(1, 1))).toBe(true);
    expect(hasLineOfSight(b, token(1, 1), token(0, 10))).toBe(true);
  });

  it("is symmetric-ish over a ridge: a taller figure sees more", () => {
    const b = board([["grass", 1], ["rock", 5], ["grass", 1]]);
    expect(hasLineOfSight(b, token(0, 1, 3), token(2, 1, 3))).toBe(false);
    expect(hasLineOfSight(b, token(0, 1, 9), token(2, 1, 9))).toBe(true);
  });

  it("is blocked by other figures in between", () => {
    const b = board([["grass", 1], ["grass", 1], ["grass", 1]]);
    const blocker = token(1, 1, 9);
    expect(hasLineOfSight(b, token(0, 1), token(2, 1))).toBe(true);
    expect(hasLineOfSight(b, token(0, 1), token(2, 1), { blockers: [blocker] })).toBe(false);
  });
});

describe("joins between solid hexes (wallJoins)", () => {
  // Rows of grass at r -1 to 1; the hexes (0, 0) and (1, 0) meet on the line from (1, -1) to (0, 1).
  function field(tall: [number, number][]) {
    const pieces: PlacedPiece[] = [];
    for (let r = -1; r <= 1; r++) for (let q = -1; q <= 2; q++) pieces.push({ id: `g${q}_${r}`, shape: "single", terrain: "grass", origin: hex(q, r), rotation: 0, layer: 0 });
    for (const [q, r] of tall) for (let layer = 1; layer < 9; layer++) pieces.push({ id: `t${q}_${r}_${layer}`, shape: "single", terrain: "rock", origin: hex(q, r), rotation: 0, layer });
    return Board.fromMap({ ...rowMap([["grass", 1]]), pieces, scenery: [] }).board;
  }
  const from: Token = { hex: hex(1, -1), elevation: 1, height: 5 };
  // A figure seen only where its middle is: the line runs exactly along the join.
  const middle = (b: Board, solidJoins: boolean) => {
    const { x, z } = hexToWorld(hex(0, 1), HEX_SIZE);
    return shareInSight(b, from, { tokens: [{ hex: hex(0, 1), elevation: 1, height: 5 }], shape: { boxes: [], centre: { x, y: 1, z }, radius: 0 }, samples: [{ x, y: 1, z }] }, { solidJoins });
  };

  it("blocks a line along the join of two solid hexes, which slips through in older games", () => {
    const b = field([[0, 0], [1, 0]]);
    expect(middle(b, true)).toBe(0);
    expect(middle(b, false)).toBe(1);
  });

  it("still sees along the face of a single solid hex", () => {
    expect(middle(field([[0, 0]]), true)).toBe(1);
    expect(middle(field([[1, 0]]), true)).toBe(1);
  });
});
