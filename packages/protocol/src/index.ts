import {
  MAX_BUDGET,
  MAX_ARMY_BONUS,
  MAX_EDGE,
  MAX_POINT_GOAL,
  MAX_TURN_TIMER,
  MAX_UNDOS,
  hexSchema,
  mapSchema,
  type Command,
  type CpuArmy,
  type CpuDifficulty,
  type CpuStyle,
  type GameEvent,
  type GameSetup,
  type GameState,
  type MapDefinition,
  type Phase,
  type PlayerView,
  type TokenAssignment,
  tokenIdsFor,
} from "@aoh/rules";
import { z } from "zod";

/**
 * The online protocol: JSON messages over a WebSocket. Clients send
 * requests; the server owns the game and answers with what each person is
 * allowed to see. Every client message is validated here before the server
 * touches it.
 */

export const PROTOCOL_VERSION = 2;
export const MAX_NAME_LENGTH = 24;

declare const __GAME_BUILD__: string | undefined;
/**
 * The fingerprint of the rules, content and protocol this program was built from
 * (`scripts/gameBuild.mjs`, stamped in by the client's and the server's builds), or "dev" where
 * nothing stamped it (unit tests). The server refuses a client with another fingerprint: the
 * client works out moves with its own copy of the rules, so both must be the same.
 */
export const GAME_BUILD: string = typeof __GAME_BUILD__ === "string" ? __GAME_BUILD__ : "dev";

/**
 * Online games always have a turn timer, so a player who has gone does not stall everyone: this
 * many minutes a turn unless the host picks another (a room created without one gets this).
 */
export const ONLINE_TURN_TIMER = 15;
/** Before the game starts, a host away from the lobby this long hands the host's role to the next player there. */
export const HOST_HANDOVER_MS = 30_000;

/** How often a client tells the server it is still there (`beat`), and the server answers. */
export const HEARTBEAT_MS = 20_000;
/** A client that has heard nothing from the server for this long drops the connection and reconnects. */
export const CLIENT_SILENCE_MS = 45_000;
/** The server cuts a connection it has heard nothing on for this long. */
export const SERVER_SILENCE_MS = 60_000;

// ---------------------------------------------------------------------------
// Commands (structure only; the rules engine checks whether they are legal)

const id = z.string().min(1).max(64);
const stepSchema = z.object({
  hex: hexSchema,
  elevation: z.number().int().min(0).max(100),
  rotation: z.number().int().min(0).max(5).optional(),
});

export const commandSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("draftPick"), player: id, cardId: id }),
  z.object({ type: z.literal("draftPass"), player: id }),
  z.object({ type: z.literal("draftUndo"), player: id }),
  z.object({ type: z.literal("rollInitiative"), player: id }),
  z.object({
    type: z.literal("deployUnit"),
    player: id,
    unitId: id,
    placements: z.array(stepSchema.extend({ figureId: id })).max(20),
  }),
  z.object({
    type: z.literal("placeTokens"),
    player: id,
    // Token "1" up to the player's count, and "X": every one in older games; under the "onePerUnit" rule, one for each of the player's units.
    tokens: z.record(z.string().regex(/^([1-9][0-9]?|X)$/), id).refine((t) => Object.keys(t).length <= 100),
  }),
  z.object({
    type: z.literal("move"),
    player: id,
    figureId: id,
    path: z.array(stepSchema).min(1).max(64),
    ability: id.optional(),
    carry: z.object({ figureId: id, to: stepSchema.omit({ rotation: true }) }).optional(),
  }),
  z.object({ type: z.literal("attack"), player: id, figureId: id, targetId: id, ability: id.optional(), aim: hexSchema.optional() }),
  z.object({ type: z.literal("attackGate"), player: id, figureId: id, gateId: id }),
  z.object({ type: z.literal("blast"), player: id, figureId: id, ability: id, at: stepSchema.omit({ rotation: true }) }),
  z.object({
    type: z.literal("power"),
    player: id,
    figureId: id,
    ability: id,
    targetId: id.optional(),
    unitId: id.optional(),
    at: stepSchema.omit({ rotation: true }).optional(),
  }),
  z.object({ type: z.literal("endTurn"), player: id, timedOut: z.literal(true).optional() }),
  z.object({ type: z.literal("undoMove"), player: id }),
  z.object({ type: z.literal("face"), player: id, figureId: id, facing: z.number().int().min(0).max(359) }),
  z.object({
    type: z.literal("useGlyph"),
    player: id,
    glyphId: id,
    unitId: id,
    placements: z.array(stepSchema.extend({ figureId: id })).max(20).optional(),
  }),
  z.object({ type: z.literal("concede"), player: id }),
]);

