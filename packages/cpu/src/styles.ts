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
  /** How much of the danger counts when the enemy could as well strike another figure (1 is all of it). */
  readonly share: number;
  /** How much of `press` counts once the figure is near enough to strike on its next turn. */
  readonly close: number;
}

export const WEIGHTS: Readonly<Record<CpuStyle, Weights>> = {
  balanced: { attack: 1, press: 0.7, caution: 0.6, height: 2, glyph: 10, finish: 0, share: 0.3, close: 0.1 },
  aggressive: { attack: 1.1, press: 1.1, caution: 0.35, height: 1.2, glyph: 6, finish: 0, share: 0.3, close: 0.5 },
  defensive: { attack: 1, press: 0.5, caution: 0.85, height: 3, glyph: 8, finish: 0, share: 0.35, close: 0 },
  opportunist: { attack: 1, press: 0.7, caution: 0.5, height: 1.6, glyph: 20, finish: 0.35, share: 0.3, close: 0.2 },
};
