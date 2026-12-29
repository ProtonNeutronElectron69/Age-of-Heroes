import { CARD_CATALOG, CARDS } from "@aoh/content";
import { HEX_SIZE, LEVEL_HEIGHT, hexKey, isSquad, worldToHex } from "@aoh/rules";
import { describe, expect, it } from "vitest";
import {
  BASE_BEVEL,
  BASE_HEIGHT,
  BASE_RADIUS,
  COLOR_SCHEMES,
  HEIGHT_TOLERANCE,
  MODEL_GREY,
  TRIANGLE_BUDGET,
  UNIT_MODELS,
  DETAILED_MODELS,
  baseFrame,
  baseGeometry,
  baseParts,
  figureColors,
  figureGeometry,
  figureModel,
  measure,
  bakedGeometry,
  paintLook,
  paintedGeometry,
  unitModel,
} from "../src/models";
import { baseCentres, outside } from "../src/models/base";
import { box, figure, squad } from "../src/models/build";
import { groundParts, seedOf } from "../src/models/ground";
import { withGround } from "../src/models";
import type { Part } from "../src/models/types";

function volume(part: Part): number {
  const t = part.tris;
  let v = 0;
  for (let i = 0; i < t.length; i += 9) {
    v +=
      t[i]! * (t[i + 4]! * t[i + 8]! - t[i + 5]! * t[i + 7]!) -
      t[i + 1]! * (t[i + 3]! * t[i + 8]! - t[i + 5]! * t[i + 6]!) +
      t[i + 2]! * (t[i + 3]! * t[i + 7]! - t[i + 4]! * t[i + 6]!);
  }
  return v / 6;
}

const models = Object.entries(UNIT_MODELS)
  .filter(([id]) => CARD_CATALOG.has(id))
  .map(([id, unit]) => ({ id, unit, card: CARD_CATALOG.get(id)! }));

describe("figure models", () => {
  it("has a model for every unit card, and no model without a card", () => {
    expect(CARDS.filter((card) => !UNIT_MODELS[card.id]).map((card) => card.id)).toEqual([]);
    expect(Object.keys(UNIT_MODELS).filter((id) => !CARD_CATALOG.has(id))).toEqual([]);
  });

  it("belong to cards", () => {
    expect(models.length).toBeGreaterThan(0);
    expect(Object.keys(UNIT_MODELS).filter((id) => !CARD_CATALOG.has(id))).toEqual([]);
    expect(models.length).toBeLessThanOrEqual(CARDS.length);
  });

  it("have one figure for a hero and no more poses than figures for a squad", () => {
    for (const { id, unit, card } of models) {
      expect(unit.figures.length, id).toBeGreaterThan(0);
      expect(unit.figures.length, id).toBeLessThanOrEqual(isSquad(card) ? card.figureCount : 1);
    }
  });

  describe.each(models)("$id", ({ unit, card }) => {
    it("is made of solid parts whose faces point outwards", () => {
      for (const model of unit.figures) {
        for (const part of model.parts) {
          expect(part.tris.length % 9).toBe(0);
          expect(part.tris.every(Number.isFinite)).toBe(true);
          expect(volume(part)).toBeGreaterThan(0);
        }
      }
    });

    it("stands on its base and is as tall as the card's Height", () => {
      const heights = unit.figures.map((model) => measure(model, card.footprint).height);
      for (const model of unit.figures) {
        const ys = model.parts.flatMap((p) => p.tris.filter((_, i) => i % 3 === 1));
        expect(Math.min(...ys)).toBeCloseTo(BASE_HEIGHT, 5);
      }
      // The tallest pose stands the full Height; a crouching pose may be shorter, never taller.
      expect(Math.abs(Math.max(...heights) - card.height)).toBeLessThanOrEqual(HEIGHT_TOLERANCE);
      for (const height of heights) expect(height).toBeGreaterThan(card.height * 0.6);
    });

    it("fits the base on its card", () => {
      // A model that fails here needs a slimmer pose, or a larger footprint on its card.
      for (const model of unit.figures) expect(measure(model, card.footprint).fits).toBe(true);
    });

    it("stays low polygon", () => {
      for (const model of unit.figures) {
        const { triangles } = measure(model, card.footprint);
        expect(triangles).toBeLessThanOrEqual(TRIANGLE_BUDGET);
        expect(figureGeometry(model).getAttribute("position").count).toBe(triangles * 3);
      }
    });
  });

  it("gives a squad's figures its poses in turn", () => {
    const unit = UNIT_MODELS["glade-wardens"]!;
    expect(figureModel(unit, 0)).toBe(unit.figures[0]);
    expect(figureModel(unit, unit.figures.length)).toBe(unit.figures[0]);
  });
});

