import { describe, expect, it } from "vitest";
import {
  Board,
  applyCommand,
  attackProblem,
  baseFacing,
  createGame,
  hex,
  hexDistance,
  hexKey,
  moveOptions,
  moveRisks,
  sceneryTable,
  type BigMoves,
  type GameState,
  type MapDefinition,
  type MoveOption,
  type PathStep,
  type RulesContext,
  type SceneryRules,
  type Step,
} from "../src";
import { CARDS, apply, fieldMap, makeCtx, rowMap, setup, testCard, turnState } from "./fixtures";

const UNITS = [
  ...CARDS.map((c) => (c.id === "big" ? { ...c, move: 4 } : c)),
  testCard("line", { size: "huge", height: 6, footprint: "3x1", move: 4 }),
  testCard("block", { size: "huge", height: 6, footprint: "2x2", move: 7 }),
  testCard("walker", { size: "huge", height: 10, footprint: "2x2", move: 3 }),
  testCard("flier", { size: "huge", height: 6, footprint: "3x1", move: 3, abilities: [{ id: "flying", name: "Flying", text: "" }] }),
  testCard("leaper", { size: "large", height: 4, footprint: "2x1", move: 1, abilities: [{ id: "pounce", name: "Pounce", text: "", params: { range: 4, levels: 4 } }] }),
  testCard("rider", { size: "large", height: 6, footprint: "2x1", move: 5, abilities: [{ id: "trample", name: "Trample", text: "", params: { defenseDice: 1 } }] }),
];

type At = { q: number; r: number; elevation: number; rotation?: number };

/** A game where a big figure of p1's is to move, with p2's heroes about, under the new games' rules for big figures. */
function game(card: string, positions: Record<string, At>, map: MapDefinition = fieldMap(), bigMoves: BigMoves = "wholeBase"): { ctx: RulesContext; state: GameState } {
  const ctx = makeCtx(map, UNITS);
  const base = createGame(setup(2, { mapId: map.id, armies: { p1: [card], p2: ["hero", "hero"] }, bigMoves, zoneOfControl: true, facing: true, iceSlip: "stop", swampRoll: "d20", glyphPickup: "turnEnd" }), ctx).state;
  const state = turnState(base, "p1:0", positions);
  for (const [id, { rotation }] of Object.entries(positions)) {
    const figure = state.units.flatMap((u) => u.figures).find((f) => f.id === id)!;
    // Some of these are too big for the test map's start zones.
    figure.destroyed = false;
    if (rotation === undefined) continue;
    figure.position = { ...figure.position!, rotation };
    figure.facing = baseFacing("2x1", figure.position.hex, rotation);
  }
  return { ctx, state };
}

const ME = "p1:0#1";
const options = (g: { ctx: RulesContext; state: GameState }) => [...moveOptions(g.state, ME, g.ctx).values()];
const covers = (o: MoveOption) => o.spots.map((s) => hexKey(s.hex)).sort().join(" ");
/** The cheapest way to cover just these hexes. */
const to = (all: readonly MoveOption[], ...hexes: string[]) => all.filter((o) => covers(o) === [...hexes].sort().join(" ")).sort((a, b) => a.cost - b.cost)[0];
const go = (g: { ctx: RulesContext; state: GameState }, path: readonly PathStep[], state = g.state) => apply(state, { type: "move", player: "p1", figureId: ME, path }, g.ctx);

/** Ground two rows deep: heights (and terrains) of row r = 0, then of row r = 1. */
function strip(...rows: (number | [string, number])[][]): MapDefinition {
  const base = rowMap([]);
  const pieces = rows.flatMap((row, r) =>
    row.flatMap((cell, q) => {
      const [terrain, height] = typeof cell === "number" ? (["grass", cell] as const) : cell;
      return Array.from({ length: height }, (_, layer) => ({
        id: `r${r}q${q}l${layer}`, shape: "single" as const, terrain: layer === height - 1 ? terrain : "grass", origin: hex(q, r - 5), rotation: 0, layer,
      }));
    }),
  );
  return { ...base, id: "test-field", pieces: [...base.pieces, ...pieces] };
}
/** A hex of a strip, whose first row is at r = -5. */
const k = (q: number, r = 0) => `${q},${r - 5}`;
const at = (q: number, r: number, elevation: number, rotation = 0): At => ({ q, r: r - 5, elevation, rotation });

