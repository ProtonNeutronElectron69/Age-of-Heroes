import { think } from "@aoh/cpu";
import { applyCommand, attackTargets, findFigure, moveOptions, type GameEvent, type GameState, waitingOn } from "@aoh/rules";
import { contextFor } from "@aoh/content";
import { describe, expect, it, vi } from "vitest";
import { currentSession, dispatch, type Session } from "../src/session";
import { ADVANCED } from "../src/tutorial/advanced";
import { LESSONS } from "../src/tutorial/lessons";
import { MOST_HEXES } from "../src/tutorial/maps";
import { BLUE, RED, commandFor, isAction, openScene, playArranged } from "../src/tutorial/scenes";

import { allLessonsDone, checkStep, leaveTutorial, nextAdvanced, nextLesson, nextStep, startLesson } from "../src/tutorial/tutorial";

const scenes = [...LESSONS, ...ADVANCED].flatMap((l) => l.scenes.map((scene) => ({ lesson: l, scene, name: `${l.title}: ${scene.map.name}` })));

describe("the tutorial's battlefields", () => {
  for (const { scene, name } of scenes) {
    it(`${name} is a sound map of under ${MOST_HEXES} hexes`, () => {
      const { ctx, issues } = contextFor(scene.map);
      expect(issues.filter((i) => i.severity === "error")).toEqual([]);
      expect(ctx.board.hexes().length).toBeLessThan(MOST_HEXES);
    });
  }
});

describe("the tutorial's lessons", () => {
  // Every guided step, done as its tip asks, by the game's own rules: a change to a card or a rule that breaks a lesson shows here.
  for (const { lesson, scene, name } of scenes.filter((s) => !s.scene.free)) {
    it(`${name} can be played as its tips say`, () => {
      const { ctx, ...opened } = openScene(scene);
      let state: GameState = opened.state;
      const events: GameEvent[] = [];
      const words = (text: (typeof scene.steps)[number]["text"]) => (typeof text === "string" ? text : text({ state, ctx, events } as unknown as Session));
      for (const step of scene.steps) {
        const at = `${lesson.id}, "${step.title}"`;
        expect(words(step.text).length, at).toBeGreaterThan(20);
        // Plain words: no em dashes, and never the chances.
        expect(`${step.title} ${words(step.text)}`, at).not.toMatch(/—|%|chance|odds|undefined/);
        if (step.point && "figure" in step.point) expect(findFigure(state, step.point.figure)?.figure.position, at).toBeTruthy();
        for (const [action, player] of [...(step.action ? [[step.action, RED] as const] : []), ...(step.enemy ?? []).map((a) => [a, BLUE] as const)]) {
          if (action.type === "attack") {
            const targets = attackTargets(state, action.figure, ctx, action.ability);
            if (action.target) expect(targets, at).toContain(action.target);
            else expect(targets.length, at).toBeGreaterThan(0);
          }
          const command = commandFor(action, player, state, ctx);
          expect(command, `${at}: ${action.type}`).not.toBeNull();
          expect(isAction(action, command!, state, ctx), at).toBe(true);
          const result = playArranged(state, command!, ctx, step.want);
          if (!result.ok) throw new Error(`${at}: ${result.error}`);
          // The dice can be arranged as the tip then tells them.
          if (step.want) expect(step.want(result.events), `${at}: the dice`).toBe(true);
          state = result.state;
          events.push(...result.events);
        }
        expect(state.phase, at).not.toBe("gameOver");
      }
    });
  }

  it("hides the walled skeleton until Vashka moves", () => {
    const { state, ctx } = openScene(LESSONS[1]!.scenes[0]!);
    expect(attackTargets(state, "red:0#1", ctx)).not.toContain("blue:0#1");
    expect(moveOptions(state, "red:0#1", ctx).size).toBeGreaterThan(0);
  });

  it("ends each advanced lesson in a battle with the armies in place", () => {
    for (const l of ADVANCED) {
      expect(l.scenes.map((s) => !!s.free)).toEqual([...l.scenes.slice(1).map(() => false), true]);
      const { state } = openScene(l.scenes.at(-1)!, 7);
      expect(state.phase).toBe("placeTokens");
      expect(state.units.every((u) => u.figures.every((f) => f.position))).toBe(true);
    }
  });

  it("opens the last lesson at the draft", () => {
    const { state, ctx } = openScene(LESSONS.at(-1)!.scenes[0]!, 7);
    expect(state.phase).toBe("draft");
    expect(applyCommand(state, { type: "draftPass", player: state.draft!.order[0]! }, ctx).ok).toBe(true);
  });
});

describe("playing a lesson", () => {
  vi.stubGlobal("window", globalThis);
  const game = () => currentSession()!;

  it("lets only the step's own action through, and waits with the enemy until its turn is told", () => {
    startLesson("move");
    const turnTo = (facing: number) => dispatch({ type: "face", player: RED, figureId: "red:0#1", facing });
    expect(dispatch({ type: "endTurn", player: RED })).toBe(false);
    expect(turnTo(0)).toBe(false);
    expect(game().commands).toHaveLength(0);
    // On to "Move Rowena": her move goes through, and one to another hex does not.
    for (let i = 0; i < 4; i++) nextStep();
    const move = (to: readonly [number, number]) => dispatch(commandFor({ type: "move", figure: "red:0#1", to }, RED, game().state, game().ctx)!);
    expect(move([3, 5])).toBe(false);
    expect(move([4, 5])).toBe(true);
    expect(game().commands).toHaveLength(1);
    // Made once: the tip has not moved on, so nothing more goes through.
    expect(move([5, 3])).toBe(false);
    expect(game().practice!.cpu()).toBe("wait");
    leaveTutorial();
    expect(currentSession()).toBeNull();
  });

  // Plays a whole game, which takes a while on a busy machine.
  it("counts the last lesson once its battle is over, whoever wins", () => {
    startLesson("battle");
    expect(game().practice!.cpu()).toBe("think");
    for (let i = 0; i < 4000 && game().state.phase !== "gameOver"; i++) {
      const { state, ctx } = game();
      const player = waitingOn(state)[0]!;
      for (const c of think(state, player, ctx, i)) if (!dispatch(c)) break;
      checkStep();
    }
    expect(game().state.phase).toBe("gameOver");
    expect(nextLesson(["move", "attack", "melee", "ground", "round"]).id).toBe("battle");
    // The draft's tips wait for the screen, which is not here: go through them to the end.
    for (let i = 0; i < 6; i++) nextStep();
    leaveTutorial();
    for (const l of LESSONS.slice(0, -1)) {
      startLesson(l.id);
      expect(allLessonsDone()).toBe(false);
      for (const scene of l.scenes) for (let i = 0; i < scene.steps.length; i++) nextStep();
      leaveTutorial();
    }
    // The advanced lessons are extra, and come in any order.
    expect(allLessonsDone()).toBe(true);
    expect(nextAdvanced([])).toBe(ADVANCED[0]);
    expect(nextAdvanced([ADVANCED[0]!.id], ADVANCED[1])).toBe(ADVANCED[2]);
    expect(nextAdvanced(ADVANCED.map((l) => l.id))).toBeUndefined();
  }, 30_000);
});
