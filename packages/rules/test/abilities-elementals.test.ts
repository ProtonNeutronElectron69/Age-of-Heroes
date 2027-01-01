import { describe, expect, it } from "vitest";
import {
  applyCommand,
  createGame,
  hex,
  moveOptions,
  placementKey,
  type Ability,
  type Command,
  type GameEvent,
  type GameState,
  type RulesContext,
  type UnitCard,
} from "../src";
import { CARDS, apply, makeCtx, rowMap, setup, testCard, turnState, withOutcome } from "./fixtures";

/** Tests for the abilities added with Elemental Fracture: each ignores its own terrain's hazard and has a bonus on it. */

const ab = (id: string, params?: Record<string, number>): Ability => ({ id, name: id, text: `${id} ability`, ...(params ? { params } : {}) });
const elemental = { species: "Elemental" } as const;
const hero = (id: string, abilities: Ability[], extra: Partial<UnitCard> = {}) =>
  testCard(id, { life: 4, move: 5, range: 1, attack: 3, defense: 3, points: 100, abilities, ...extra });
const squad = (id: string, abilities: Ability[], extra: Partial<UnitCard> = {}) =>
  testCard(id, {
    unitType: "commonSquad",
    figureCount: 3,
    life: 2, move: 5, range: 6, attack: 2, defense: 2, points: 60, abilities,
    ...extra,
  });

const ELEMENTAL_CARDS: UnitCard[] = [
  ...CARDS,
  squad("surgers", [ab("ebb-and-flow", { move: 2 })], { range: 1, attack: 3, ...elemental }),
  hero("tidecaller", [ab("current-walk", { range: 6 }), ab("restoring-tide", { range: 3, heal: 1 })], { move: 2, range: 5, ...elemental }),
  squad("elementals", [], { figureCount: 2, ...elemental }),
  squad("cinders", [ab("kindling", { needed: 13 })], elemental),
  hero("caldera", [ab("molten-heart", { heal: 2 }), ab("searing-hide", { defenseDice: 1, wounds: 1 })], { life: 7, ...elemental }),
  squad("hulks", [ab("frozen-shell", { reduce: 1 })], { figureCount: 2, life: 3, range: 1, ...elemental }),
  hero("frostcaller", [ab("frostbite"), ab("bitter-cold", { range: 2, move: 2 })], { range: 6, defense: 2, ...elemental }),
  squad("glimmers", [ab("fen-haze", { maxDistance: 2 })], { size: "small", height: 3, life: 1, ...elemental }),
  hero("rotmother", [ab("festering-touch", { turns: 2, woundOnOrBelow: 7 }), ab("choking-miasma")], { life: 5, attack: 4, ...elemental }),
  hero("spitter", [ab("ember-spit", { range: 3, dice: 2, splashDice: 1 }), ab("quake-stomp", { defenseDice: 1, wounds: 1 })]),
  hero("tough", [], { life: 8, defense: 0 }),
  hero("mortar", [ab("mortar-barrage", { range: 8, minRange: 1, dice: 3, splashDice: 1, ignoresSight: 1 })]),
];

const flat = (n: number, terrain = "grass"): [string, number][] => Array.from({ length: n }, () => [terrain, 1]);
const at = (q: number, elevation = 1) => ({ q, r: 0, elevation });
const step = (q: number, elevation = 1) => ({ hex: hex(q, 0), elevation });

function game(
  columns: [string, number][],
  armies: { p1: string[]; p2: string[] },
  positions: Record<string, { q: number; r: number; elevation: number }>,
  active = "p1:0",
): { ctx: RulesContext; state: GameState } {
  const ctx = makeCtx(rowMap(columns), ELEMENTAL_CARDS);
  const base = createGame(setup(2, { mapId: "test-row", armies }), ctx).state;
  return { ctx, state: turnState(base, active, positions) };
}

const ofType = <T extends GameEvent["type"]>(events: GameEvent[], type: T) =>
  events.filter((e): e is Extract<GameEvent, { type: T }> => e.type === type);
const attack = (player: string, figureId: string, targetId: string, ability?: string): Command => ({ type: "attack", player, figureId, targetId, ...(ability ? { ability } : {}) });
const move = (figureId: string, ...path: ReturnType<typeof step>[]): Command => ({ type: "move", player: "p1", figureId, path });
const endTurn = { type: "endTurn", player: "p1" } as const;
const refused = (state: GameState, cmd: Command, ctx: RulesContext) => {
  const r = applyCommand(state, cmd, ctx);
  return r.ok ? null : r.error;
};
const figure = (s: GameState, id: string) => s.units.flatMap((u) => u.figures).find((f) => f.id === id)!;

