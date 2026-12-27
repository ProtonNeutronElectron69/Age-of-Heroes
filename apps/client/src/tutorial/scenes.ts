import { contextFor } from "@aoh/content";
import {
  NEW_GAME_RULES,
  applyCommand,
  attackTargets,
  createGame,
  currentDeployment,
  hexEquals,
  moveOptions,
  seedFromString,
  waitingOn,
  type Command,
  type CommandResult,
  type GameEvent,
  type GameSetup,
  type GameState,
  type GlyphKind,
  type MapDefinition,
  type PlayerId,
  type RulesContext,
  type TokenAssignment,
} from "@aoh/rules";
import type { Session } from "../session";
import { hexOf, type Cell } from "./maps";

export const RED = "red";
export const BLUE = "blue";

/** A figure's id: the side, the unit's place in its army and the figure's in its squad, both from 0. */
export const figure = (side: typeof RED | typeof BLUE, unit: number, n = 0): string => `${side}:${unit}#${n + 1}`;

/** One thing a player does in a lesson: the player's own step, or a step of the enemy's turn. */
export type Action =
  | { readonly type: "move"; readonly figure: string; readonly to: Cell }
  | { readonly type: "moveAnywhere"; readonly figure: string }
  | { readonly type: "face"; readonly figure: string }
  | { readonly type: "undoMove" }
  | { readonly type: "endTurn" }
  /** `target` left out: any enemy it can attack. */
  | { readonly type: "attack"; readonly figure: string; readonly target?: string; readonly ability?: string }
  | { readonly type: "placeTokens"; readonly tokens: TokenAssignment }
  | { readonly type: "useGlyph"; readonly unit: string };

/** Is this command the thing a step asks for? */
export function isAction(action: Action, command: Command): boolean {
  switch (action.type) {
    case "move": {
      const end = command.type === "move" ? command.path.at(-1) : undefined;
      return command.type === "move" && command.figureId === action.figure && !!end && hexEquals(end.hex, hexOf(action.to));
    }
    case "moveAnywhere":
      return command.type === "move" && command.figureId === action.figure;
    case "face":
      return command.type === "face" && command.figureId === action.figure;
    case "attack":
      return command.type === "attack" && command.figureId === action.figure && command.ability === action.ability && (!action.target || command.targetId === action.target);
    case "placeTokens": {
      if (command.type !== "placeTokens") return false;
      const wanted = Object.entries(action.tokens);
      return wanted.length === Object.keys(command.tokens).length && wanted.every(([token, unit]) => command.tokens[token as keyof TokenAssignment] === unit);
    }
    case "useGlyph":
      return command.type === "useGlyph" && command.unitId === action.unit;
    default:
      return command.type === action.type;
  }
}

/** The command that does an action: how the enemy's steps are played (and, in the tests, the player's). Null if it cannot be done. */
export function commandFor(action: Action, player: PlayerId, state: GameState, ctx: RulesContext): Command | null {
  switch (action.type) {
    case "move":
    case "moveAnywhere": {
      const options = [...moveOptions(state, action.figure, ctx).values()];
      const option = action.type === "move" ? options.find((o) => hexEquals(o.to.hex, hexOf(action.to))) : options[0];
      return option ? { type: "move", player, figureId: action.figure, path: option.path } : null;
    }
    case "face":
      return { type: "face", player, figureId: action.figure, facing: 180 };
    case "attack": {
      const target = action.target ?? attackTargets(state, action.figure, ctx, action.ability)[0];
      return target ? { type: "attack", player, figureId: action.figure, targetId: target, ...(action.ability ? { ability: action.ability } : {}) } : null;
    }
    case "placeTokens":
      return { type: "placeTokens", player, tokens: action.tokens };
    case "useGlyph": {
      const held = state.glyphs?.held[player]?.[0];
      return held ? { type: "useGlyph", player, glyphId: held.id, unitId: action.unit } : null;
    }
    default:
      return { type: action.type, player };
  }
}

/** How many other rolls to try before taking the dice as they fall. */
const TRIES = 3000;

/**
 * Plays a command with the dice arranged: if the roll is not the one a lesson wants to show, it is
 * made again from another seed until it is. Only lessons do this; their games are never saved.
 */
export function playArranged(state: GameState, command: Command, ctx: RulesContext, want?: (events: readonly GameEvent[]) => boolean): CommandResult {
  const first = applyCommand(state, command, ctx);
  if (!want || !first.ok || want(first.events)) return first;
  for (let i = 1; i <= TRIES; i++) {
    const next = applyCommand({ ...state, rng: seedFromString(`${state.rng}:${i}`) }, command, ctx);
    if (next.ok && want(next.events)) return next;
  }
  return first;
}

/** A unit as a scene sets it up. */
interface Placed {
  readonly card: string;
  readonly at: readonly Cell[];
  /** The way every figure looks: 0 is towards the front of the board, 90 to the right, 180 to the back. */
  readonly facing: number;
}

/** What a tip points at: the first of these parts of the screen that is there, a hex, or a figure. */
export type Point = { readonly ui: readonly string[] } | { readonly hex: Cell } | { readonly figure: string };

/** What the play screen shows now, for steps that are about looking rather than playing (`publishScreen`). */
export interface ScreenFacts {
  /** How many commands the game had when this was told, and whether nothing is still being shown. */
  readonly at: number;
  readonly quiet: boolean;
  readonly selected: string | null;
  readonly eyeView: boolean;
  /** The enemy whose reach is shown. */
  readonly reach: string | null;
  /** The action the chosen figure attacks with: null for its normal attack. */
  readonly mode: string | null;
  /** The terrain tooltip is open. */
  readonly hexTip: boolean;
}