describe("a big figure turning round where it stands", () => {
  const passage = () => game("big", { [ME]: at(0, 0, 1), "p2:0#1": at(2, 0, 1) }, strip([1, 1, 1, 1, 1, 1]));

  it("is free, even with an enemy at its back and no room to go anywhere, and leaves its whole move", () => {
    const g = passage();
    expect(attackProblem(g.state, ME, "p2:0#1", g.ctx)).not.toBeNull();
    const all = options(g);
    expect(all).toHaveLength(1);
    expect(all[0]).toMatchObject({ to: { hex: hex(1, -5), rotation: 3 }, cost: 0, hazards: 0, spin: true });
    expect(moveRisks(g.state, ME, all[0]!, g.ctx)).toEqual([]);
    const turned = go(g, all[0]!.path);
    expect(turned.events.map((e) => e.type)).toEqual(["figureMoved"]);
    expect(turned.state.active).toMatchObject({ moved: [] });
    expect(turned.state.active!.moves).toBeUndefined();
    expect(attackProblem(turned.state, ME, "p2:0#1", g.ctx)).toBeNull();
    // And back again, as often as it likes.
    const back = options({ ...g, state: turned.state })[0]!;
    expect(go(g, back.path, turned.state).state.units[0]!.figures[0]!.position).toEqual(g.state.units[0]!.figures[0]!.position);
  });

  it("can be done until it attacks", () => {
    const g = passage();
    const spin = options(g)[0]!.path;
    const struck = { ...g.state, active: { ...g.state.active!, attacked: [ME] } };
    expect(applyCommand(struck, { type: "move", player: "p1", figureId: ME, path: spin }, g.ctx)).toMatchObject({ ok: false, error: expect.stringMatching(/attacked/) });
    const ended = { ...g.state, active: { ...g.state.active!, moved: [ME], moves: { [ME]: { spent: 4, ended: true, offBonus: false } } } };
    expect(options({ ...g, state: ended }).map((o) => o.spin)).toEqual([true]);
    expect(go(g, spin, ended).state.units[0]!.figures[0]!.position!.rotation).toBe(3);
  });

  it("changes ends on a block of four hexes too", () => {
    const g = game("block", { [ME]: at(1, 0, 1) }, strip([1, 1, 1, 1], [1, 1, 1, 1]));
    const spins = options(g).filter((o) => o.spin);
    expect(spins.length).toBeGreaterThan(0);
    expect(new Set(spins.map(covers))).toEqual(new Set([[k(1), k(2), k(1, 1), k(2, 1)].sort().join(" ")]));
  });
});

