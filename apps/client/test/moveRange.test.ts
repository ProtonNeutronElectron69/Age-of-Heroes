import { describe, expect, it } from "vitest";
import { HEX_SIZE, hexNeighbors, hexKey, hexToWorld, type Hex, type Step } from "@aoh/rules";
import { DANGER_COLOR, PATH_COLOR, REACH_COLOR, REACH_INSET, THREAT_MOVE_COLOR, THREAT_MOVE_INSET, areaOutline, gapsWithin, pathLine, reachOutline } from "../src/scene/moveRange";

const at = (q: number, r: number, elevation = 0): Step => ({ hex: { q, r }, elevation });
/** Segments in a list of positions (two points of three numbers each). */
const count = (positions: readonly number[]) => positions.length / 6;

describe("the move range outline", () => {
  it("rings a single hex with its six edges", () => {
    const out = reachOutline([at(0, 0)], []);
    expect(count(out.positions)).toBe(6);
    expect(out.colors.slice(0, 3)).toEqual([...REACH_COLOR]);
  });

  it("leaves out the edges two reached hexes share", () => {
    const [n] = hexNeighbors({ q: 0, r: 0 });
    expect(count(reachOutline([at(0, 0), { hex: n!, elevation: 0 }], []).positions)).toBe(10);
  });

  it("draws only the rim of a hex and its six neighbours", () => {
    const area = [at(0, 0), ...hexNeighbors({ q: 0, r: 0 }).map((hex) => ({ hex, elevation: 1 }))];
    const out = reachOutline(area, []);
    // Each of the six neighbours shows the three edges that face outwards; the middle shows none.
    expect(count(out.positions)).toBe(18);
    const middle = hexToWorld({ q: 0, r: 0 }, HEX_SIZE);
    for (let i = 0; i < out.positions.length; i += 3) {
      const d = Math.hypot(out.positions[i]! - middle.x, out.positions[i + 2]! - middle.z);
      expect(d).toBeGreaterThan(HEX_SIZE * REACH_INSET);
    }
  });

  it("each edge lies just inside the side of the hex it faces away from", () => {
    const out = reachOutline([at(2, -1)], []);
    const c = hexToWorld({ q: 2, r: -1 }, HEX_SIZE);
    for (let s = 0; s < 6; s++) {
      const p = out.positions.slice(s * 6, s * 6 + 6);
      const mid = { x: (p[0]! + p[3]!) / 2 - c.x, z: (p[2]! + p[5]!) / 2 - c.z };
      // The middle of a hex's side is cos 30 of its corner's distance from the centre.
      expect(Math.hypot(mid.x, mid.z)).toBeCloseTo(HEX_SIZE * REACH_INSET * Math.cos(Math.PI / 6), 5);
    }
  });

  it("outlines a dangerous spot in orange, inside the reach", () => {
    const out = reachOutline([at(0, 0)], [at(0, 0)]);
    expect(count(out.positions)).toBe(12);
    expect(out.colors.slice(6 * 6, 6 * 6 + 3)).toEqual([...DANGER_COLOR]);
  });

  it("raises each edge with the ground it stands on", () => {
    const low = reachOutline([at(0, 0)], []).positions[1]!;
    const high = reachOutline([at(0, 0, 3)], []).positions[1]!;
    expect(high).toBeGreaterThan(low);
  });
});

describe("the path line", () => {
  it("runs from the start through each step and ends in a diamond", () => {
    const out = pathLine(at(0, 0), [at(1, 0), at(2, 0)]);
    expect(count(out.positions)).toBe(2 + 4);
    expect(out.colors.slice(0, 3)).toEqual([...PATH_COLOR]);
    const start = hexToWorld({ q: 0, r: 0 }, HEX_SIZE);
    expect(out.positions[0]).toBeCloseTo(start.x);
    expect(out.positions[2]).toBeCloseTo(start.z);
  });

  it("skips a step that stays in place (a turn on the spot)", () => {
    expect(count(pathLine(at(0, 0), [at(0, 0), at(1, 0)]).positions)).toBe(1 + 4);
  });

  it("draws nothing for an empty path", () => {
    expect(pathLine(at(0, 0), []).positions).toEqual([]);
  });
});

describe("an enemy's reach", () => {
  it("is outlined in its own colour, inside the chosen figure's outline", () => {
    const out = areaOutline([at(0, 0), { hex: hexNeighbors({ q: 0, r: 0 })[0]!, elevation: 0 }], THREAT_MOVE_INSET, THREAT_MOVE_COLOR);
    expect(count(out.positions)).toBe(10);
    expect(out.colors.slice(0, 3)).toEqual([...THREAT_MOVE_COLOR]);
    expect(THREAT_MOVE_INSET).toBeLessThan(REACH_INSET);
  });

  it("passes over a boulder or figure in its middle, but not one at its edge", () => {
    const middle = { q: 0, r: 0 };
    const ring = hexNeighbors(middle);
    const area = ring.map((hex) => ({ hex, elevation: 0 }));
    const edge = hexNeighbors(ring[0]!).find((h) => hexKey(h) !== hexKey(middle) && !ring.some((r) => hexKey(r) === hexKey(h)))!;
    const taken = (h: Hex) => [middle, edge].some((x) => hexKey(x) === hexKey(h));
    const gaps = gapsWithin(area, taken, () => true);
    expect([...gaps]).toEqual([hexKey(middle)]);
    expect(count(areaOutline(area, THREAT_MOVE_INSET, THREAT_MOVE_COLOR, gaps).positions)).toBe(18);
  });
});
