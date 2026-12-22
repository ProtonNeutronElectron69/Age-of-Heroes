import { ball, both, limb, spine, tube } from "./build";
import { between, cut, paint } from "./dress";
import type { Paint } from "./paint";
import type { Part } from "./types";

/** A leg as four points in z and y: where it leaves the body, the knee or hock, the fetlock and the hoof. */
export type HorseLeg = readonly [readonly [number, number], readonly [number, number], readonly [number, number], readonly [number, number]];

export interface HorsePose {
  readonly frontL: HorseLeg;
  readonly frontR: HorseLeg;
  readonly hindL: HorseLeg;
  readonly hindR: HorseLeg;
}

/** At a gallop: forelegs off the ground, hind legs driving. */
export const GALLOP: HorsePose = {
  frontL: [[0.3, 0.6], [0.47, 0.44], [0.53, 0.23], [0.6, 0.13]],
  frontR: [[0.3, 0.6], [0.42, 0.4], [0.32, 0.25], [0.26, 0.17]],
  hindL: [[-0.32, 0.62], [-0.37, 0.36], [-0.27, 0.1], [-0.25, 0]],
  hindR: [[-0.32, 0.62], [-0.47, 0.38], [-0.51, 0.12], [-0.49, 0]],
};

/** At a trot: one foreleg and the opposite hind leg lifted. */
export const TROT: HorsePose = {
  frontL: [[0.3, 0.6], [0.31, 0.34], [0.3, 0.09], [0.31, 0]],
  frontR: [[0.3, 0.6], [0.43, 0.42], [0.39, 0.22], [0.36, 0.13]],
  hindL: [[-0.32, 0.62], [-0.31, 0.39], [-0.4, 0.21], [-0.44, 0.13]],
  hindR: [[-0.32, 0.62], [-0.41, 0.36], [-0.37, 0.09], [-0.36, 0]],
};

const LEG_X = 0.118;

function leg(points: HorseLeg, x: number, hind: boolean, coat: Paint): Part[] {
  const [a, b, c, d] = points;
  const thick = hind ? 0.125 : 0.1;
  // The muscle of the thigh or the forearm swells above the joint.
  const swell = between([0, a[1], a[0]], [0, b[1], b[0]], 0.45);
  return [
    ...paint(
      [
        spine(
          [
            [a[0], a[1] + 0.04, 0.06, thick * 0.9],
            [swell[2], swell[1], 0.07, thick * 0.86],
            [b[0], b[1], 0.046, 0.054],
            [c[0] + (b[0] - c[0]) * 0.12, c[1] + (b[1] - c[1]) * 0.12, 0.032, 0.038],
            [c[0], c[1], 0.042, 0.046],
            [d[0], d[1] + 0.045, 0.036, 0.042],
          ],
          { sides: 5, x },
        ),
      ],
      coat,
    ),
    ...paint([spine([[d[0], d[1] + 0.055, 0.046, 0.05], [d[0] + 0.014, d[1], 0.062, 0.07]], { sides: 6, x })], "hoof"),
  ];
}

/**
 * A painted horse, written to the same scale as `human` (a standing rider is 1 tall): its back is
 * 0.89 high and it is 1.45 long from nose to tail.
 */
export function horse(pose: HorsePose, coat: Paint, mane: Paint): Part[] {
  return [
    ...paint(
      [
        // Barrel, from the rump over the withers to the chest.
        spine(
          [
            [-0.53, 0.76, 0.06, 0.07],
            [-0.46, 0.755, 0.15, 0.15],
            [-0.32, 0.74, 0.195, 0.175],
            [-0.08, 0.715, 0.182, 0.168],
            [0.14, 0.715, 0.188, 0.178],
            [0.3, 0.745, 0.172, 0.19],
            [0.42, 0.79, 0.09, 0.12],
          ],
          { sides: 7 },
        ),
        // An arched neck, and a head with a brow, a slim nose and a muzzle.
        spine(
          [
            [0.24, 0.8, 0.13, 0.2],
            [0.37, 0.96, 0.098, 0.15],
            [0.46, 1.1, 0.076, 0.115],
            [0.53, 1.2, 0.06, 0.08],
          ],
          { sides: 6 },
        ),
        spine(
          [
            [0.47, 1.235, 0.045, 0.05],
            [0.55, 1.185, 0.076, 0.088],
            [0.65, 1.085, 0.066, 0.074],
            [0.76, 0.985, 0.046, 0.05],
            [0.82, 0.935, 0.052, 0.05],
            [0.85, 0.905, 0.034, 0.03],
          ],
          { sides: 6 },
        ),
        ...both([limb([0.045, 1.22, 0.52], [0.062, 1.33, 0.5], 0.028, 0, 4)]),
      ],
      coat,
    ),
    // A mane in locks down the neck, a forelock, and a full tail.
    ...paint(
      [
        cut([[0.55, 1.29], [0.6, 1.2], [0.52, 1.25], [0.5, 1.15], [0.44, 1.17], [0.44, 1.06], [0.37, 1.09], [0.37, 0.97], [0.3, 1.0], [0.29, 0.89], [0.2, 0.93], [0.3, 1.09], [0.42, 1.24]], 0.05),
        tube([[0, 0.8, -0.5], [0, 0.82, -0.6], [0, 0.68, -0.69], [0, 0.48, -0.71], [0, 0.3, -0.66]], [0.035, 0.05, 0.075, 0.07, 0.012], 5),
      ],
      mane,
    ),
    ...paint(both([ball([0.07, 1.165, 0.585], [0.012, 0.018, 0.02], 0)]), "eye"),
    ...leg(pose.frontL, LEG_X, false, coat),
    ...leg(pose.frontR, -LEG_X, false, coat),
    ...leg(pose.hindL, LEG_X, true, coat),
    ...leg(pose.hindR, -LEG_X, true, coat),
  ];
}