describe("ebb-and-flow", () => {
  const cols: [string, number][] = [["grass", 1], ["water", 1], ["grass", 1], ["water", 1], ["water", 1], ...flat(5)];

  it("wades through water at the cost of open ground", () => {
    const g = game(cols, { p1: ["surgers"], p2: ["hero"] }, { "p1:0#1": at(0), "p2:0#1": at(9) });
    expect(moveOptions(g.state, "p1:0#1", g.ctx).get(placementKey(step(4)))).toMatchObject({ cost: 4 });
  });

  it("after attacking from water, may move 2 hexes more through water only", () => {
    const g = game(cols, { p1: ["surgers"], p2: ["tough"] }, { "p1:0#1": at(3), "p2:0#1": at(2) });
    const attacked = apply(g.state, attack("p1", "p1:0#1", "p2:0#1"), g.ctx).state;
    expect(attacked.active!.bonusMoves["p1:0#1"]).toBe(2);
    const options = moveOptions(attacked, "p1:0#1", g.ctx);
    expect([...options.values()].map((o) => o.to.hex.q)).toEqual([4]);
    // It draws no passing strike as it leaves the enemy behind.
    const r = apply(attacked, move("p1:0#1", step(4)), g.ctx);
    expect(ofType(r.events, "attackRolled")).toEqual([]);
    expect(refused(attacked, move("p1:0#1", step(2)), g.ctx)).toBeTruthy();
  });

  it("gives no move after attacking from dry ground", () => {
    const g = game(cols, { p1: ["surgers"], p2: ["tough"] }, { "p1:0#1": at(6), "p2:0#1": at(7) });
    const attacked = apply(g.state, attack("p1", "p1:0#1", "p2:0#1"), g.ctx).state;
    expect(attacked.active!.bonusMoves["p1:0#1"]).toBeUndefined();
  });
});

describe("current-walk", () => {
  it("from water, one step of 1 Move reaches any water hex within 6", () => {
    const cols: [string, number][] = [["water", 1], ...flat(5), ["water", 1], ["grass", 1], ["water", 1], ...flat(2)];
    const g = game(cols, { p1: ["tidecaller"], p2: ["hero"] }, { "p1:0#1": at(0), "p2:0#1": at(10) });
    const options = moveOptions(g.state, "p1:0#1", g.ctx);
    expect(options.get(placementKey(step(6)))).toMatchObject({ cost: 1 });
    // A second such step goes on from there.
    expect(options.get(placementKey(step(8)))).toMatchObject({ cost: 2 });
    // Water 7 hexes away is out of reach.
    const far = game([["water", 1], ...flat(6), ["water", 1], ...flat(2)], { p1: ["tidecaller"], p2: ["hero"] }, { "p1:0#1": at(0), "p2:0#1": at(9) });
    expect(moveOptions(far.state, "p1:0#1", far.ctx).has(placementKey(step(7)))).toBe(false);
  });
});

describe("restoring-tide", () => {
  it("heals the most wounded other friendly Elemental within 3 hexes, squad figures included", () => {
    const g = game(flat(10), { p1: ["tidecaller", "elementals", "hero"], p2: ["hero"] }, {
      "p1:0#1": at(0), "p1:1#1": at(2), "p1:1#2": at(5), "p1:2#1": at(1), "p2:0#1": at(9),
    });
    figure(g.state, "p1:0#1").wounds = 3;
    figure(g.state, "p1:1#1").wounds = 1;
    figure(g.state, "p1:1#2").wounds = 1;
    figure(g.state, "p1:2#1").wounds = 3;
    const r = apply(g.state, endTurn, g.ctx);
    expect(ofType(r.events, "figureHealed").map((e) => e.figureId)).toEqual(["p1:1#1"]);
    // Not itself, nor the wounded Human hero beside it, nor the Elemental out of reach.
    expect(figure(r.state, "p1:0#1").wounds).toBe(3);
    expect(figure(r.state, "p1:2#1").wounds).toBe(3);
    expect(figure(r.state, "p1:1#2").wounds).toBe(1);
  });
});

