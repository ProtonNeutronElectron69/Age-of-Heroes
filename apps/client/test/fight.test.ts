import { MAPS, contextFor } from "@aoh/content";
import { createGame, hex, type GameEvent, type GameState } from "@aoh/rules";
import { describe, expect, it } from "vitest";
import { fallenSpots, fightIn, playersIn, resultSoundsIn, rollBonus, woundMarksIn } from "../src/fight";

/**
 * The attack intro, the wound numbers and the figures left standing where they fell
 * are all read from a command's events. These check that reading.
 */

const map = MAPS.find((m) => m.id === "proving-grounds")!;
const { ctx } = contextFor(map);

/** Ana has a sharpshooter (Range 4) and a melee hero; Bo has a melee hero and a squad of pikemen. */
function game(): GameState {
  const { state } = createGame(
    {
      seed: 1,
      mapId: map.id,
      players: [
        { id: "p1", name: "Ana", color: "#e53935" },
        { id: "p2", name: "Bo", color: "#1e88e5" },
      ],
      armies: { p1: ["marisol-vance", "kenzo"], p2: ["lady-asagiri", "gatewarden-pikemen"] },
    },
    ctx,
  );
  return state;
}

const figureOf = (state: GameState, cardId: string, n = 0) => state.units.find((u) => u.cardId === cardId)!.figures[n]!;

function roll(attackerId: string, targetId: string, wounds: number, extra: Partial<Extract<GameEvent, { type: "attackRolled" }>> = {}): GameEvent {
  return { type: "attackRolled", source: "attack", attackerId, targetId, attack: [], defense: [], hits: wounds, blocks: 0, wounds, attackBonus: 0, defenseBonus: 0, ...extra };
}

describe("the attack intro", () => {
  it("knows a shot from range from a blow in melee", () => {
    const state = game();
    const marisol = figureOf(state, "marisol-vance").id;
    const kenzo = figureOf(state, "kenzo").id;
    const asagiri = figureOf(state, "lady-asagiri").id;
    expect(fightIn([roll(marisol, asagiri, 1)], state, ctx)!.pairs).toEqual([{ attackerId: marisol, targetId: asagiri, ranged: true }]);
    expect(fightIn([roll(kenzo, asagiri, 0)], state, ctx)!.pairs[0]!.ranged).toBe(false);
    // A strike at a figure leaving is melee, whoever makes it.
    expect(fightIn([roll(marisol, asagiri, 0, { source: "passingStrike" })], state, ctx)!.pairs[0]!.ranged).toBe(false);
    expect(fightIn([{ type: "roundEnded", round: 1 }], state, ctx)).toBeNull();
  });

  it("names the special attack used, and none for a normal attack", () => {
    const state = game();
    const asagiri = figureOf(state, "lady-asagiri").id;
    const kenzo = figureOf(state, "kenzo").id;
    expect(fightIn([roll(asagiri, kenzo, 1, { ability: "circle-cut" })], state, ctx)!.ability).toBe("circle-cut");
    expect(fightIn([roll(asagiri, kenzo, 1)], state, ctx)!.ability).toBeUndefined();
  });

  it("shows a special action that rolls no attack dice, pointing at the figure it is used on", () => {
    const state = game();
    const kenzo = figureOf(state, "kenzo").id;
    const pikeman = figureOf(state, "gatewarden-pikemen");
    pikeman.position = { hex: { q: 1, r: 0 }, elevation: 1, rotation: 0 };
    const gaze: GameEvent = { type: "abilityRoll", ability: "lantern-gaze", figureId: kenzo, targetId: pikeman.id, roll: 3, needed: 16, success: false };
    expect(fightIn([gaze], state, ctx)).toEqual({
      pairs: [{ attackerId: kenzo, targetId: pikeman.id, ranged: false }],
      attackers: [kenzo],
      targets: [pikeman.id],
      ability: "lantern-gaze",
    });
  });

  it("shows Call to Arms in gold on the squad it calls, with no arrow", () => {
    const state = game();
    const marisol = figureOf(state, "marisol-vance").id;
    const squad = state.units.find((u) => u.cardId === "gatewarden-pikemen")!;
    squad.figures.forEach((f, i) => (f.position = { hex: { q: i, r: 0 }, elevation: 1, rotation: 0 }));
    const call: GameEvent = { type: "abilityUsed", ability: "call-to-arms", figureId: marisol, unitId: squad.id, detail: "" };
    expect(fightIn([call], state, ctx)).toMatchObject({ pairs: [], attackers: [marisol], targets: squad.figures.map((f) => f.id), friendly: true });
  });

  it("shows a normal attack on a neighbouring figure as melee, even from a ranged attacker", () => {
    const state = game();
    const marisol = figureOf(state, "marisol-vance");
    const asagiri = figureOf(state, "lady-asagiri");
    marisol.position = { hex: { q: 0, r: 0 }, elevation: 1, rotation: 0 };
    asagiri.position = { hex: { q: 1, r: 0 }, elevation: 1, rotation: 0 };
    expect(fightIn([roll(marisol.id, asagiri.id, 1)], state, ctx)!.pairs[0]!.ranged).toBe(false);
    // Two hexes apart, the same shot is from range.
    asagiri.position = { hex: { q: 2, r: 0 }, elevation: 1, rotation: 0 };
    expect(fightIn([roll(marisol.id, asagiri.id, 1)], state, ctx)!.pairs[0]!.ranged).toBe(true);
  });

  it("shows the first attacker and everything it hit, but not a blow struck back as a figure falls", () => {
    const state = game();
    const kenzo = figureOf(state, "kenzo").id;
    const pikes = [0, 1, 2].map((n) => figureOf(state, "gatewarden-pikemen", n).id);
    const fight = fightIn(
      [roll(kenzo, pikes[0]!, 1), roll(kenzo, pikes[1]!, 0), { type: "figureDestroyed", figureId: pikes[0]!, unitId: "x", cause: "attack" }, roll(pikes[0]!, kenzo, 1)],
      state,
      ctx,
    )!;
    expect(fight.attackers).toEqual([kenzo]);
    expect(fight.targets).toEqual([pikes[0], pikes[1]]);
    expect(fight.pairs.map((p) => p.targetId)).toEqual([pikes[0]]);
  });
});

