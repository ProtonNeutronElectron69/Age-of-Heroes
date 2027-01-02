import { CPU_ARMIES, CPU_STYLES, MAPS, contextFor, cpuArmyBonus } from "@aoh/content";
import { stateFromView } from "@aoh/protocol";
import {
  NEW_GAME_RULES,
  Rng,
  applyCommand,
  awayFrom,
  awayFromMiddle,
  cardOf,
  centreOf,
  createGame,
  hex,
  isSquad,
  pointsSpent,
  replayGame,
  spotDistance,
  spotsOf,
  hasLineOfSight,
  tokens,
  turnKey,
  unitsOf,
  viewFor,
  waitingOn,
  type Command,
  type CpuArmy,
  type CpuDifficulty,
  type CpuStyle,
  type GameSetup,
  type GameState,
  type MapDefinition,
  type PlacedPiece,
  type RulesContext,
} from "@aoh/rules";
import { describe, expect, it } from "vitest";
import { WEIGHTS, think } from "../src";
import { Battle } from "../src/battle";
import { farAhead } from "../src/value";

interface Seat {
  readonly army?: CpuArmy;
  readonly style?: CpuStyle;
  readonly difficulty?: CpuDifficulty;
}

function setupOf(mapId: string, seats: readonly Seat[], extra: Partial<GameSetup> = {}): GameSetup {
  return {
    ...NEW_GAME_RULES,
    seed: 5,
    mapId,
    roundLimit: 4,
    budget: 400,
    glyphs: 4,
    players: seats.map((s, i) => {
      const cpu = { difficulty: s.difficulty ?? "normal", army: s.army ?? "balanced", style: s.style ?? "balanced" };
      const armyBonus = cpuArmyBonus(cpu.difficulty);
      return { id: `p${i + 1}`, name: `P${i + 1}`, color: "#fff", cpu, ...(armyBonus ? { armyBonus } : {}) };
    }),
    ...extra,
  };
}

/** What a seat decides, from what it may see. */
const decide = (state: GameState, player: string, ctx: RulesContext, seed: number) => think(stateFromView(viewFor(state, player)), player, ctx, seed);

/** Plays CPU seats against each other until `stop` says so or the game ends, as the client does: one plan at a time. */
function play(setup: GameSetup, stop: (s: GameState) => boolean = () => false) {
  const { ctx } = contextFor(MAPS.find((m) => m.id === setup.mapId)!);
  let { state } = createGame(setup, ctx);
  const commands: Command[] = [];
  const over = () => state.phase === "gameOver";
  const rng = new Rng(setup.seed);
  const send = (command: Command) => {
    const result = applyCommand(state, command, ctx);
    if (!result.ok) return result.error;
    state = result.state;
    commands.push(command);
    return null;
  };
  for (let decisions = 0; !over() && !stop(state); decisions++) {
    if (decisions > 5000) throw new Error("The game does not end");
    const player = waitingOn(state)[0]!;
    const plan = decide(state, player, ctx, rng.int(1, 1e9));
    const turn = turnKey(state);
    // The first command of a plan is always allowed; dice may spoil the rest.
    expect(send(plan[0]!)).toBeNull();
    for (const command of plan.slice(1)) {
      if (over() || turnKey(state) !== turn || send(command) !== null) break;
    }
  }
  return { state, ctx, commands };
}

const drafted = (army: CpuArmy, seed: number) => {
  const { state, ctx } = play(setupOf("twin-fords", [{ army }, { army }], { seed, budget: 800 }), (s) => s.phase !== "draft");
  return state.players.map((p) => {
    const cards = unitsOf(state, p.id).map((u) => ctx.cards.get(u.cardId)!);
    const points = pointsSpent(state, p.id, ctx);
    const share = (is: (c: (typeof cards)[number]) => boolean) => cards.reduce((n, c) => n + (is(c) ? c.points : 0), 0) / points;
    return { points, ranged: share((c) => c.range > 1), heroes: share((c) => !isSquad(c)), ids: cards.map((c) => c.id) };
  });
};

