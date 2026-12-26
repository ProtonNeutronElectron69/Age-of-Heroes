import { CPU_STYLES, SEAT_COLOR_NAMES, cpuArmyBonus } from "@aoh/content";
import type { CpuArmy, CpuDifficulty, CpuPlayer, CpuStyle, PlayerSetup } from "@aoh/rules";

/** The most armies in a game against the CPU. */
export const MAX_CPU_PLAYERS = 4;

/** Who plays a seat, as chosen on the menu. */
export interface SeatChoice {
  readonly cpu: boolean;
  readonly army: CpuArmy;
  readonly style: CpuStyle | "surprise";
}

/** A CPU's behavior picked by lot as the game starts, and not told. */
export const SURPRISE = { id: "surprise", name: "Surprise me", text: "One of the behaviors, picked at random and kept from you." } as const;

/** The first seat is always a person's; the rest start as CPUs. */
export const FIRST_SEATS: readonly SeatChoice[] = Array.from({ length: MAX_CPU_PLAYERS }, (_, i) => ({ cpu: i > 0, army: "balanced", style: "surprise" }));

/** What a seat the CPU plays adds to the game's setup: its name, how it plays and the extra points its difficulty gives it. */
export function cpuSeat(seat: number, choice: SeatChoice, difficulty: CpuDifficulty, random: () => number = Math.random): Pick<PlayerSetup, "name" | "cpu" | "armyBonus"> {
  const style = choice.style === "surprise" ? CPU_STYLES[Math.floor(random() * CPU_STYLES.length)]!.id : choice.style;
  const cpu: CpuPlayer = { difficulty, army: choice.army, style };
  const armyBonus = cpuArmyBonus(difficulty);
  return { name: `${SEAT_COLOR_NAMES[seat]} CPU`, cpu, ...(armyBonus ? { armyBonus } : {}) };
}
