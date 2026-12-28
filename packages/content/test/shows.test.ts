import type { GameEvent } from "@aoh/rules";
import { describe, expect, it } from "vitest";
import { opensShow, specialIn } from "../src/index";

const used = (ability: string, figureId: string, targetId?: string): GameEvent => ({ type: "abilityUsed", ability, figureId, detail: "", ...(targetId ? { targetId } : {}) });
const roll = (attackerId: string | null, ability?: string): GameEvent => ({ type: "attackRolled", source: attackerId ? "attack" : "fall", attackerId, targetId: "b#1", attack: [], defense: [], hits: 0, blocks: 0, wounds: 0, attackBonus: 0, defenseBonus: 0, ...(ability ? { ability } : {}) });

describe("the commands shown before play goes on", () => {
  it("finds a special action that rolls no attack dice, and everyone it was used on", () => {
    expect(specialIn([used("grapple-line", "a#1", "b#1"), roll(null)])).toEqual({ figureId: "a#1", ability: "grapple-line", targets: ["b#1"] });
    expect(specialIn([used("quake-stomp", "a#1"), used("quake-stomp", "a#1", "b#1"), used("quake-stomp", "a#1", "b#2")])!.targets).toEqual(["b#1", "b#2"]);
  });

  it("leaves one that rolls attack dice to the attack's own show", () => {
    const events = [used("fire-breath", "a#1"), roll("a#1", "fire-breath")];
    expect(specialIn(events)).toBeNull();
    expect(opensShow(events)).toBe(true);
  });

  it("shows Carry Off itself, not the passing strikes it draws as it flies away", () => {
    const grab: GameEvent = { type: "abilityRoll", ability: "carry-off", figureId: "a#1", targetId: "b#1", roll: 12, needed: 11, success: true };
    expect(specialIn([grab, roll("b#2"), used("carry-off", "a#1", "b#1")])).toEqual({ figureId: "a#1", ability: "carry-off", targets: ["b#1"] });
  });

  it("opens no show for abilities that act by themselves, falls and moves", () => {
    expect(opensShow([used("field-dressing", "a#1")])).toBe(false);
    expect(opensShow([roll(null)])).toBe(false);
    expect(opensShow([])).toBe(false);
  });
});
