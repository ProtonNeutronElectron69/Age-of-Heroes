import type { Board } from "../board";
import type { DieFace } from "../dice";
import type { Hex } from "../hex";
import type { HitShapes } from "../hitShapes";
import type { UnitCard } from "../schema";
import type { TerrainTable } from "../terrain";
import type { Tuning } from "../tuning";

export type PlayerId = string;

/**
 * Activation tokens (order markers): numbered turns "1", "2", ... and the "X" bluff. Older games
 * have three numbered tokens; under `tokenAllowance: "half"` each player has half their army's
 * cards, rounded up (`tokenIdsFor` in `queries.ts`).
 */
export type TokenId = string;
export type NumberedToken = string;
/** The numbered tokens of games without `tokenAllowance`: three turns (and the bluff besides). */
export const NUMBERED_TOKENS: readonly NumberedToken[] = ["1", "2", "3"];
/** The bluff token: placed like the others, but it gives no turn. */
export const BLUFF_TOKEN = "X";

/** Which unit holds each token. A token left out was not placed (only under the "onePerUnit" rule). */
export type TokenAssignment = Partial<Record<TokenId, string>>;

/** A standing spot: a hex plus the elevation of the surface in it. */
export interface Step {
  readonly hex: Hex;
  readonly elevation: number;
}

/**
 * One step of a move: where the figure's front hex goes, and for multi-hex
 * figures which way it faces (0 to 5, in 60 degree steps).
 */
export interface PathStep extends Step {
  readonly rotation?: number;
}

/**
 * What is added to (or taken from) the stats of every unit a player fields. Only older games
 * against the CPU have one (its Easy and Hard once changed its units' stats); new games never set it.
 */
export interface StatEdge {
  readonly life?: number;
  readonly attack?: number;
  readonly defense?: number;
}

/** How hard a CPU player is to beat: on easy it makes mistakes, on hard it has more points to draft with (`armyBonus`). */
export type CpuDifficulty = "easy" | "normal" | "hard";
/** What a CPU player drafts. */
export type CpuArmy = "balanced" | "melee" | "ranged" | "squads" | "heroes" | "random";
/** How a CPU player behaves in battle. */
export type CpuStyle = "balanced" | "aggressive" | "defensive" | "opportunist";

/** A seat the computer plays. The rules never read it: the screen asks the CPU (`packages/cpu`) for its commands. */
export interface CpuPlayer {
  readonly difficulty: CpuDifficulty;
  readonly army: CpuArmy;
  readonly style: CpuStyle;
}

export interface PlayerState {
  readonly id: PlayerId;
  readonly name: string;
  readonly color: string;
  /** Set when the computer plays this seat. */
  readonly cpu?: CpuPlayer;
  readonly edge?: StatEdge;
  readonly armyBonus?: number;
  /** Seat index; turns pass "to the left" in increasing seat order. */
  readonly seat: number;
  /** The map start zone this player deploys in. */
  readonly zone: number;
  eliminated: boolean;
  conceded: boolean;
}

export interface FigurePosition extends Step {
  /** Footprint rotation in 60 degree steps (multi-hex figures only). */
  readonly rotation: number;
}

export interface FigureState {
  readonly id: string;
  wounds: number;
  destroyed: boolean;
  /** null before deployment and after destruction. */
  position: FigurePosition | null;
  /**
   * Which way the figure faces, in degrees (games with `config.facing`): one of eight for a
   * single-hex figure, along its base for a larger one. See `facing.ts`.
   */
  facing?: number;
  /**
   * Battle scoring (`config.scoring`): the wounds each player has dealt the figure (null for no
   * one: terrain, traps, its own side). Cleared when the figure is healed of every wound or brought back.
   */
  hurtBy?: Wounder[];
  /** Battle scoring: who destroyed the figure, when it fell (null for no one). Its Life left unwounded is theirs. */
  killedBy?: PlayerId | null;
  /** Battle scoring: the player the figure was taken from by mind control, while another player holds it. */
  takenFrom?: PlayerId;
}

/** Battle scoring: wounds dealt to one figure by one player (null for no one). */
export interface Wounder {
  readonly by: PlayerId | null;
  wounds: number;
}

export interface UnitState {
  /** Unique within the game, e.g. "p1:0". */
  readonly id: string;
  readonly cardId: string;
  readonly owner: PlayerId;
  /** What its player's edge adds to the card's stats. A figure taken by mind control keeps the edge it was fielded with. */
  readonly edge?: StatEdge;
  figures: FigureState[];
}

/** "initiative": every token is down and the round waits for each player to roll (`initiative: "players"` games only). */
export type Phase = "draft" | "deploy" | "placeTokens" | "initiative" | "turns" | "gameOver";

