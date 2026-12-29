import { describe, expect, it } from "vitest";
import {
  Board,
  applyCommand,
  attackProblem,
  baseFacing,
  breathLine,
  createGame,
  deploymentPlacements,
  engagedEnemies,
  hasLineOfSight,
  hex,
  hexDistance,
  hexKey,
  moveOptions,
  placementKey,
  placementSpots,
  turnsInPlace,
  type GameState,
  type RulesContext,
  type Token,
} from "../src";
import { CARDS, apply, makeCtx, fieldMap, rowMap, setup, testCard, turnState } from "./fixtures";

const big = CARDS.find((c) => c.id === "big")!;
const flatRow = (n: number): [string, number][] => Array.from({ length: n }, () => ["grass", 1]);

function bigGame(
  positions: Record<string, { q: number; r: number; elevation: number }>,
  map = fieldMap(),
): { ctx: RulesContext; state: GameState } {
  const ctx = makeCtx(map, CARDS);
  const base = createGame(
    setup(2, { mapId: map.id, armies: { p1: ["big"], p2: ["hero", "hero"] } }),
    ctx,
  ).state;
  return { ctx, state: turnState(base, "p1:0", positions) };
}

describe("multi-hex placement", () => {
  it("covers its footprint, front hex first, facing any of six ways", () => {
    const ctx = makeCtx();
    const spots = (rotation: number) =>
      placementSpots("2x1", 9, { hex: hex(3, 1), elevation: 1, rotation }, ctx)!.map((s) => hexKey(s.hex));
    expect(spots(0)).toEqual(["3,1", "4,1"]);
    expect(spots(3)).toEqual(["3,1", "2,1"]);
    expect(placementSpots("2x2", 9, { hex: hex(3, 1), elevation: 1, rotation: 0 }, ctx)).toHaveLength(4);
    expect(placementSpots("3x1", 9, { hex: hex(3, 1), elevation: 1, rotation: 0 }, ctx)).toHaveLength(3);
  });

  it("may straddle one level but not more", () => {
    const ctx = makeCtx(rowMap([["grass", 1], ["rock", 2], ["rock", 4]]));
    expect(placementSpots("2x1", 9, { hex: hex(0, 0), elevation: 1, rotation: 0 }, ctx)!.map((s) => s.elevation)).toEqual([1, 2]);
    expect(placementSpots("2x1", 9, { hex: hex(1, 0), elevation: 2, rotation: 0 }, ctx)).toBeNull();
  });
});

describe("multi-hex deployment", () => {
  it("offers every facing that fits in the zone, and checks the whole footprint", () => {
    const ctx = makeCtx(fieldMap(), CARDS);
    const { state } = createGame(setup(2, { mapId: "test-field", armies: { p1: ["big"], p2: ["hero"] } }), ctx);
    const options = deploymentPlacements(state, "p1", big, ctx);
    const zone = new Set(ctx.board.startZone(0).map(hexKey));
    expect(options.length).toBeGreaterThan(0);
    for (const o of options) expect(o.spots.every((s) => zone.has(hexKey(s.hex)))).toBe(true);
    const good = options[0]!;
    const cmd = {
      type: "deployUnit" as const,
      player: "p1",
      unitId: "p1:0",
      placements: [{ figureId: "p1:0#1", ...good.placement }],
    };
    const r = apply(state, cmd, ctx);
    expect(r.state.units[0]!.figures[0]!.position).toMatchObject(good.placement);
    // Facing out of the zone is refused.
    const outward = { ...good.placement, rotation: (good.placement.rotation + 3) % 6 };
    const bad = applyCommand(state, { ...cmd, placements: [{ figureId: "p1:0#1", ...outward }] }, ctx);
    if (!options.some((o) => placementKey(o.placement) === placementKey(outward))) {
      expect(bad.ok).toBe(false);
    }
  });
});