describe("a CPU's army", () => {
  it("is of the kind it was given, and spends its points", () => {
    const mean = (army: CpuArmy, of: "ranged" | "heroes" | "points") => {
      const armies = [1, 2, 3].flatMap((seed) => drafted(army, seed));
      return armies.reduce((n, a) => n + a[of], 0) / armies.length;
    };
    expect(mean("melee", "ranged")).toBeLessThan(0.3);
    expect(mean("ranged", "ranged")).toBeGreaterThan(0.65);
    expect(mean("squads", "heroes")).toBeLessThan(0.3);
    expect(mean("heroes", "heroes")).toBeGreaterThan(0.7);
    for (const of of ["ranged", "heroes"] as const) {
      expect(mean("balanced", of)).toBeGreaterThan(0.3);
      expect(mean("balanced", of)).toBeLessThan(0.65);
    }
    for (const { id } of CPU_ARMIES) expect(mean(id, "points")).toBeGreaterThan(id === "random" ? 650 : 760);
  }, 30_000);

  it("is up to 15% bigger on Hard, and as big as anyone's on Easy", () => {
    const spent = (difficulty: CpuDifficulty) => {
      const { state, ctx } = play(setupOf("twin-fords", [{ difficulty }, {}], { budget: 800 }), (s) => s.phase !== "draft");
      return state.players.map((p) => pointsSpent(state, p.id, ctx));
    };
    const [hard, normal] = spent("hard");
    expect(hard).toBeGreaterThan(850);
    expect(hard).toBeLessThanOrEqual(920);
    expect(normal).toBeLessThanOrEqual(800);
    expect(spent("easy")[0]).toBeLessThanOrEqual(800);
  });

  it("differs from game to game", () => {
    const armies = [1, 2, 3, 4].map((seed) => drafted("balanced", seed)[0]!.ids.sort().join());
    expect(new Set(armies).size).toBe(4);
  });
});

/** Which way a CPU plays an open field, 14 hexes by 5, with columns of rock `heights` levels tall, and lava, by "x,row". */
function field(heights: Readonly<Record<string, number>>, mine: { card: string; x: number; row: number }, theirs: { card: string; at: [number, number][] }, style: CpuStyle, { friend, theirFacing = 90, lava = [], round = 1, seed = 3 }: { friend?: { card: string; x: number; row: number }; theirFacing?: number; lava?: readonly string[]; round?: number; seed?: number } = {}) {
  const at = (x: number, row: number) => hex(x - Math.floor(row / 2), row);
  const pieces: PlacedPiece[] = [];
  const zones: [ReturnType<typeof hex>[], ReturnType<typeof hex>[]] = [[], []];
  const surface = new Map<string, number>();
  for (let x = 0; x < 14; x++) {
    for (let row = 0; row < 5; row++) {
      const height = heights[`${x},${row}`] ?? 1;
      surface.set(`${x},${row}`, height);
      for (let layer = 0; layer < height; layer++) {
        pieces.push({ id: `${x}-${row}-${layer}`, shape: "single", terrain: lava.includes(`${x},${row}`) ? "lava" : height > 1 ? "rock" : "grass", origin: at(x, row), rotation: 0, layer });
      }
      if (x < 2) zones[0].push(at(x, row));
      else if (x > 11) zones[1].push(at(x, row));
    }
  }
  const map: MapDefinition = {
    formatVersion: 1,
    id: "field",
    name: "Field",
    description: "",
    pieces,
    startZones: zones.map((hexes, seat) => ({ seat, hexes })),
    layouts: {},
    scenery: [],
  };
  const { ctx } = contextFor(map);
  const setup = { ...setupOf("field", [{}, { style }], { glyphs: 0 }), armies: { p1: [theirs.card], p2: friend ? [mine.card, friend.card] : [mine.card] } };
  const state: GameState = JSON.parse(JSON.stringify(createGame(setup, ctx).state));
  const [foes, unit] = ["p1", "p2"].map((p) => state.units.find((u) => u.owner === p)!);
  const other = state.units.find((u) => friend && u.cardId === friend.card);
  const put = (f: (typeof unit & object)["figures"][number], x: number, row: number, facing: number) => {
    f.position = { hex: at(x, row), elevation: surface.get(`${x},${row}`)!, rotation: 0 };
    f.facing = facing;
  };
  foes!.figures.forEach((f, i) => put(f, ...theirs.at[i]!, theirFacing));
  put(unit!.figures[0]!, mine.x, mine.row, 270);
  if (friend) put(other!.figures[0]!, friend.x, friend.row, 270);
  state.phase = "turns";
  state.round = round;
  state.deploy = null;
  state.tokens = { p1: { "1": foes!.id }, p2: { "1": unit!.id, ...(other ? { "2": other.id } : {}) } };
  state.initiative = ["p2", "p1"];
  state.pointer = { token: "1", orderIndex: 0 };
  state.active = { player: "p2", unitId: unit!.id, token: "1", moved: [], attacked: [], attackLog: [], bonusMoves: {} };
  const plan = decide(state, "p2", ctx, seed);
  const move = plan.find((c) => c.type === "move");
  const end = move ? move.path.at(-1)! : unit!.figures[0]!.position!;
  const seen = foes!.figures.filter((f) => hasLineOfSight(ctx.board, tokens([f.position!], 5), tokens([end], ctx.cards.get(mine.card)!.height))).length;
  return { plan, end, seen };
}