// ---------------------------------------------------------------------------
// Rooms

export const roomSettingsSchema = z.object({
  roundLimit: z.number().int().min(1).max(50).nullable(),
  /** A score, as a percentage of the average army, that ends the game; null or left out for none. */
  pointGoal: z.number().int().min(1).max(MAX_POINT_GOAL).nullable().optional(),
  /** Each player's points budget; null means no limit. */
  budget: z.number().int().min(50).max(MAX_BUDGET).nullable().optional(),
  factionPure: z.boolean().optional(),
  /** Glyphs scattered on the battlefield, 0 to 11. */
  glyphs: z.number().int().min(0).max(11).optional(),
  /** Each turn's time limit in minutes; left out (or 0) for none. */
  turnTimer: z.number().int().min(0).max(MAX_TURN_TIMER).optional(),
  map: mapSchema,
});
export type RoomSettings = z.infer<typeof roomSettingsSchema>;

// ---------------------------------------------------------------------------
// Replays

/** Why an older game file cannot be played any more. */
export const BASIC_RULES_GONE = "This game used the Basic rules, which are no longer in the game.";
export const CARD_DRAFT_GONE = "This game drafted a set number of cards per player, which is no longer in the game.";

const cpuDifficultySchema = z.enum(["easy", "normal", "hard"]);
const cpuArmySchema = z.enum(["balanced", "melee", "ranged", "squads", "heroes", "random"]);
const cpuStyleSchema = z.enum(["balanced", "aggressive", "defensive", "opportunist"]);

const edgeStat = z.number().int().min(-MAX_EDGE).max(MAX_EDGE).optional();
const playerSetupSchema = z.object({
  id,
  name: z.string().min(1),
  color: z.string().min(1),
  /** Games against the CPU: the seats the computer plays. */
  cpu: z
    .object({
      difficulty: cpuDifficultySchema,
      army: cpuArmySchema,
      style: cpuStyleSchema,
    })
    .optional(),
  /** Older games against the CPU: what its difficulty added to its units' stats. */
  edge: z.object({ life: edgeStat, attack: edgeStat, defense: edgeStat }).optional(),
  /** How many percent more points than the budget this seat drafts with (a CPU on Hard). */
  armyBonus: z.number().int().min(0).max(MAX_ARMY_BONUS).optional(),
});