describe("measuring a model against its base", () => {
  const width = Math.sqrt(3) * HEX_SIZE;
  // A Height 5 box, written at its final size: `figure` only lifts it onto its base.
  const tall = 5 * LEVEL_HEIGHT - BASE_HEIGHT;
  const slab = (w: number, d: number) => figure([box([w, tall, d], [0, tall / 2, 0])], 5);

  it("sizes a figure and its base to its Height", () => {
    expect(measure(slab(0.5, 0.5), "1").height).toBeCloseTo(5);
    const ys = slab(0.5, 0.5).parts.flatMap((p) => p.tris.filter((_, i) => i % 3 === 1));
    expect(Math.max(...ys)).toBeCloseTo(5 * LEVEL_HEIGHT);
    expect(Math.min(...ys)).toBeCloseTo(BASE_HEIGHT);
  });

  it("sizes a squad's poses to one scale", () => {
    const [standing, crouching] = squad([[box([0.3, 1, 0.3], [0, 0.5, 0])], [box([0.3, 0.7, 0.3], [0, 0.35, 0])]], 5);
    expect(measure(standing!, "1").height).toBeCloseTo(5);
    const scale = (5 * LEVEL_HEIGHT - BASE_HEIGHT) / 1;
    expect(measure(crouching!, "1").height).toBeCloseTo((0.7 * scale + BASE_HEIGHT) / LEVEL_HEIGHT);
  });

  it("finds nothing off the base for a figure inside its hex", () => {
    const fit = measure(slab(0.4, 0.4), "1");
    expect(fit.reach).toBe(0);
    expect(fit.outside).toBe(0);
    expect(fit.fits).toBe(true);
  });

  it("measures how far a long body reaches past a single hex", () => {
    // A single-hex figure faces a flat side, so its length runs from flat to flat.
    const fit = measure(slab(0.1, 1.6 * width), "1");
    expect(fit.reach).toBeCloseTo(0.3, 1);
    expect(fit.fits).toBe(false);
  });

  it("lets the same body fit a 2x1 base", () => {
    expect(measure(slab(0.1, 1.6 * width), "2x1").fits).toBe(true);
    expect(measure(slab(0.1, 1.6 * width), "3x1").fits).toBe(true);
  });

  it("faces a figure on several hexes towards its front hex", () => {
    for (const footprint of ["2x1", "3x1", "2x2"] as const) {
      const frame = baseFrame(footprint);
      const front = { x: 0, z: 0 };
      const ahead = { x: Math.sin(frame.yaw), z: Math.cos(frame.yaw) };
      const toFront = { x: front.x - frame.x, z: front.z - frame.z };
      const length = Math.hypot(toFront.x, toFront.z);
      expect((ahead.x * toFront.x + ahead.z * toFront.z) / length).toBeCloseTo(1);
    }
  });
});