describe("a big figure led by any hex of its base", () => {
  /** How far the furthest hex of a move ends from where the figure stood. */
  const furthest = (stood: readonly Step[], o: MoveOption) => Math.max(...o.spots.map((s) => Math.min(...stood.map((f) => hexDistance(f.hex, s.hex)))));
  const from = (g: ReturnType<typeof game>) => options(g).find((s) => s.spin)!.spots;

  it("goes as far as its Move and no further, counted to the furthest hex of its base", () => {
    const g = game("line", { [ME]: { q: 4, r: 1, elevation: 1 } });
    const all = options(g);
    // It covers q 4 to 6.
    expect(to(all, "7,1", "8,1", "9,1")).toMatchObject({ cost: 3 });
    expect(to(all, "10,1", "9,1", "8,1")).toMatchObject({ cost: 4 });
    expect(to(all, "9,1", "10,1", "11,1")).toBeUndefined();
    const stood = from(g);
    for (const o of all.filter((x) => !x.spin)) expect(furthest(stood, o)).toBe(o.cost);
    for (const o of all.filter((x) => !x.spin)) expect(o.path[0]!.rotation).toBeUndefined();
  });

  it("reaches as many hexes ahead as its Move on a base of four, whichever end goes first", () => {
    // The Siege Walker Atlas's base, which reached 5 hexes ahead with a Move of 3.
    const g = game("walker", { [ME]: { q: 4, r: 1, elevation: 1 } });
    const all = options(g).filter((o) => !o.spin);
    expect(Math.max(...all.map((o) => furthest(from(g), o)))).toBe(3);
    const stood = from(g);
    for (const o of all) expect(furthest(stood, o)).toBe(o.cost);
    // Turned round first, for nothing, it reaches the same hexes for the same Move.
    const spin = options(g).find((o) => o.spin && o.to.rotation === 3)!;
    const turned = options({ ...g, state: go(g, spin.path).state }).filter((o) => !o.spin);
    const ends = (some: readonly MoveOption[]) => [...new Set(some.map((o) => `${covers(o)}: ${o.cost}`))].sort();
    expect(ends(turned)).toEqual(ends(all));
  });

  it("goes no further in pieces than in one go", () => {
    const g = game("line", { [ME]: { q: 2, r: 1, elevation: 1 } });
    const once = new Set(options(g).map(covers));
    for (const first of options(g).filter((o) => o.cost > 0 && o.cost < 4)) {
      const then = options({ ...g, state: go(g, first.path).state }).filter((o) => !o.spin);
      for (const o of then) if (covers(o) !== "2,1 3,1 4,1") expect(once, covers(o)).toContain(covers(o));
    }
  });

  it("flies and leaps no further than that either", () => {
    for (const [card, most] of [["flier", 3], ["leaper", 4]] as const) {
      const reaches = (g: ReturnType<typeof game>) => {
        const stood = from(g);
        return options(g).filter((o) => !o.spin).map((o) => [furthest(stood, o), o.cost]);
      };
      const now = reaches(game(card, { [ME]: { q: 3, r: 1, elevation: 1, rotation: 3 } }));
      expect(Math.max(...now.map(([far]) => far!)), card).toBe(most);
      for (const [far, cost] of now) expect(far, card).toBe(cost);
      const before = reaches(game(card, { [ME]: { q: 3, r: 1, elevation: 1, rotation: 3 } }, fieldMap(), "anyHex"));
      expect(Math.max(...before.map(([far]) => far!)), card).toBeGreaterThan(most);
    }
  });

  it("went on by the length of its base in games that count only the hex that leads", () => {
    const g = game("line", { [ME]: { q: 4, r: 1, elevation: 1 } }, fieldMap(), "anyHex");
    expect(to(options(g), "7,1", "8,1", "9,1")).toMatchObject({ cost: 1 });
    expect(to(options(g), "10,1", "9,1", "8,1")).toMatchObject({ cost: 2 });
  });

  it("keeps the same leading hex all turn, and pays for a swing by how far its base goes", () => {
    const g = game("big", { [ME]: { q: 5, r: 1, elevation: 1 } });
    const swing = to(options(g), "5,1", "4,1")!;
    expect(swing.cost).toBe(1);
    const swung = go(g, [{ hex: hex(5, 1), elevation: 1 }, { hex: hex(5, 1), elevation: 1, rotation: 3 }]).state;
    expect(swung.active!.moves![ME]).toMatchObject({ spent: 1, lead: hex(5, 1) });
    // Led on by it, a hex for each Move.
    expect(to(options({ ...g, state: swung }), "3,1", "4,1")!.cost).toBe(1);
    const other: PathStep[] = [{ hex: hex(4, 1), elevation: 1 }, { hex: hex(3, 1), elevation: 1, rotation: 0 }];
    expect(applyCommand(swung, { type: "move", player: "p1", figureId: ME, path: other }, g.ctx)).toMatchObject({ ok: false, error: expect.stringMatching(/leads/) });
  });

  it("refuses a path that is not led by its own hexes, or does not end on the one that leads", () => {
    const g = game("big", { [ME]: { q: 5, r: 1, elevation: 1 } });
    const tryPath = (path: PathStep[]) => applyCommand(g.state, { type: "move", player: "p1", figureId: ME, path }, g.ctx);
    expect(tryPath([{ hex: hex(4, 1), elevation: 1 }, { hex: hex(3, 1), elevation: 1, rotation: 0 }]).ok).toBe(false);
    expect(tryPath([{ hex: hex(5, 1), elevation: 1 }, { hex: hex(2, 1), elevation: 1, rotation: 0 }]).ok).toBe(false);
    expect(tryPath([{ hex: hex(2, 1), elevation: 1, rotation: 0 }]).ok).toBe(false);
    expect(tryPath([{ hex: hex(5, 1), elevation: 1 }, { hex: hex(4, 1), elevation: 1 }, { hex: hex(4, 1), elevation: 1, rotation: 0 }]).ok).toBe(true);
  });

  it("does not pass over enemies", () => {
    // Two rows, a hero in each: no way by, though its base could lie past them.
    const g = game("big", { [ME]: at(0, 0, 1), "p2:0#1": at(3, 0, 1), "p2:1#1": at(3, 1, 1) }, strip([1, 1, 1, 1, 1, 1, 1], [1, 1, 1, 1, 1, 1, 1]));
    expect(options(g).every((o) => o.spots.every((s) => s.hex.q <= 3))).toBe(true);
    // Without the second there is a way.
    const open = game("big", { [ME]: at(0, 0, 1), "p2:0#1": at(3, 0, 1) }, strip([1, 1, 1, 1, 1, 1, 1], [1, 1, 1, 1, 1, 1, 1]));
    expect(options(open).some((o) => o.spots.some((s) => s.hex.q > 3))).toBe(true);
  });

  it("draws a passing strike from an enemy it leaves, and none from the first step beside one", () => {
    const g = game("big", { [ME]: { q: 5, r: 1, elevation: 1 }, "p2:0#1": { q: 7, r: 1, elevation: 1 } });
    const all = options(g);
    const away = to(all, "2,1", "3,1")!;
    expect(away.hazards).toBe(1);
    expect(moveRisks(g.state, ME, away, g.ctx)).toEqual([expect.objectContaining({ kind: "strike", figureId: "p2:0#1", why: "leaves" })]);
    expect(go(g, away.path).events.filter((e) => e.type === "attackRolled")).toHaveLength(1);
    expect(all.filter((o) => o.hazards === 0 && !o.spin).length).toBeGreaterThan(0);
  });
});

