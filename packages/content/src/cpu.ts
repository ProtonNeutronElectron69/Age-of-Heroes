import type { CpuArmy, CpuDifficulty, CpuPlayer, CpuStyle, StatEdge } from "@aoh/rules";

/** One choice offered for a CPU player at setup, with the words that explain it. */
export interface CpuChoice<Id extends string> {
  readonly id: Id;
  readonly name: string;
  readonly text: string;
}

/**
 * How hard the CPU is to beat. The difficulty changes the stats of the CPU's units, never how it
 * thinks or what it knows. The edge is copied into each game's setup, so a change here changes
 * new games only.
 */
export const CPU_DIFFICULTIES: readonly (CpuChoice<CpuDifficulty> & { readonly edge?: StatEdge })[] = [
  { id: "easy", name: "Easy", text: "CPU units have 1 less Life, Attack and Defense.", edge: { life: -1, attack: -1, defense: -1 } },
  { id: "normal", name: "Normal", text: "CPU units have the same stats as yours." },
  { id: "hard", name: "Hard", text: "CPU units have 1 more Life, Attack and Defense.", edge: { life: 1, attack: 1, defense: 1 } },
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

/** What a CPU's difficulty adds to its units' stats, for the game's setup. */
export function cpuEdge(cpu: CpuPlayer): StatEdge | undefined {
  return CPU_DIFFICULTIES.find((d) => d.id === cpu.difficulty)?.edge;
}
