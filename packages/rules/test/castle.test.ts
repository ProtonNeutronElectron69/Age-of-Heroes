import { describe, expect, it } from "vitest";
import {
  Board,
  applyCommand,
  coverFrom,
  createGame,
  gateAttackProblem,
  gateSide,
  gateTargets,
  hasLineOfSight,
  hex,
  moveOptions,
  placementKey,
  populateScenery,
  Rng,
  sceneryTable,
  scatterGlyphs,
  sightBlockers,
  terrainTable,
  type GameState,
  type MapDefinition,
  type PlacedPiece,
  type RulesContext,
  type SceneryPlacement,
} from "../src";
import { CARDS, TERRAIN, apply, setup, testCard, turnState, withOutcome } from "./fixtures";
import type { Ability, UnitCard } from "../src";

const ab = (id: string, params?: Record<string, number>): Ability => ({ id, name: id, text: `${id} ability`, ...(params ? { params } : {}) });
/** Player 1's hero with these abilities, and an ordinary hero for player 2. */
function withAbilities(abilities: Ability[], extra: Partial<UnitCard> = {}): RulesContext {
  const base = context().ctx;
  const cards = new Map(base.cards);
  cards.set("hero", testCard("hero", { abilities, ...extra }));
  return { ...base, cards };
}

const KINDS = sceneryTable([
  { id: "castle-wall", name: "Castle wall", height: 10, shape: "prism", color: "#bbb", castle: true, topTerrain: "rock" },
  {
    id: "castle-gate",
    name: "Castle gate",
    height: 10,
    shape: "prism",
    color: "#741",
    footprint: "2x1",
    castle: true,
    topTerrain: "rock",
    gate: { passage: 9, defense: 2, life: 10 },
  },
  { id: "ladder", name: "Ladder", height: 0, shape: "prism", color: "#753", ladder: { rung: 2 } },
  { id: "tree", name: "Tree", height: 9, shape: "cylinder", radius: 0.55, color: "#2a5" },
]);

/**
 * A field of grass (q -3 to 4, r -3 to 2) cut in two by a castle wall along row r = -1, with a
 * gate at (-1,-1) and (0,-1) facing north (out), and a ladder at (2,0) leaning on the wall at (2,-1).
 */
const WALL: SceneryPlacement[] = [
  ...[-3, -2, 1, 2, 3, 4].map((q) => ({ id: `w${q}`, kind: "castle-wall", hex: hex(q, -1), elevation: 1 })),
  { id: "gate", kind: "castle-gate", hex: hex(-1, -1), elevation: 1, rotation: 0 },
  { id: "lad", kind: "ladder", hex: hex(2, 0), elevation: 1, rotation: 2 },
];

function field(scenery: SceneryPlacement[]): MapDefinition {
  const pieces: PlacedPiece[] = [];
  for (let q = -3; q <= 4; q++) {
    for (let r = -3; r <= 2; r++) pieces.push({ id: `g${q}_${r}`, shape: "single", terrain: "grass", origin: hex(q, r), rotation: 0, layer: 0 });
  }
  const startZones = [
    { seat: 0, hexes: [-3, -2, -1, 0].map((q) => hex(q, 2)) },
    { seat: 1, hexes: [1, 2, 3, 4].map((q) => hex(q, -3)) },
  ];
  return { formatVersion: 1, id: "castle", name: "Castle", description: "", pieces, scenery, startZones, layouts: {} };
}

function context(scenery: SceneryPlacement[] = WALL): { ctx: RulesContext; codes: string[] } {
  const terrain = terrainTable(TERRAIN);
  const { board, issues } = Board.fromMap(field(scenery), terrain, KINDS);
  return { ctx: { cards: new Map(CARDS.map((c) => [c.id, c])), board, terrain }, codes: issues.map((i) => i.code) };
}

const { ctx } = context();
const key = (q: number, r: number, elevation: number) => placementKey({ hex: hex(q, r), elevation, rotation: 0 });
const at = (q: number, r: number, elevation = 1) => ({ hex: hex(q, r), elevation });

