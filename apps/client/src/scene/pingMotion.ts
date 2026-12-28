/**
 * How a ping moves (`Pings.tsx` plays it, `pingDrawing.ts` draws it): a crystal drops onto the spot
 * with a trail of light, springs back to hover over it while ripples spread along the ground, then
 * rises and is gone. Pure, so it can be tested. Heights are in hex sizes, before the ping's scale.
 */

/** How long a ping shows, in seconds. */
export const PING_SECONDS = 1.9;
/** When the crystal lands, and when it starts to leave. */
export const PING_LANDS = 0.34;
const LEAVES = 1.45;

/** How high it starts, how high it hovers once it has landed, and how much further it rises as it leaves. */
const DROP = 4.2;
const HOVER = 0.32;
const RISE = 0.8;

export interface PingPose {
  /** The crystal: its tip's height over the spot, its stretch along its length, its turn (radians), its size and how solid it is. */
  readonly lift: number;
  readonly stretch: number;
  readonly turn: number;
  readonly size: number;
  readonly alpha: number;
  /** The trail of light: how high its top is, and how bright it is (0: none). */
  readonly trailTop: number;
  readonly trail: number;
  /** Seconds since the landing, which the ripples and sparks run on (negative before it). */
  readonly since: number;
  /** How strongly the ring that stays round the spot shows. */
  readonly ring: number;
  /** Ripples and sparks play (not with reduced motion). */
  readonly moving: boolean;
}

const clamp = (v: number): number => Math.min(1, Math.max(0, v));
/** From 0 to 1 as `v` goes from `from` to `to`, starting and stopping gently. */
const ease = (from: number, to: number, v: number): number => {
  const u = clamp((v - from) / (to - from));
  return u * u * (3 - 2 * u);
};

/** The ping `t` seconds in. With reduced motion it stands over the spot, fading in and out. */
export function pingAt(t: number, reduced = false): PingPose {
  const leaving = ease(LEAVES, PING_SECONDS, t);
  if (reduced) {
    const alpha = ease(0, 0.15, t) * (1 - leaving);
    return { lift: HOVER, stretch: 1, turn: Math.PI / 6, size: 1, alpha, trailTop: 0, trail: 0, since: t, ring: alpha, moving: false };
  }
  const since = t - PING_LANDS;
  const fall = clamp(t / PING_LANDS);
  // It falls faster and faster, then a spring lifts it to where it hovers.
  const landed = Math.max(0, since);
  const lift = since < 0 ? DROP * (1 - fall * fall) : HOVER * (1 - Math.exp(-6 * landed) * Math.cos(9 * landed)) + RISE * leaving;
  const stretch = since < 0 ? 1 + 0.35 * fall : 1 + 0.35 * Math.exp(-6 * landed) * Math.cos(22 * landed);
  // It spins fastest as it lands.
  const turn = 2.4 * t + 2.2 * (1 - Math.exp(-3 * landed));
  return {
    lift,
    stretch,
    turn,
    size: 1 - 0.75 * leaving,
    alpha: ease(0, 0.12, t) * (1 - leaving),
    trailTop: DROP * (1 - ease(PING_LANDS * 0.5, PING_LANDS + 0.45, t)),
    trail: ease(0, 0.12, t) * (1 - ease(PING_LANDS, PING_LANDS + 0.45, t)),
    since,
    ring: ease(0, 0.25, since) * (1 - leaving),
    moving: true,
  };
}