describe("a CPU on the ground", () => {
  const WALL = Object.fromEntries([1, 2, 3].map((row) => [`7,${row}`, 9]));

  it("ends its move out of the gunners' sight, behind a wall, when it cannot reach them", () => {
    for (const style of ["balanced", "defensive"] as const) {
      const { end, seen } = field(WALL, { card: "brannock", x: 11, row: 0 }, { card: "teppo-gunners", at: [[2, 1], [2, 2], [2, 3]] }, style);
      expect(seen, JSON.stringify(end)).toBe(0);
      expect([1, 2, 3]).toContain(end.hex.r);
    }
  });

  it("takes a hill to shoot from", () => {
    const hill = Object.fromEntries([1, 2, 3].map((row) => [`9,${row}`, 3]));
    for (const style of ["balanced", "defensive"] as const) {
      const { plan, end } = field(hill, { card: "lady-suzume", x: 11, row: 2 }, { card: "rot-mother", at: [[3, 2]] }, style);
      expect(end.elevation).toBe(3);
      expect(plan.some((c) => c.type === "attack")).toBe(true);
    }
  });

  it("turns a big figure round to fight an enemy at its back, even with no room to swing round", () => {
    const cleft = Object.fromEntries([1, 3].flatMap((row) => [0, 1, 2, 3].map((x) => [`${x},${row}`, 12])));
    const { plan, end } = field(cleft, { card: "pyroth", x: 0, row: 2 }, { card: "dame-rowena", at: [[2, 2]] }, "balanced");
    expect(end.rotation).toBe(3);
    expect(plan.map((c) => c.type)).toEqual(["move", "attack"]);
  });
});