/** Player 1's hero takes a turn; figures not given stay off the board. */
function game(positions: Record<string, { q: number; r: number; elevation: number }>, unit = "p1:0"): GameState {
  return turnState(createGame(setup(2, { mapId: "castle" }), ctx).state, unit, positions);
}

describe("castle walls", () => {
  it("build without problems, solid to a walkable top 10 levels up", () => {
    expect(context().codes).toEqual([]);
    expect(ctx.board.surfaceAt(hex(1, -1), 1)).toBeUndefined();
    expect(ctx.board.topSurface(hex(1, -1))).toMatchObject({ elevation: 11, terrain: "rock" });
    // The castle's cells are scenery, not terrain tiles.
    expect(ctx.board.cells().every((c) => c.layer === 0)).toBe(true);
    expect(ctx.board.castleCell(hex(1, -1), 10)?.placement.id).toBe("w1");
  });

  it("cannot be climbed without a ladder", () => {
    const bare = context(WALL.filter((s) => s.kind !== "ladder")).ctx;
    const s = turnState(createGame(setup(2, { mapId: "castle" }), bare).state, "p1:0", { "p1:0#1": { q: 1, r: 0, elevation: 1 } });
    expect([...moveOptions(s, "p1:0#1", bare).values()].some((o) => o.to.elevation > 1)).toBe(false);
  });

  it("block line of sight", () => {
    const low = (q: number, r: number) => ({ hex: hex(q, r), elevation: 1, height: 5 });
    expect(hasLineOfSight(ctx.board, low(2, 1), low(2, -3))).toBe(false);
  });

  it("give a figure on the battlements no cover: only the higher-ground bonus counts", () => {
    expect(coverFrom([at(1, -3)], [at(1, -1, 11)], ctx)).toBeNull();
  });

  it("never have glyphs scattered on their battlements", () => {
    for (let seed = 1; seed <= 10; seed++) {
      const s = { ...game({}), rng: seed, config: { ...game({}).config, glyphs: 11 } };
      scatterGlyphs(s, [], ctx);
      expect(s.glyphs!.onBoard).toHaveLength(11);
      expect(s.glyphs!.onBoard.every((g) => g.elevation === 1)).toBe(true);
    }
  });

  it("are never scattered by the editor's random fill", () => {
    for (let seed = 1; seed <= 10; seed++) {
      const { map } = populateScenery(field([]), 1, new Rng(seed), terrainTable(TERRAIN), KINDS);
      expect(map.scenery.every((s) => s.kind === "tree")).toBe(true);
    }
  });
});

