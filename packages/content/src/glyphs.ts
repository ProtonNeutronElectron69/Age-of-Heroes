import { DEFAULT_GLYPHS, type GlyphKind, type GlyphTuning } from "@aoh/rules";
import { TUNING } from "./tuning";

/**
 * What a glyph reaches: every figure on one army card, only the figure that picked it up (the
 * traps), or its player's initiative roll.
 */
export type GlyphScope = "card" | "figure" | "initiative";

/** How each glyph looks and is called. What it does is in the rules; the numbers are in TUNING. */
export interface GlyphInfo {
  readonly kind: GlyphKind;
  readonly name: string;
  /** Its colour on the board once known, and in the held glyphs panel. */
  readonly color: string;
  /** A one-letter mark for the tile and the panel until art exists. */
  readonly mark: string;
  readonly scope: GlyphScope;
}

export const GLYPHS: Readonly<Record<GlyphKind, GlyphInfo>> = {
  attack: { kind: "attack", name: "Glyph of Fury", color: "#c0392b", mark: "A", scope: "card" },
  defense: { kind: "defense", name: "Glyph of the Bulwark", color: "#2e6fb5", mark: "D", scope: "card" },
  initiative: { kind: "initiative", name: "Glyph of the Herald", color: "#d4a017", mark: "I", scope: "initiative" },
  range: { kind: "range", name: "Glyph of the Hawk", color: "#3b9c9c", mark: "R", scope: "card" },
  move: { kind: "move", name: "Glyph of the Stag", color: "#5a9e3c", mark: "M", scope: "card" },
  heal: { kind: "heal", name: "Glyph of Mending", color: "#7cc576", mark: "H", scope: "card" },
  summon: { kind: "summon", name: "Glyph of Resurrection", color: "#e08a2c", mark: "S", scope: "card" },
  wound: { kind: "wound", name: "Glyph of Blight", color: "#8e44ad", mark: "W", scope: "card" },
  negate: { kind: "negate", name: "Glyph of Undoing", color: "#9aa3ad", mark: "N", scope: "card" },
  pit: { kind: "pit", name: "Glyph of the Pit", color: "#6b4f32", mark: "P", scope: "figure" },
  curse: { kind: "curse", name: "Glyph of Doom", color: "#3a1f3f", mark: "C", scope: "figure" },
};

/** A glyph's scope in a few words, for the label beside its name. */
export const GLYPH_SCOPES: Readonly<Record<GlyphScope, string>> = {
  card: "Every figure on one card",
  figure: "One figure only",
  initiative: "Your initiative roll",
};

/** What a glyph does and to whom, in plain words, with the tuned numbers. */
export function glyphEffect(kind: GlyphKind, t: GlyphTuning = TUNING.glyphs ?? DEFAULT_GLYPHS): string {
  switch (kind) {
    case "attack":
    case "defense":
    case "move":
      return `${boost(kind, t)} for every figure on one of your army cards, until all of them are destroyed.`;
    case "range":
      return `${boost(kind, t)} on normal attacks for every figure on one of your army cards with a Range above 1, until all of them are destroyed.`;
    case "initiative":
      return `${boost(kind, t)} to your next initiative roll, rerolls included, then it is spent. It lies on one of your army cards but does nothing for the figures; it is lost if they are all destroyed first.`;
    case "heal":
      return "Heals every wound on every figure still standing on one of your army cards.";
    case "summon":
      return `Brings back every destroyed figure on one of your army cards, unwounded, each on a free spot within ${t.summonRange} hexes of another of your figures.`;
    case "wound":
      return "Hits one enemy army card: every figure of a squad takes a wound, or a hero loses half the Life it has left (at least 1).";
    case "negate":
      return "Cancels the stat glyph on one enemy army card, for all its figures.";
    case "pit":
      return `A trap for one figure: the figure that picks it up takes ${t.pitWounds} ${t.pitWounds === 1 ? "wound" : "wounds"}.`;
    case "curse":
      return `A trap for one figure: the figure that picks it up is destroyed at the end of its player's turn ${t.curseTurns} turns later.`;
  }
}

/** What a stat glyph already played on a unit gives, for the list of glyphs in play. */
export function glyphInPlay(kind: GlyphKind, t: GlyphTuning = TUNING.glyphs ?? DEFAULT_GLYPHS): string {
  if (kind === "initiative") return `${boost(kind, t)} to its player's next initiative roll`;
  return `${boost(kind, t)}${kind === "range" ? " on normal attacks" : ""} for every figure on the card`;
}

/** A stat glyph's bonus: "+1 attack die". */
function boost(kind: GlyphKind, t: GlyphTuning): string {
  switch (kind) {
    case "attack":
      return `+${t.attack} attack ${t.attack === 1 ? "die" : "dice"}`;
    case "defense":
      return `+${t.defense} defense ${t.defense === 1 ? "die" : "dice"}`;
    case "range":
      return `+${t.range} range`;
    case "move":
      return `+${t.move} move`;
    case "initiative":
      return `+${t.initiative}`;
    default:
      return "";
  }
}
