import { describe, expect, it } from "vitest";
import {
  NEW_GAME_RULES,
  applyCommand,
  createGame,
  hex,
  moveOptions,
  replayGame,
  viewFor,
  type Command,
  type GameSetup,
  type GameState,
  type RulesContext,
  type Step,
} from "../src";
import { apply, ctx, makeCtx, nextDeploy, rowMap, setup, turnState } from "./fixtures";

const at = (q: number, elevation = 1) => ({ q, r: 0, elevation });
const step = (q: number, elevation = 1): Step => ({ hex: hex(q, 0), elevation });
const flat = (n: number, terrain = "grass"): [string, number][] => Array.from({ length: n }, () => [terrain, 1]);

/** p1's squad (p1:1) takes its turn on a row map, its three figures at `starts`. */
function squadTurn(
  columns: [string, number][],
  starts: Record<string, { q: number; r: number; elevation: number }>,
  rules: Partial<GameSetup> = { undos: 3 },
): { ctx: RulesContext; state: GameState } {
  const c = makeCtx(rowMap(columns));
  const base = createGame(setup(2, { mapId: "test-row", ...rules }), c).state;
  return { ctx: c, state: turnState(base, "p1:1", starts) };
}

const move = (figureId: string, path: Step[]): Command => ({ type: "move", player: "p1", figureId, path });
/** The steps along the row from one hex to another, not counting the first. */
const walk = (from: number, to: number): Step[] => Array.from({ length: Math.abs(to - from) }, (_, i) => step(from + Math.sign(to - from) * (i + 1)));
const undo: Command = { type: "undoMove", player: "p1" };

