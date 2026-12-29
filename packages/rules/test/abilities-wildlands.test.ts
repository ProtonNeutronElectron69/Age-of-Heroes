import { describe, expect, it } from "vitest";
import {
  applyCommand,
  attackDice,
  carryFoes,
  carrySpots,
  createGame,
  hex,
  moveOptions,
  neverSlips,
  placementKey,
  type Ability,
  type Command,
  type GameEvent,
  type GameState,
  type RulesContext,
  type UnitCard,
} from "../src";
import { CARDS, apply, makeCtx, rowMap, setup, testCard, turnState, withOutcome } from "./fixtures";

/** Tests for the abilities added with the Wildlands Beasts. */

const ab = (id: string, params?: Record<string, number>): Ability => ({ id, name: id, text: `${id} ability`, ...(params ? { params } : {}) });
const beast = { species: "Beast" } as const;
const hero = (id: string, abilities: Ability[], extra: Partial<UnitCard> = {}) => testCard(id, { abilities, ...beast, ...extra });
const squad = (id: string, abilities: Ability[], extra: Partial<UnitCard> = {}) =>
  testCard(id, { unitType: "commonSquad", figureCount: 3, life: 2, attack: 3, defense: 2, points: 60, abilities, ...beast, ...extra });
const small = { size: "small", height: 3 } as const;
const long = { size: "large", height: 4, footprint: "2x1", figureCount: 2 } as const;

const WILD_CARDS: UnitCard[] = [
  ...CARDS,
  hero("bear", [ab("sea-ice-hunter", { bonus: 1 }), ab("blood-scent", { range: 4, move: 2 })], { move: 3 }),
  hero("elephant", [ab("herd-mother", { range: 3, bonus: 1 })]),
  hero("wolf", []),
  hero("eagle", [ab("flying"), ab("back-to-perch"), ab("carry-off", { needed: 11 })], { move: 7, ...small }),
  squad("tigers", [ab("pounce", { range: 4, levels: 4 })], long),
  squad("crocs", [ab("swimmer", { hexesPerMove: 2 }), ab("death-roll", { needed: 11, wounds: 1 })], { ...long, height: 3, move: 2, life: 3, attack: 6 }),
  squad("newts", [ab("swimmer", { hexesPerMove: 2 })], { move: 2 }),
  squad("boars", [ab("spiteful-tusks")], { height: 3, attack: 6, life: 3 }),
  squad("bison", [ab("stampede", { distance: 3, bonus: 1 })], { ...long, height: 6, move: 6, life: 3 }),
  squad("penguins", [ab("huddle", { bonus: 1, most: 3 })], { figureCount: 4, life: 1, ...small }),
  squad("folk", [], { species: "Human" }),
  hero("tough", [], { life: 8, defense: 0, species: "Human", unitType: "commonHero" }),
  hero("named", [], { unitType: "uniqueHero", name: "Test Named" }),
  hero("hulk", [], { size: "large", height: 7, life: 8, defense: 0 }),
  hero("brute", [], { attack: 8, life: 8, defense: 0 }),
];

const flat = (n: number, terrain = "grass"): [string, number][] => Array.from({ length: n }, () => [terrain, 1]);
const at = (q: number, elevation = 1) => ({ q, r: 0, elevation });
const step = (q: number, elevation = 1, rotation?: number) => ({ hex: hex(q, 0), elevation, ...(rotation === undefined ? {} : { rotation }) });

function game(columns: [string, number][], p1: string[], p2: string[], positions: Record<string, { q: number; r: number; elevation: number }>): { ctx: RulesContext; state: GameState } {
  const ctx = makeCtx(rowMap(columns), WILD_CARDS);
  const base = createGame(setup(2, { mapId: "test-row", armies: { p1, p2 } }), ctx).state;
  return { ctx, state: turnState(base, "p1:0", positions) };
}

const ofType = <T extends GameEvent["type"]>(events: GameEvent[], type: T) => events.filter((e): e is Extract<GameEvent, { type: T }> => e.type === type);
const attack = (figureId: string, targetId: string): Command => ({ type: "attack", player: "p1", figureId, targetId });
const move = (figureId: string, ...path: ReturnType<typeof step>[]): Command => ({ type: "move", player: "p1", figureId, path });
const refused = (state: GameState, cmd: Command, ctx: RulesContext) => {
  const r = applyCommand(state, cmd, ctx);
  return r.ok ? null : r.error;
};
const figure = (s: GameState, id: string) => s.units.flatMap((u) => u.figures).find((f) => f.id === id)!;
/** The hexes a figure could move to along the row (its front hex; the other hex of a long base is one further on). */
const reach = (s: GameState, id: string, ctx: RulesContext) => [...new Set([...moveOptions(s, id, ctx).values()].filter((o) => o.to.hex.r === 0).map((o) => o.to.hex.q))].sort((a, b) => a - b);