/**
 * How armies are drafted. "snake": one pick at a time, the order reversing
 * each round of picks. "open": everyone picks at once, and each card can be
 * drafted by one player only.
 */
export type DraftMode = "snake" | "open";

/**
 * How initiative is rolled. "auto": as soon as the last tokens are placed.
 * "players": each player rolls for themselves, and nobody's roll is made
 * (or seen) until every player has rolled.
 */
export type InitiativeMode = "auto" | "players";

/** "rolls": a round's turns go from the highest initiative roll to the lowest, and every tie is rolled again. */
export type TurnOrder = "rolls";

/**
 * How activation tokens are placed. "stack": all four, and one unit may hold several (older
 * games). "onePerUnit": at most one token on each living unit, so a player with fewer than four
 * units places one token on each and leaves the rest off.
 */
export type TokenRule = "stack" | "onePerUnit";

/** How many numbered tokens a player has: "half" their starting army's cards, rounded up. */
export type TokenAllowance = "half";

/** "inOrder": with fewer units than tokens, a player places 1 before 2, 2 before 3 and so on. */
export type TokenOrder = "inOrder";

/**
 * Glyphs: small tiles scattered face down on the battlefield. A figure that ends a move on one
 * picks it up. Traps act at once (`pit`, `curse`); the rest are held off the board and used later.
 */
export type GlyphKind =
  | "attack"
  | "defense"
  | "initiative"
  | "range"
  | "move"
  | "heal"
  | "summon"
  | "wound"
  | "negate"
  | "pit"
  | "curse";
export const GLYPH_KINDS: readonly GlyphKind[] = ["attack", "defense", "initiative", "range", "move", "heal", "summon", "wound", "negate", "pit", "curse"];
/** Glyphs that boost one card's stats while it lives. */
export const STAT_GLYPHS: readonly GlyphKind[] = ["attack", "defense", "initiative", "range", "move"];

export interface GlyphState {
  /** Glyphs still on the battlefield. `kind` is null where the viewer may not know it. */
  onBoard: { readonly id: string; readonly kind: GlyphKind | null; readonly hex: Hex; readonly elevation: number }[];
  /** Glyphs each player holds, ready to use. `kind` is null where the viewer may not know it. */
  held: Record<PlayerId, { readonly id: string; readonly kind: GlyphKind | null }[]>;
  /** Stat glyphs in use: each boosts one unit until it is destroyed. */
  boosts: { readonly glyphId: string; readonly kind: GlyphKind; readonly unitId: string }[];
  /** Figures under a curse: each dies when its player has ended `turnsLeft` more turns. */
  curses: { readonly glyphId: string; readonly figureId: string; readonly player: PlayerId; turnsLeft: number }[];
}

export interface ActiveTurn {
  readonly player: PlayerId;
  readonly unitId: string;
  readonly token: NumberedToken;
  /** Figures of the active unit that have moved this turn. */
  moved: string[];
  /** Figures of the active unit that have attacked this turn. A figure cannot move after attacking. */
  attacked: string[];
  /** Every attack made this turn, in order (used by abilities such as Massed Volley). */
  attackLog: { attackerId: string; targetId: string }[];
  /** Extra moves granted after attacking (Smoke Step), by figure id: movement points allowed. */
  bonusMoves: Record<string, number>;
  /**
   * Where figures that need it (Stampede, Back to the Perch) stood when the turn began, noted at
   * their first move, by figure id.
   */
  startedAt?: Record<string, PathStep>;
  /** Extra normal attacks a figure may still make this turn (Blood Surge, Second Arrow, Twin Cannons), by figure id. */
  extraAttacks?: Record<string, number>;
  /** Once-a-turn reactions already used this turn, as "ability:figureId" (Blood Surge, Lurk). */
  once?: string[];
  /** Call to Arms: the squad chosen to take a turn when this one ends. */
  callUnit?: string;
  /** This turn was granted by Call to Arms; when it ends, play moves on from the turn that called it. */
  called?: boolean;
  /**
   * Figures that have moved and not attacked since (games with facing). Any figure that has not
   * attacked may turn too; this list lets one turn again after a move after attacking (Smoke Step).
   */
  turnable?: string[];
  /** Figures that slipped on ice this turn (games with `iceSlip: "stop"`): they can do nothing more. */
  slipped?: string[];
  /**
   * A figure's move may be made in pieces: what each figure has used so far this turn. `spent`
   * is the movement points used; `ended` is set when terrain ended its movement (water, swamp,
   * a slip on ice); `offBonus` when it left terrain that gives a bonus for staying on it.
   */
  moves?: Record<string, MoveRecord>;
  /**
   * Games with undos (`config.undos`): the moves that can still be taken back, oldest first, each
   * with the whole game as it was just before it. A move that rolled dice or did more than move
   * figures cannot be taken back, and nor can any move before an attack, a power or a used glyph,
   * so those clear the list. Never sent to players: views keep only `undoable`.
   */
  undo?: UndoPoint[];
  /** How many moves can be taken back now (the length of `undo`). */
  undoable?: number;
}

