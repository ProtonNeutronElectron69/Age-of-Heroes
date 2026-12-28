import { GLYPH_KINDS, STAT_GLYPHS, type GlyphKind } from "@aoh/rules";
import { describe, expect, it } from "vitest";
import { GLYPHS, glyphEffect, glyphInPlay } from "../src/index";

describe("glyph wording", () => {
  const byScope = (scope: string) => GLYPH_KINDS.filter((k) => GLYPHS[k].scope === scope);

  it("says whether a glyph reaches a whole card, one figure or the initiative roll", () => {
    // As the rules play them (packages/rules/src/game/glyphs.ts): only the traps act on a single figure.
    expect(byScope("figure").sort()).toEqual(["curse", "pit"]);
    expect(byScope("initiative")).toEqual(["initiative"]);
    for (const kind of byScope("card")) expect(glyphEffect(kind), kind).toMatch(/(every|destroyed|all its) figure/);
    for (const kind of byScope("figure")) expect(glyphEffect(kind), kind).toMatch(/for one figure/);
    expect(glyphEffect("initiative")).toMatch(/does nothing for the figures/);
  });

  it("uses the tuned numbers, and one die or several dice", () => {
    const tuning = { attack: 2, defense: 1, initiative: 5, range: 4, move: 3, pitWounds: 2, curseTurns: 2, summonRange: 6 };
    const bonus: Partial<Record<GlyphKind, string>> = { attack: "+2 attack dice", defense: "+1 defense die", initiative: "+5", range: "+4 range", move: "+3 move" };
    for (const kind of STAT_GLYPHS) {
      expect(glyphEffect(kind, tuning), kind).toContain(`${bonus[kind]} `);
      expect(glyphInPlay(kind, tuning), kind).toContain(`${bonus[kind]} `);
    }
    expect(glyphEffect("pit", tuning)).toContain("2 wounds");
    expect(glyphEffect("summon", tuning)).toContain("within 6 hexes");
  });
});