describe("sea-ice-hunter", () => {
  it("rolls another attack die on ice, snow and water, and wades through water", () => {
    for (const [terrain, bonus] of [["ice", 1], ["snow", 1], ["water", 1], ["grass", 0], ["swamp", 0]] as const) {
      const g = game([...flat(1), [terrain, 1], ...flat(4)], ["bear"], ["tough"], { "p1:0#1": at(1), "p2:0#1": at(2) });
      expect(attackDice(g.state, "p1:0#1", "p2:0#1", g.ctx).attackBonus).toBe(bonus);
    }
    const g = game([...flat(1), ...flat(6, "water")], ["bear"], ["tough"], { "p1:0#1": at(0) });
    expect(reach(g.state, "p1:0#1", g.ctx)).toEqual([1, 2, 3]);
    expect(neverSlips(g.ctx.cards.get("bear")!)).toBe(true);
  });
});

describe("blood-scent", () => {
  it("moves further only while a wounded enemy is in range", () => {
    const g = game(flat(10), ["bear"], ["tough"], { "p1:0#1": at(3), "p2:0#1": at(0) });
    expect(Math.max(...reach(g.state, "p1:0#1", g.ctx))).toBe(6);
    figure(g.state, "p2:0#1").wounds = 1;
    expect(Math.max(...reach(g.state, "p1:0#1", g.ctx))).toBe(8);
    figure(g.state, "p2:0#1").position = { hex: hex(8, 0), elevation: 1, rotation: 0 };
    expect(reach(g.state, "p1:0#1", g.ctx)).not.toContain(7);
  });
});

describe("herd-mother", () => {
  it("helps other friendly Beasts near it, not itself and not others", () => {
    const g = game(flat(10), ["brute"], ["elephant", "wolf", "tough"], { "p1:0#1": at(4), "p2:0#1": at(6), "p2:1#1": at(5), "p2:2#1": at(3) });
    const bonus = (id: string) => attackDice(g.state, "p1:0#1", id, g.ctx).defenseBonus;
    expect(bonus("p2:1#1")).toBe(1);
    expect(bonus("p2:2#1")).toBe(0);
    figure(g.state, "p2:0#1").position = { hex: hex(9, 0), elevation: 1, rotation: 0 };
    expect(bonus("p2:1#1")).toBe(0);
    figure(g.state, "p2:0#1").position = { hex: hex(5, 0), elevation: 1, rotation: 0 };
    figure(g.state, "p2:1#1").position = null;
    expect(bonus("p2:0#1")).toBe(0);
  });
});

describe("back-to-perch", () => {
  it("may fly back after attacking, to where the turn began and nowhere else, without passing strikes", () => {
    const g = game(flat(10), ["eagle"], ["tough"], { "p1:0#1": at(1), "p2:0#1": at(6) });
    const there = apply(g.state, move("p1:0#1", step(5)), g.ctx).state;
    const hit = apply(there, attack("p1:0#1", "p2:0#1"), g.ctx).state;
    expect(reach(hit, "p1:0#1", g.ctx)).toEqual([1]);
    expect(refused(hit, move("p1:0#1", step(4)), g.ctx)).toBeTruthy();
    const back = apply(hit, move("p1:0#1", step(1)), g.ctx);
    expect(ofType(back.events, "attackRolled")).toEqual([]);
    expect(figure(back.state, "p1:0#1").position!.hex.q).toBe(1);
    expect(refused(back.state, move("p1:0#1", step(2)), g.ctx)).toBeTruthy();
  });

  it("gives no flight to one that has not moved, and none to a perch that is taken", () => {
    const g = game(flat(10), ["eagle", "folk"], ["tough"], { "p1:0#1": at(5), "p2:0#1": at(6) });
    expect(refused(apply(g.state, attack("p1:0#1", "p2:0#1"), g.ctx).state, move("p1:0#1", step(4)), g.ctx)).toMatch(/after attacking/);
    const h = game(flat(10), ["eagle", "folk"], ["tough"], { "p1:0#1": at(1), "p2:0#1": at(6) });
    const hit = apply(apply(h.state, move("p1:0#1", step(5)), h.ctx).state, attack("p1:0#1", "p2:0#1"), h.ctx).state;
    figure(hit, "p1:1#1").position = { hex: hex(1, 0), elevation: 1, rotation: 0 };
    expect(reach(hit, "p1:0#1", h.ctx)).toEqual([]);
  });
});