/** A move that can be taken back: the figure that moved, and the game as it was before. */
export interface UndoPoint {
  readonly figureId: string;
  readonly before: GameState;
}

export interface MoveRecord {
  spent: number;
  ended: boolean;
  offBonus: boolean;
  /** Zone of control: the figure has used its free step beside an enemy this turn. */
  besideUsed?: boolean;
  /** Zone of control: enemies it rode through this turn (Trample), which make no passing strikes on it. */
  ridden?: string[];
  /** Games with `bigMoves`: where the hex that leads a figure on several hexes this turn is now. */
  lead?: Hex;
  /** Games with `bigMoves`: how many levels above its leading hex the figure has lifted its base this turn (paid for once). */
  lifted?: number;
}

export interface TurnPointer {
  /** Which numbered token is being resolved this pass. */
  readonly token: NumberedToken;
  /** Index into the round's initiative order. */
  readonly orderIndex: number;
}

export interface RollOff {
  readonly player: PlayerId;
  readonly values: number[];
  /** Added to each roll (a glyph of initiative). */
  readonly bonus?: number;
}

export interface DraftState {
  /** Who picks at each step of the snake draft. An open draft keeps the roll-off order here, for deployment. */
  readonly order: PlayerId[];
  index: number;
  readonly rolls: RollOff[];
  picks: { player: PlayerId; cardId: string; unitId: string }[];
  /** Players who have finished drafting (points draft). */
  passed: PlayerId[];
  /**
   * Every pick and every "Done drafting" that still stands, oldest first, so the latest can be taken
   * back (`draftUndo`). `unitId` is null for "Done drafting"; `index` is whose pick it was (`order`).
   */
  actions: { player: PlayerId; unitId: string | null; index: number }[];
}

export interface DeployState {
  /** Units are deployed one at a time in this order. */
  readonly queue: { player: PlayerId; unitId: string }[];
  index: number;
}

export type VictoryReason = "elimination" | "roundLimit" | "pointGoal";

/**
 * How a game is scored. "battle": every player starts at 0, gains the points of the enemy
 * figures they destroy (shared by the wounds each player dealt) and loses a share of the points
 * of their own figures that fall (see `Tuning.battleScore`). Left out by older games, which
 * score the points still on the board.
 */
export type Scoring = "battle";

export interface GameResult {
  readonly winners: PlayerId[];
  readonly reason: VictoryReason;
  /**
   * Battle scoring: points won for enemy figures destroyed, less points lost for figures fallen.
   * Older games: the points still on the board, each surviving figure worth its share of its card's points.
   */
  readonly scores: Record<PlayerId, number>;
}

