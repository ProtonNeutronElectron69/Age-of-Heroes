import { contextFor, MAPS } from "@aoh/content";
import { NEW_GAME_RULES, awayFromMiddle, cardOf, createGame, currentDeployment, deploymentPlacements, sameStep } from "@aoh/rules";
import { describe, expect, it } from "vitest";
import { placementAt, turnedRotation } from "../src/screens/play/placing";

/** A big figure's places in each player's start zone. */
function zoneOf(mapId: string, player: "p1" | "p2", cardId: string) {
  const { ctx } = contextFor(MAPS.find((m) => m.id === mapId)!);
  const players = ["p1", "p2"].map((id) => ({ id, name: id, color: "#fff" }));
  const { state } = createGame({ ...NEW_GAME_RULES, seed: 1, mapId, roundLimit: null, players, armies: { p1: [cardId], p2: [cardId] } }, ctx);
  const unit = state.units.find((u) => u.id === currentDeployment(state)!.unitId)!;
  return { ctx, options: deploymentPlacements(state, player, cardOf(unit, ctx), ctx) };
}

describe("placing a big figure", () => {
  for (const mapId of ["twin-fords", "the-mesa"]) {
    for (const player of ["p1", "p2"] as const) {
      it(`covers the hex pointed at and looks at the battlefield (${mapId}, ${player})`, () => {
        for (const card of ["brass-hussars", "old-rootback", "marrowcoil"]) {
          const { ctx, options } = zoneOf(mapId, player, card);
          for (const o of options) {
            const at = placementAt(options, o.placement, null, ctx)!;
            expect(at.spots.some((s) => sameStep(s, o.placement))).toBe(true);
            // No other way of standing on that hex looks more nearly at the middle.
            const others = options.filter((x) => x.spots.some((s) => sameStep(s, o.placement)));
            expect(awayFromMiddle(at.spots, ctx)).toBe(Math.min(...others.map((x) => awayFromMiddle(x.spots, ctx))));
          }
        }
      });
    }
  }

  it("keeps to the way picked with R where it fits, and R steps only through ways that fit", () => {
    const { ctx, options } = zoneOf("twin-fords", "p1", "brass-hussars");
    for (const o of options.slice(0, 30)) {
      const step = o.placement;
      expect(placementAt(options, step, o.placement.rotation, ctx)!.placement.rotation).toBe(o.placement.rotation);
      let now = placementAt(options, step, null, ctx)!.placement.rotation;
      const seen = new Set<number>();
      for (let i = 0; i < 6; i++) {
        now = turnedRotation(options, step, now, 1);
        expect(placementAt(options, step, now, ctx)!.placement.rotation).toBe(now);
        seen.add(now);
      }
      expect(seen).toContain(o.placement.rotation);
    }
    expect(turnedRotation([], null, 0, -1)).toBe(5);
    expect(turnedRotation([], null, 5, 1)).toBe(0);
  });
});