describe("multi-hex movement", () => {
  it("moves one hex at a time keeping its shape, and can turn in place for free", () => {
    const { ctx, state } = bigGame({ "p1:0#1": { q: 5, r: 1, elevation: 1 } });
    const options = moveOptions(state, "p1:0#1", ctx);
    const turn = options.get(placementKey({ hex: hex(5, 1), elevation: 1, rotation: 1 }))!;
    expect(turn.cost).toBe(0);
    const shifted = options.get(placementKey({ hex: hex(7, 1), elevation: 1, rotation: 0 }))!;
    expect(shifted.cost).toBe(2);
    expect(shifted.spots.map((s) => hexKey(s.hex))).toEqual(["7,1", "8,1"]);
    const r = apply(state, { type: "move", player: "p1", figureId: "p1:0#1", path: shifted.path }, ctx);
    expect(r.state.units[0]!.figures[0]!.position).toMatchObject({ hex: hex(7, 1), rotation: 0 });
  });

  it("suggests natural paths: forward, a short shuffle back, or turning round to walk further", () => {
    // Rotation 0 faces west (-q): the body trails east of the front hex.
    const { ctx, state } = bigGame({ "p1:0#1": { q: 5, r: 1, elevation: 1 } });
    const options = moveOptions(state, "p1:0#1", ctx);
    const path = (q: number, rotation: number) => options.get(placementKey({ hex: hex(q, 1), elevation: 1, rotation }))!.path;
    const turns = (steps: ReturnType<typeof path>, from = 0) =>
      steps.filter((s, i) => s.rotation !== (i === 0 ? from : steps[i - 1]!.rotation)).length;
    // Straight ahead: three steps forward, no turning.
    expect(path(2, 0).map((s) => s.hex.q)).toEqual([4, 3, 2]);
    expect(turns(path(2, 0))).toBe(0);
    // Two hexes back, still facing west: it shuffles back rather than spinning round twice.
    expect(turns(path(7, 0))).toBe(0);
    // Four hexes east, ending facing east: it turns right about on the spot first, then walks forward.
    const east = path(9, 3);
    expect(east.every((s) => s.rotation === 3)).toBe(true);
    expect(east.map((s) => s.hex.q)).toEqual([6, 7, 8, 9]);
  });

  /** A big figure facing west in a passage one hex wide: nothing beside it to swing its base over. */
  const inPassage = (columns: [string, number][], foe: number, q = 0) =>
    bigGame({ "p1:0#1": { q, r: 0, elevation: columns[q]![1] }, "p2:0#1": { q: foe, r: 0, elevation: columns[foe]![1] } }, rowMap(columns));

  it("turns right about on the spot, even with an enemy at its back and no room to swing round", () => {
    const { ctx, state: plain } = inPassage(flatRow(6), 2);
    const state: GameState = { ...plain, config: { ...plain.config, facing: true } };
    state.units[0]!.figures[0]!.facing = baseFacing("2x1", hex(0, 0), 0);
    // The enemy behind it cannot be attacked until it turns round, and turning round is all it can do.
    expect(attackProblem(state, "p1:0#1", "p2:0#1", ctx)).not.toBeNull();
    const options = [...moveOptions(state, "p1:0#1", ctx).values()];
    expect(options).toHaveLength(1);
    expect(options[0]).toMatchObject({ to: { hex: hex(1, 0), rotation: 3 }, cost: 1, hazards: 0 });
    const turned = apply(state, { type: "move", player: "p1", figureId: "p1:0#1", path: options[0]!.path }, ctx);
    expect(turned.events.map((e) => e.type)).toEqual(["figureMoved"]);
    expect(turned.state.units[0]!.figures[0]!.position).toMatchObject({ hex: hex(1, 0), rotation: 3 });
    expect(attackProblem(turned.state, "p1:0#1", "p2:0#1", ctx)).toBeNull();
  });

  it("counts turning about as a step beside an enemy, and never gets further for it", () => {
    const { ctx, state } = inPassage(flatRow(6), 2);
    const zoned = { ...state, config: { ...state.config, zoneOfControl: true } };
    const first = apply(zoned, { type: "move", player: "p1", figureId: "p1:0#1", path: [{ hex: hex(1, 0), elevation: 1, rotation: 3 }] }, ctx).state;
    // The first is its free step; turning back again draws a strike.
    expect([...moveOptions(first, "p1:0#1", ctx).values()].map((o) => o.hazards)).toEqual([1]);
    // On open ground it covers nothing that walking the same Move would not.
    const open = bigGame({ "p1:0#1": { q: 5, r: 1, elevation: 1 } });
    for (const o of moveOptions(open.state, "p1:0#1", open.ctx).values()) {
      expect(Math.min(...o.spots.map((s) => Math.min(hexDistance(s.hex, hex(5, 1)), hexDistance(s.hex, hex(6, 1)))))).toBeLessThanOrEqual(o.cost);
    }
  });

  it("turns about across a one-level step for no climbing", () => {
    const step = inPassage([["grass", 1], ["rock", 2], ...flatRow(3)], 4);
    const about = [...moveOptions(step.state, "p1:0#1", step.ctx).values()].find((o) => o.to.rotation === 3 && o.to.hex.q === 1)!;
    expect(about).toMatchObject({ to: { elevation: 2 }, cost: 1 });
  });

  it("turns every shape about on its own hexes", () => {
    const start = { hex: hex(5, 1), elevation: 1, rotation: 0 };
    for (const footprint of ["2x1", "3x1", "2x2"] as const) {
      const ctx = makeCtx(fieldMap(), CARDS.map((c) => (c.id === "big" ? { ...c, footprint } : c)));
      const base = createGame(setup(2, { mapId: "test-field", armies: { p1: ["big"], p2: ["hero"] } }), ctx).state;
      const state = turnState(base, "p1:0", { "p1:0#1": { q: 5, r: 1, elevation: 1 } });
      // The longest shapes do not fit this small map's start zone, which takes them out as the game is made.
      state.units[0]!.figures[0]!.destroyed = false;
      const covered = (at: typeof start) => placementSpots(footprint, 9, at, ctx)!.map((s) => hexKey(s.hex)).sort();
      const about = turnsInPlace(moveOptions(state, "p1:0#1", ctx).values(), footprint, start).get(3)!;
      expect(about).toMatchObject({ cost: 1, hazards: 0 });
      expect(about.spots.map((s) => hexKey(s.hex)).sort()).toEqual(covered(start));
    }
  });

  it("offers each way to turn without taking a step: about on its own hexes, else round its front", () => {
    const { ctx, state } = bigGame({ "p1:0#1": { q: 5, r: 1, elevation: 1 } });
    const turns = turnsInPlace(moveOptions(state, "p1:0#1", ctx).values(), "2x1", { hex: hex(5, 1), elevation: 1, rotation: 0 });
    expect([...turns.keys()]).toEqual([1, 2, 3, 4, 5]);
    expect(turns.get(3)!.to).toMatchObject({ hex: hex(6, 1), rotation: 3 });
    for (const [rotation, o] of turns) if (rotation !== 3) expect(o).toMatchObject({ to: { hex: hex(5, 1) }, cost: 0 });
    const tight = inPassage(flatRow(6), 2);
    expect([...turnsInPlace(moveOptions(tight.state, "p1:0#1", tight.ctx).values(), "2x1", { hex: hex(0, 0), elevation: 1, rotation: 0 }).keys()]).toEqual([3]);
  });

  it("blocks other figures from both of its hexes and cannot overlap enemies", () => {
    const { ctx, state } = bigGame({ "p1:0#1": { q: 5, r: 1, elevation: 1 }, "p2:0#1": { q: 8, r: 1, elevation: 1 } });
    const options = moveOptions(state, "p1:0#1", ctx);
    // Front at 7 would put the rear... front at 7 covers 7 and 8: the enemy is on 8.
    expect(options.has(placementKey({ hex: hex(7, 1), elevation: 1, rotation: 0 }))).toBe(false);
    // The enemy cannot step onto the big figure's rear hex either.
    const enemyTurn = turnState(state, "p2:0", {
      "p1:0#1": { q: 5, r: 1, elevation: 1 },
      "p2:0#1": { q: 8, r: 1, elevation: 1 },
    });
    expect(moveOptions(enemyTurn, "p2:0#1", ctx).has(placementKey({ hex: hex(6, 1), elevation: 1 }))).toBe(false);
  });

  it("is engaged through any of its hexes", () => {
    const { ctx, state } = bigGame({ "p1:0#1": { q: 5, r: 1, elevation: 1 }, "p2:0#1": { q: 7, r: 1, elevation: 1 } });
    const spots = placementSpots("2x1", 9, { hex: hex(5, 1), elevation: 1, rotation: 0 }, ctx)!;
    expect(engagedEnemies(state, "p1", spots, 9, ctx).map((o) => o.figure.id)).toEqual(["p2:0#1"]);
  });

  it("rolls for each lava hex it enters but never slips on ice", () => {
    const columns: [string, number][] = [...flatRow(3), ["lava", 1], ["ice", 1], ...flatRow(3)];
    const map = rowMap(columns);
    const { ctx, state } = bigGame({ "p1:0#1": { q: 1, r: 0, elevation: 1 } }, map);
    const path = [2, 3, 4, 5].map((q) => ({ hex: hex(q, 0), elevation: 1, rotation: 0 }));
    for (let seed = 1; seed < 40; seed++) {
      const r = applyCommand({ ...state, rng: seed }, { type: "move", player: "p1", figureId: "p1:0#1", path }, ctx);
      if (!r.ok) throw new Error(r.error);
      const terrain = r.events.filter((e) => e.type === "terrainRoll").map((e) => (e.type === "terrainRoll" ? e.terrain : ""));
      expect(terrain.every((t) => t === "lava")).toBe(true);
      expect(terrain.length).toBeGreaterThan(0);
    }
  });
});

