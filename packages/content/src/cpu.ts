import type { CpuArmy, CpuDifficulty, CpuStyle } from "@aoh/rules";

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