describe("carry-off", () => {
  const taken = (q: number, elevation = 1) => ({ figureId: "p2:0#1", to: { hex: hex(q, 0), elevation } });
  const carry = (to: ReturnType<typeof step>, drop: ReturnType<typeof taken>): Command => ({ ...move("p1:0#1", to), carry: drop }) as Command;

  it("grabs only adjacent Small or Medium enemies that are not unique", () => {
    for (const [target, ok] of [["folk", true], ["penguins", true], ["hulk", false], ["named", false], ["bison", false]] as const) {
      const g = game(flat(10), ["eagle"], [target], { "p1:0#1": at(1), "p2:0#1": at(2) });
      expect(carryFoes(g.state, "p1:0#1", g.ctx)).toEqual(ok ? ["p2:0#1"] : []);
    }
    const far = game(flat(10), ["eagle"], ["folk"], { "p1:0#1": at(1), "p2:0#1": at(3) });
    expect(carryFoes(far.state, "p1:0#1", far.ctx)).toEqual([]);
  });

  it("sets the enemy down on the chosen free hex, as the attack for the turn and with no way back", () => {
    const g = game(flat(10), ["eagle"], ["folk", "tough"], { "p1:0#1": at(1), "p2:0#1": at(2), "p2:1#1": at(7) });
    expect(carrySpots(g.state, "p1:0#1", "p2:0#1", step(6), g.ctx).map((s) => s.hex.q)).toEqual([5]);
    expect(carrySpots(g.state, "p1:0#1", "p2:0#1", step(5), g.ctx).map((s) => s.hex.q).sort()).toEqual([4, 6]);
    expect(refused(g.state, carry(step(5), taken(8)), g.ctx)).toBeTruthy();
    const r = withOutcome(g.state, carry(step(6), taken(5)), g.ctx, (e) => ofType(e, "abilityRoll")[0]!.success);
    expect(ofType(r.events, "abilityRoll")[0]!.roll).toBeGreaterThanOrEqual(11);
    // The enemy in its talons strikes at nothing.
    expect(ofType(r.events, "attackRolled")).toEqual([]);
    expect(figure(r.state, "p2:0#1").position!.hex.q).toBe(5);
    expect(figure(r.state, "p1:0#1").position!.hex.q).toBe(6);
    expect(refused(r.state, attack("p1:0#1", "p2:1#1"), g.ctx)).toBeTruthy();
    expect(refused(r.state, move("p1:0#1", step(1)), g.ctx)).toMatch(/after attacking/);
  });

  it("flies alone and still loses the attack when the roll fails", () => {
    const g = game(flat(10), ["eagle"], ["folk", "tough"], { "p1:0#1": at(1), "p2:0#1": at(2), "p2:1#1": at(7) });
    const r = withOutcome(g.state, carry(step(6), taken(5)), g.ctx, (e, s) => !ofType(e, "abilityRoll")[0]!.success && !figure(s, "p1:0#1").destroyed);
    expect(figure(r.state, "p2:0#1").position!.hex.q).toBe(2);
    expect(figure(r.state, "p1:0#1").position!.hex.q).toBe(6);
    expect(ofType(r.events, "attackRolled")).toHaveLength(1);
    expect(refused(r.state, attack("p1:0#1", "p2:1#1"), g.ctx)).toBeTruthy();
  });

  it("is not for a figure that has attacked", () => {
    const g = game(flat(10), ["eagle"], ["folk"], { "p1:0#1": at(4), "p2:0#1": at(6), "p2:0#2": at(9) });
    const hit = withOutcome(apply(g.state, move("p1:0#1", step(5)), g.ctx).state, attack("p1:0#1", "p2:0#1"), g.ctx, (_, s) => !figure(s, "p2:0#1").destroyed).state;
    expect(carryFoes(hit, "p1:0#1", g.ctx)).toEqual([]);
    expect(refused(hit, carry(step(4), taken(3)), g.ctx)).toBeTruthy();
  });
});