describe("kindling", () => {
  const cols: [string, number][] = [["grass", 1], ["lava", 1], ["lava", 1], ...flat(6)];

  it("never rolls for lava", () => {
    const g = game(cols, { p1: ["cinders"], p2: ["hero"] }, { "p1:0#1": at(0), "p2:0#1": at(8) });
    expect(moveOptions(g.state, "p1:0#1", g.ctx).get(placementKey(step(2)))).toMatchObject({ hazards: 0 });
    const r = apply(g.state, move("p1:0#1", step(1), step(2)), g.ctx);
    expect(ofType(r.events, "terrainRoll")).toEqual([]);
    expect(figure(r.state, "p1:0#1").destroyed).toBe(false);
  });

  it("brings a fallen figure back beside each one standing in lava, on 13 or more", () => {
    const g = game(cols, { p1: ["cinders"], p2: ["hero"] }, { "p1:0#1": at(1), "p1:0#2": at(5), "p2:0#1": at(8) });
    figure(g.state, "p1:0#3").destroyed = true;
    const back = withOutcome(g.state, endTurn, g.ctx, (e) => ofType(e, "figureRevived").length === 1);
    expect(ofType(back.events, "abilityRoll").map((e) => [e.ability, e.figureId, e.targetId, e.needed])).toEqual([["kindling", "p1:0#1", "p1:0#3", 13]]);
    expect(figure(back.state, "p1:0#3")).toMatchObject({ destroyed: false, wounds: 0 });
    // Off the lava, nobody rolls.
    const dry = game(cols, { p1: ["cinders"], p2: ["hero"] }, { "p1:0#1": at(4), "p1:0#2": at(5), "p2:0#1": at(8) });
    figure(dry.state, "p1:0#3").destroyed = true;
    expect(ofType(apply(dry.state, endTurn, dry.ctx).events, "abilityRoll")).toEqual([]);
  });
});

describe("molten-heart", () => {
  it("removes 2 wounds at the end of its turn in lava, and none elsewhere", () => {
    const cols: [string, number][] = [["lava", 1], ...flat(8)];
    const g = game(cols, { p1: ["caldera"], p2: ["hero"] }, { "p1:0#1": at(0), "p2:0#1": at(8) });
    figure(g.state, "p1:0#1").wounds = 3;
    expect(figure(apply(g.state, endTurn, g.ctx).state, "p1:0#1").wounds).toBe(1);
    const dry = game(cols, { p1: ["caldera"], p2: ["hero"] }, { "p1:0#1": at(1), "p2:0#1": at(8) });
    figure(dry.state, "p1:0#1").wounds = 3;
    expect(figure(apply(dry.state, endTurn, dry.ctx).state, "p1:0#1").wounds).toBe(3);
  });
});

describe("searing-hide", () => {
  it("burns an adjacent attacker that rolls no shield", () => {
    const g = game(flat(9), { p1: ["hero"], p2: ["caldera"] }, { "p1:0#1": at(0), "p2:0#1": at(1) });
    const burned = withOutcome(g.state, attack("p1", "p1:0#1", "p2:0#1"), g.ctx, (e) =>
      ofType(e, "abilityUsed").some((u) => u.ability === "searing-hide" && u.detail.includes("takes")),
    );
    expect(figure(burned.state, "p1:0#1").wounds).toBe(1);
    expect(ofType(burned.events, "abilityUsed").find((u) => u.ability === "searing-hide")).toMatchObject({ defense: ["blank"], wounds: 1 });
    const safe = withOutcome(g.state, attack("p1", "p1:0#1", "p2:0#1"), g.ctx, (e) =>
      ofType(e, "abilityUsed").some((u) => u.ability === "searing-hide" && u.detail.includes("shields")),
    );
    expect(figure(safe.state, "p1:0#1").wounds).toBe(0);
    expect(ofType(safe.events, "abilityUsed").find((u) => u.ability === "searing-hide")).toMatchObject({ defense: ["shield"], wounds: 0 });
  });

  it("does nothing to an attacker further away", () => {
    const g = game(flat(9), { p1: ["squad"], p2: ["caldera"] }, { "p1:0#1": at(0), "p2:0#1": at(4) });
    const r = apply(g.state, attack("p1", "p1:0#1", "p2:0#1"), g.ctx);
    expect(ofType(r.events, "abilityUsed")).toEqual([]);
  });
});

