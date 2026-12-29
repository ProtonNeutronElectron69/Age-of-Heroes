import { contextFor } from "@aoh/content";
import {
  NEW_GAME_RULES,
  applyCommand,
  attackTargets,
  cardOf,
  createGame,
  currentDeployment,
  findFigure,
  footprintCells,
  gatesOf,
  hexEquals,
  moveOptions,
  seedFromString,
  waitingOn,
  type Command,
  type CommandResult,
  type Footprint,
  type GameEvent,
  type GameSetup,
  type GameState,
  type GlyphKind,
  type MapDefinition,
  type MoveOption,
  type PathStep,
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
  /** To the top of the hex: a ladder in it also has rungs to stop on. */
  | { readonly type: "move"; readonly figure: string; readonly to: Cell }
  | { readonly type: "moveAnywhere"; readonly figure: string }
  | { readonly type: "face"; readonly figure: string }
  | { readonly type: "undoMove" }
  | { readonly type: "endTurn" }
  /** `target` left out: any enemy it can attack. */
  | { readonly type: "attack"; readonly figure: string; readonly target?: string; readonly ability?: string }
  /** `gate` is its scenery id. */
  | { readonly type: "attackGate"; readonly figure: string; readonly gate: string }
  /** A power used where the figure stands (Quake Stomp). */
  | { readonly type: "power"; readonly figure: string; readonly ability: string }
  | { readonly type: "placeTokens"; readonly tokens: TokenAssignment }
  | { readonly type: "useGlyph"; readonly unit: string };

/** Is this the ground of a hex, rather than a rung of a ladder in it? */
const isTop = (at: PathStep, cell: Cell, ctx: RulesContext): boolean => hexEquals(at.hex, hexOf(cell)) && at.elevation === ctx.board.topSurface(hexOf(cell))?.elevation;

const footprintOf = (state: GameState, id: string, ctx: RulesContext): Footprint => cardOf(findFigure(state, id)!.unit, ctx).footprint;

/** Does a figure put down here stand on the ground of a hex? */
const covers = (footprint: Footprint, at: PathStep, cell: Cell, ctx: RulesContext): boolean =>
  footprint === "1" ? isTop(at, cell, ctx) : footprintCells(footprint, at.hex, at.rotation ?? 0).some((h) => hexEquals(h, hexOf(cell)));

/** Is this command the thing a step asks for? */
export function isAction(action: Action, command: Command, state: GameState, ctx: RulesContext): boolean {
  switch (action.type) {
    case "move": {
      const end = command.type === "move" ? command.path.at(-1) : undefined;
      return command.type === "move" && command.figureId === action.figure && !!end && covers(footprintOf(state, action.figure, ctx), end, action.to, ctx);
    }
    case "moveAnywhere":
      return command.type === "move" && command.figureId === action.figure;
    case "face":
      return command.type === "face" && command.figureId === action.figure;
    case "attack":
      return command.type === "attack" && command.figureId === action.figure && command.ability === action.ability && (!action.target || command.targetId === action.target);
    case "attackGate":
      return command.type === "attackGate" && command.figureId === action.figure && command.gateId === action.gate;
    case "power":
      return command.type === "power" && command.figureId === action.figure && command.ability === action.ability;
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

/** Does this command only turn a big figure round on the hexes it covers? */
export function turnsRound(command: Command, state: GameState, ctx: RulesContext): boolean {
  if (command.type !== "move" || command.path.length !== 1 || command.ability) return false;
  const to = JSON.stringify(command.path[0]);
  return [...moveOptions(state, command.figureId, ctx).values()].some((o) => o.spin && JSON.stringify(o.to) === to);
}

/** The command that does an action: how the enemy's steps are played (and, in the tests, the player's). Null if it cannot be done. */
export function commandFor(action: Action, player: PlayerId, state: GameState, ctx: RulesContext): Command | null {
  switch (action.type) {
    case "move":
    case "moveAnywhere": {
      const options = [...moveOptions(state, action.figure, ctx).values()];
      const walks = options.filter((o) => !o.spin);
      const now = findFigure(state, action.figure)?.figure.position?.rotation;
      const turned = (o: MoveOption) => o.to.rotation !== undefined && o.to.rotation !== now;
      // The shortest way there, facing on, as the play screen offers it.
      const option = action.type === "move" ? walks.filter((o) => o.spots.some((s) => isTop(s, action.to, ctx))).sort((a, b) => a.cost - b.cost || Number(turned(a)) - Number(turned(b)))[0] : walks[0];
      return option ? { type: "move", player, figureId: action.figure, path: option.path } : null;
    }
    case "face":
      return { type: "face", player, figureId: action.figure, facing: 180 };
    case "attack": {
      const target = action.target ?? attackTargets(state, action.figure, ctx, action.ability)[0];
      return target ? { type: "attack", player, figureId: action.figure, targetId: target, ...(action.ability ? { ability: action.ability } : {}) } : null;
    }
    case "attackGate":
      return { type: "attackGate", player, figureId: action.figure, gateId: action.gate };
    case "power":
      return { type: "power", player, figureId: action.figure, ability: action.ability };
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
  /** Each figure's hex; its front one, for a figure on several. */
  readonly at: readonly Cell[];
  /** The way every figure looks: 0 is towards the front of the board, 90 to the right, 180 to the back. A big figure looks along its base: see `turn`. */
  readonly facing?: number;
  /** For figures on several hexes, how their base is turned, in sixths. */
  readonly turn?: number;
}

/** What a tip points at: the first of these parts of the screen that is there, a hex (its top, or its `door` this many levels high, for a gate), or a figure. */
export type Point = { readonly ui: readonly string[] } | { readonly hex: Cell; readonly door?: number } | { readonly figure: string };

/** The height a tip points at in a hex: the top of its ground, or the foot of a gate's door. */
export const pointLevel = (point: { readonly hex: Cell; readonly door?: number }, ctx: RulesContext): number => {
  const levels = ctx.board.surfaces(hexOf(point.hex)).map((s) => s.elevation);
  return point.door ? Math.min(...levels) : Math.max(...levels);
};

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
  /** The player may do anything, and the computer plays the enemy: the tips only advise. Otherwise only the step's own action is let through. */
  readonly free?: boolean;
  /** Preset armies, already on the board; left out, the player drafts and deploys (the first battle). */
  readonly red?: readonly Placed[];
  readonly blue?: readonly Placed[];
  /** Leave the tokens to the player (blue's are down): otherwise red's first unit is already taking its turn. */
  readonly tokens?: { readonly blue: TokenAssignment };
  readonly glyph?: { readonly kind: GlyphKind; readonly at: Cell };
  /** Wounds the castle's gate has taken before the lesson begins. */
  readonly battered?: number;
  /** The points to draft with, where the player drafts. */
  readonly budget?: number;
  readonly steps: readonly Step[];
}

/** A lesson of the tutorial: one or more small battlefields, played step by step. */
export interface Lesson {
  readonly id: string;
  readonly title: string;
  /** One line for the lesson list. */
  readonly about: string;
  /** What the player has learned, for the panel at its end. */
  readonly learned: readonly string[];
  readonly scenes: readonly Scene[];
}

/** Red won the initiative. */
export const redFirst = (events: readonly GameEvent[]) => events.some((e) => e.type === "initiativeRolled" && e.order[0] === RED);

export interface OpenedScene {
  readonly setup: GameSetup;
  readonly map: MapDefinition;
  readonly ctx: RulesContext;
  readonly state: GameState;
}

/** Sets a scene's game up: its armies on their hexes, and red's first unit taking its turn unless the player places tokens or drafts, or it is a free battle. */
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
      const turn = armies[player as typeof RED][Number(unitId.split(":")[1])]!.turn;
      return { figureId: f.id, hex, elevation: ctx.board.topSurface(hex)!.elevation, ...(turn === undefined ? {} : { rotation: turn }) };
    });
    run({ type: "deployUnit", player, unitId, placements });
  }
  // The lessons turn the figures the way they need them, and lay their one glyph where they need it.
  state = {
    ...state,
    units: state.units.map((u) => ({ ...u, figures: u.figures.map((f) => ({ ...f, facing: armies[u.owner as typeof RED][Number(u.id.split(":")[1])]!.facing ?? f.facing! })) })),
    ...(scene.battered ? { gates: Object.fromEntries(gatesOf(ctx).map((g) => [g.placement.id, scene.battered!])) } : {}),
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
  } else if (!scene.free) {
    while (state.phase === "placeTokens") {
      const player = waitingOn(state)[0]!;
      const units = state.units.filter((u) => u.owner === player);
      run({ type: "placeTokens", player, tokens: units.length > 1 ? { 1: units[0]!.id, X: units[1]!.id } : { 1: units[0]!.id } }, waitingOn(state).length === 1 ? redFirst : undefined);
    }
  }
  return { setup, map: scene.map, ctx, state };
}