describe("pounce", () => {
  it("leaps over figures and up to 4 levels, with no strikes, falls or walking after", () => {
    const g = game([...flat(3), ["grass", 5], ["grass", 5], ["grass", 6], ["grass", 6]], ["tigers"], ["tough"], { "p1:0#1": at(1), "p2:0#1": at(2) });
    const options = moveOptions(g.state, "p1:0#1", g.ctx);
    const up = options.get(placementKey(step(4, 5, 3)))!;
    expect(up).toMatchObject({ ability: "pounce", hazards: 0 });
    expect(options.has(placementKey(step(6, 6, 3)))).toBe(false);
    const r = apply(g.state, { type: "move", player: "p1", figureId: "p1:0#1", path: [...up.path], ability: "pounce" }, g.ctx);
    expect(ofType(r.events, "attackRolled")).toEqual([]);
    expect(moveOptions(r.state, "p1:0#1", g.ctx).size).toBe(0);
    // It may still attack.
    expect(r.state.active!.attacked).toEqual([]);
  });

  it("is instead of moving", () => {
    const g = game(flat(10), ["tigers"], ["tough"], { "p1:0#1": at(1), "p2:0#1": at(9) });
    const walked = apply(g.state, move("p1:0#1", step(2, 1, 0)), g.ctx).state;
    expect([...moveOptions(walked, "p1:0#1", g.ctx).values()].some((o) => o.ability)).toBe(false);
    expect(refused(walked, { ...move("p1:0#1", step(5, 1, 0)), ability: "pounce" } as Command, g.ctx)).toMatch(/instead of moving/);
  });
});

describe("swimmer", () => {
  it("covers two hexes of water or swamp for each Move, and one of dry land", () => {
    const wet = game([...flat(1), ["water", 1], ["swamp", 1], ["water", 1], ["water", 1], ["water", 1]], ["newts"], ["tough"], { "p1:0#1": at(0) });
    expect(reach(wet.state, "p1:0#1", wet.ctx)).toEqual([1, 2, 3, 4]);
    const dry = game(flat(6), ["newts"], ["tough"], { "p1:0#1": at(0) });
    expect(reach(dry.state, "p1:0#1", dry.ctx)).toEqual([1, 2]);
    const mixed = game([...flat(1), ["water", 1], ["water", 1], ...flat(4)], ["newts"], ["tough"], { "p1:0#1": at(0) });
    expect(reach(mixed.state, "p1:0#1", mixed.ctx)).toEqual([1, 2, 3]);
    // In pieces it goes no further.
    const part = apply(wet.state, move("p1:0#1", step(1)), wet.ctx).state;
    expect(Math.max(...reach(part, "p1:0#1", wet.ctx))).toBe(4);
  });

  it("works on a long base, and swamp never wounds it", () => {
    const g = game(flat(9, "swamp"), ["crocs"], ["tough"], { "p1:0#1": at(4) });
    // From hexes 4 and 5, half a Move at a time, as far as 7 and 8 (the end of the row), either way round.
    expect(Math.max(...reach(g.state, "p1:0#1", g.ctx))).toBe(8);
    const about = moveOptions(g.state, "p1:0#1", g.ctx).get(placementKey({ hex: hex(5, 0), elevation: 1, rotation: 3 }))!;
    expect(about).toMatchObject({ cost: 0.5, hazards: 0 });
    for (let rng = 1; rng < 15; rng++) expect(figure(apply({ ...g.state, rng }, { type: "endTurn", player: "p1" }, g.ctx).state, "p1:0#1").wounds).toBe(0);
  });
});

describe("death-roll", () => {
  it("rolls on after a wound until a roll fails, a wound for each success", () => {
    const g = game(flat(10), ["crocs"], ["tough"], { "p1:0#1": at(3), "p2:0#1": at(5) });
    const r = withOutcome(g.state, attack("p1:0#1", "p2:0#1"), g.ctx, (e) => ofType(e, "abilityRoll").length === 3);
    const rolls = ofType(r.events, "abilityRoll");
    expect(rolls.map((e) => e.success)).toEqual([true, true, false]);
    expect(figure(r.state, "p2:0#1").wounds).toBe(ofType(r.events, "attackRolled")[0]!.wounds + 2);
  });

  it("leaves Large figures alone", () => {
    const g = game(flat(10), ["crocs"], ["hulk"], { "p1:0#1": at(3), "p2:0#1": at(5) });
    const r = withOutcome(g.state, attack("p1:0#1", "p2:0#1"), g.ctx, (_, s) => figure(s, "p2:0#1").wounds > 0);
    expect(ofType(r.events, "abilityRoll")).toEqual([]);
  });
});