describe("frozen-shell", () => {
  const cols: [string, number][] = [...flat(3), ["ice", 1], ["ice", 1], ...flat(4)];

  it("never slips on ice", () => {
    const g = game(cols, { p1: ["hulks"], p2: ["hero"] }, { "p1:0#1": at(2), "p2:0#1": at(8) });
    expect(moveOptions(g.state, "p1:0#1", g.ctx).get(placementKey(step(4)))).toMatchObject({ hazards: 0 });
    expect(ofType(apply(g.state, move("p1:0#1", step(3), step(4)), g.ctx).events, "terrainRoll")).toEqual([]);
  });

  it("takes 1 less wound from each attack on ice, and the full wounds elsewhere", () => {
    const g = game(cols, { p1: ["squad"], p2: ["hulks"] }, { "p1:0#1": at(6), "p2:0#1": at(4), "p2:0#2": at(8) });
    const hit = (e: GameEvent[]) => ofType(e, "attackRolled").some((r) => r.hits - r.blocks >= 1);
    const iced = ofType(withOutcome(g.state, attack("p1", "p1:0#1", "p2:0#1"), g.ctx, hit).events, "attackRolled")[0]!;
    expect(iced.wounds).toBe(iced.hits - iced.blocks - 1);
    expect(iced.notes).toContain("frozen-shell -1 wound");
    const dry = ofType(withOutcome(g.state, attack("p1", "p1:0#1", "p2:0#2"), g.ctx, hit).events, "attackRolled")[0]!;
    expect(dry.wounds).toBe(dry.hits - dry.blocks);
  });
});

describe("frostbite", () => {
  const wounded = (id: string) => (e: GameEvent[], s: GameState) => ofType(e, "attackRolled").some((r) => r.wounds > 0) && !figure(s, id).destroyed;

  it("pins an enemy it wounds from the ice", () => {
    const cols: [string, number][] = [["ice", 1], ...flat(8)];
    const g = game(cols, { p1: ["frostcaller"], p2: ["tough"] }, { "p1:0#1": at(0), "p2:0#1": at(4) });
    const r = withOutcome(g.state, attack("p1", "p1:0#1", "p2:0#1"), g.ctx, wounded("p2:0#1"));
    expect(r.state.pinned).toEqual(["p2:0#1"]);
    expect(ofType(r.events, "abilityUsed")[0]).toMatchObject({ ability: "frostbite", targetId: "p2:0#1" });
  });

  it("pins an enemy it wounds from snow too", () => {
    const cols: [string, number][] = [["snow", 1], ...flat(8)];
    const g = game(cols, { p1: ["frostcaller"], p2: ["tough"] }, { "p1:0#1": at(0), "p2:0#1": at(4) });
    expect(withOutcome(g.state, attack("p1", "p1:0#1", "p2:0#1"), g.ctx, wounded("p2:0#1")).state.pinned).toEqual(["p2:0#1"]);
  });

  it("pins nothing from dry ground", () => {
    const g = game(flat(9), { p1: ["frostcaller"], p2: ["tough"] }, { "p1:0#1": at(0), "p2:0#1": at(4) });
    const r = withOutcome(g.state, attack("p1", "p1:0#1", "p2:0#1"), g.ctx, wounded("p2:0#1"));
    expect(r.state.pinned).toBeUndefined();
  });
});

describe("bitter-cold", () => {
  it("takes 2 Move from enemies that start a move within 2 hexes", () => {
    const near = game(flat(12), { p1: ["hero"], p2: ["frostcaller"] }, { "p1:0#1": at(5), "p2:0#1": at(7) });
    const options = moveOptions(near.state, "p1:0#1", near.ctx);
    expect(options.has(placementKey(step(2)))).toBe(true);
    expect(options.has(placementKey(step(1)))).toBe(false);
    const far = game(flat(12), { p1: ["hero"], p2: ["frostcaller"] }, { "p1:0#1": at(5), "p2:0#1": at(8) });
    expect(moveOptions(far.state, "p1:0#1", far.ctx).has(placementKey(step(0)))).toBe(true);
  });

  it("leaves the frostcaller's friends alone", () => {
    const g = game(flat(12), { p1: ["hero", "frostcaller"], p2: ["hero"] }, { "p1:0#1": at(5), "p1:1#1": at(7), "p2:0#1": at(11) });
    expect(moveOptions(g.state, "p1:0#1", g.ctx).has(placementKey(step(0)))).toBe(true);
  });
});