describe("a CPU's shooters", () => {
  const gapTo = (end: { hex: ReturnType<typeof hex> }, x: number, row: number) => spotDistance([{ hex: end.hex, elevation: 1 }], [{ hex: hex(x - Math.floor(row / 2), row), elevation: 1 }]);

  it("shoot from beyond an enemy fighter's charge", () => {
    // Brannock moves 5, so he strikes up to 6 hexes away; Lady Suzume shoots 7.
    for (const style of ["balanced", "defensive"] as const) {
      const { plan, end } = field({}, { card: "lady-suzume", x: 11, row: 2 }, { card: "brannock", at: [[3, 2]] }, style);
      expect(plan.some((c) => c.type === "attack"), style).toBe(true);
      expect(gapTo(end, 3, 2), style).toBe(7);
    }
  });

  it("stay out of a charge even when the enemy could as well strike a friend, unless a hill makes up for it", () => {
    const friend = { card: "rot-mother", x: 4, row: 1 };
    for (const card of ["vashka", "queen-ilyth"]) {
      const flat = field({}, { card, x: 10, row: 2 }, { card: "brannock", at: [[2, 2]] }, "balanced", { friend });
      expect(gapTo(flat.end, 2, 2), card).toBeGreaterThan(6);
      const hill = field({ "7,2": 3 }, { card, x: 10, row: 2 }, { card: "brannock", at: [[2, 2]] }, "balanced", { friend });
      expect(hill.end.elevation, card).toBe(3);
      expect(hill.plan.some((c) => c.type === "attack"), card).toBe(true);
    }
  });

  it("do not walk up to an enemy's back to shoot it", () => {
    for (const card of ["lady-suzume", "vashka"]) {
      for (const style of ["balanced", "aggressive"] as const) {
        const { plan, end } = field({}, { card, x: 9, row: 2 }, { card: "orrin-vael", at: [[4, 2]] }, style, { theirFacing: 270, round: 11 });
        expect(plan.some((c) => c.type === "attack"), card).toBe(true);
        expect(gapTo(end, 4, 2), `${card} ${style}`).toBeGreaterThanOrEqual(5);
      }
    }
  });

  it("do not run ahead of their own fighters", () => {
    const { end } = field({}, { card: "lady-suzume", x: 13, row: 2 }, { card: "rot-mother", at: [[0, 2]] }, "balanced", { friend: { card: "brannock", x: 12, row: 1 } });
    expect(gapTo(end, 0, 2)).toBeGreaterThanOrEqual(11);
  });
});

describe("a CPU on Easy", () => {
  it("sometimes settles for less than its best, and always plays by the rules", () => {
    const setup = setupOf("twin-fords", [{ difficulty: "easy" }, { difficulty: "easy" }]);
    let differs = 0;
    let turns = 0;
    const { ctx } = contextFor(MAPS.find((m) => m.id === setup.mapId)!);
    const { state: end, commands } = play(setup);
    expect(end.phase).toBe("gameOver");
    let state = createGame(setup, ctx).state;
    commands.forEach((c, i) => {
      if (state.phase === "turns" && c.type === "move") {
        const me = state.active!.player;
        const best = think(stateFromView(viewFor(state, me)), me, ctx, i, WEIGHTS.balanced);
        turns += 1;
        if (JSON.stringify(decide(state, me, ctx, i)) !== JSON.stringify(best)) differs += 1;
      }
      const result = applyCommand(state, c, ctx);
      if (!result.ok) throw new Error(result.error);
      state = result.state;
    });
    expect(turns).toBeGreaterThan(10);
    expect(differs).toBeGreaterThan(turns * 0.2);
  }, 60_000);

  it("plays its best in an older game, where its units are weaker instead", () => {
    const { state, ctx } = play(setupOf("twin-fords", [{ difficulty: "easy" }, { difficulty: "easy" }]), (s) => s.phase === "turns");
    const me = state.active!.player;
    const older: GameState = { ...state, players: state.players.map((p) => ({ ...p, edge: { life: -1 } })) };
    for (const seed of [1, 2, 3, 4]) expect(decide(older, me, ctx, seed)).toEqual(think(stateFromView(viewFor(older, me)), me, ctx, seed, WEIGHTS.balanced));
  }, 30_000);
});