describe("ladders", () => {
  it("reach the top of the face they lean on, with a rung every 2 levels", () => {
    const ladder = ctx.board.ladderIn(hex(2, 0))!;
    expect(ladder).toMatchObject({ foot: 1, top: 11, face: hex(2, -1), rungs: [3, 5, 7, 9] });
    // A ladder fills no space: its foot is still ground.
    expect(ctx.board.sceneryAt(hex(2, 0), 1)).toBeUndefined();
  });

  it("need a face at least 2 levels high", () => {
    expect(context([{ id: "l", kind: "ladder", hex: hex(2, 1), elevation: 1, rotation: 2 }]).codes).toEqual(["ladderNoFace"]);
  });

  it("halve the cost of climbing, and a figure may stop on a rung", () => {
    const options = moveOptions(game({ "p1:0#1": { q: 2, r: 0, elevation: 1 } }), "p1:0#1", ctx);
    expect(options.get(key(2, 0, 3))?.cost).toBe(1);
    expect(options.get(key(2, 0, 9))?.cost).toBe(4);
    // The top costs 1 + 5 (half of 10 levels): more than its Move of 5.
    expect(options.has(key(2, -1, 11))).toBe(false);
    const next = moveOptions(game({ "p1:0#1": { q: 2, r: 0, elevation: 9 } }), "p1:0#1", ctx);
    expect(next.get(key(2, -1, 11))?.cost).toBe(2);
  });

  it("lead only up, down and onto the top from a rung", () => {
    const options = moveOptions(game({ "p1:0#1": { q: 2, r: 0, elevation: 9 } }), "p1:0#1", ctx);
    // Down the rungs is free, then a step from the foot.
    expect(options.get(key(3, 0, 1))?.cost).toBe(1);
    expect(options.get(key(2, 0, 1))?.cost).toBe(0);
  });

  it("let a figure climb down without falling", () => {
    const start = game({ "p1:0#1": { q: 2, r: -1, elevation: 11 } });
    const path = [9, 7, 5, 3, 1].map((elevation) => ({ hex: hex(2, 0), elevation }));
    const { state, events } = apply(start, { type: "move", player: "p1", figureId: "p1:0#1", path }, ctx);
    expect(state.units[0]!.figures[0]!.position).toMatchObject({ hex: hex(2, 0), elevation: 1 });
    expect(events.some((e) => e.type === "attackRolled")).toBe(false);
  });

  it("leave a figure on a rung unable to attack or use its abilities", () => {
    const shooter = withAbilities([ab("mortar-barrage", { range: 8, minRange: 1, dice: 3, splashDice: 1, ignoresSight: 1, hexTarget: 1 })], { range: 6 });
    const s = turnState(createGame(setup(2, { mapId: "castle" }), shooter).state, "p1:0", {
      "p1:0#1": { q: 2, r: 0, elevation: 9 },
      "p2:0#1": { q: 3, r: 0, elevation: 1 },
    });
    const shoot = applyCommand(s, { type: "attack", player: "p1", figureId: "p1:0#1", targetId: "p2:0#1" }, shooter);
    expect(!shoot.ok && shoot.error).toMatch(/on a ladder/);
    const blast = applyCommand(s, { type: "blast", player: "p1", figureId: "p1:0#1", ability: "mortar-barrage", at: at(1, 1) }, shooter);
    expect(!blast.ok && blast.error).toMatch(/on a ladder/);
    expect(gateAttackProblem(s, "p1:0#1", "gate", shooter)).toMatch(/on a ladder/);
  });

  it("let nobody on a rung strike at a figure walking away", () => {
    // Player 2's hero on the bottom rung, beside player 1's hero, who walks off.
    const s = turnState(createGame(setup(2, { mapId: "castle" }), ctx).state, "p1:0", {
      "p1:0#1": { q: 3, r: 0, elevation: 1 },
      "p2:0#1": { q: 2, r: 0, elevation: 3 },
    });
    const option = moveOptions(s, "p1:0#1", ctx).get(key(4, 1, 1));
    expect(option?.hazards).toBe(0);
  });

  it("are not for figures bigger than one hex", () => {
    const big = context().ctx;
    const s = turnState(createGame(setup(2, { mapId: "castle", armies: { p1: ["big"], p2: ["hero"] } }), big).state, "p1:0", {
      "p1:0#1": { q: 2, r: 1, elevation: 1 },
    });
    expect([...moveOptions(s, "p1:0#1", big).values()].some((o) => o.to.elevation > 1)).toBe(false);
  });
});