describe("fen-haze", () => {
  const cols: [string, number][] = [...flat(2), ["swamp", 1], ["grass", 1], ["swamp", 1], ...flat(4)];

  it("cannot be targeted from more than 2 hexes away while it stands on swamp", () => {
    const g = game(cols, { p1: ["squad"], p2: ["glimmers"] }, { "p1:0#1": at(0), "p2:0#1": at(4), "p2:0#2": at(2), "p2:0#3": at(5) });
    expect(refused(g.state, attack("p1", "p1:0#1", "p2:0#1"), g.ctx)).toMatch(/fen-haze/);
    expect(refused(g.state, attack("p1", "p1:0#1", "p2:0#2"), g.ctx)).toBeNull();
    // Off the swamp it can be shot from afar.
    expect(refused(g.state, attack("p1", "p1:0#1", "p2:0#3"), g.ctx)).toBeNull();
  });

  it("is not caught by a blast from more than 2 hexes away, but is by one from nearer", () => {
    const area: [string, number][] = [["grass", 1], ["swamp", 1], ["grass", 1], ["grass", 1], ["swamp", 1], ...flat(4)];
    const targets = (r: { events: GameEvent[] }) => ofType(r.events, "attackRolled").map((e) => e.targetId);
    const far = game(area, { p1: ["mortar"], p2: ["tough", "glimmers"] }, { "p1:0#1": at(0), "p2:0#1": at(5), "p2:1#1": at(4) });
    expect(targets(apply(far.state, attack("p1", "p1:0#1", "p2:0#1", "mortar-barrage"), far.ctx))).toEqual(["p2:0#1"]);
    const close: [string, number][] = [["grass", 1], ["grass", 1], ["swamp", 1], ...flat(6)];
    const near = game(close, { p1: ["mortar"], p2: ["tough", "glimmers"] }, { "p1:0#1": at(0), "p2:0#1": at(3), "p2:1#1": at(2) });
    expect(targets(apply(near.state, attack("p1", "p1:0#1", "p2:0#1", "mortar-barrage"), near.ctx))).toEqual(["p2:0#1", "p2:1#1"]);
  });

  it("is never wounded by swamp", () => {
    const g = game(cols, { p1: ["glimmers"], p2: ["hero"] }, { "p1:0#1": at(2), "p1:0#2": at(4), "p2:0#1": at(8) });
    const r = apply(g.state, endTurn, g.ctx);
    expect(ofType(r.events, "attackRolled")).toEqual([]);
    expect(ofType(r.events, "terrainRoll")).toEqual([]);
  });
});

describe("festering-touch", () => {
  const struck = (e: GameEvent[], s: GameState) => ofType(e, "attackRolled").some((r) => r.hits > 0) && !figure(s, "p2:0#1").destroyed;

  it("poisons a figure it strikes from the swamp", () => {
    const cols: [string, number][] = [["swamp", 1], ...flat(8)];
    const g = game(cols, { p1: ["rotmother"], p2: ["tough"] }, { "p1:0#1": at(0), "p2:0#1": at(1) });
    const r = withOutcome(g.state, attack("p1", "p1:0#1", "p2:0#1"), g.ctx, struck);
    expect(r.state.poisoned).toEqual([{ figureId: "p2:0#1", turnsLeft: 2, woundOnOrBelow: 7 }]);
    expect(ofType(r.events, "abilityUsed")[0]).toMatchObject({ ability: "festering-touch", targetId: "p2:0#1" });
  });

  it("poisons nothing from dry ground", () => {
    const g = game(flat(9), { p1: ["rotmother"], p2: ["tough"] }, { "p1:0#1": at(0), "p2:0#1": at(1) });
    expect(withOutcome(g.state, attack("p1", "p1:0#1", "p2:0#1"), g.ctx, struck).state.poisoned).toBeUndefined();
  });
});

describe("choking-miasma", () => {
  it("stops an enemy next to it from using special actions and powers, but not attacking", () => {
    const g = game(flat(9), { p1: ["spitter"], p2: ["rotmother"] }, { "p1:0#1": at(2), "p2:0#1": at(3) });
    expect(refused(g.state, attack("p1", "p1:0#1", "p2:0#1", "ember-spit"), g.ctx)).toMatch(/choking-miasma/);
    expect(refused(g.state, { type: "power", player: "p1", figureId: "p1:0#1", ability: "quake-stomp" }, g.ctx)).toMatch(/choking-miasma/);
    expect(refused(g.state, attack("p1", "p1:0#1", "p2:0#1"), g.ctx)).toBeNull();
  });

  it("does not reach further than the hexes next to it", () => {
    const g = game(flat(9), { p1: ["spitter"], p2: ["rotmother"] }, { "p1:0#1": at(1), "p2:0#1": at(3) });
    expect(refused(g.state, attack("p1", "p1:0#1", "p2:0#1", "ember-spit"), g.ctx)).toBeNull();
  });
});