describe("wound numbers", () => {
  it("numbers every figure attacked, 0 included, and other damage only when it wounds", () => {
    const events: GameEvent[] = [
      roll("a", "b", 2),
      { type: "figureWounded", figureId: "b", wounds: 2, total: 2 },
      { type: "figureDestroyed", figureId: "b", unitId: "u", cause: "attack" },
      roll("a", "c", 0),
      // A fall wounds; lava destroys without a wound; a swamp roll by no figure is not an attack.
      { type: "figureWounded", figureId: "d", wounds: 1, total: 1 },
      { type: "figureDestroyed", figureId: "e", unitId: "u", cause: "lava" },
      { type: "attackRolled", source: "swamp", attackerId: null, targetId: "f", attack: [], defense: [], hits: 0, blocks: 0, wounds: 0, attackBonus: 0, defenseBonus: 0 },
    ];
    expect(woundMarksIn(events)).toEqual([
      { figureId: "b", wounds: 2, destroyed: true },
      { figureId: "c", wounds: 0, destroyed: false },
      { figureId: "d", wounds: 1, destroyed: false },
      { figureId: "e", wounds: null, destroyed: true },
    ]);
  });
});

describe("the sound of an attack's result", () => {
  const wounded = (figureId: string): GameEvent => ({ type: "figureWounded", figureId, wounds: 1, total: 1 });
  const gate = (id: string): GameEvent[] => [roll("a", id, 1, { gate: true }), { type: "gateWounded", gateId: id, wounds: 1, total: 1 }];

  it("is a blow when it wounds anyone, and a ringing shield only when it hurts nobody", () => {
    expect(resultSoundsIn([roll("a", "b", 1), wounded("b")])).toEqual(["wounds"]);
    expect(resultSoundsIn([roll("a", "b", 0)])).toEqual(["blocked"]);
    expect(resultSoundsIn([roll("a", "b", 0), roll("a", "c", 1), wounded("c")])).toEqual(["wounds"]);
    // Pushed into lava by an attack that did no wounds; and a fall into it, with no attack.
    const lava: GameEvent = { type: "figureDestroyed", figureId: "b", unitId: "u", cause: "lava" };
    expect(resultSoundsIn([roll("a", "b", 0), lava])).toEqual([]);
    expect(resultSoundsIn([lava])).toEqual([]);
    expect(resultSoundsIn([])).toEqual([]);
  });

  it("is timber for a castle gate, struck or broken, and its wounds are numbered", () => {
    expect(woundMarksIn(gate("g"))).toEqual([{ figureId: "g", wounds: 1, destroyed: false }]);
    expect(resultSoundsIn(gate("g"))).toEqual(["gateStruck"]);
    expect(resultSoundsIn([...gate("g"), { type: "gateBroken", gateId: "g", attackerId: "a" }])).toEqual(["gateBroken"]);
    expect(resultSoundsIn([...gate("g"), roll("a", "b", 1), wounded("b")])).toEqual(["wounds", "gateStruck"]);
    expect(resultSoundsIn([roll("a", "g", 0, { gate: true })])).toEqual(["blocked"]);
  });

  it("is a warm glow for a figure healed, after what the attack did", () => {
    expect(resultSoundsIn([roll("a", "b", 1), wounded("b"), { type: "figureHealed", figureId: "a", amount: 1, total: 0 }])).toEqual(["wounds", "healed"]);
  });
});