const setupSchema = z
  .object({
    /** Older files name their rule set: "basic" or "advanced". */
    mode: z.string().optional(),
    seed: z.number().int(),
    mapId: z.string().min(1),
    roundLimit: z.number().int().nullable().optional(),
    /** Battle scoring: a score, as a percentage of the average army, that ends the game. Older files leave it out. */
    pointGoal: z.number().int().nullable().optional(),
    players: z.array(playerSetupSchema).min(2).max(6),
    armies: z.record(z.string(), z.array(z.string())).optional(),
    /** Older files: cards per player in a card-count draft. */
    armySize: z.number().int().optional(),
    budget: z.number().int().nullable().optional(),
    factionPure: z.boolean().optional(),
    /** Online games: everyone drafts at once, and each player rolls their own initiative. Older files leave these out. */
    draft: z.enum(["snake", "open"]).optional(),
    initiative: z.enum(["auto", "players"]).optional(),
    /** New games: at most one activation token on each unit. Older files leave it out. */
    tokenRule: z.enum(["stack", "onePerUnit"]).optional(),
    /** How many glyphs are scattered on the battlefield; older files leave it out (none). */
    glyphs: z.number().int().min(0).max(11).optional(),
    /** New games: figures face a way. Older files leave it out (no facing). */
    facing: z.boolean().optional(),
    /** New games: tokens for half each army, rounded up. Older files leave it out (three). */
    tokenAllowance: z.enum(["half"]).optional(),
    /** New games: with fewer units than tokens, 1 is placed before 2 and so on. Older files leave it out (any may stay off). */
    tokenOrder: z.enum(["inOrder"]).optional(),
    /** New games: swamp rolls a d20. Older files leave it out (an attack die). */
    swampRoll: z.enum(["d20"]).optional(),
    /** New games: a slip on ice stops the figure for the rest of its turn. Older files leave it out (a slide). */
    iceSlip: z.enum(["stop"]).optional(),
    /** New games: trees block sight with a trunk and a cone of leaves. Older files leave it out (cylinders). */
    treeShapes: z.enum(["canopy"]).optional(),
    /** New games: the small ruined wall is 4 levels tall and the large wall 6. Older files leave it out (5 and 7). */
    wallHeights: z.enum(["low"]).optional(),
    /** New games: no line of sight along the join between two solid hexes. Older files leave it out (it slips through). */
    wallJoins: z.enum(["solid"]).optional(),
    /** New games: zone of control. Older files leave it out. */
    zoneOfControl: z.boolean().optional(),
    /** New games: any hex of a big figure's base may lead its move. Older files leave it out (its front hex leads). */
    bigMoves: z.enum(["anyHex", "wholeBase"]).optional(),
    /** New games: turns go in the order of the initiative rolls. Older files leave it out (by seat from the highest). */
    turnOrder: z.enum(["rolls"]).optional(),
    /** New games: glyphs are picked up when a turn ends. Older files leave it out (as a move ends). */
    glyphPickup: z.enum(["turnEnd"]).optional(),
    /** New games: glyphs lie clear of the start zones, nearer the middle. Older files leave it out (anywhere outside the zones). */
    glyphPlacement: z.enum(["middle"]).optional(),
    /** New games: only melee units strike from behind. Older files leave it out. */
    strikeFromBehind: z.enum(["meleeOnly"]).optional(),
    /** New games: a strike from behind rolls 1 more attack die. Older files leave it out (2). */
    behindBonus: z.enum(["low"]).optional(),
    /** New games: each unit is drafted once a game. Older files leave it out (common units again and again in a snake draft). */
    draftPool: z.enum(["once"]).optional(),
    /** New games: engaged figures may use special actions. Older files leave it out. */
    engagedSpecials: z.boolean().optional(),
    /** New games: line of sight sees each figure's hit shape. Older files leave it out (tokens). */
    hitZones: z.enum(["models"]).optional(),
    /** New games: points won for kills less points lost. Older files leave it out (points left on the board). */
    scoring: z.enum(["battle"]).optional(),
    /** New games: moves each player may take back. Older files leave it out (none). */
    undos: z.number().int().min(0).max(MAX_UNDOS).optional(),
    /** Each turn's time limit in minutes. Left out for none. */
    turnTimer: z.number().int().min(0).max(MAX_TURN_TIMER).optional(),
  })
  .superRefine((s, ctx) => {
    if (s.mode === "basic") ctx.addIssue({ code: "custom", path: ["mode"], message: BASIC_RULES_GONE });
    // An older file without a budget drafted by card count; files written now leave the rule set out.
    else if (s.mode !== undefined && !s.armies && s.budget === undefined) {
      ctx.addIssue({ code: "custom", path: ["armySize"], message: CARD_DRAFT_GONE });
    }
  })
  .transform(({ mode: _mode, armySize: _armySize, ...setup }) => setup);

export const replaySchema = z.object({
  formatVersion: z.literal(1),
  setup: setupSchema,
  map: mapSchema,
  commands: z.array(commandSchema),
  name: z.string().max(80).optional(),
  savedAt: z.string().max(40).optional(),
  seats: z.record(id, z.string().regex(/^[0-9a-f]{64}$/)).optional(),
});

const nameSchema = z
  .string()
  .transform((s) => s.trim())
  .pipe(z.string().min(1).max(MAX_NAME_LENGTH));