describe("a CPU and a player far ahead", () => {
  const start = () => play(setupOf("the-mesa", [{}, {}, {}]), (s) => s.phase === "turns");
  /** The game with some of a player's units fallen to another. */
  const fallen = (state: GameState, owner: string, by: string, units: number): GameState => {
    const falls = new Set(unitsOf(state, owner).slice(0, units).map((u) => u.id));
    return { ...state, units: state.units.map((u) => (falls.has(u.id) ? { ...u, figures: u.figures.map((f) => ({ ...f, destroyed: true, position: null, killedBy: by })) } : u)) };
  };

  it("sees who is well ahead of everyone else, but not a close game, itself or a game of two", () => {
    const { state, ctx } = start();
    expect(farAhead(state, "p1", ctx)).toBeNull();
    const ahead = fallen(state, "p2", "p3", 2);
    expect(farAhead(ahead, "p1", ctx)).toBe("p3");
    expect(farAhead(ahead, "p3", ctx)).toBeNull();
    // The leader's figures are worth more to bring down, and everyone else's no less.
    for (const f of new Battle(ahead, "p1", ctx, 1).foes) expect(f.prize).toBeCloseTo(f.worth * (f.unit.owner === "p3" ? 2 : 1));
    const two: GameState = { ...ahead, players: ahead.players.map((p) => (p.id === "p2" ? { ...p, eliminated: true } : p)) };
    expect(farAhead(two, "p1", ctx)).toBeNull();
    // To the last army standing, the army left counts, not the score.
    const last: GameState = { ...fallen(fallen(state, "p1", "p2", 2), "p2", "p1", 2), config: { ...state.config, roundLimit: null } };
    expect(farAhead(last, "p1", ctx)).toBe("p3");
  });
});