describe("bases and colours", () => {
  type Size = "1" | "2x1" | "3x1" | "2x2";
  const corners = (footprint: Size, role: "base" | "rim") => {
    const t = baseParts(footprint)
      .filter((p) => p.role === role)
      .flatMap((p) => p.tris);
    return Array.from({ length: t.length / 3 }, (_, i) => ({ x: t[i * 3]!, y: t[i * 3 + 1]!, z: t[i * 3 + 2]! }));
  };
  /** Where the hexes of a footprint are, in the figure's own frame. */
  const lobes = (footprint: Size) => {
    const frame = baseFrame(footprint);
    return frame.cells.map((cell) => {
      const dx = Math.sqrt(3) * HEX_SIZE * (cell.q + cell.r / 2) - frame.x;
      const dz = 1.5 * HEX_SIZE * cell.r - frame.z;
      return { x: dx * Math.cos(frame.yaw) - dz * Math.sin(frame.yaw), z: dx * Math.sin(frame.yaw) + dz * Math.cos(frame.yaw) };
    });
  };

  it("makes a base of a top and a bevelled rim, both solid", () => {
    for (const footprint of ["1", "2x1", "3x1", "2x2"] as const) {
      const parts = baseParts(footprint);
      expect(parts.map((p) => p.role).sort()).toEqual(["base", "rim"]);
      for (const part of parts) expect(volume(part)).toBeGreaterThan(0);
      const { top, rim } = baseGeometry(footprint);
      expect(top.getAttribute("position").count).toBe(corners(footprint, "base").length);
      expect(rim.getAttribute("position").count).toBe(corners(footprint, "rim").length);
    }
  });

  it("gives a single-hex figure a circle a little smaller than its hex", () => {
    const inradius = (Math.sqrt(3) / 2) * HEX_SIZE;
    expect(BASE_RADIUS).toBeLessThan(inradius);
    expect(BASE_RADIUS).toBeGreaterThan(inradius * 0.85);
    const rim = corners("1", "rim");
    expect(Math.max(...rim.map((p) => Math.hypot(p.x, p.z)))).toBeCloseTo(BASE_RADIUS);
    expect(Math.max(...rim.map((p) => p.y))).toBeCloseTo(BASE_HEIGHT);
    expect(Math.min(...rim.map((p) => p.y))).toBeCloseTo(0);
    // The top is the base without its bevelled edge.
    const top = corners("1", "base");
    expect(Math.max(...top.map((p) => Math.hypot(p.x, p.z)))).toBeCloseTo(BASE_RADIUS - BASE_BEVEL);
    expect(Math.max(...top.map((p) => p.y))).toBeCloseTo(BASE_HEIGHT);
  });

  it("gives a larger footprint one base with a full lobe on every hex", () => {
    for (const footprint of ["2x1", "3x1", "2x2"] as const) {
      const centres = lobes(footprint);
      const rim = corners(footprint, "rim");
      expect(Math.max(...rim.map((p) => p.z))).toBeCloseTo(Math.max(...centres.map((c) => c.z)) + BASE_RADIUS, 1);
      expect(Math.min(...rim.map((p) => p.z))).toBeCloseTo(Math.min(...centres.map((c) => c.z)) - BASE_RADIUS, 1);
      expect(Math.max(...rim.map((p) => p.x))).toBeCloseTo(Math.max(...centres.map((c) => c.x)) + BASE_RADIUS, 1);
      // The whole base stays on the hexes of its footprint, waists included.
      const frame = baseFrame(footprint);
      const cells = new Set(frame.cells.map(hexKey));
      for (const p of rim) {
        const x = frame.x + p.x * Math.cos(frame.yaw) + p.z * Math.sin(frame.yaw);
        const z = frame.z - p.x * Math.sin(frame.yaw) + p.z * Math.cos(frame.yaw);
        expect(cells.has(hexKey(worldToHex(x, z, HEX_SIZE)))).toBe(true);
      }
    }
  });

  it("narrows a larger base where it passes from hex to hex", () => {
    for (const footprint of ["2x1", "3x1"] as const) {
      const [front, next] = lobes(footprint);
      const between = (front!.z + next!.z) / 2;
      // The base's half-width at the waist between its first two hexes.
      const waist = Math.max(...corners(footprint, "rim").filter((p) => Math.abs(p.z - between) < 0.06).map((p) => Math.abs(p.x)));
      expect(waist).toBeLessThan(BASE_RADIUS * 0.65);
      expect(waist).toBeGreaterThan(BASE_RADIUS * 0.35);
    }
  });

  it("swaps the model and ring colours between the faction and player schemes", () => {
    expect(figureColors("faction", "#234573", "#e53935")).toEqual({ model: "#234573", ring: "#e53935" });
    expect(figureColors("player", "#234573", "#e53935")).toEqual({ model: "#e53935", ring: "#234573" });
  });

  it("makes every model grey in the grey scheme and keeps the player's colour on the ring", () => {
    expect(figureColors("grey", "#234573", "#e53935")).toEqual({ model: MODEL_GREY, ring: "#e53935" });
    expect(figureColors("grey", "#2d6136", "#1e88e5")).toEqual({ model: MODEL_GREY, ring: "#1e88e5" });
    expect(COLOR_SCHEMES.map((s) => s.id)).toEqual(["faction", "player", "grey"]);
  });
});