const codeSchema = z
  .string()
  .transform((s) => s.trim().toUpperCase())
  .pipe(z.string().regex(/^[A-Z]{4,8}$/));

/** A point on the board, in board coordinates (the same as `hexToWorld`). */
const coord = z.number().finite().min(-1000).max(1000);
const pingPointSchema = z.object({ x: coord, y: coord, z: coord }).strict();

/** The fewest milliseconds between two pings from one player. */
export const PING_INTERVAL_MS = 1000;

/** The most commands in one plan of a CPU player (a move, a turn and an attack is the usual). */
const MAX_THOUGHT = 10;

/** The client's build fingerprint (GAME_BUILD), sent with every way into a room. */
const buildSchema = z.string().min(1).max(40).optional();

export const clientMessageSchema = z.discriminatedUnion("t", [
  z.object({ t: z.literal("create"), name: nameSchema, settings: roomSettingsSchema, build: buildSchema }),
  z.object({ t: z.literal("join"), code: codeSchema, name: nameSchema, build: buildSchema }),
  z.object({ t: z.literal("rejoin"), code: codeSchema, token: z.string().min(8).max(128), build: buildSchema }),
  z.object({ t: z.literal("spectate"), code: codeSchema, build: buildSchema }),
  z.object({ t: z.literal("start") }),
  /** Host only, before the game starts: the CPU players in it, in place of the ones there were. */
  z.object({
    t: z.literal("cpus"),
    difficulty: cpuDifficultySchema,
    seats: z.array(z.object({ army: cpuArmySchema, style: z.union([cpuStyleSchema, z.literal("surprise")]) })).max(6),
  }),
  z.object({ t: z.literal("command"), command: commandSchema }),
  z.object({ t: z.literal("leave") }),
  /**
   * Open a room for a saved game, playing the chosen army. `code` asks for the room's old code back
   * (bringing back a game the server lost when it restarted); a code in use gets a new one instead.
   */
  z.object({ t: z.literal("resume"), record: replaySchema, playerId: id, code: codeSchema.optional(), build: buildSchema }),
  /** In a resumed room: take one of the saved armies. */
  z.object({ t: z.literal("claim"), playerId: id }),
  /** Host only: get the whole game as a file to resume later. */
  z.object({ t: z.literal("save") }),
  /** Point at a spot on the board for everyone else to see (the P key). Not part of the game: never saved or replayed. */
  z.object({ t: z.literal("ping"), at: pingPointSchema }),
  /**
   * The figure this player has chosen to act with on their turn (null once none can act), for every
   * other screen to mark with the arrow. Not part of the game: never saved or replayed.
   */
  z.object({ t: z.literal("chosen"), figure: id.nullable() }),
  /**
   * This player has finished watching an attack show, or clicked to skip it. `show` is the
   * number of game events once the attack happened, which every player's log agrees on.
   */
  z.object({ t: z.literal("watched"), show: z.number().int().min(0) }),
  /**
   * What a CPU player wants to do, answering the server's `think` (none if this browser could not
   * tell), and how long this player's "CPU turns" setting points an action out for (ms).
   */
  z.object({
    t: z.literal("thought"),
    id: z.number().int().min(0),
    commands: z.array(commandSchema).max(MAX_THOUGHT),
    pace: z.number().int().min(0).max(5000),
    /** Its camera follows the CPU's figures: each figure's first action waits a little longer (`CPU_LOOK_MS`). */
    follow: z.boolean(),
  }),
  /** Hold the CPU players' actions, or let them go on. Any player may do either; it is not part of the game. */
  z.object({ t: z.literal("pauseCpus"), on: z.boolean() }),
  /** Still here (every HEARTBEAT_MS). The server answers with its own beat. Not part of the game. */
  z.object({ t: z.literal("beat") }),
]);
/** A client message. Commands are typed as the engine's own Command, which the schema checks the shape of. */
export type ClientMessage =
  | Exclude<z.infer<typeof clientMessageSchema>, { t: "command" } | { t: "resume" } | { t: "thought" }>
  | { readonly t: "command"; readonly command: Command }
  | { readonly t: "thought"; readonly id: number; readonly commands: readonly Command[]; readonly pace: number; readonly follow: boolean }
  | { readonly t: "resume"; readonly record: Replay; readonly playerId: string; readonly code?: string; readonly build?: string };

