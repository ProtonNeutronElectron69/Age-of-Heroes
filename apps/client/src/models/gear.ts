import { limb } from "./build";
import type { Part, V3 } from "./types";

/** How to turn something that points along +z so that it points from `from` towards `to`. */
export function pointing(from: V3, to: V3): V3 {
  const [x, y, z] = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
  const degrees = 180 / Math.PI;
  return [-Math.atan2(y, Math.hypot(x, z)) * degrees, Math.atan2(x, z) * degrees, 0];
}

/**
 * A flight stand, as on a tabletop miniature: a slim post from the base up to
 * `top`, for a figure that flies or hovers. It does not count towards the
 * figure's Height or its fit.
 */
export function flightStand(top: V3): Part[] {
  const [x, , z] = top;
  return [limb([x, 0, z], [x, 0.035, z], 0.1, 0.06, 6, "stand"), limb([x, 0.035, z], top, 0.036, 0.028, 5, "stand")];
}
