import { describe, expect, it } from "vitest";
import { applyCommand, createGame, currentDrafter, drafters, draftableCards, replayGame, undoableDraft, type Command, type GameState } from "../src";
import { ctx, setup } from "./fixtures";

const undo = (player: string): Command => ({ type: "draftUndo", player });
const pick = (player: string, cardId: string): Command => ({ type: "draftPick", player, cardId });
const run = (s: GameState, c: Command) => {
  const r = applyCommand(s, c, ctx);
  if (!r.ok) throw new Error(r.error);
  return r;
};

describe("taking back a draft pick: snake draft", () => {
  const start = () => createGame(setup(2, { armies: undefined, budget: 400 }), ctx);

  it("gives the unit back and makes it that player's pick again", () => {
    const s = start().state;
    const first = currentDrafter(s)!;
    const picked = run(s, pick(first, "unique")).state;
    expect(draftableCards(picked, ctx)).not.toContain("unique");
    const r = run(picked, undo(first));
    expect(r.events).toEqual([{ type: "draftUndone", player: first, cardId: "unique" }]);
    expect(r.state).toEqual(s);
  });

  it("is only for the latest pick, by whoever made it, one after another", () => {
    const s = start().state;
    const first = currentDrafter(s)!;
    expect(undoableDraft(s, first)).toBeNull();
    const one = run(s, pick(first, "hero")).state;
    const second = currentDrafter(one)!;
    expect(applyCommand(one, undo(second), ctx).ok).toBe(false);
    const two = run(one, pick(second, "hero")).state;
    expect(undoableDraft(two, first)).toBeNull();
    expect(applyCommand(two, undo(first), ctx)).toMatchObject({ ok: false });
    const back = run(two, undo(second)).state;
    expect(back).toEqual(one);
    expect(run(back, undo(first)).state).toEqual(s);
  });

  it("takes back Done drafting", () => {
    const s = start().state;
    const first = currentDrafter(s)!;
    const done = run(s, { type: "draftPass", player: first }).state;
    const r = run(done, undo(first));
    expect(r.events).toEqual([{ type: "draftUndone", player: first, cardId: null }]);
    expect(r.state).toEqual(s);
  });

  it("is over once the draft has ended", () => {
    let s = start().state;
    const last = (): string => currentDrafter(s)!;
    s = run(s, { type: "draftPass", player: last() }).state;
    const player = last();
    s = run(s, pick(player, "hero")).state;
    s = run(s, { type: "draftPass", player }).state;
    expect(s.phase).toBe("deploy");
    expect(applyCommand(s, undo(player), ctx)).toMatchObject({ ok: false, error: "The draft is over" });
  });

  it("replays exactly", () => {
    const { state } = start();
    const first = currentDrafter(state)!;
    const commands = [pick(first, "hero"), undo(first), pick(first, "squad")];
    const played = commands.reduce((s, c) => run(s, c).state, state);
    expect(replayGame(setup(2, { armies: undefined, budget: 400 }), commands, ctx).state).toEqual(played);
    expect(played.units.map((u) => u.id)).toEqual([`${first}:0`]);
  });
});

describe("taking back a draft pick: open draft", () => {
  const start = (budget: number) => createGame(setup(2, { armies: undefined, budget, draft: "open" }), ctx).state;

  it("lets each player take back their own latest, whoever picked since", () => {
    let s = run(start(400), pick("p1", "hero")).state;
    s = run(s, pick("p2", "squad")).state;
    s = run(s, undo("p1")).state;
    expect(s.units.map((u) => u.owner)).toEqual(["p2"]);
    expect(draftableCards(s, ctx, "p2")).toContain("hero");
  });

  it("brings back a player who was done, by choice or with nothing left to afford", () => {
    // 100 points: one hero spends it all, so p1 is done at once.
    let s = run(start(100), pick("p1", "hero")).state;
    expect(drafters(s)).toEqual(["p2"]);
    s = run(s, undo("p1")).state;
    expect(drafters(s)).toEqual(["p1", "p2"]);
    s = run(s, { type: "draftPass", player: "p1" }).state;
    expect(drafters(s)).toEqual(["p2"]);
    expect(drafters(run(s, undo("p1")).state)).toEqual(["p1", "p2"]);
  });

  it("does not say again that others are done", () => {
    const three = createGame(setup(3, { armies: undefined, budget: 100, draft: "open" }), ctx).state;
    const done = run(run(three, pick("p1", "hero")).state, pick("p2", "unique")).state;
    const r = run(done, undo("p2"));
    expect(r.events).toEqual([{ type: "draftUndone", player: "p2", cardId: "unique" }]);
    expect(drafters(r.state)).toEqual(["p2", "p3"]);
  });
});