export interface Facts extends ScreenFacts {
  /** The draft shows its cards rather than the map. */
  readonly draftCards: boolean;
  /** What the player has done to the camera since the step began. */
  readonly camera: { readonly turned: boolean; readonly moved: boolean; readonly zoomed: boolean };
}

/** One tip, and what takes the player to the next: an action, something on screen, the enemy's turn, or just reading it. */
export interface Step {
  readonly title: string;
  /** **Bold** and [Key] are marked up. */
  readonly text: string | ((session: Session) => string);
  readonly point?: Point;
  /** What the player must do: nothing else is let through. */
  readonly action?: Action;
  /** The rolls the action (or the last of the enemy's actions) should make. */
  readonly want?: (events: readonly GameEvent[]) => boolean;
  /** Done once the screen shows this. It can be skipped, as not every mouse has every button. */
  readonly until?: (facts: Facts, session: Session) => boolean;
  /** The enemy's turn: what it does. */
  readonly enemy?: readonly Action[];
}

/** A battlefield set up for a lesson, and the steps played on it. */
export interface Scene {
  readonly map: MapDefinition;
  /** Preset armies, already on the board; left out, the player drafts and deploys (the last lesson). */
  readonly red?: readonly Placed[];
  readonly blue?: readonly Placed[];
  /** Leave the tokens to the player (blue's are down): otherwise red's first unit is already taking its turn. */
  readonly tokens?: { readonly blue: TokenAssignment };
  readonly glyph?: { readonly kind: GlyphKind; readonly at: Cell };
  /** The points to draft with, in the last lesson. */
  readonly budget?: number;
  readonly steps: readonly Step[];
}

/** Red won the initiative. */
export const redFirst = (events: readonly GameEvent[]) => events.some((e) => e.type === "initiativeRolled" && e.order[0] === RED);

export interface OpenedScene {
  readonly setup: GameSetup;
  readonly map: MapDefinition;
  readonly ctx: RulesContext;
  readonly state: GameState;
}

/** Sets a scene's game up: its armies on their hexes, and red's first unit taking its turn unless the player places tokens or drafts. */
export function openScene(scene: Scene, seed = 1): OpenedScene {
  const { ctx } = contextFor(scene.map);
  const armies = scene.red && scene.blue ? { [RED]: scene.red, [BLUE]: scene.blue } : null;
  const setup: GameSetup = {
    seed,
    mapId: scene.map.id,
    roundLimit: null,
    ...NEW_GAME_RULES,
    ...(armies ? { armies: { [RED]: armies[RED].map((u) => u.card), [BLUE]: armies[BLUE].map((u) => u.card) } } : { budget: scene.budget ?? null, glyphs: 2 }),
    players: [
      { id: RED, name: "Red Army", color: "#e53935" },
      { id: BLUE, name: "Blue Army", color: "#1e88e5", cpu: { difficulty: "easy", army: "balanced", style: "balanced" } },
    ],
  };
  let { state } = createGame(setup, ctx);
  if (!armies) return { setup, map: scene.map, ctx, state };

  const run = (command: Command, want?: (events: readonly GameEvent[]) => boolean) => {
    const result = playArranged(state, command, ctx, want);
    if (!result.ok) throw new Error(`${scene.map.id}: ${result.error}`);
    state = result.state;
  };
  for (let next = currentDeployment(state); next && state.phase === "deploy"; next = currentDeployment(state)) {
    const { player, unitId } = next;
    const spots = armies[player as typeof RED][Number(unitId.split(":")[1])]!.at;
    const unit = state.units.find((u) => u.id === unitId)!;
    if (spots.length !== unit.figures.length) throw new Error(`${scene.map.id}: ${unitId} needs ${unit.figures.length} hexes`);
    const placements = unit.figures.map((f, i) => {
      const hex = hexOf(spots[i]!);
      return { figureId: f.id, hex, elevation: ctx.board.topSurface(hex)!.elevation };
    });
    run({ type: "deployUnit", player, unitId, placements });
  }
  // The lessons turn the figures the way they need them, and lay their one glyph where they need it.
  state = {
    ...state,
    units: state.units.map((u) => ({ ...u, figures: u.figures.map((f) => ({ ...f, facing: armies[u.owner as typeof RED][Number(u.id.split(":")[1])]!.facing })) })),
    ...(scene.glyph
      ? {
          glyphs: {
            onBoard: [{ id: "glyph-1", kind: scene.glyph.kind, hex: hexOf(scene.glyph.at), elevation: ctx.board.topSurface(hexOf(scene.glyph.at))!.elevation }],
            held: { [RED]: [], [BLUE]: [] },
            boosts: [],
            curses: [],
          },
        }
      : {}),
  };
  if (scene.tokens) {
    run({ type: "placeTokens", player: BLUE, tokens: scene.tokens.blue });
  } else {
    while (state.phase === "placeTokens") {
      const player = waitingOn(state)[0]!;
      const units = state.units.filter((u) => u.owner === player);
      run({ type: "placeTokens", player, tokens: units.length > 1 ? { 1: units[0]!.id, X: units[1]!.id } : { 1: units[0]!.id } }, waitingOn(state).length === 1 ? redFirst : undefined);
    }
  }
  return { setup, map: scene.map, ctx, state };
}
