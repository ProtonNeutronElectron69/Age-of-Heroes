import { describe, expect, it } from "vitest";
import {
  NEW_GAME_RULES,
  battleTally,
  createGame,
  destroyFigure,
  figureHealed,
  reviveFigure,
  scoreOf,
  woundFigure,
  type Ability,
  type GameEvent,
  type GameSetup,
  type GameState,
  type PlayerId,
  type RulesContext,
  type UnitCard,
} from "../src";
import { CARDS, apply, deployAll, makeCtx, rowMap, setup, testCard, turnState, withOutcome } from "./fixtures";

const ab = (id: string, params?: Record<string, number>): Ability => ({ id, name: id, text: `${id} ability`, ...(params ? { params } : {}) });
const BATTLE_CARDS: UnitCard[] = [...CARDS, testCard("monk", { abilities: [ab("lantern-gaze", { range: 4, needed: 16 })] })];

const flat = (n: number): [string, number][] => Array.from({ length: n }, () => ["grass", 1]);
const at = (q: number, elevation = 1) => ({ q, r: 0, elevation });
const step = (q: number, elevation = 1) => ({ hex: { q, r: 0 }, elevation });

/** A battle-scored game on a row of grass, at a turn of `active`. Cards: hero 100 points, Life 4; squad 60 points, 3 figures of Life 1. */
function game(
  armies: Record<PlayerId, string[]>,
  positions: Record<string, { q: number; r: number; elevation: number }>,
  active = "p1:0",
  extra: Partial<GameSetup> = {},
): { ctx: RulesContext; state: GameState } {
  const ctx = makeCtx(rowMap(flat(8)), BATTLE_CARDS);
  const players = Object.keys(armies).length;
  const base = createGame(setup(players, { mapId: "test-row", armies, scoring: "battle", ...extra }), ctx).state;
  return { ctx, state: turnState(base, active, positions) };
}

const scores = (state: GameState, ctx: RulesContext) => Object.fromEntries(state.players.map((p) => [p.id, scoreOf(state, p.id, ctx)]));
const unitOf = (state: GameState, id: string) => state.units.find((u) => u.id === id)!;
const heroOf = (state: GameState, unitId: string) => unitOf(state, unitId).figures[0]!;
const wound = (state: GameState, unitId: string, n: number, by: PlayerId | null) =>
  woundFigure(state, unitOf(state, unitId), heroOf(state, unitId), n, 4, "attack", by, []);

