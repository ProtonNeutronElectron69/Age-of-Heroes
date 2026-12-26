import { MAX_CPU_PLAYERS, type CpuWish } from "@aoh/content";

/** Who plays a seat, as chosen on the menu. */
export interface SeatChoice extends CpuWish {
  readonly cpu: boolean;
}

/** The first seat is always a person's; the rest start as CPUs. */
export const FIRST_SEATS: readonly SeatChoice[] = Array.from({ length: MAX_CPU_PLAYERS }, (_, i) => ({ cpu: i > 0, army: "balanced", style: "surprise" }));