describe("undos", () => {
  it("new games give every player three", () => {
    expect(NEW_GAME_RULES.undos).toBe(3);
    const { state } = createGame(setup(3, NEW_GAME_RULES), ctx);
    expect(state.config.undos).toBe(3);
    expect(state.undosLeft).toEqual({ p1: 3, p2: 3, p3: 3 });
  });

  it("older games have none", () => {
    const { state } = createGame(setup(2), ctx);
    expect(state.config.undos).toBeUndefined();
    expect(state.undosLeft).toBeUndefined();
    const { ctx: c, state: s } = squadTurn(flat(10), { "p1:1#1": at(0) }, {});
    const moved = apply(s, move("p1:1#1", [step(1)]), c).state;
    expect(moved.active!.undoable).toBeUndefined();
    expect(applyCommand(moved, undo, c)).toMatchObject({ ok: false, error: "This game has no undos" });
  });

  it("takes back a move: the figure stands where it was and may move again", () => {
    const { ctx: c, state } = squadTurn(flat(10), { "p1:1#1": at(0), "p1:1#2": at(9) });
    const moved = apply(state, move("p1:1#1", [step(1), step(2), step(3)]), c).state;
    expect(moved.active!.undoable).toBe(1);
    const r = apply(moved, undo, c);
    const figure = r.state.units.find((u) => u.id === "p1:1")!.figures[0]!;
    expect(figure.position!.hex).toEqual(hex(0, 0));
    expect(r.state.active!.moved).toEqual([]);
    expect(r.state.active!.undoable).toBeUndefined();
    expect(r.state.undosLeft).toEqual({ p1: 2, p2: 3 });
    expect(r.events).toEqual([{ type: "moveUndone", player: "p1", figureId: "p1:1#1", undosLeft: 2 }]);
    // The whole move is there to make again.
    expect(apply(r.state, move("p1:1#1", [step(1), step(2), step(3), step(4), step(5)]), c).state.active!.moved).toEqual(["p1:1#1"]);
  });

  it("takes back moves newest first, one undo each, until the player has none left", () => {
    const { ctx: c, state } = squadTurn(flat(12), { "p1:1#1": at(0), "p1:1#2": at(1), "p1:1#3": at(2) });
    let s = apply(state, move("p1:1#3", walk(2, 7)), c).state;
    s = apply(s, move("p1:1#2", walk(1, 6)), c).state;
    s = apply(s, move("p1:1#1", walk(0, 5)), c).state;
    expect(s.active!.undoable).toBe(3);
    const where = (st: GameState) => st.units.find((u) => u.id === "p1:1")!.figures.map((f) => f.position!.hex.q);
    s = apply(s, undo, c).state;
    expect(where(s)).toEqual([0, 6, 7]);
    s = apply(s, undo, c).state;
    expect(where(s)).toEqual([0, 1, 7]);
    s = apply(s, undo, c).state;
    expect(where(s)).toEqual([0, 1, 2]);
    expect(s.undosLeft!.p1).toBe(0);
    s = apply(s, move("p1:1#3", walk(2, 5)), c).state;
    expect(applyCommand(s, undo, c)).toMatchObject({ ok: false, error: "You have no undos left this game" });
  });

  it("takes back a turn made after the move with it", () => {
    const { ctx: c, state } = squadTurn(flat(10), { "p1:1#1": at(0) }, { undos: 3, facing: true });
    const before = state.units.find((u) => u.id === "p1:1")!.figures[0]!.facing;
    let s = apply(state, move("p1:1#1", [step(1)]), c).state;
    s = apply(s, { type: "face", player: "p1", figureId: "p1:1#1", facing: 180 }, c).state;
    expect(s.active!.undoable).toBe(1);
    s = apply(s, undo, c).state;
    expect(s.units.find((u) => u.id === "p1:1")!.figures[0]!.facing).toBe(before);
  });

  it("cannot take back a move once the unit has attacked", () => {
    const { ctx: c, state } = squadTurn(flat(10), { "p1:1#1": at(0), "p1:1#2": at(5), "p2:0#1": at(7) });
    let s = apply(state, move("p1:1#1", [step(1)]), c).state;
    expect(s.active!.undoable).toBe(1);
    s = apply(s, { type: "attack", player: "p1", figureId: "p1:1#2", targetId: "p2:0#1" }, c).state;
    expect(s.active!.undoable).toBeUndefined();
    expect(applyCommand(s, undo, c)).toMatchObject({ ok: false });
  });

  it("cannot take back a move that rolled dice, nor any move before it", () => {
    // Lava rolls a d20 for every figure that enters it.
    const columns: [string, number][] = [...flat(4), ["lava", 1], ...flat(5)];
    const { ctx: c, state } = squadTurn(columns, { "p1:1#1": at(0), "p1:1#2": at(9) });
    let s = apply(state, move("p1:1#2", [step(8)]), c).state;
    expect(s.active!.undoable).toBe(1);
    s = apply(s, move("p1:1#1", [step(1), step(2), step(3), step(4)]), c).state;
    expect(s.active!.undoable).toBeUndefined();
    expect(applyCommand(s, undo, c)).toMatchObject({ ok: false });
  });

  it("only the player whose turn it is may undo", () => {
    const { ctx: c, state } = squadTurn(flat(10), { "p1:1#1": at(0) });
    const s = apply(state, move("p1:1#1", [step(1)]), c).state;
    expect(applyCommand(s, { type: "undoMove", player: "p2" }, c)).toMatchObject({ ok: false, error: "It is not your turn" });
  });

  it("ends with the turn", () => {
    const { ctx: c, state } = squadTurn(flat(10), { "p1:1#1": at(0), "p2:0#1": at(9) });
    const s = apply(state, move("p1:1#1", [step(1)]), c).state;
    const ended = apply(s, { type: "endTurn", player: "p1" }, c).state;
    expect(ended.active?.undo).toBeUndefined();
  });

  it("keeps the game as it was out of every player's view, showing only how many moves can be taken back", () => {
    const { ctx: c, state } = squadTurn(flat(10), { "p1:1#1": at(0) });
    const s = apply(state, move("p1:1#1", [step(1)]), c).state;
    expect(s.active!.undo).toHaveLength(1);
    for (const viewer of ["p1", "p2", null]) {
      const view = viewFor(s, viewer);
      expect(view.active!.undo).toBeUndefined();
      expect(view.active!.undoable).toBe(1);
      expect(view.undosLeft).toEqual({ p1: 3, p2: 3 });
    }
  });

  it("replays exactly", () => {
    const game: GameSetup = setup(2, { undos: 3 });
    let { state } = createGame(game, ctx);
    const commands: Command[] = [];
    const run = (cmd: Command) => {
      state = apply(state, cmd).state;
      commands.push(cmd);
    };
    while (state.phase === "deploy") run(nextDeploy(state));
    for (const p of state.players) {
      const units = state.units.filter((u) => u.owner === p.id).map((u) => u.id);
      run({ type: "placeTokens", player: p.id, tokens: { "1": units[0]!, "2": units[0]!, "3": units[0]!, X: units[1]! } });
    }
    const active = state.active!;
    const figure = state.units.find((u) => u.id === active.unitId)!.figures[0]!;
    // Make the shortest move there is, then take it back.
    const option = [...moveOptions(state, figure.id, ctx).values()].sort((a, b) => a.cost - b.cost)[0]!;
    run({ type: "move", player: active.player, figureId: figure.id, path: option.path });
    run({ type: "undoMove", player: active.player });
    const replayed = replayGame(game, commands, ctx).state;
    expect(replayed).toEqual(state);
    expect(replayed.undosLeft![active.player]).toBe(2);
  });
});

describe("turn timer", () => {
  it("is kept in the game's config", () => {
    expect(createGame(setup(2, { turnTimer: 10 }), ctx).state.config.turnTimer).toBe(10);
    expect(createGame(setup(2), ctx).state.config.turnTimer).toBeUndefined();
    expect(() => createGame(setup(2, { turnTimer: 0.5 }), ctx)).toThrow();
  });

  it("ends a turn whose time ran out, saying so", () => {
    const { ctx: c, state } = squadTurn(flat(10), { "p1:1#1": at(0), "p2:0#1": at(9) }, { turnTimer: 5 });
    const r = apply(state, { type: "endTurn", player: "p1", timedOut: true }, c);
    expect(r.events[0]).toEqual({ type: "turnTimedOut", player: "p1", unitId: "p1:1" });
    expect(r.events.some((e) => e.type === "turnEnded")).toBe(true);
  });

  it("refuses a timed-out turn in a game without a timer", () => {
    const { ctx: c, state } = squadTurn(flat(10), { "p1:1#1": at(0) }, {});
    expect(applyCommand(state, { type: "endTurn", player: "p1", timedOut: true }, c)).toMatchObject({ ok: false, error: "This game has no turn timer" });
  });
});