export interface GameConfig {
  readonly seed: number;
  readonly mapId: string;
  /** Game ends after this round; null means play until one army remains. */
  readonly roundLimit: number | null;
  /**
   * Battle scoring: the game ends when a turn ends with a player's score at or above this
   * percentage of the average army's points (`GameState.pointGoal`). Left out for no goal.
   */
  readonly pointGoal?: number;
  /** "battle": score points won less points lost. Left out by older games, which score the points left on the board. */
  readonly scoring?: Scoring;
  /** Each player's points budget for the draft; null means no limit. */
  readonly budget: number | null;
  /** Every unit in an army must share the faction of its first pick. */
  readonly factionPure: boolean;
  readonly draft: DraftMode;
  readonly initiative: InitiativeMode;
  /** Left out by games saved before the rule existed, which keep "stack". */
  readonly tokenRule?: TokenRule;
  /** How many glyphs are scattered when deployment ends; left out (or 0) for none. */
  readonly glyphs?: number;
  /**
   * "half": each player has numbered tokens for half the cards their army starts with, rounded
   * up, plus the bluff. Left out by older games, which have three.
   */
  readonly tokenAllowance?: TokenAllowance;
  /**
   * "inOrder": a player with fewer units than tokens leaves off the highest numbers, never a
   * lower one. Left out by older games, where any token may stay off.
   */
  readonly tokenOrder?: TokenOrder;
  /**
   * Figures face a way: ranged attacks need the target in front, and a melee attack from behind
   * rolls extra dice. Left out by games saved before the rule existed, which have no facing.
   */
  readonly facing?: boolean;
  /**
   * "d20": a figure ending its turn on swamp rolls a d20 and is wounded on a low roll (the
   * terrain's `endTurnRoll`). Left out by older games, which roll an attack die.
   */
  readonly swampRoll?: SwampRoll;
  /**
   * "stop": a figure that slips on ice (a d20 at or below the terrain's `slip.stopOnOrBelow`)
   * stays on that hex and can do nothing more that turn: no more moving, turning, attacks or
   * abilities. Left out by older games, where a slip (at or below `slip.onOrBelow`) slides the
   * figure one more hex and only ends its movement.
   */
  readonly iceSlip?: IceSlip;
  /**
   * "canopy": trees block line of sight with a trunk and a cone of leaves (the scenery's `canopy`),
   * as they are drawn, and large trees with their full height. Left out by older games, which see
   * a cylinder in each tree hex (large trees 12 levels tall).
   */
  readonly treeShapes?: TreeShapes;
  /** "low": the small ruined wall is 4 levels tall and the large wall 6. Left out by older games, where they keep their `oldHeight` (5 and 7). */
  readonly wallHeights?: WallHeights;
  /**
   * "solid": a line exactly along the join between two solid hexes (of a wall or of terrain) is
   * blocked. Left out by older games, where it slips through.
   */
  readonly wallJoins?: WallJoins;
  /**
   * Zone of control: a figure gets one free step a turn that keeps it beside an enemy it was
   * already beside; each later such step draws a passing strike from every enemy it stays beside.
   * A figure ridden through (Trample) makes no passing strikes on the rider that turn. Left out
   * by older games, where only leaving an enemy draws a strike.
   */
  readonly zoneOfControl?: boolean;
  /**
   * "anyHex": any hex of a figure on several hexes may lead its move, and the rest of its base
   * settles round that hex; turning round on the same hexes is free. See `bigWalk.ts`.
   * "wholeBase": the same, but no hex of the base may end further off than the figure's Move, so
   * swinging the base ahead of the hex that leads adds no distance (in games of "anyHex" it did).
   * Left out by older games, where the front hex leads and the whole base steps with it.
   */
  readonly bigMoves?: BigMoves;
  /**
   * "rolls": turns go in the order of the initiative rolls. Left out by older games, where the
   * highest roller goes first and play then passes to the left.
   */
  readonly turnOrder?: TurnOrder;
  /**
   * "turnEnd": a glyph is picked up by a figure of the acting unit standing on it when the turn
   * ends, not as a move ends on it. Left out by older games, which pick up at the end of a move.
   */
  readonly glyphPickup?: GlyphPickup;
  /**
   * "middle": glyphs are scattered well clear of the start zones (`zoneGap`) and lean towards the
   * middle of the battlefield (`middlePull`). Left out by older games, which lay them anywhere outside the start zones.
   */
  readonly glyphPlacement?: GlyphPlacement;
  /**
   * "meleeOnly": only units whose card has a Range of 1 get the strike from behind; a unit with a
   * longer Range never does, even next to its target. Left out by older games.
   */
  readonly strikeFromBehind?: StrikeFromBehind;
  /**
   * "low": a strike from behind rolls the tuning's `behindBonus` (1 more attack die). Left out by
   * older games, which roll its `oldBehindBonus` (2).
   */
  readonly behindBonus?: BehindBonus;
  /**
   * "once": each unit can be drafted once in the game, common units too, so no two armies share
   * one. Left out by older games, where a snake draft lets anyone take a common unit again. An open
   * draft has always had it.
   */
  readonly draftPool?: DraftPool;
  /**
   * An engaged figure may still use its special actions (blasts and the like) on any target in
   * their range; engagement only limits its normal attack. Left out by older games, where it limits both.
   */
  readonly engagedSpecials?: boolean;
  /**
   * "models": line of sight sees each figure as boxes made from its model, not a token: the
   * attacker must see enough of the target's body (arms, legs, torso, head, a mount), while
   * weapons, shields and flight stands only block the view. Left out by older games, which use tokens.
   */
  readonly hitZones?: HitZones;
  /** How many moves each player may take back in the game (see `ActiveTurn.undo`). Left out by older games, which have none. */
  readonly undos?: number;
  /**
   * A turn's time limit in minutes. The rules do not keep time: when it runs out, the screen
   * (hot-seat) or the server (online) ends the turn with `endTurn` and `timedOut`. Left out for none.
   */
  readonly turnTimer?: number;
}

export type HitZones = "models";
export type SwampRoll = "d20";
export type IceSlip = "stop";
export type TreeShapes = "canopy";
export type WallHeights = "low";
export type WallJoins = "solid";
export type BigMoves = "anyHex" | "wholeBase";
export type GlyphPickup = "turnEnd";
export type GlyphPlacement = "middle";
export type StrikeFromBehind = "meleeOnly";
export type BehindBonus = "low";
export type DraftPool = "once";

