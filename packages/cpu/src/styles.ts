import type { CpuStyle } from "@aoh/rules";

/** What a behavior profile cares about. Every number is a weight on points of enemy or friendly figures. */
export interface Weights {
  /** How much the damage an attack should do counts. */
  readonly attack: number;
  /** How much getting nearer the enemy counts. */
  readonly press: number;
  /** How much the damage a figure may take where it stands counts. */
  readonly caution: number;
  /** How much standing higher counts, beyond the dice it gives. */
  readonly height: number;
  /** What a glyph in reach is worth, in points. */
  readonly glyph: number;
  /** How much more a wounded target counts. */
  readonly finish: number;
}

export const WEIGHTS: Readonly<Record<CpuStyle, Weights>> = {
  balanced: { attack: 1, press: 1, caution: 0.3, height: 1, glyph: 10, finish: 0 },
  aggressive: { attack: 1.1, press: 1.6, caution: 0.12, height: 0.6, glyph: 6, finish: 0 },
  defensive: { attack: 1, press: 0.55, caution: 0.5, height: 2, glyph: 8, finish: 0 },
  opportunist: { attack: 1, press: 0.9, caution: 0.3, height: 1, glyph: 20, finish: 0.35 },
};