const detailed = Object.entries(DETAILED_MODELS).map(([id, unit]) => ({ id, unit, card: CARD_CATALOG.get(id)! }));

describe("detailed figure models", () => {
  it("belong to cards that have a classic model, with the same number of poses", () => {
    expect(detailed.length).toBeGreaterThan(0);
    for (const { id, unit, card } of detailed) {
      expect(card, id).toBeDefined();
      expect(unit.figures.length, id).toBe(UNIT_MODELS[id]!.figures.length);
    }
  });

  it("cover every unit, and are chosen in the detailed look only", () => {
    expect(CARDS.filter((c) => !DETAILED_MODELS[c.id]).map((c) => c.id)).toEqual([]);
    for (const card of CARDS) {
      expect(unitModel(card.id, true)).toBe(DETAILED_MODELS[card.id]);
      expect(unitModel(card.id, false)).toBe(UNIT_MODELS[card.id]);
    }
  });

  describe.each(detailed)("$id", ({ unit, card }) => {
    it("is made of solid, painted parts", () => {
      for (const model of unit.figures) {
        for (const part of model.parts) {
          expect(part.paint).toBeDefined();
          expect(volume(part)).toBeGreaterThan(0);
        }
      }
    });

    it("keeps the classic model's Height and fit, and stays low polygon", () => {
      const heights = unit.figures.map((model) => measure(model, card.footprint).height);
      expect(Math.abs(Math.max(...heights) - card.height)).toBeLessThanOrEqual(HEIGHT_TOLERANCE);
      for (const model of unit.figures) {
        const fit = measure(model, card.footprint);
        expect(fit.fits).toBe(true);
        expect(fit.triangles).toBeLessThanOrEqual(TRIANGLE_BUDGET);
        // One mesh per paint, holding every triangle.
        const meshes = paintedGeometry(model);
        expect(meshes.reduce((n, m) => n + m.geometry.getAttribute("position").count, 0)).toBe(fit.triangles * 3);
      }
    });
  });

  it("bake into one coloured mesh, plus one for glowing parts, keeping every triangle", () => {
    const context = { scheme: "faction" as const, main: "#2d6136", faction: "Verdant Court" };
    const dragon = DETAILED_MODELS["cinderjaw"]!.figures[0]!;
    // At high quality every triangle is drawn; at low, all but the high-only detail.
    const { solid, glow } = bakedGeometry(dragon, context, false, true);
    const triangles = measure(dragon, "1").triangles;
    expect(glow).not.toBeNull();
    expect(solid.getAttribute("position").count + glow!.getAttribute("position").count).toBe(triangles * 3);
    const low = bakedGeometry(dragon, context);
    const lowTris = dragon.parts.filter((p) => !p.high).reduce((n, p) => n + p.tris.length / 9, 0);
    expect(low.solid.getAttribute("position").count + (low.glow?.getAttribute("position").count ?? 0)).toBe(lowTris * 3);
    expect(solid.getAttribute("color").count).toBe(solid.getAttribute("position").count);
    // A spent figure is darker (it fades towards a dark grey); a classic model has nothing that glows.
    const bright = { ...context, main: "#e0c040" };
    const fresh = bakedGeometry(UNIT_MODELS["marisol-vance"]!.figures[0]!, bright);
    const spent = bakedGeometry(UNIT_MODELS["marisol-vance"]!.figures[0]!, bright, true);
    const light = (g: typeof fresh.solid) => Array.from(g.getAttribute("color").array).reduce((a, b) => a + b, 0);
    expect(fresh.glow).toBeNull();
    expect(light(spent.solid)).toBeLessThan(light(fresh.solid));
  });

  it("paint the main parts in the scheme's model colour, and every part grey in the grey scheme", () => {
    const context = { scheme: "faction" as const, main: "#123456", faction: "Iron Concord" };
    expect(paintLook("coat", context).color).toBe("#123456");
    expect(paintLook("skin", context).color).not.toBe("#123456");
    expect(paintLook("gold", { ...context, scheme: "grey" }).color).toBe(MODEL_GREY);
    // A classic model is one mesh, in the model colour.
    expect(paintedGeometry(UNIT_MODELS["marisol-vance"]!.figures[0]!).map((m) => m.paint)).toEqual(["coat"]);
  });
});