export interface GameState {
  readonly formatVersion: 1;
  readonly config: GameConfig;
  /** PRNG state; never sent to clients that should not predict dice. */
  rng: number;
  /** 0 during draft and deployment, then 1, 2, 3... */
  round: number;
  phase: Phase;
  players: PlayerState[];
  units: UnitState[];
  draft: DraftState | null;
  deploy: DeployState | null;
  /** This round's secret token placements; null until the player places them. */
  tokens: Record<PlayerId, TokenAssignment | null>;
  /** The score that wins (`config.pointGoal`), set as round 1 begins from the armies on the battlefield. */
  pointGoal?: number;
  /** How many numbered tokens each player has (`tokenAllowance: "half"`), set as round 1 begins. */
  tokenCounts?: Record<PlayerId, number>;
  /**
   * Only in a state rebuilt from a player's view (online): the units holding each other player's
   * unrevealed tokens, without their numbers. The engine never sets it.
   */
  hiddenTokens?: Record<PlayerId, string[]>;
  /** Tokens that have been flipped face up this round. */
  revealed: Record<PlayerId, TokenId[]>;
  /** Turn order for this round, set by the initiative roll. */
  initiative: PlayerId[] | null;
  /** Players who have rolled for this round's initiative, while the round waits for the rest ("initiative" phase). */
  initiativeReady?: PlayerId[];
  /**
   * Start zones grown at deployment to fit each army (maps with `growZones`).
   * A player missing here uses the map's zone as drawn.
   */
  zones?: Record<PlayerId, Hex[]>;
  /**
   * Figures that cannot move on their unit's next turn (Pinning Shot and the
   * like). Cleared when that unit's turn ends.
   */
  pinned?: string[];
  /** Poisoned figures (Caustic Spores): each rolls at the end of its unit's next `turnsLeft` turns. */
  poisoned?: { readonly figureId: string; turnsLeft: number; readonly woundOnOrBelow: number; readonly by?: PlayerId }[];
  /** Once-a-game powers already used, as "ability:figureId" (Second Wind). */
  spent?: string[];
  /** Units whose Call to Arms has been used this round, as their unit ids. Cleared as a round begins. */
  called?: string[];
  pointer: TurnPointer | null;
  active: ActiveTurn | null;
  result: GameResult | null;
  /** Glyphs, in games that have them. */
  glyphs?: GlyphState;
  /** Wounds on each castle gate that has been attacked, by its scenery id. A gate broken by its Life is open. */
  gates?: Record<string, number>;
  /** Games with undos: how many moves each player may still take back this game. */
  undosLeft?: Record<PlayerId, number>;
}

export interface PlayerSetup {
  readonly id: PlayerId;
  readonly name: string;
  readonly color: string;
  /** The computer plays this seat (games on one device). */
  readonly cpu?: CpuPlayer;
  /** Added to the stats of every unit this player fields (older games against the CPU). Left out for none. */
  readonly edge?: StatEdge;
  /** How many percent more than the points budget this player drafts with (a CPU on Hard). Left out for none. */
  readonly armyBonus?: number;
}