describe("a flying figure on several hexes", () => {
  const dragon = testCard("dragon", {
    footprint: "2x1", size: "huge", height: 9, move: 4,
    abilities: [
      { id: "flying", name: "Flying", text: "Flies." },
      { id: "fire-breath", name: "Fire Breath", text: "Breathes fire.", params: { range: 3, dice: 3 } },
    ],
  });
  const flight = (columns: [string, number][], positions: Record<string, { q: number; r: number; elevation: number }>) => {
    const map = rowMap(columns);
    const ctx = makeCtx(map, [...CARDS, dragon]);
    const base = createGame(setup(2, { mapId: map.id, armies: { p1: ["dragon"], p2: ["hero", "hero"] } }), ctx).state;
    return { ctx, state: turnState(base, "p1:0", positions) };
  };
  const at = (q: number, elevation: number, rotation: number) => placementKey({ hex: hex(q, 0), elevation, rotation });

  it("lands on any ground both its hexes fit, whatever lies between, facing either way", () => {
    // It stands on 1 and 2, with a cliff at 3 far taller than a figure on foot could climb.
    const { ctx, state } = flight([...flatRow(3), ["rock", 14], ...flatRow(4)], { "p1:0#1": { q: 1, r: 0, elevation: 1 } });
    const options = moveOptions(state, "p1:0#1", ctx);
    const over = options.get(at(4, 1, 0))!;
    expect(over.cost).toBe(3);
    expect(over.path).toHaveLength(1);
    expect(over.spots.map((s) => hexKey(s.hex))).toEqual(["4,0", "5,0"]);
    // Facing east its rear hex would be on the cliff, too steep to straddle.
    expect(options.has(at(4, 1, 3))).toBe(false);
    expect(options.has(at(5, 1, 3))).toBe(true);
    // Five hexes away is past its Move of 4.
    expect(options.has(at(6, 1, 0))).toBe(false);
    const r = apply(state, { type: "move", player: "p1", figureId: "p1:0#1", path: options.get(at(5, 1, 3))!.path }, ctx);
    expect(r.state.units[0]!.figures[0]!.position).toMatchObject({ hex: hex(5, 0), elevation: 1, rotation: 3 });
  });

  it("cannot land with any hex on another figure", () => {
    const { ctx, state } = flight(flatRow(8), { "p1:0#1": { q: 0, r: 0, elevation: 1 }, "p2:0#1": { q: 5, r: 0, elevation: 1 } });
    const options = moveOptions(state, "p1:0#1", ctx);
    expect(options.has(at(4, 1, 0))).toBe(false);
    expect(options.has(at(4, 1, 3))).toBe(true);
  });

  it("rolls for each lava hex it lands on, but not for one it stays on while it turns", () => {
    const { ctx, state } = flight([...flatRow(3), ["lava", 1], ["lava", 1], ...flatRow(3)], { "p1:0#1": { q: 0, r: 0, elevation: 1 } });
    const options = moveOptions(state, "p1:0#1", ctx);
    expect(options.get(at(3, 1, 0))!.hazards).toBe(2);
    expect(options.get(at(3, 1, 3))!.hazards).toBe(1);
    const resting = flight([...flatRow(3), ["lava", 1], ["lava", 1], ...flatRow(3)], { "p1:0#1": { q: 3, r: 0, elevation: 1 } });
    expect(moveOptions(resting.state, "p1:0#1", resting.ctx).get(at(3, 1, 3))!.hazards).toBe(0);
  });

  it("breathes fire from its front hex, never back over its own body", () => {
    // Rotation 0 faces west: front on 4, body on 5.
    const { ctx, state } = flight(flatRow(8), {
      "p1:0#1": { q: 4, r: 0, elevation: 1 }, "p2:0#1": { q: 2, r: 0, elevation: 1 }, "p2:1#1": { q: 6, r: 0, elevation: 1 },
    });
    expect(breathLine(state, "p1:0#1", hex(3, 0), ctx)!.map(hexKey)).toEqual(["3,0", "2,0", "1,0"]);
    expect(breathLine(state, "p1:0#1", hex(5, 0), ctx)).toBeNull();
    const r = apply(state, { type: "power", player: "p1", figureId: "p1:0#1", ability: "fire-breath", at: { hex: hex(3, 0), elevation: 1 } }, ctx);
    expect(r.events.filter((e) => e.type === "attackRolled").map((e) => (e.type === "attackRolled" ? e.targetId : ""))).toEqual(["p2:0#1"]);
  });
});

describe("multi-hex line of sight", () => {
  it("sees a big figure if any of its hexes is visible", () => {
    const map = rowMap([["grass", 1], ["rock", 12], ["grass", 1]], [
      { id: "x1", shape: "single", terrain: "grass", origin: hex(0, 1), rotation: 0, layer: 0 },
      { id: "x2", shape: "single", terrain: "grass", origin: hex(0, 2), rotation: 0, layer: 0 },
    ]);
    const board = Board.fromMap(map).board;
    const viewer: Token = { hex: hex(0, 0), elevation: 1, height: 5 };
    const hidden: Token = { hex: hex(2, 0), elevation: 1, height: 5 };
    const open: Token = { hex: hex(0, 2), elevation: 1, height: 5 };
    expect(hasLineOfSight(board, viewer, [hidden])).toBe(false);
    expect(hasLineOfSight(board, viewer, [hidden, open])).toBe(true);
  });
});