/** The cheapest of some moves. */
const least = (all: readonly MoveOption[]) => all.reduce<MoveOption | undefined>((best, o) => (best && best.cost <= o.cost ? best : o), undefined);

describe("a big figure on uneven ground", () => {
  /** Four hexes wide on two rows, with a bank in the second it cannot help lying over on its way along. */
  const bank = (height: number) => game("block", { [ME]: at(0, 0, 1) }, strip([1, 1, 1, 1, 1, 1, 1], [1, 1, height, height, 1, 1, 1]));
  const past = (g: ReturnType<typeof game>) => least(options(g).filter((o) => o.spots.every((s) => s.hex.q >= 4)));

  it("pays for the highest ground its base must clear, once", () => {
    const flat = past(bank(1))!.cost;
    expect(past(bank(3))!.cost).toBe(flat + 2);
    // Higher than the figure, there is no way by.
    expect(past(bank(8))).toBeUndefined();
  });

  it("pays once a turn, however many pieces the move is made in", () => {
    const g = bank(3);
    const whole = past(g)!;
    expect(go(g, whole.path).state.active!.moves![ME]).toMatchObject({ spent: whole.cost, lifted: 2 });
    // A piece of the move before this one has paid for the lift.
    const paid = { ...g.state, active: { ...g.state.active!, moved: [ME], moves: { [ME]: { spent: 2, ended: false, offBonus: false, lead: whole.path[0]!.hex, lifted: 2 } } } };
    expect(past({ ...g, state: paid })!.cost).toBe(whole.cost - 2);
  });
});