export interface GameSetup {
  readonly seed: number;
  /** Must match the board in the rules context. */
  readonly mapId: string;
  readonly roundLimit?: number | null;
  /** Battle scoring: a score, as a percentage of the average army's points, that ends the game. */
  readonly pointGoal?: number | null;
  /** In seat order (clockwise). 2 to 6 players. The map's layout picks each player's start zone. */
  readonly players: readonly PlayerSetup[];
  /** Skip the draft and use these armies (card ids per player). */
  readonly armies?: Readonly<Record<PlayerId, readonly string[]>>;
  /**
   * Each player's points budget for the draft. null (or leaving it out) means
   * no limit: players pick until they stop or their start zone is full.
   */
  readonly budget?: number | null;
  /** Every unit in an army must share the faction of its first pick. */
  readonly factionPure?: boolean;
  /** Older games and hot-seat games leave these out: a snake draft, and initiative rolled at once. */
  readonly draft?: DraftMode;
  readonly initiative?: InitiativeMode;
  /** New games use "onePerUnit"; older ones leave it out and keep "stack". */
  readonly tokenRule?: TokenRule;
  /** How many glyphs to scatter on the battlefield when deployment ends (0 to 11). */
  readonly glyphs?: number;
  /** New games give each player tokens for half their army; older ones leave it out and have three. */
  readonly tokenAllowance?: TokenAllowance;
  /** New games place 1 before 2 and so on when units are few; older ones leave it out. */
  readonly tokenOrder?: TokenOrder;
  /** New games turn facing on; older ones leave it out and have none. */
  readonly facing?: boolean;
  /** New games roll a d20 for swamp; older ones leave it out and roll an attack die. */
  readonly swampRoll?: SwampRoll;
  /** New games stop a figure that slips on ice for the rest of its turn; older ones leave it out and slide it. */
  readonly iceSlip?: IceSlip;
  /** New games see trees as a trunk and a cone of leaves; older ones leave it out and see cylinders. */
  readonly treeShapes?: TreeShapes;
  /** New games have the small ruined wall 4 levels tall and the large wall 6; older ones leave it out and see 5 and 7. */
  readonly wallHeights?: WallHeights;
  /** New games block a line along the join between two solid hexes; older ones leave it out and let it through. */
  readonly wallJoins?: WallJoins;
  /** New games have zone of control; older ones leave it out. */
  readonly zoneOfControl?: boolean;
  /** New games let any hex of a big figure lead its move; older ones leave it out, and its front hex leads. */
  readonly bigMoves?: BigMoves;
  /** New games take turns in the order of the initiative rolls; older ones leave it out and go round by seat from the highest. */
  readonly turnOrder?: TurnOrder;
  /** New games pick glyphs up when a turn ends; older ones leave it out and pick up as a move ends. */
  readonly glyphPickup?: GlyphPickup;
  /** New games keep glyphs well clear of the start zones and nearer the middle; older ones leave it out. */
  readonly glyphPlacement?: GlyphPlacement;
  /** New games give the strike from behind to melee units only; older ones leave it out. */
  readonly strikeFromBehind?: StrikeFromBehind;
  /** New games roll 1 more attack die for a strike from behind; older ones leave it out and roll 2. */
  readonly behindBonus?: BehindBonus;
  /** New games let each unit be drafted once; older ones leave it out, and common units can be drafted again. */
  readonly draftPool?: DraftPool;
  /** New games let engaged figures use special actions; older ones leave it out. */
  readonly engagedSpecials?: boolean;
  /** New games see figures by their hit shapes; older ones leave it out and see tokens. */
  readonly hitZones?: HitZones;
  /** New games score points won less points lost; older ones leave it out and score the points left on the board. */
  readonly scoring?: Scoring;
  /** New games let each player take back this many moves; older ones leave it out and have none. */
  readonly undos?: number;
  /** A turn's time limit in minutes; left out for none. */
  readonly turnTimer?: number;
}

export interface RulesContext {
  readonly cards: ReadonlyMap<string, UnitCard>;
  readonly board: Board;
  readonly terrain: TerrainTable;
  /** Rule numbers; defaults to DEFAULT_TUNING. */
  readonly tuning?: Tuning;
  /** Each unit's hit shapes, for games with `hitZones`. A unit without one is a plain token. */
  readonly hitShapes?: HitShapes;
  /** Gates broken open in the state at hand (set by `withGates`): figures pass them like open ground. */
  readonly openGates?: ReadonlySet<string>;
}

export interface FigurePlacement extends PathStep {
  readonly figureId: string;
}