describe("spiteful-tusks", () => {
  it("strikes back once a turn when wounded and still standing", () => {
    const g = game(flat(10), ["brute"], ["boars"], { "p1:0#1": at(4), "p2:0#1": at(5) });
    const wounded = (_: GameEvent[], s: GameState) => figure(s, "p2:0#1").wounds > 0 && !figure(s, "p2:0#1").destroyed;
    const r = withOutcome(g.state, attack("p1:0#1", "p2:0#1"), g.ctx, wounded);
    expect(ofType(r.events, "attackRolled").map((e) => e.attackerId)).toEqual(["p1:0#1", "p2:0#1"]);
    // Again in the same turn: no answer.
    const again = { ...r.state, active: { ...r.state.active!, attacked: [] } };
    figure(again, "p2:0#1").wounds = 0;
    const second = withOutcome(again, attack("p1:0#1", "p2:0#1"), g.ctx, wounded);
    expect(ofType(second.events, "attackRolled")).toHaveLength(1);
  });

  it("does nothing unhurt, destroyed or attacked from afar", () => {
    const g = game(flat(10), ["brute"], ["boars"], { "p1:0#1": at(4), "p2:0#1": at(5) });
    const dead = withOutcome(g.state, attack("p1:0#1", "p2:0#1"), g.ctx, (_, s) => figure(s, "p2:0#1").destroyed);
    expect(ofType(dead.events, "attackRolled")).toHaveLength(1);
    const far = game(flat(10), ["squad"], ["boars"], { "p1:0#1": at(2), "p2:0#1": at(5) });
    const shot = withOutcome(far.state, attack("p1:0#1", "p2:0#1"), far.ctx, (_, s) => figure(s, "p2:0#1").wounds > 0 && !figure(s, "p2:0#1").destroyed);
    expect(ofType(shot.events, "attackRolled")).toHaveLength(1);
  });
});

describe("stampede", () => {
  const charge = (columns = flat(10), target = "tough") => {
    const g = game(columns, ["bison"], [target], { "p1:0#1": at(0), "p2:0#1": at(5) });
    return { ...g, state: apply(g.state, move("p1:0#1", step(1, 1, 0), step(2, 1, 0), step(3, 1, 0)), g.ctx).state };
  };

  it("hits harder after 3 hexes and knocks the target straight back", () => {
    const g = charge();
    expect(attackDice(g.state, "p1:0#1", "p2:0#1", g.ctx).attackBonus).toBe(1);
    const r = withOutcome(g.state, attack("p1:0#1", "p2:0#1"), g.ctx, (_, s) => !figure(s, "p2:0#1").destroyed);
    expect(figure(r.state, "p2:0#1").position!.hex.q).toBe(6);
  });

  it("counts the distance from where the turn began, not the hexes walked", () => {
    const g = game(flat(10), ["bison"], ["tough"], { "p1:0#1": at(2), "p2:0#1": at(6) });
    const near = apply(apply(g.state, move("p1:0#1", step(3, 1, 0)), g.ctx).state, move("p1:0#1", step(4, 1, 0)), g.ctx).state;
    expect(attackDice(near, "p1:0#1", "p2:0#1", g.ctx).attackBonus).toBe(0);
    const r = withOutcome(near, attack("p1:0#1", "p2:0#1"), g.ctx, (_, s) => !figure(s, "p2:0#1").destroyed);
    expect(figure(r.state, "p2:0#1").position!.hex.q).toBe(6);
  });

  it("does not move Large figures", () => {
    const g = charge(flat(10), "hulk");
    const r = apply(g.state, attack("p1:0#1", "p2:0#1"), g.ctx);
    expect(figure(r.state, "p2:0#1").position!.hex.q).toBe(5);
  });

  it("can knock a figure off a ledge", () => {
    const high = Array.from({ length: 6 }, (): [string, number] => ["grass", 9]);
    const g = game([...high, ...flat(4)], ["bison"], ["tough"], { "p1:0#1": at(0, 9), "p2:0#1": at(5, 9) });
    const ready = apply(g.state, move("p1:0#1", step(1, 9, 0), step(2, 9, 0), step(3, 9, 0)), g.ctx).state;
    const r = withOutcome(ready, attack("p1:0#1", "p2:0#1"), g.ctx, (_, s) => !figure(s, "p2:0#1").destroyed);
    expect(figure(r.state, "p2:0#1").position).toMatchObject({ hex: hex(6, 0), elevation: 1 });
  });
});

describe("huddle", () => {
  it("counts squadmates next to the defender, up to 3", () => {
    const g = game(flat(10), ["tough"], ["penguins"], { "p1:0#1": at(2), "p2:0#1": at(3), "p2:0#2": at(4), "p2:0#3": at(5) });
    expect(attackDice(g.state, "p1:0#1", "p2:0#1", g.ctx).defenseBonus).toBe(1);
    expect(attackDice(g.state, "p1:0#1", "p2:0#2", g.ctx).defenseBonus).toBe(2);
    expect(neverSlips(g.ctx.cards.get("penguins")!)).toBe(true);
  });
});
