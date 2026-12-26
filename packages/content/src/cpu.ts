import type { CpuArmy, CpuDifficulty, CpuPlayer, CpuStyle, PlayerSetup } from "@aoh/rules";
import { SEAT_COLOR_NAMES } from "./players";

/** One choice offered for a CPU player at setup, with the words that explain it. */
export interface CpuChoice<Id extends string> {
  readonly id: Id;
  readonly name: string;
  readonly text: string;
}

/** How many percent more points a CPU on Hard drafts with. */
const HARD_ARMY_BONUS = 15;

/**
 * How hard the CPU is to beat. Its units always have the stats on their cards, and it never knows
 * more than a player in its seat would. On Easy it plays worse (`beginner` in `packages/cpu`); on
 * Hard it has `armyBonus` percent more points to draft with, copied into each game's setup, so a
 * change here changes new games only.
 */
export const CPU_DIFFICULTIES: readonly (CpuChoice<CpuDifficulty> & { readonly armyBonus?: number })[] = [
  { id: "easy", name: "Easy", text: "The CPU makes mistakes: it misses good moves and forgets to take cover." },
  { id: "normal", name: "Normal", text: "The CPU plays its best, with as many army points as you." },
  { id: "hard", name: "Hard", text: `The CPU plays its best, with ${HARD_ARMY_BONUS}% more army points than you.`, armyBonus: HARD_ARMY_BONUS },
];

/** What a CPU player drafts. */
export const CPU_ARMIES: readonly CpuChoice<CpuArmy>[] = [
  { id: "balanced", name: "Balanced", text: "A mix of heroes and squads, melee and ranged." },
  { id: "melee", name: "Melee heavy", text: "Mostly units that fight up close." },
  { id: "ranged", name: "Ranged heavy", text: "Mostly archers and gunners, with a few to protect them." },
  { id: "squads", name: "Squad heavy", text: "Mostly squads, for more figures on the field." },
  { id: "heroes", name: "Hero heavy", text: "Mostly heroes, each with two abilities." },
  { id: "random", name: "Totally random", text: "Anything at all." },
];

/** How a CPU player behaves in battle. */
export const CPU_STYLES: readonly CpuChoice<CpuStyle>[] = [
  { id: "balanced", name: "Balanced", text: "Weighs each attack against the danger." },
  { id: "aggressive", name: "Aggressive", text: "Closes in fast and trades blows." },
  { id: "defensive", name: "Defensive", text: "Holds high ground and cover, and lets you come to it." },
  { id: "opportunist", name: "Opportunist", text: "Hunts the wounded, strikes from behind and grabs glyphs." },
];

/** How many percent more points a CPU of this difficulty drafts with, for the game's setup. */
export function cpuArmyBonus(difficulty: CpuDifficulty): number | undefined {
  return CPU_DIFFICULTIES.find((d) => d.id === difficulty)?.armyBonus;
}

/** The most armies in a game with CPU players, people included. */
export const MAX_CPU_PLAYERS = 4;

/** The most armies in an online game on a map for these player counts, with this many of them played by the CPU. */
export function mostArmies(playerCounts: readonly number[], cpus: number): number {
  const most = Math.max(...playerCounts);
  return cpus > 0 ? Math.min(most, MAX_CPU_PLAYERS) : most;
}

/** A CPU's behavior picked by lot as the game starts, and not told. */
export const SURPRISE = { id: "surprise", name: "Surprise me", text: "One of the behaviors, picked at random and kept from you." } as const;

/** What was chosen for a seat the CPU plays. */
export interface CpuWish {
  readonly army: CpuArmy;
  readonly style: CpuStyle | typeof SURPRISE.id;
}

/**
 * What a seat the CPU plays adds to the game's setup: its name, how it plays and the extra points its
 * difficulty gives it. `random` (0 to 1) draws the behavior when it is a surprise.
 */
export function cpuSeat(seat: number, wish: CpuWish, difficulty: CpuDifficulty, random: () => number): Pick<PlayerSetup, "name" | "cpu" | "armyBonus"> {
  const style = wish.style === "surprise" ? CPU_STYLES[Math.floor(random() * CPU_STYLES.length)]!.id : wish.style;
  const cpu: CpuPlayer = { difficulty, army: wish.army, style };
  const armyBonus = cpuArmyBonus(difficulty);
  return { name: `${SEAT_COLOR_NAMES[seat]} CPU`, cpu, ...(armyBonus ? { armyBonus } : {}) };
}
