import { describe, expect, it } from "vitest";
import { HEX_SIZE, LEVEL_HEIGHT, hexToWorld, type Cell } from "@aoh/rules";
import { MAPS, buildBoard } from "@aoh/content";
import { HEX_GAP } from "../src/scene/scale";
import { DECAL_LIMITS, SHADE_RANGE, cellNoise, tileDecals, tileShade } from "../src/scene/tileDetail";
import { GLOW_CHANNEL, GLOW_LUMINANCE, glowing } from "../src/scene/glow";

const cell = (q: number, r: number, terrain: string, layer = 0): Cell => ({ hex: { q, r }, layer, terrain, pieceId: `p${q},${r},${layer}` });

/** A patch of one ground, radius 4 round the middle. */
function patch(terrain: string, layer = 0): Cell[] {
  const out: Cell[] = [];
  for (let q = -4; q <= 4; q++) for (let r = -4; r <= 4; r++) if (Math.abs(q + r) <= 4) out.push(cell(q, r, terrain, layer));
  return out;
}

describe("tile shades", () => {
  it("are the same every time for a place", () => {
    expect(tileShade(cell(3, -2, "grass"))).toEqual(tileShade(cell(3, -2, "grass")));
    expect(cellNoise(5, 7, 1, 3)).toBe(cellNoise(5, 7, 1, 3));
  });

  it("stay close to the tile's own colour and differ from tile to tile", () => {
    const shades = patch("grass").map(tileShade);
    for (const [r, g, b] of shades) {
      expect(g).toBeGreaterThanOrEqual(1 - SHADE_RANGE.brightness - 1e-9);
      expect(g).toBeLessThanOrEqual(1 + SHADE_RANGE.brightness + 1e-9);
      expect(Math.abs(r - b)).toBeLessThanOrEqual(2 * SHADE_RANGE.warmth * (1 + SHADE_RANGE.brightness) + 1e-9);
    }
    expect(new Set(shades.map((s) => s[1].toFixed(3))).size).toBeGreaterThan(20);
  });
});

describe("tile decorations", () => {
  it("are the same every time for a board", () => {
    expect(tileDecals(patch("grass"))).toEqual(tileDecals(patch("grass")));
  });

  it("put tufts on grass, pebbles on sand and nothing on water or lava", () => {
    expect(tileDecals(patch("grass")).tufts.length).toBeGreaterThan(20);
    expect(tileDecals(patch("sand")).pebbles.length).toBeGreaterThan(10);
    expect(tileDecals(patch("sand")).tufts).toEqual([]);
    for (const t of ["water", "lava"]) {
      const d = tileDecals(patch(t));
      expect(d.tufts.length + d.pebbles.length).toBe(0);
    }
  });

  it("keep to each tile's limits, on its top, in the outer part where a base leaves ground showing", () => {
    const cells = patch("grass", 2);
    const d = tileDecals(cells);
    for (const kind of ["tufts", "pebbles"] as const) {
      const per = new Map<string, number>();
      for (const x of d[kind]) {
        expect(x.y).toBeCloseTo(3 * LEVEL_HEIGHT);
        const near = cells
          .map((c) => ({ c, at: hexToWorld(c.hex, HEX_SIZE) }))
          .sort((a, b) => Math.hypot(a.at.x - x.x, a.at.z - x.z) - Math.hypot(b.at.x - x.x, b.at.z - x.z))[0]!;
        const out = Math.hypot(near.at.x - x.x, near.at.z - x.z);
        expect(out).toBeGreaterThanOrEqual(HEX_SIZE * HEX_GAP * 0.5 - 1e-9);
        // Inside the hexagon's inner circle.
        expect(out).toBeLessThanOrEqual(HEX_SIZE * HEX_GAP * Math.cos(Math.PI / 6));
        const key = `${near.c.hex.q},${near.c.hex.r}`;
        per.set(key, (per.get(key) ?? 0) + 1);
      }
      for (const n of per.values()) expect(n).toBeLessThanOrEqual(DECAL_LIMITS[kind]);
    }
  });

  it("only decorate the top tile of a stack, and leave scenery and castle cells bare", () => {
    const stack = [cell(0, 0, "grass", 0), cell(0, 0, "grass", 1), cell(0, 0, "grass", 2)];
    for (const x of [...tileDecals(stack).tufts, ...tileDecals(stack).pebbles]) expect(x.y).toBeCloseTo(3 * LEVEL_HEIGHT);
    const field = patch("grass");
    expect(tileDecals(field, new Set(field.map((c) => `${c.hex.q},${c.hex.r}`))).tufts).toEqual([]);
    const castle = field.map((c) => ({ ...c, scenery: "wall" }));
    expect(tileDecals(castle).tufts).toEqual([]);
  });

  it("stay within 20,000 triangles on every premade map", () => {
    for (const map of MAPS) {
      const { board } = buildBoard(map);
      const d = tileDecals(board.cells());
      expect(d.tufts.length + d.pebbles.length).toBeGreaterThan(0);
      // Triangles: 5 a tuft, 8 a pebble. Keep the board's extra triangles under 20,000.
      expect(d.tufts.length * 5 + d.pebbles.length * 8).toBeLessThan(20000);
    }
  });
});

describe("glowing markers", () => {
  const luminance = (c: { r: number; g: number; b: number }) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;

  it("stay as they are while the board does not bloom", () => {
    expect(glowing("#ffd54a", false).getHex()).toBe(0xffd54a);
  });

  it("light colours reach just over the bloom's threshold, a faint glow, and no further", () => {
    for (const color of ["#ffd54a", "#9eff61", "#ffeb3b"]) {
      const c = glowing(color, true);
      // Over the bloom's threshold (1.05), but no brighter than the target or the cap.
      expect(luminance(c)).toBeGreaterThan(1.05);
      expect(luminance(c)).toBeLessThanOrEqual(GLOW_LUMINANCE + 1e-9);
      expect(Math.max(c.r, c.g, c.b)).toBeLessThanOrEqual(GLOW_CHANNEL + 1e-9);
    }
  });

  it("a deep red is capped below the threshold, so it does not flare", () => {
    const c = glowing("#ff3b30", true);
    expect(Math.max(c.r, c.g, c.b)).toBeCloseTo(GLOW_CHANNEL, 5);
    expect(luminance(c)).toBeLessThan(1);
  });
});

