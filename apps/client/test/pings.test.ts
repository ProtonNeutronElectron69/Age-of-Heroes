import { describe, expect, it } from "vitest";
import { PING_LANDS, PING_SECONDS, pingAt } from "../src/scene/pingMotion";

const STEP = 1 / 120;
const times = Array.from({ length: Math.round(PING_SECONDS / STEP) + 1 }, (_, i) => i * STEP);

describe("the ping's motion", () => {
  it("fades in, lands on the spot and is gone at the end", () => {
    expect(pingAt(0).alpha).toBe(0);
    expect(pingAt(0).lift).toBeGreaterThan(3);
    expect(pingAt(PING_LANDS).lift).toBeCloseTo(0, 5);
    expect(pingAt(1).alpha).toBe(1);
    const end = pingAt(PING_SECONDS);
    expect([end.alpha, end.ring, end.trail]).toEqual([0, 0, 0]);
  });

  it("never goes under the ground and never jumps from one frame to the next", () => {
    for (const t of times) {
      const [a, b] = [pingAt(t), pingAt(t + STEP)];
      expect(a.lift).toBeGreaterThanOrEqual(-1e-9);
      expect(Math.abs(b.lift - a.lift)).toBeLessThan(0.25);
      for (const part of ["alpha", "ring", "trail", "size", "stretch", "turn"] as const) expect(Math.abs(b[part] - a[part]), `${part} at ${t}`).toBeLessThan(0.12);
    }
  });

  it("stands still with reduced motion, and only fades", () => {
    const poses = times.map((t) => pingAt(t, true));
    expect(new Set(poses.map((p) => [p.lift, p.stretch, p.turn, p.size, p.moving].join())).size).toBe(1);
    expect(pingAt(1, true).alpha).toBe(1);
    expect(pingAt(PING_SECONDS, true).alpha).toBe(0);
  });
});