export interface RoomMember {
  readonly playerId: string;
  readonly name: string;
  readonly seat: number;
  readonly color: string;
  readonly connected: boolean;
  /** How long ago (ms, when the server sent this) a player who is not connected went away. */
  readonly awayFor?: number;
  readonly host: boolean;
}

/** A seat the CPU will play, as chosen in the lobby. */
export interface RoomCpu {
  readonly army: CpuArmy;
  readonly style: CpuStyle | "surprise";
}

export interface RoomInfo {
  readonly code: string;
  readonly mapName: string;
  readonly roundLimit: number | null;
  /** A score, as a percentage of the average army, that ends the game; null for none. */
  readonly pointGoal: number | null;
  readonly budget: number | null;
  readonly factionPure: boolean;
  /** Glyphs scattered on the battlefield. */
  readonly glyphs: number;
  /** Each turn's time limit in minutes; 0 for none. */
  readonly turnTimer: number;
  readonly members: RoomMember[];
  /** The CPU players the host has added; they take the seats after the people's. Empty once the game starts. */
  readonly cpus: readonly RoomCpu[];
  /** How hard those CPU players are to beat. */
  readonly cpuDifficulty: CpuDifficulty;
  /** The player who has paused the CPU players, or null while they play on. */
  readonly cpusPausedBy: string | null;
  readonly spectators: number;
  readonly started: boolean;
  /** Player counts the map can host. */
  readonly playerCounts: number[];
  /** A saved game waiting for its players to claim their armies; null for a new game. */
  readonly resume: ResumeInfo | null;
}

export interface ResumeInfo {
  /** The save's name, if it has one. */
  readonly name: string | null;
  readonly phase: Phase;
  readonly round: number;
  readonly armies: {
    readonly playerId: string;
    readonly name: string;
    readonly color: string;
    /** Someone in the room has claimed it, or the CPU plays it. */
    readonly taken: boolean;
    readonly cpu: boolean;
    /** Already out of the game; it does not need a player to continue. */
    readonly out: boolean;
  }[];
}

/**
 * The full record of a game: its setup, map and every command. Replaying the
 * commands rebuilds the game exactly, so the record serves as a save file and as
 * the input for resuming an online game. (The name comes from the replay viewer,
 * since removed.)
 */
export interface Replay {
  readonly formatVersion: 1;
  readonly setup: GameSetup;
  readonly map: MapDefinition;
  readonly commands: Command[];
  /** Saves only: the name the players gave it. */
  readonly name?: string;
  /** Saves only: when it was saved (ISO 8601). */
  readonly savedAt?: string;
  /**
   * Online saves only: each player's seat, as the SHA-256 (hex) of the secret token their browser
   * holds. A room resumed from the save lets a player back in with their old token, so after a
   * server restart everyone gets their seat back without being asked. The tokens themselves are
   * never in a save, so whoever holds it cannot take anyone's seat.
   */
  readonly seats?: Readonly<Record<string, string>>;
}

/**
 * Why a request was refused, for the ones a client acts on: `noRoom` (the room is gone, perhaps
 * because the server restarted) and `outdated` (the client and the server were built from
 * different rules: GAME_BUILD).
 */
export type ErrorReason = "noRoom" | "outdated";

