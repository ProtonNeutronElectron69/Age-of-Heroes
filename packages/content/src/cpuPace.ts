import type { Command, GameEvent, GameState, PlayerId } from "@aoh/rules";

/**
 * How a CPU's turns are paced so people can follow them. On one device the screen does it
 * (`useCpu`), online the server (`CpuSeats`), both by these numbers.
 */

/** More commands than this in one turn is a CPU going round in circles: its turn ends. */
export const CPU_TURN_LIMIT = 60;
/** How many times a CPU thinks again when the rules refuse its plan. */
export const CPU_RETRIES = 3;

/** A hop takes this long a hex, and all of them together no longer than the most (as the client's `scene/Figures.tsx` plays them). */
const HOP_MS = 220;
const HOP_MOST_MS = 2400;

/** Is this seat played by the computer? */
export function isCpuSeat(state: GameState, player: PlayerId | null | undefined): boolean {
  return state.players.some((p) => p.id === player && p.cpu !== undefined);
}

/**
 * The share of the chosen pace each command waits. Moves and attacks get all of it, so a person can
 * follow them; choices off the board get less, and turning to face comes straight after a move.
 */
export function cpuPause(command: Command, state: GameState): number {
  switch (command.type) {
    case "draftPick":
    case "draftPass":
      // Once every person has finished drafting there is nobody to wait for.
      return state.players.every((p) => p.cpu || state.draft?.passed.includes(p.id)) ? 0.15 : 0.5;
    case "deployUnit":
      return 0.35;
    case "placeTokens":
    case "rollInitiative":
    case "face":
      return 0;
    case "endTurn":
      return 0.5;
    default:
      return 1;
  }
}

/**
 * Where the camera follows a CPU's figures, the first action of each figure waits this much longer
 * (ms), whatever the pace: the camera's glide, then a second to find one's bearings.
 */
export const CPU_LOOK_MS = 1300;
/** After a pause, what a CPU had pointed out shows this long again (ms) before it is made. */
export const CPU_RESUME_MS = 1000;

/** The figure a command acts with, if any. */
export const actingFigure = (command: Command): string | null => ("figureId" in command ? command.figureId : null);

/** How long (ms) the figures these events moved take to land. */
export function hopTime(events: readonly GameEvent[]): number {
  let hexes = 0;
  for (const e of events) if (e.type === "figureMoved") hexes = Math.max(hexes, e.path.length);
  return hexes === 0 ? 0 : Math.min(HOP_MS * hexes, HOP_MOST_MS) + 150;
}

/** What a CPU does when it cannot make up its mind, so a game never stops: it passes. Null where it cannot. */
export function cpuPass(state: GameState, player: PlayerId): Command | null {
  if (state.phase === "turns") return { type: "endTurn", player };
  if (state.phase === "draft") return { type: "draftPass", player };
  return null;
}
