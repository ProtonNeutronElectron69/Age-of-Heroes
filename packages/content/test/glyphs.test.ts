import { GLYPH_KINDS, STAT_GLYPHS, type GlyphKind } from "@aoh/rules";
import { describe, expect, it } from "vitest";
import { GLYPHS, glyphEffect, glyphInPlay } from "../src/index";

describe("glyph wording", () => {
  const byScope = (scope: string) => GLYPH_KINDS.filter((k) => GLYPHS[k].scope === scope);

  it("says army card for every figure on a card, and figure for anything less", () => {
    // As the rules play them (packages/rules/src/game/glyphs.ts).
    expect(byScope("figure").sort()).toEqual(["curse", "pit"]);
    expect(byScope("destroyed")).toEqual(["summon"]);
    expect(byScope("initiative")).toEqual(["initiative"]);
    for (const kind of byScope("card")) expect(glyphEffect(kind), kind).toMatch(/army card/);
    for (const kind of byScope("figure")) {
      expect(glyphEffect(kind), kind).toMatch(/the figure that picks it up/);
      expect(glyphEffect(kind), kind).not.toMatch(/army card/);
    }
    expect(glyphEffect("summon")).toMatch(/the destroyed figures of one of your army cards/);
  });

  it("uses the tuned numbers, and one die or several dice", () => {
    const tuning = { attack: 2, defense: 1, initiative: 5, range: 4, move: 3, pitWounds: 2, curseTurns: 2, summonRange: 6, zoneGap: 3, middlePull: 2 };
    const bonus: Partial<Record<GlyphKind, string>> = { attack: "+2 attack dice", defense: "+1 defense die", initiative: "+5", range: "+4 range", move: "+3 move" };
    for (const kind of STAT_GLYPHS) {
      expect(glyphEffect(kind, tuning), kind).toContain(`${bonus[kind]} `);
      expect(glyphInPlay(kind, tuning), kind).toContain(`${bonus[kind]} `);
    }
    expect(glyphEffect("pit", tuning)).toContain("2 wounds");
    expect(glyphEffect("summon", tuning)).toContain("within 6 hexes");
  });
});
