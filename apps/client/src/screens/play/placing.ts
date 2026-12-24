import { facingMiddle, sameStep, type RulesContext, type Step } from "@aoh/rules";
import type { Pending } from "./types";

/** Every way to put a figure down on a hex: those with its front there first, then those that cover it. */
const onHex = (options: readonly Pending[], step: Step): Pending[] => [
  ...options.filter((o) => sameStep(o.placement, step)),
  ...options.filter((o) => !sameStep(o.placement, step) && o.spots.some((s) => sameStep(s, step))),
];

/**
 * Where a figure goes when the player points at a hex (deployment, a resurrection). A figure on
 * several hexes faces the way picked with R (`rotation`) if it fits there, else it looks as nearly
 * at the middle of the battlefield as it can, its front on the hex if that is as good.
 */
export function placementAt(options: readonly Pending[], step: Step, rotation: number | null, ctx: RulesContext): Pending | undefined {
  const here = onHex(options, step);
  return here.find((o) => o.placement.rotation === rotation) ?? facingMiddle(here, ctx);
}

/** The next way round (`by` 1, or -1 the other way) that a figure may face on this hex, for R; from `now`, the way it is shown. */
export function turnedRotation(options: readonly Pending[], step: Step | null, now: number, by: 1 | -1): number {
  const turned = [1, 2, 3, 4, 5].map((n) => (now + by * n + 12) % 6);
  const here = step ? onHex(options, step) : [];
  return turned.find((r) => here.some((o) => o.placement.rotation === r)) ?? (here.length > 0 ? now : turned[0]!);
}