export type Command =
  | { readonly type: "draftPick"; readonly player: PlayerId; readonly cardId: string }
  | {
      readonly type: "deployUnit";
      readonly player: PlayerId;
      readonly unitId: string;
      readonly placements: readonly FigurePlacement[];
    }
  | { readonly type: "placeTokens"; readonly player: PlayerId; readonly tokens: TokenAssignment }
  | {
      readonly type: "move";
      readonly player: PlayerId;
      readonly figureId: string;
      readonly path: readonly PathStep[];
      /** Move by an ability rather than walking: "blink" (a teleport; the path is the one hex it lands on). */
      readonly ability?: string;
      /** Wings of Refuge: a friend carried by a flying figure, and where it is set down. */
      readonly carry?: { readonly figureId: string; readonly to: Step };
    }
  | {
      /** A normal attack on a castle gate (any player's figure may attack any gate). */
      readonly type: "attackGate";
      readonly player: PlayerId;
      readonly figureId: string;
      /** The gate's scenery id. */
      readonly gateId: string;
    }
  | {
      readonly type: "attack";
      readonly player: PlayerId;
      readonly figureId: string;
      readonly targetId: string;
      /** Use a special attack or power from the card instead of a normal attack. */
      readonly ability?: string;
      /**
       * A blast's aimed hex: one of the target's hexes. Figures next to it take the splash.
       * Older saves have none; their blasts splash round every hex of the target, as they did then.
       */
      readonly aim?: Hex;
    }
  | {
      /** A blast aimed at an empty hex, for a blast that may be aimed at a hex (`hexTarget`). */
      readonly type: "blast";
      readonly player: PlayerId;
      readonly figureId: string;
      readonly ability: string;
      readonly at: Step;
    }
  | {
      /**
       * Use a power: a special action aimed at a place or a unit (Hurl, Quake Stomp, Fire Breath,
       * Bonecall), or Call to Arms, which picks a squad to take a turn when this one ends.
       */
      readonly type: "power";
      readonly player: PlayerId;
      readonly figureId: string;
      readonly ability: string;
      /** The figure it acts on (Hurl). */
      readonly targetId?: string;
      /** The unit it acts on (Bonecall, Call to Arms). */
      readonly unitId?: string;
      /** Where it is aimed: Hurl's landing spot, or the first hex of Fire Breath's row. */
      readonly at?: Step;
    }
  | { readonly type: "draftPass"; readonly player: PlayerId }
  /** Take back this player's latest pick or "Done drafting" (see `undoableDraft`). */
  | { readonly type: "draftUndo"; readonly player: PlayerId }
  /** A player rolls for initiative (`initiative: "players"` games). */
  | { readonly type: "rollInitiative"; readonly player: PlayerId }
  /** End the turn. `timedOut`: the turn's time ran out (games with `turnTimer`), so the screen or server ended it. */
  | { readonly type: "endTurn"; readonly player: PlayerId; readonly timedOut?: true }
  /** Take back the latest move that can be taken back this turn (games with `undos`). */
  | { readonly type: "undoMove"; readonly player: PlayerId }
  /** Turn a figure that has just moved (games with facing), to one of eight directions in degrees. */
  | { readonly type: "face"; readonly player: PlayerId; readonly figureId: string; readonly facing: number }
  /**
   * Use a held glyph. `unitId` is the unit it acts on: one of the player's own for a stat glyph,
   * Healer and Summoning (a destroyed one), an enemy's for Wound and Negation. Summoning also
   * places every figure of the unit.
   */
  | {
      readonly type: "useGlyph";
      readonly player: PlayerId;
      readonly glyphId: string;
      readonly unitId: string;
      readonly placements?: readonly FigurePlacement[];
    }
  | { readonly type: "concede"; readonly player: PlayerId };

export type DamageSource = "attack" | "swamp" | "lava" | "fall" | "passingStrike" | "ability" | "glyph";