describe("the ground on a base, at high quality", () => {
  const FACTIONS = [...new Set(CARDS.map((c) => c.faction))];

  it("dresses every faction's bases", () => {
    for (const faction of FACTIONS) expect(groundParts(faction, "1", 7).length, faction).toBeGreaterThan(0);
  });

  it("is the same each time, and differs from one seed to another", () => {
    expect(groundParts("Verdant Court", "1", 3)).toEqual(groundParts("Verdant Court", "1", 3));
    expect(groundParts("Verdant Court", "1", 3)).not.toEqual(groundParts("Verdant Court", "1", 4));
  });

  it("lies low on the base's top, inside its edge and clear of the figure's feet", () => {
    for (const card of CARDS) {
      const centres = baseCentres(card.footprint);
      for (let seed = 0; seed < 3; seed++) {
        for (const part of groundParts(card.faction, card.footprint, seedOf(card.id) + seed)) {
          expect(part.high).toBe(true);
          expect(part.role).toBe("base");
          // The furthest corners of the whole part, checked once: an `expect` for each corner took seconds.
          let [out, near, low, high] = [-Infinity, Infinity, Infinity, -Infinity];
          for (let i = 0; i < part.tris.length; i += 3) {
            const [x, y, z] = [part.tris[i]!, part.tris[i + 1]!, part.tris[i + 2]!];
            out = Math.max(out, outside(x, z, centres));
            near = Math.min(near, ...centres.map((c) => Math.hypot(x - c.x, z - c.z)));
            [low, high] = [Math.min(low, y), Math.max(high, y)];
          }
          expect(out, card.id).toBeLessThan(-BASE_BEVEL * 0.4);
          expect(near, card.id).toBeGreaterThan(0.2);
          expect(low, card.id).toBeGreaterThan(BASE_HEIGHT - 0.05);
          expect(high, card.id).toBeLessThan(BASE_HEIGHT + 0.2);
        }
      }
    }
  });

  it("keeps every detailed figure within the triangle budget and its fit, ground and all", () => {
    for (const card of CARDS) {
      const unit = unitModel(card.id, true)!;
      unit.figures.forEach((model, pose) => {
        const plain = measure(model, card.footprint);
        const dressed = measure(withGround(model, card.faction, card.footprint, seedOf(card.id) + pose), card.footprint);
        expect(dressed.triangles, card.id).toBeLessThanOrEqual(TRIANGLE_BUDGET);
        expect(dressed.height).toBeCloseTo(plain.height);
        expect(dressed.fits).toBe(plain.fits);
      });
    }
  });

  it("is left out at low quality, and kept at high", () => {
    const card = CARDS.find((c) => c.faction === "Verdant Court")!;
    const model = unitModel(card.id, true)!.figures[0]!;
    const dressed = withGround(model, card.faction, card.footprint, 1);
    const context = { scheme: "faction" as const, main: "#4a7a3a", faction: card.faction };
    const count = (b: ReturnType<typeof bakedGeometry>) => b.solid.getAttribute("position").count + (b.glow?.getAttribute("position").count ?? 0);
    const plainTris = model.parts.filter((p) => !p.high).reduce((n, p) => n + p.tris.length / 9, 0);
    const allTris = dressed.parts.reduce((n, p) => n + p.tris.length / 9, 0);
    expect(count(bakedGeometry(dressed, context, false, false))).toBe(plainTris * 3);
    expect(count(bakedGeometry(dressed, context, false, true))).toBe(allTris * 3);
  });
});
