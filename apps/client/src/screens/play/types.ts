import type { GameEvent, Placement, Step } from "@aoh/rules";
import type { WoundMark } from "../../fight";

/** A figure placed while deploying or resurrecting a unit, before the placements are sent. */
export interface Pending {
  readonly placement: Placement;
  readonly spots: Step[];
}

/** An attack being shown: its intro on the board, then (with Dice rolls on) the dice below it while it stays up. */
export interface Beat {
  /** The event count once the attack happened; online, this names the show for every screen. */
  readonly stamp: number;
  readonly events: readonly GameEvent[];
  readonly part: "intro" | "dice";
  /** Online: this player has clicked to skip, and waits for the others to. */
  readonly skipped: boolean;
  /** A special ability opened it, with a sound of its own. */
  readonly special: boolean;
  /** The camera has come to it; if not, the view stays where the player has it. */
  readonly framed: boolean;
  /** A person at this screen has a figure in it: the full dice scene fills the screen. Others get the small dice board, below the fight. */
  readonly wide: boolean;
}

/** A figure destroyed by a recent command, still drawn where it fell until it has shaken. */
export interface Ghost {
  readonly stamp: number;
  readonly id: string;
  readonly spots: readonly Step[];
}

/** One command's wounds, floating up once its show is over. */
export interface Batch {
  readonly stamp: number;
  readonly marks: readonly WoundMark[];
  readonly events: readonly GameEvent[];
}

/**
 * The figure the camera last glided to (or a fight, between it and `with`); a new key starts a glide.
 * With `at`, a spot to look at instead of the figure; with `look`, a glide the player asked for (a
 * line of the log), made whatever the Display settings.
 */
export interface Follow {
  readonly id: string;
  readonly key: number;
  readonly with?: string;
  readonly at?: Step;
  readonly look?: boolean;
}