describe("battle scoring", () => {
  it("is a new-game rule; older games keep scoring what is left on the board", () => {
    expect(NEW_GAME_RULES.scoring).toBe("battle");
    const { ctx, state } = game({ p1: ["hero"], p2: ["squad"] }, { "p1:0#1": at(0), "p2:0#1": at(1) }, "p1:0", { scoring: undefined });
    expect(scores(state, ctx)).toEqual({ p1: 100, p2: 60 });
  });

  it("starts every player at 0", () => {
    const { ctx, state } = game({ p1: ["hero"], p2: ["squad"] }, { "p1:0#1": at(0), "p2:0#1": at(1) });
    expect(scores(state, ctx)).toEqual({ p1: 0, p2: 0 });
  });

  it("wins a figure's share of its card for a kill, and costs its owner 0.8 of it", () => {
    const { ctx, state } = game({ p1: ["hero"], p2: ["squad"] }, { "p1:0#1": at(0), "p2:0#1": at(1) });
    const r = withOutcome(state, { type: "attack", player: "p1", figureId: "p1:0#1", targetId: "p2:0#1" }, ctx, (ev) =>
      ev.some((e) => e.type === "figureDestroyed"),
    );
    // A squad of 3 for 60 points: each figure is worth 20.
    expect(scores(r.state, ctx)).toEqual({ p1: 20, p2: -16 });
    expect(battleTally(r.state, ctx)).toEqual({ p1: { won: 20, lost: 0 }, p2: { won: 0, lost: 16 } });
  });

  it("shares a kill by the wounds each player dealt, counting only wounds up to its Life", () => {
    const { ctx, state } = game({ p1: ["squad"], p2: ["hero"], p3: ["squad"] }, {});
    wound(state, "p2:0", 1, "p1");
    // Five wounds on a hero with 3 Life left: only 3 count.
    wound(state, "p2:0", 5, "p3");
    expect(heroOf(state, "p2:0").destroyed).toBe(true);
    expect(scores(state, ctx)).toEqual({ p1: 25, p2: -80, p3: 75 });
  });

  it("wins nothing for wounds from no one or from the figure's own side", () => {
    const { ctx, state } = game({ p1: ["squad"], p2: ["hero"] }, {});
    wound(state, "p2:0", 2, null);
    wound(state, "p2:0", 1, "p1");
    wound(state, "p2:0", 1, "p2");
    expect(scores(state, ctx)).toEqual({ p1: 25, p2: -80 });
  });

  it("gives the Life a figure had left to whoever destroyed it outright", () => {
    const { ctx, state } = game({ p1: ["squad"], p2: ["hero"], p3: ["squad"] }, {});
    wound(state, "p2:0", 1, "p3");
    destroyFigure(state, unitOf(state, "p2:0"), heroOf(state, "p2:0"), "ability", "p1", []);
    expect(scores(state, ctx)).toEqual({ p1: 75, p2: -80, p3: 25 });
    // Lava with no one to blame: the wounds dealt still win their share, the rest wins nothing.
    const lava = game({ p1: ["squad"], p2: ["hero"] }, {});
    wound(lava.state, "p2:0", 1, "p1");
    destroyFigure(lava.state, unitOf(lava.state, "p2:0"), heroOf(lava.state, "p2:0"), "lava", null, []);
    expect(scores(lava.state, lava.ctx)).toEqual({ p1: 25, p2: -80 });
  });

  it("undoes the points a fall won and lost when the figure comes back", () => {
    const { ctx, state } = game({ p1: ["squad"], p2: ["hero"] }, {});
    wound(state, "p2:0", 4, "p1");
    expect(scores(state, ctx)).toEqual({ p1: 100, p2: -80 });
    const hero = heroOf(state, "p2:0");
    reviveFigure(hero);
    expect(hero).toMatchObject({ destroyed: false, wounds: 0 });
    expect(scores(state, ctx)).toEqual({ p1: 0, p2: 0 });
    // Falling again counts only the new wounds.
    wound(state, "p2:0", 4, null);
    expect(scores(state, ctx)).toEqual({ p1: 0, p2: -80 });
  });

  it("forgets earlier wounds once a figure is healed of all of them", () => {
    const { ctx, state } = game({ p1: ["squad"], p2: ["hero"], p3: ["squad"] }, {});
    wound(state, "p2:0", 2, "p1");
    const hero = heroOf(state, "p2:0");
    hero.wounds = 1;
    figureHealed(hero);
    expect(hero.hurtBy).toHaveLength(1);
    hero.wounds = 0;
    figureHealed(hero);
    expect(hero.hurtBy).toBeUndefined();
    wound(state, "p2:0", 4, "p3");
    expect(scores(state, ctx)).toEqual({ p1: 0, p2: -80, p3: 100 });
  });

  it("credits a passing strike to the striker's player", () => {
    const { ctx, state } = game({ p1: ["hero"], p2: ["squad"] }, { "p1:0#1": at(1), "p2:0#1": at(2) }, "p2:0");
    const r = withOutcome(state, { type: "move", player: "p2", figureId: "p2:0#1", path: [step(3), step(4)] }, ctx, (ev) =>
      ev.some((e) => e.type === "figureDestroyed"),
    );
    expect(scores(r.state, ctx)).toEqual({ p1: 20, p2: -16 });
  });

  it("counts a figure taken by mind control as taken from its first owner", () => {
    const { ctx, state } = game({ p1: ["monk"], p2: ["squad"] }, { "p1:0#1": at(0), "p2:0#1": at(3) });
    const cmd = { type: "attack" as const, player: "p1", figureId: "p1:0#1", targetId: "p2:0#1", ability: "lantern-gaze" };
    const won = withOutcome(state, cmd, ctx, (ev) => ev.some((e) => e.type === "figureControlled")).state;
    expect(scores(won, ctx)).toEqual({ p1: 20, p2: -16 });
    // If p2 then destroys it, p2 wins it back and p1 loses it as its holder.
    const taken = won.units.find((u) => u.figures.some((f) => f.id === "p2:0#1"))!;
    destroyFigure(won, taken, taken.figures[0]!, "attack", "p2", []);
    expect(scores(won, ctx)).toEqual({ p1: 4, p2: 4 });
  });

  it("costs nothing for a unit that never had room to deploy", () => {
    const { ctx, state } = game({ p1: ["hero"], p2: ["squad", "hero"] }, {});
    for (const f of unitOf(state, "p2:1").figures) f.destroyed = true;
    expect(scores(state, ctx)).toEqual({ p1: 0, p2: 0 });
  });
});