describe("the players in a fight", () => {
  const state = game();
  const [marisol, kenzo, asagiri] = ["marisol-vance", "kenzo", "lady-asagiri"].map((id) => figureOf(state, id).id) as [string, string, string];
  const playersOf = (events: readonly GameEvent[]) => [...playersIn(fightIn(events, state, ctx)!, events, state)].sort();

  it("are those attacking and attacked, and those striking a figure that passes", () => {
    expect(playersOf([roll(marisol, asagiri, 1)])).toEqual(["p1", "p2"]);
    expect(playersOf([roll(marisol, kenzo, 0)])).toEqual(["p1"]);
    expect(playersOf([roll(marisol, kenzo, 0, { source: "passingStrike" }), roll(asagiri, kenzo, 0, { source: "passingStrike" })])).toEqual(["p1", "p2"]);
  });

  it("are the trampler and those it tramples, and not those a falling Drone bursts on", () => {
    const dice = (ability: string, figureId: string, targetId: string): GameEvent => ({ type: "abilityUsed", ability, figureId, targetId, defense: ["blank"], wounds: 1, detail: "" });
    const trample = dice("trample", marisol, asagiri);
    expect(fightIn([trample], state, ctx)).toMatchObject({ attackers: [marisol], targets: [asagiri], ability: "trample" });
    expect(playersOf([trample])).toEqual(["p1", "p2"]);
    expect(playersOf([roll(marisol, kenzo, 1), dice("volatile-core", kenzo, asagiri)])).toEqual(["p1"]);
  });

  it("leave out one that only strikes back, which would tell the result", () => {
    expect(playersOf([roll(marisol, kenzo, 1), roll(asagiri, marisol, 0)])).toEqual(["p1"]);
  });
});

describe("the bonus dice on the cards", () => {
  const state = game();
  const kenzo = figureOf(state, "kenzo").id;
  const asagiri = figureOf(state, "lady-asagiri").id;
  const stats = (id: string) => ctx.cards.get(state.units.find((u) => u.figures.some((f) => f.id === id))!.cardId)!;
  const faces = (n: number) => Array.from({ length: n }, () => "blank" as const);
  const bonus = (attack: number, defense: number, extra: Parameters<typeof roll>[3] = {}) =>
    rollBonus(roll(kenzo, asagiri, 0, { attack: faces(stats(kenzo).attack + attack), defense: faces(stats(asagiri).defense + defense), attackBonus: attack, defenseBonus: defense, ...extra }) as never, state, ctx);

  it("are what each side rolled more or less than its card", () => {
    expect(bonus(0, 0)).toEqual({ attack: 0, defense: 0 });
    expect(bonus(2, 1)).toEqual({ attack: 2, defense: 1 });
    expect(bonus(-1, -1)).toEqual({ attack: -1, defense: -1 });
    // Numbing Glare: no defense dice at all, whatever the cover.
    expect(bonus(0, 0, { defense: [], defenseBonus: 1 })).toEqual({ attack: 0, defense: -stats(asagiri).defense });
  });

  it("of a special attack, which has dice of its own, are those it gained", () => {
    expect(bonus(0, 0, { ability: "fire-breath", attack: faces(9), attackBonus: 1 })).toEqual({ attack: 1, defense: 0 });
  });

  it("are none for a passing strike, and the gate's own for a castle gate", () => {
    expect(bonus(0, 0, { source: "passingStrike", attack: faces(1), defense: [] })).toEqual({ attack: 0, defense: 0 });
    expect(bonus(0, 0, { targetId: "gate-1", gate: true, defense: faces(5), defenseBonus: 1 })).toEqual({ attack: 0, defense: 1 });
  });
});

describe("figures that fell", () => {
  it("are found where they stood, or at the end of the move that killed them", () => {
    const before = game();
    const asagiri = figureOf(before, "lady-asagiri");
    const pike = figureOf(before, "gatewarden-pikemen");
    asagiri.position = { hex: hex(2, 3), elevation: 1, rotation: 0 };
    pike.position = { hex: hex(4, 4), elevation: 0, rotation: 0 };
    const fallen = fallenSpots(
      before,
      [
        { type: "figureDestroyed", figureId: asagiri.id, unitId: "x", cause: "attack" },
        { type: "figureMoved", figureId: pike.id, from: { hex: hex(4, 4), elevation: 0 }, path: [{ hex: hex(5, 4), elevation: 0 }, { hex: hex(6, 4), elevation: 2 }] },
        { type: "figureDestroyed", figureId: pike.id, unitId: "y", cause: "fall" },
      ],
      ctx,
    );
    expect(fallen.get(asagiri.id)).toEqual([{ hex: hex(2, 3), elevation: 1 }]);
    expect(fallen.get(pike.id)).toEqual([{ hex: hex(6, 4), elevation: 2 }]);
    expect(fallen.size).toBe(2);
  });
});
