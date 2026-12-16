import { Color, type ColorRepresentation } from "three";

/**
 * Glowing markers under the board's bloom (`PostEffects.tsx`). Pure, so it can be tested.
 */

/**
 * How bright a glowing marker is drawn while the board blooms: its luminance (linear light) just
 * over the bloom's threshold, so it gets a faint halo, with no channel above `GLOW_CHANNEL`. The
 * bloom passes a colour's whole brightness once it is over the threshold, so the cap keeps a deep
 * colour (a red target ring) from flaring: it stays under the threshold and does not glow.
 */
export const GLOW_LUMINANCE = 1.12;
export const GLOW_CHANNEL = 1.6;

/** A marker's colour, brightened while `on` towards `GLOW_LUMINANCE` (never past `GLOW_CHANNEL` in any channel, never darkened). */
export function glowing(color: ColorRepresentation, on: boolean): Color {
  const c = new Color(color);
  if (!on) return c;
  const luminance = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
  const top = Math.max(c.r, c.g, c.b);
  if (luminance <= 0 || luminance >= GLOW_LUMINANCE) return c;
  return c.multiplyScalar(Math.max(1, Math.min(GLOW_LUMINANCE / luminance, GLOW_CHANNEL / top)));
}
