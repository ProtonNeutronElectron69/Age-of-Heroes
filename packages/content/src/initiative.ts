import { compareRolls, type GameEvent, type RollOff } from "@aoh/rules";

/** The initiative result stays up this long for each player who rolled, so there is time to read every line. */
const LINGER_PER_PLAYER_MS = 1500;
/** The d20s are thrown, tumble and come to rest within about this long; a tie throws the tied ones again. */
const THROW_MS = 4400;

/** How long (ms) the initiative result stays up once every die has landed. The client's show and result strip use it. */
export function initiativeLinger(players: number): number {
  return LINGER_PER_PLAYER_MS * players;
}

/** About how long (ms) the screens take to show an initiative roll, tie rerolls included: a CPU online waits this long. */
export function initiativeTime(event: Extract<GameEvent, { type: "initiativeRolled" }>): number {
  const throws = Math.max(...event.rolls.map((r) => r.values.length));
  return throws * THROW_MS + initiativeLinger(event.rolls.length);
}

/** Each roll a player made, its bonus counted: the first, then any tie-breakers. */
export function rollTotals(roll: RollOff): number[] {
  return roll.values.map((v) => v + (roll.bonus ?? 0));
}

/** The rolls from highest to lowest (`compareRolls`). Equal rolls keep the order given (seats); older games did not roll those off. */
export function highestFirst(rolls: readonly RollOff[]): RollOff[] {
  return [...rolls].sort(compareRolls);
}