export type GameEvent =
  | { readonly type: "draftStarted"; readonly rolls: RollOff[]; readonly order: PlayerId[] }
  | { readonly type: "cardDrafted"; readonly player: PlayerId; readonly cardId: string; readonly unitId: string }
  | { readonly type: "draftEnded" }
  /** A player has rolled for initiative; the roll is made once everyone has. */
  | { readonly type: "initiativeReady"; readonly player: PlayerId }
  | { readonly type: "deploymentStarted" }
  | {
      readonly type: "unitDeployed";
      readonly player: PlayerId;
      readonly unitId: string;
      readonly placements: FigurePlacement[];
    }
  | { readonly type: "deploymentEnded" }
  /** Glyphs laid face down on the battlefield. */
  | { readonly type: "glyphsPlaced"; readonly glyphs: readonly { readonly id: string; readonly hex: Hex; readonly elevation: number }[] }
  /** A figure picked up a glyph. Its kind is told only for a trap, which acts at once. */
  | { readonly type: "glyphTaken"; readonly player: PlayerId; readonly figureId: string; readonly glyphId: string; readonly trap?: GlyphKind }
  /** A held glyph was used on a unit. */
  | { readonly type: "glyphUsed"; readonly player: PlayerId; readonly glyphId: string; readonly kind: GlyphKind; readonly unitId: string }
  /** A boost a glyph gave a unit was cancelled (Negation). */
  | { readonly type: "glyphCancelled"; readonly glyphId: string; readonly kind: GlyphKind; readonly unitId: string }
  /** A one-roll glyph (the Herald) has been rolled with and is gone. */
  | { readonly type: "glyphSpent"; readonly glyphId: string; readonly kind: GlyphKind; readonly unitId: string }
  /** A cursed figure's time ran out. */
  | { readonly type: "curseStruck"; readonly figureId: string }
  /** A start zone grew by `added` hexes so the army fits (maps with `growZones`). */
  | { readonly type: "startZoneGrown"; readonly player: PlayerId; readonly added: number }
  /** Not even a grown start zone had room for the unit, so it sits this game out. */
  | { readonly type: "unitNotDeployed"; readonly player: PlayerId; readonly unitId: string }
  | { readonly type: "roundStarted"; readonly round: number }
  | { readonly type: "tokensPlaced"; readonly player: PlayerId }
  | { readonly type: "initiativeRolled"; readonly rolls: RollOff[]; readonly order: PlayerId[] }
  | { readonly type: "tokenRevealed"; readonly player: PlayerId; readonly token: TokenId; readonly unitId: string }
  | { readonly type: "turnLost"; readonly player: PlayerId; readonly token: NumberedToken; readonly unitId: string }
  | { readonly type: "turnStarted"; readonly player: PlayerId; readonly token: NumberedToken; readonly unitId: string }
  /** `hexes`: how many hexes a figure on several hexes went (games with `bigMoves`), as its path also shows its base swinging round. */
  | { readonly type: "figureMoved"; readonly figureId: string; readonly from: PathStep; readonly path: PathStep[]; readonly hexes?: number }
  | {
      readonly type: "terrainRoll";
      readonly figureId: string;
      readonly terrain: string;
      readonly roll: number;
      readonly outcome: "safe" | "destroyed" | "slipped" | "wounded";
    }
  | { readonly type: "figureSlid"; readonly figureId: string; readonly to: Step }
  | { readonly type: "figureFaced"; readonly figureId: string; readonly facing: number }
  | {
      readonly type: "attackRolled";
      readonly source: DamageSource;
      /** Attacking figure, or null for terrain. */
      readonly attackerId: string | null;
      readonly targetId: string;
      readonly attack: DieFace[];
      readonly defense: DieFace[];
      readonly hits: number;
      readonly blocks: number;
      readonly wounds: number;
      /** Extra attack and defense dice from height and abilities. */
      readonly attackBonus: number;
      readonly defenseBonus: number;
      /** Why the dice changed, e.g. "Rally the Line +1 defense". */
      readonly notes?: string[];
      /** The special attack used, if any. */
      readonly ability?: string;
      /** The target is a castle gate: `targetId` is its scenery id. */
      readonly gate?: true;
    }
  | { readonly type: "gateWounded"; readonly gateId: string; readonly wounds: number; readonly total: number }
  | { readonly type: "gateBroken"; readonly gateId: string; readonly attackerId: string }
  | { readonly type: "figureWounded"; readonly figureId: string; readonly wounds: number; readonly total: number }
  | {
      readonly type: "figureDestroyed";
      readonly figureId: string;
      readonly unitId: string;
      readonly cause: DamageSource;
    }
  /**
   * A turn is over. `scores` is every player's score as it ends (see `scoreOf`), so the after-game
   * summary can chart the game from its events alone. Events are not saved, so older saves get it too.
   */
  | { readonly type: "turnEnded"; readonly player: PlayerId; readonly token: NumberedToken; readonly unitId: string; readonly scores: Record<PlayerId, number> }
  /** The turn's time ran out, so it ends (games with `turnTimer`). */
  | { readonly type: "turnTimedOut"; readonly player: PlayerId; readonly unitId: string }
  /** A move was taken back: the game is as it was before it. `undosLeft` is the player's undos still to use. */
  | { readonly type: "moveUndone"; readonly player: PlayerId; readonly figureId: string; readonly undosLeft: number }
  | { readonly type: "roundEnded"; readonly round: number }
  | { readonly type: "playerConceded"; readonly player: PlayerId }
  | { readonly type: "playerEliminated"; readonly player: PlayerId }
  | { readonly type: "gameOver"; readonly result: GameResult }
  | { readonly type: "draftPassed"; readonly player: PlayerId }
  /** A pick was taken back (`cardId`), or a "Done drafting" (null). */
  | { readonly type: "draftUndone"; readonly player: PlayerId; readonly cardId: string | null }
  | {
      /** A named ability did something worth logging. */
      readonly type: "abilityUsed";
      readonly ability: string;
      readonly figureId: string;
      readonly targetId?: string;
      /** The unit it acts on (Call to Arms). */
      readonly unitId?: string;
      /** The defense dice its target rolled against it (Volatile Core, Quake Stomp, Searing Hide, Trample), and the wounds it took for them. */
      readonly defense?: DieFace[];
      readonly wounds?: number;
      readonly detail: string;
    }
  | {
      readonly type: "abilityRoll";
      readonly ability: string;
      readonly figureId: string;
      readonly targetId: string;
      readonly roll: number;
      readonly needed: number;
      readonly success: boolean;
    }
  | { readonly type: "figureHealed"; readonly figureId: string; readonly amount: number; readonly total: number }
  | { readonly type: "figureRevived"; readonly figureId: string; readonly at: Step }
  | {
      /** A figure changed sides (mind control). It now belongs to a new unit. */
      readonly type: "figureControlled";
      readonly figureId: string;
      readonly fromUnitId: string;
      readonly toUnitId: string;
      readonly player: PlayerId;
    }

export type CommandResult =
  | { readonly ok: true; readonly state: GameState; readonly events: GameEvent[]; readonly error?: undefined }
  | { readonly ok: false; readonly error: string; readonly state?: undefined; readonly events?: undefined };