describe("winning on points", () => {
  it("lets the best score win when the last army stands, even a player knocked out", () => {
    const { ctx, state } = game({ p1: ["hero"], p2: ["hero", "hero"] }, { "p1:0#1": at(1), "p2:0#1": at(0) }, "p2:0");
    // p1 has already destroyed p2's second hero; terrain has worn p1's hero down to 1 Life.
    const second = heroOf(state, "p2:1");
    woundFigure(state, unitOf(state, "p2:1"), second, 4, 4, "attack", "p1", []);
    wound(state, "p1:0", 3, null);
    const r = withOutcome(state, { type: "attack", player: "p2", figureId: "p2:0#1", targetId: "p1:0#1" }, ctx, (ev) =>
      ev.some((e) => e.type === "gameOver"),
    );
    // p1: 100 won, 80 lost. p2: 25 won (one wound of four), 80 lost.
    expect(r.state.result).toEqual({ winners: ["p1"], reason: "elimination", scores: { p1: 20, p2: -55 } });
  });

  it("never lets a player who conceded win", () => {
    const { ctx, state } = game({ p1: ["hero"], p2: ["squad"], p3: ["squad"] }, { "p1:0#1": at(0), "p2:0#1": at(1) }, "p1:0");
    const kill = withOutcome(state, { type: "attack", player: "p1", figureId: "p1:0#1", targetId: "p2:0#1" }, ctx, (ev) =>
      ev.some((e) => e.type === "figureDestroyed"),
    ).state;
    let s = apply(kill, { type: "concede", player: "p1" }, ctx).state;
    s = apply(s, { type: "concede", player: "p2" }, ctx).state;
    expect(s.result).toMatchObject({ winners: ["p3"], reason: "elimination" });
    expect(s.result!.scores).toEqual({ p1: 20, p2: -16, p3: 0 });
  });

  it("ends the game as a turn ends with a score at the point goal", () => {
    const ctx = makeCtx(rowMap(flat(8)), BATTLE_CARDS);
    const armies = { p1: ["hero", "squad"], p2: ["hero", "squad"] };
    const deployed = deployAll(createGame(setup(2, { mapId: "test-row", armies, scoring: "battle", pointGoal: 10 }), ctx).state, ctx).state;
    // Each army is worth 160 points: the goal is 10% of that, rounded up.
    expect(deployed.config.pointGoal).toBe(10);
    expect(deployed.pointGoal).toBe(16);
    const state = turnState(deployed, "p1:0", { "p1:0#1": at(0), "p2:1#1": at(1), "p2:0#1": at(6) });
    const kill = withOutcome(state, { type: "attack", player: "p1", figureId: "p1:0#1", targetId: "p2:1#1" }, ctx, (ev) =>
      ev.some((e) => e.type === "figureDestroyed"),
    ).state;
    // Reaching the goal mid-turn does not end the game; the end of the turn does.
    expect(kill.phase).toBe("turns");
    const end = apply(kill, { type: "endTurn", player: "p1" }, ctx);
    expect(end.state.result).toEqual({ winners: ["p1"], reason: "pointGoal", scores: { p1: 20, p2: -16 } });
    expect(end.events.map((e: GameEvent) => e.type).slice(-2)).toEqual(["turnEnded", "gameOver"]);
    // Each turn's end says every score then, for the after-game summary's chart.
    expect(end.events.find((e) => e.type === "turnEnded")).toMatchObject({ scores: { p1: 20, p2: -16 } });
  });

  it("scores the round limit on points won and lost", () => {
    const { ctx, state } = game({ p1: ["hero"], p2: ["squad"] }, { "p1:0#1": at(0), "p2:0#1": at(1) }, "p1:0", { roundLimit: 1 });
    const kill = withOutcome(state, { type: "attack", player: "p1", figureId: "p1:0#1", targetId: "p2:0#1" }, ctx, (ev) =>
      ev.some((e) => e.type === "figureDestroyed"),
    ).state;
    let s = apply(kill, { type: "endTurn", player: "p1" }, ctx).state;
    while (s.phase === "turns" && s.active) s = apply(s, { type: "endTurn", player: s.active.player }, ctx).state;
    expect(s.result).toEqual({ winners: ["p1"], reason: "roundLimit", scores: { p1: 20, p2: -16 } });
  });

  it("checks the point goal at setup", () => {
    const ctx = makeCtx(rowMap(flat(8)), BATTLE_CARDS);
    const make = (extra: Partial<GameSetup>) => () => createGame(setup(2, { mapId: "test-row", ...extra }), ctx);
    expect(make({ pointGoal: 30 })).toThrow(/battle scoring/);
    expect(make({ scoring: "battle", pointGoal: 0 })).toThrow(/whole percentage/);
    expect(make({ scoring: "battle", pointGoal: 12.5 })).toThrow(/whole percentage/);
    expect(make({ scoring: "battle", pointGoal: null })).not.toThrow();
  });
});