export type ServerMessage =
  | {
      /** You are in a room: as a player (with a token to rejoin later) or as a spectator. */
      readonly t: "welcome";
      readonly protocol: number;
      /** The server's GAME_BUILD. */
      readonly build: string;
      readonly code: string;
      readonly playerId: string | null;
      readonly token: string | null;
      readonly room: RoomInfo;
      readonly map: MapDefinition;
    }
  | { readonly t: "room"; readonly room: RoomInfo }
  | {
      /** The game as you may see it, and what just happened. */
      readonly t: "game";
      readonly view: PlayerView;
      readonly events: GameEvent[];
      /**
       * True for a full catch-up (after joining or reconnecting): `events` is then the whole
       * log so far rather than what one move did.
       */
      readonly snapshot: boolean;
      /**
       * Games with a turn timer: how many milliseconds the turn being played has left, as the
       * server sent this. Left out when no turn is running. Not part of the game.
       */
      readonly turnEndsIn?: number;
    }
  /**
   * The host's save of the game, sent only to the host: when they ask for it, at the start of each
   * turn (`auto`, kept by the host's browser to bring the game back if the server loses it), and
   * as the server shuts down (`auto` too).
   */
  | { readonly t: "saved"; readonly record: Replay; readonly auto?: boolean }
  /** The server is shutting down (a restart or an update). The host's browser has the game; the room comes back once it is up. */
  | { readonly t: "closing" }
  /** The answer to a client's beat. */
  | { readonly t: "beat" }
  /** Another player pointed at this spot on the board (board coordinates). */
  | { readonly t: "ping"; readonly player: string; readonly at: { readonly x: number; readonly y: number; readonly z: number } }
  /**
   * The figure the acting player has chosen to act with, or null once none can act. `turn` is the turn
   * it belongs to (`turnKey`), so one that comes late marks nothing.
   */
  | { readonly t: "chosen"; readonly turn: string; readonly figure: string | null }
  /**
   * Who is still watching an attack show (`show`: the number of game events once the attack happened).
   * Sent when the show starts and each time a player finishes or skips it. A show is skipped only
   * once every connected player has skipped or finished it: `waiting` is then empty.
   */
  | { readonly t: "watching"; readonly show: number; readonly waiting: string[] }
  /**
   * Work out what a CPU player does next, and answer with `thought`. Sent to one player's browser (the
   * host's when it is connected), with the game as the CPU's seat may see it: thinking is too much
   * work for a small server.
   */
  | { readonly t: "think"; readonly id: number; readonly player: string; readonly view: PlayerView; readonly seed: number }
  /**
   * What a CPU player is about to do on the board, for every screen to point out before it happens:
   * the command, and the way the figure will face after a move. `at` is the number of game events
   * so far, which every player's log agrees on.
   */
  | { readonly t: "cpuNext"; readonly at: number; readonly command: Command; readonly facing: number | null }
  | { readonly t: "error"; readonly message: string; readonly reason?: ErrorReason };

/** Read a game file (a save). Throws with a readable message if it is malformed. */
export function parseReplay(data: unknown): Replay {
  const parsed = replaySchema.safeParse(data);
  if (!parsed.success) {
    // A game from rules that are no longer in the game gets its own plain message.
    const gone = parsed.error.issues.find((i) => i.message === BASIC_RULES_GONE || i.message === CARD_DRAFT_GONE);
    if (gone) throw new Error(gone.message);
    const details = parsed.error.issues.slice(0, 5).map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`);
    throw new Error(`This is not a valid game file:\n${details.join("\n")}`);
  }
  return parsed.data as Replay;
}

// ---------------------------------------------------------------------------
// Views

/**
 * Turn a player's view back into a game state the client can render and run
 * rules queries on (reachable hexes, targets...). Hidden tokens become empty
 * strings, and the RNG is zero: neither is needed to show the game.
 */
export function stateFromView(view: PlayerView): GameState {
  const { viewer: _viewer, tokensPlaced, tokens, hiddenTokens, ...rest } = view;
  const full: Record<string, TokenAssignment | null> = {};
  for (const p of view.players) {
    if (!tokensPlaced[p.id]) {
      full[p.id] = null;
      continue;
    }
    const known = tokens[p.id] ?? {};
    // The viewer's own tokens are all known, placed or not; another player's hidden ones are blank.
    full[p.id] = p.id === view.viewer ? { ...known } : Object.fromEntries(tokenIdsFor(view, p.id).map((t) => [t, known[t] ?? ""]));
  }
  // Where the other players' hidden tokens lie (the units, not which token is which), for the table.
  return { ...rest, rng: 0, tokens: full, ...(hiddenTokens ? { hiddenTokens } : {}) };
}