describe("a CPU's turns", () => {
  it("plays whole games by the rules, with every behavior and up to four seats", () => {
    const styles = CPU_STYLES.map((s) => ({ style: s.id }));
    // The castle takes the careful armies longer to cross.
    for (const setup of [setupOf("twin-fords", styles.slice(0, 2)), setupOf("stonecrag-keep", styles.slice(2), { roundLimit: 6 }), setupOf("the-mesa", styles)]) {
      const game = play(setup);
      expect(game.state.phase).toBe("gameOver");
      expect(game.commands.some((c) => c.type === "attack")).toBe(true);
      expect(replayGame(setup, game.commands, game.ctx).state).toEqual(game.state);
    }
  }, 60_000);

  it("keeps figures on several hexes looking at the enemy, from deployment on", () => {
    const big = ["brass-hussars", "cinderjaw", "old-rootback", "marrowcoil"];
    const ways = [0, 0, 0, 0];
    for (const mapId of ["twin-fords", "the-mesa"]) {
      const setup = setupOf(mapId, [{}, {}], { armies: { p1: big, p2: big } });
      const start = play(setup, (s) => s.phase !== "deploy");
      for (const u of start.state.units) {
        for (const f of u.figures) expect(awayFromMiddle(spotsOf(u, f, start.ctx), start.ctx), `${mapId} ${f.id}`).toBeLessThanOrEqual(1);
      }
      const { commands, ctx } = play(setup);
      let state = createGame(setup, ctx).state;
      for (const c of commands) {
        const result = applyCommand(state, c, ctx);
        if (!result.ok) throw new Error(result.error);
        state = result.state;
        if (c.type !== "move") continue;
        const unit = state.units.find((u) => u.figures.some((f) => f.id === c.figureId))!;
        const figure = unit.figures.find((f) => f.id === c.figureId)!;
        if (figure.destroyed || !figure.position || cardOf(unit, ctx).footprint === "1") continue;
        const spots = spotsOf(unit, figure, ctx);
        const foes = state.units.filter((u) => u.owner !== unit.owner).flatMap((u) => u.figures.filter((f) => !f.destroyed && f.position).map((f) => spotsOf(u, f, ctx)));
        const gap = Math.min(...foes.map((f) => spotDistance(spots, f)));
        const near = foes.filter((f) => spotDistance(spots, f) === gap);
        if (near.length > 0) ways[Math.min(...near.map((f) => awayFrom(spots, centreOf(f.map((s) => s.hex)))))]! += 1;
      }
    }
    const moves = ways.reduce((n, w) => n + w, 0);
    expect(moves).toBeGreaterThan(20);
    // Turned away by cover or a better strike now and then, never as a habit.
    expect(ways[0]! + ways[1]!, ways.join()).toBeGreaterThan(moves * 0.85);
  }, 60_000);

  it.each(["proxima", "gulpmaw"])("%s pulls an enemy in, then attacks with the same figure", (hero) => {
    const armies = { p1: [hero, "harrow-riflemen"], p2: [hero, "harrow-riflemen"] };
    let pulls = 0;
    let struck = 0;
    for (const seed of [1, 2, 3, 4]) {
      const { commands } = play(setupOf("twin-fords", [{ style: "aggressive" }, { style: "aggressive" }], { armies, seed, roundLimit: 8 }));
      commands.forEach((c, i) => {
        if (c.type !== "attack" || c.ability !== "grapple-line") return;
        pulls++;
        const next = commands.slice(i + 1).find((n) => n.type !== "face");
        if (next?.type === "attack" && next.figureId === c.figureId && !next.ability) struck++;
      });
    }
    expect(pulls).toBeGreaterThan(0);
    // Unless the pull itself brought the enemy down (or out of reach), the attack follows.
    expect(struck).toBeGreaterThan(pulls / 2);
  }, 60_000);

  it("stands still to fire Twin Cannons", () => {
    const { plan } = field({}, { card: "sentinel-k7", x: 8, row: 2 }, { card: "rot-mother", at: [[4, 2]] }, "balanced");
    expect(plan.some((c) => c.type === "move")).toBe(false);
    expect(plan.some((c) => c.type === "attack")).toBe(true);
  });

  it("carries an enemy off to drop it in lava", () => {
    const lava = [0, 1, 2, 3, 4].map((row) => `10,${row}`);
    const { plan } = field({}, { card: "quillara", x: 6, row: 2 }, { card: "crimson-lotus-guard", at: [[5, 2], [1, 1], [1, 3]] }, "balanced", { lava });
    const move = plan.find((c) => c.type === "move");
    expect(move?.carry && move.carry.to.hex.q + Math.floor(move.carry.to.hex.r / 2)).toBe(10);
  });

  it("swaps a fighter to the front with Fae Step", () => {
    const { plan } = field({}, { card: "queen-ilyth", x: 11, row: 2 }, { card: "rot-mother", at: [[1, 2]] }, "balanced", { friend: { card: "dame-rowena", x: 13, row: 2 } });
    expect(plan.map((c) => (c.type === "attack" ? c.ability : c.type))).toEqual(["move", "fae-step"]);
  });

  it("carries friends with Wings of Refuge", () => {
    const armies = { p1: ["solenne", "marrowcoil", "dame-rowena"], p2: ["crimson-lotus-guard", "harrow-riflemen", "barrow-legion"] };
    const games = [1, 2, 3].map((seed) => play(setupOf("twin-fords", [{}, {}], { armies, seed, glyphs: 0, roundLimit: 9 })).commands);
    expect(games.some((commands) => commands.some((c) => c.type === "move" && c.carry))).toBe(true);
  }, 60_000);

  it("gambles on Constrict now and then, not always", () => {
    const tries = Array.from({ length: 16 }, (_, seed) => field({}, { card: "marrowcoil", x: 7, row: 2 }, { card: "nexus-breachers", at: [[6, 2], [5, 2], [6, 3]] }, "balanced", { seed: seed + 1 }).plan);
    const gambles = tries.filter((plan) => plan.some((c) => c.type === "attack" && c.ability === "constrict")).length;
    expect(gambles).toBeGreaterThan(0);
    expect(gambles).toBeLessThan(16);
  }, 30_000);

  it("uses its Move to come forward, even a defensive one", () => {
    const strides: number[] = [];
    for (const seed of [11, 12, 13, 14, 15]) {
      const setup = setupOf("twin-fords", [{ style: "defensive" }, { style: "defensive" }], { seed, roundLimit: 7, budget: 500 });
      const { commands, ctx } = play(setup);
      let state = createGame(setup, ctx).state;
      let turn: string | null = null;
      let began = state;
      const gapOf = (s: GameState, id: string) => {
        const unit = s.units.find((u) => u.figures.some((f) => f.id === id))!;
        const at = unit.figures.find((f) => f.id === id)!;
        if (at.destroyed || !at.position) return null;
        return Math.min(...s.units.filter((u) => u.owner !== unit.owner).flatMap((u) => u.figures.filter((f) => !f.destroyed && f.position).map((f) => spotDistance(spotsOf(unit, at, ctx), spotsOf(u, f, ctx)))));
      };
      for (const c of commands) {
        if (state.phase === "turns" && turnKey(state) !== turn) [turn, began] = [turnKey(state), state];
        if (c.type === "endTurn") {
          // Every figure that began the turn a move or two from striking, whether it moved or not: there a careful one would rather stop short.
          const unit = began.units.find((u) => u.id === began.active!.unitId)!;
          const card = cardOf(unit, ctx);
          for (const f of unit.figures) {
            const [from, to] = [gapOf(began, f.id), gapOf(state, f.id)];
            if (from !== null && to !== null && Number.isFinite(from) && from > card.move + card.range && from <= 2 * card.move + card.range) strides.push((from - to) / card.move);
          }
        }
        const result = applyCommand(state, c, ctx);
        if (!result.ok) throw new Error(result.error);
        state = result.state;
      }
    }
    expect(strides.length).toBeGreaterThan(50);
    expect(strides.reduce((n, v) => n + v, 0) / strides.length).toBeGreaterThan(0.5);
  }, 60_000);

  it("fights to the last army without a round limit", () => {
    const { state } = play(setupOf("twin-fords", [{ style: "defensive" }, { style: "defensive" }], { roundLimit: null, budget: 250 }));
    expect(state.phase).toBe("gameOver");
    expect(state.round).toBeLessThan(40);
  }, 60_000);

  it("fights to the last army with shooters who keep their distance, too", () => {
    const { state } = play(setupOf("twin-fords", [{ army: "ranged", style: "defensive" }, { army: "ranged", style: "defensive" }], { roundLimit: null, budget: 250 }));
    expect(state.phase).toBe("gameOver");
    expect(state.round).toBeLessThan(40);
  }, 60_000);

  it("decides from what its player may see: not the dice to come, nor a rival's tokens", () => {
    const { state, ctx } = play(setupOf("twin-fords", [{}, {}]), (s) => s.phase === "turns" && s.round === 2);
    const me = state.active!.player;
    const rival = state.players.find((p) => p.id !== me)!.id;
    const held = Object.entries(state.tokens[rival]!).filter(([t]) => !state.active || t !== state.active.token);
    // The same field with other dice ahead, and the rival's tokens the other way round.
    const swapped = Object.fromEntries(held.map(([t], i) => [t, held[held.length - 1 - i]![1]]));
    const other: GameState = { ...state, rng: state.rng + 12345, tokens: { ...state.tokens, [rival]: { ...state.tokens[rival], ...swapped } } };
    expect(decide(other, me, ctx, 9)).toEqual(decide(state, me, ctx, 9));
  }, 30_000);

  it("passes when the game is not waiting for it", () => {
    const { state, ctx } = play(setupOf("twin-fords", [{}, {}]), (s) => s.phase === "turns");
    expect(think(state, state.players.find((p) => p.id !== state.active!.player)!.id, ctx, 1)).toEqual([]);
  });
});