describe("a big figure on water, lava and ice", () => {
  const row = (...cells: (number | [string, number])[]) => game("big", { [ME]: at(0, 0, 1) }, strip(cells));
  const water: [string, number] = ["water", 1];

  it("walks on through a single hex of water, and stops where its whole base is in it", () => {
    const one = row(1, 1, water, 1, 1, 1);
    expect(options(one).filter((o) => o.stops)).toEqual([]);
    expect(to(options(one), k(3), k(4))).toMatchObject({ cost: 4 });
    const two = row(1, 1, water, water, 1, 1);
    const all = options(two);
    expect(to(all, k(1), k(2))!.stops).toBeUndefined();
    const sunk = to(all, k(2), k(3))!;
    expect(sunk.stops).toBe(true);
    expect(moveRisks(two.state, ME, sunk, two.ctx)).toEqual([expect.objectContaining({ kind: "stop", terrain: "water" })]);
    const state = go(two, sunk.path).state;
    expect(state.active!.moves![ME]!.ended).toBe(true);
    expect(options({ ...two, state }).every((o) => o.spin)).toBe(true);
  });

  it("rolls once for lava wherever any of its base touches it", () => {
    const g = row(1, 1, ["lava", 1], ["lava", 1], 1, 1);
    const all = options(g);
    const edge = to(all, k(1), k(2))!;
    expect(edge.hazards).toBe(1);
    expect(moveRisks(g.state, ME, edge, g.ctx).map((r) => r.kind)).toEqual(["lava"]);
    expect(go(g, edge.path).events.filter((e) => e.type === "terrainRoll")).toHaveLength(1);
    // Right in, one step touches all of it; going on through it is a roll for each step.
    expect(to(all, k(2), k(3))!.hazards).toBe(1);
    expect(to(all, k(4), k(5))!.hazards).toBe(2);
  });

  it("rolls for ice only where its whole base is on it, and a slip ends its turn there", () => {
    const g = row(1, 1, ["ice", 1], ["ice", 1], 1, 1);
    const all = options(g);
    expect(to(all, k(1), k(2))!.hazards).toBe(0);
    const on = to(all, k(2), k(3))!;
    expect(on.hazards).toBe(1);
    expect(moveRisks(g.state, ME, on, g.ctx)).toEqual([expect.objectContaining({ kind: "ice", terrain: "ice" })]);
    let slips = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const { state, events } = go(g, on.path, { ...g.state, rng: seed });
      const roll = events.find((e) => e.type === "terrainRoll")!;
      const slipped = roll.type === "terrainRoll" && roll.outcome === "slipped";
      expect(state.active!.slipped?.includes(ME) ?? false).toBe(slipped);
      if (slipped) {
        slips += 1;
        expect(options({ ...g, state })).toEqual([]);
      }
    }
    expect(slips).toBeGreaterThan(0);
    expect(slips).toBeLessThan(12);
  });
});

describe("a big figure and scenery", () => {
  const TREE: SceneryRules = { id: "tree", name: "Tree", height: 4, shape: "cylinder", color: "#050" };
  const LOW: SceneryRules = { id: "low", name: "Low wall", height: 3, shape: "prism", color: "#888", climb: 1 };
  /** Two rows, with scenery on both at q = 3. */
  const barred = (kind: SceneryRules, both = true) => {
    const map = strip([1, 1, 1, 1, 1, 1, 1], [1, 1, 1, 1, 1, 1, 1]);
    const scenery = [0, 1].slice(both ? 0 : 1).map((r) => ({ id: `s${r}`, kind: kind.id, hex: hex(3, r - 5), elevation: 1 }));
    const g = game("block", { [ME]: at(0, 0, 1) }, map);
    const { board } = Board.fromMap({ ...map, scenery }, g.ctx.terrain, sceneryTable([kind]));
    return { ...g, ctx: { ...g.ctx, board } };
  };
  const beyond = (g: ReturnType<typeof game>) => least(options(g).filter((o) => o.spots.every((s) => s.hex.q >= 4)));

  it("never climbs over it, whatever its height, but for a low wall", () => {
    expect(beyond(barred(TREE))).toBeUndefined();
    // One tree in the way of its base bars it too: there is no room for four hexes beside it.
    expect(beyond(barred(TREE, false))).toBeUndefined();
    const flat = game("block", { [ME]: at(0, 0, 1) }, strip([1, 1, 1, 1, 1, 1, 1], [1, 1, 1, 1, 1, 1, 1]));
    expect(beyond(barred(LOW))!.cost).toBeGreaterThan(beyond(flat)!.cost);
    expect(options(barred(LOW)).every((o) => o.spots.every((s) => s.hex.q !== 3))).toBe(true);
  });
});

describe("a big figure that tramples", () => {
  it("rides down small enemies its base passes over, which cannot strike at it", () => {
    const g = game("rider", { [ME]: at(0, 0, 1), "p2:0#1": at(2, 0, 1), "p2:1#1": at(3, 0, 1) }, strip([1, 1, 1, 1, 1, 1, 1]));
    const over = to(options(g), k(4), k(5))!;
    expect(over).toMatchObject({ hazards: 0 });
    const { events } = go(g, over.path);
    expect(events.filter((e) => e.type === "abilityUsed" && e.ability === "trample").map((e) => (e.type === "abilityUsed" ? e.targetId : null))).toEqual(["p2:0#1", "p2:1#1"]);
    expect(events.some((e) => e.type === "attackRolled")).toBe(false);
  });
});