describe("castle gates", () => {
  const gate = ctx.board.sceneryAt(hex(-1, -1), 1)!;

  it("face out across the side given by their rotation", () => {
    expect(gateSide(gate, hex(0, -2))).toBe("out");
    expect(gateSide(gate, hex(-1, 0))).toBe("in");
    expect(gateSide(gate, hex(-2, -1))).toBeNull();
  });

  it("let figures out from inside, but never stop in the gateway", () => {
    const options = moveOptions(game({ "p1:0#1": { q: 0, r: 0, elevation: 1 } }), "p1:0#1", ctx);
    expect(options.get(key(0, -2, 1))?.cost).toBe(2);
    expect(options.has(key(0, -1, 1))).toBe(false);
  });

  it("keep figures outside out", () => {
    const options = moveOptions(game({ "p1:0#1": { q: 0, r: -2, elevation: 1 } }), "p1:0#1", ctx);
    expect([...options.values()].some((o) => o.to.hex.r >= -1)).toBe(false);
    const r = applyCommand(
      game({ "p1:0#1": { q: 0, r: -2, elevation: 1 } }),
      { type: "move", player: "p1", figureId: "p1:0#1", path: [at(0, -1), at(0, 0)] },
      ctx,
    );
    expect(r.ok).toBe(false);
  });

  it("let a figure bigger than one hex out too, if it fits the passage, but never in", () => {
    const big = context().ctx;
    const out = turnState(createGame(setup(2, { mapId: "castle", armies: { p1: ["big"], p2: ["hero"] } }), big).state, "p1:0", {
      "p1:0#1": { q: 0, r: 0, elevation: 1 },
    });
    out.units[0]!.figures[0]!.position = { hex: hex(0, 0), elevation: 1, rotation: 5 };
    const options = moveOptions(out, "p1:0#1", big);
    // Three shifts north: into the door, half out, and wholly out.
    expect(options.get(placementKey({ hex: hex(0, -3), elevation: 1, rotation: 5 }))?.cost).toBe(3);
    // It never stops in the door.
    expect([...options.values()].some((o) => o.spots.some((p) => p.hex.r === -1))).toBe(false);
    const inward = turnState(createGame(setup(2, { mapId: "castle", armies: { p1: ["big"], p2: ["hero"] } }), big).state, "p1:0", {
      "p1:0#1": { q: 0, r: -3, elevation: 1 },
    });
    inward.units[0]!.figures[0]!.position = { hex: hex(0, -3), elevation: 1, rotation: 5 };
    expect([...moveOptions(inward, "p1:0#1", big).values()].some((o) => o.spots.some((p) => p.hex.r >= -1))).toBe(false);
  });

  it("are too low for very tall figures to pass", () => {
    const tall = context().ctx;
    const cards = new Map(tall.cards);
    cards.set("hero", { ...cards.get("hero")!, height: 10 });
    const c = { ...tall, cards };
    const options = moveOptions(turnState(createGame(setup(2, { mapId: "castle" }), c).state, "p1:0", { "p1:0#1": { q: 0, r: 0, elevation: 1 } }), "p1:0#1", c);
    expect(options.has(key(0, -2, 1))).toBe(false);
  });

  it("block line of sight while closed", () => {
    const opts = sightBlockers(game({}), ctx, []);
    const low = (q: number, r: number) => ({ hex: hex(q, r), elevation: 1, height: 5 });
    expect(hasLineOfSight(ctx.board, low(0, -3), low(0, 1), opts)).toBe(false);
    const broken = { ...game({}), gates: { gate: 10 } };
    expect(hasLineOfSight(ctx.board, low(0, -3), low(0, 1), sightBlockers(broken, ctx, []))).toBe(true);
  });

  it("can be attacked by any player's figures, and take wounds", () => {
    // Player 1's hero, outside the gate and next to it.
    const s = game({ "p1:0#1": { q: 0, r: -2, elevation: 1 } });
    expect(gateTargets(s, "p1:0#1", ctx)).toEqual(["gate"]);
    const { state, events } = withOutcome(s, { type: "attackGate", player: "p1", figureId: "p1:0#1", gateId: "gate" }, ctx, (ev) =>
      ev.some((e) => e.type === "gateWounded"),
    );
    const rolled = events.find((e) => e.type === "attackRolled");
    expect(rolled).toMatchObject({ targetId: "gate", gate: true });
    expect(rolled && rolled.type === "attackRolled" && rolled.defense.length).toBe(2);
    expect(state.gates?.gate).toBeGreaterThan(0);
    expect(gateAttackProblem(state, "p1:0#1", "gate", ctx)).toBe("That figure has already attacked this turn");
    // From inside too.
    expect(gateTargets(game({ "p1:0#1": { q: 0, r: 0, elevation: 1 } }), "p1:0#1", ctx)).toEqual(["gate"]);
  });

  it("need range and sight to attack", () => {
    expect(gateAttackProblem(game({ "p1:0#1": { q: 0, r: -3, elevation: 1 } }), "p1:0#1", "gate", ctx)).toMatch(/Out of range/);
    // The squad shoots from range 6, from inside or outside.
    const inside = game({ "p1:1#1": { q: 0, r: 2, elevation: 1 } }, "p1:1");
    expect(gateAttackProblem(inside, "p1:1#1", "gate", ctx)).toBeNull();
    const outside = game({ "p1:1#1": { q: -1, r: -3, elevation: 1 } }, "p1:1");
    expect(gateAttackProblem(outside, "p1:1#1", "gate", ctx)).toBeNull();
    // Along the wall, the wall hides the gate.
    const along = game({ "p1:1#1": { q: 4, r: -2, elevation: 1 } }, "p1:1");
    expect(gateAttackProblem(along, "p1:1#1", "gate", ctx)).toBe("No line of sight");
  });

  it("are hurt by area attacks that catch their door", () => {
    // A blast aimed at an empty hex beside the door.
    const bomber = withAbilities([ab("mortar-barrage", { range: 8, minRange: 1, dice: 3, splashDice: 2, ignoresSight: 1, hexTarget: 1 })], { range: 8 });
    const g = turnState(createGame(setup(2, { mapId: "castle" }), bomber).state, "p1:0", { "p1:0#1": { q: 0, r: 2, elevation: 1 } });
    const blast = withOutcome(g, { type: "blast", player: "p1", figureId: "p1:0#1", ability: "mortar-barrage", at: at(0, 0) }, bomber, (ev) =>
      ev.some((e) => e.type === "gateWounded"),
    );
    expect(blast.events.find((e) => e.type === "attackRolled")).toMatchObject({ targetId: "gate", gate: true, ability: "mortar-barrage" });
    expect(blast.state.gates?.gate).toBeGreaterThan(0);
    // Fire Breath: the door stops the flames, and burns.
    const wyrm = withAbilities([ab("fire-breath", { range: 4, dice: 3 })]);
    const w = turnState(createGame(setup(2, { mapId: "castle" }), wyrm).state, "p1:0", { "p1:0#1": { q: 0, r: 1, elevation: 1 } });
    const breath = apply(w, { type: "power", player: "p1", figureId: "p1:0#1", ability: "fire-breath", at: at(0, 0) }, wyrm);
    expect(breath.events.filter((e) => e.type === "attackRolled" && e.gate)).toHaveLength(1);
    // Quake Stomp: a gate next to the stomper rolls like a figure would.
    const walker = withAbilities([ab("quake-stomp", { defenseDice: 1, wounds: 1 })]);
    const k = turnState(createGame(setup(2, { mapId: "castle" }), walker).state, "p1:0", { "p1:0#1": { q: 0, r: 0, elevation: 1 } });
    const stomp = withOutcome(k, { type: "power", player: "p1", figureId: "p1:0#1", ability: "quake-stomp" }, walker, (ev) =>
      ev.some((e) => e.type === "gateWounded"),
    );
    expect(stomp.state.gates?.gate).toBe(1);
  });

  it("break at 10 wounds, leaving an open gateway both ways", () => {
    const s = game({ "p1:0#1": { q: 0, r: -2, elevation: 1 } });
    const { state, events } = withOutcome(
      { ...s, gates: { gate: 9 } },
      { type: "attackGate", player: "p1", figureId: "p1:0#1", gateId: "gate" },
      ctx,
      (ev) => ev.some((e) => e.type === "gateBroken"),
    );
    expect(events.find((e) => e.type === "gateBroken")).toEqual({ type: "gateBroken", gateId: "gate", attackerId: "p1:0#1" });
    expect(state.gates?.gate).toBe(10);
    expect(gateAttackProblem(state, "p1:0#1", "gate", ctx)).toBe("That gate is already broken");
    const open = { ...game({ "p1:0#1": { q: 0, r: -2, elevation: 1 } }), gates: { gate: 10 } };
    const options = moveOptions(open, "p1:0#1", ctx);
    expect(options.get(key(0, 0, 1))?.cost).toBe(2);
    expect(options.get(key(0, -1, 1))?.cost).toBe(1);
    apply(open, { type: "move", player: "p1", figureId: "p1:0#1", path: [at(0, -1)] }, ctx);
  });
});
