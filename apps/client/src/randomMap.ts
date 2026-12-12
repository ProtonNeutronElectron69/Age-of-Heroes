import { MAP_SIZES, generateMap, sizeFits, type MapCover, type MapRelief, type MapSize } from "@aoh/content";
import type { MapDefinition } from "@aoh/rules";
import { useSyncExternalStore } from "react";

/**
 * The random battlefield chosen on the setup screen: its size, ground and cover, and the seed that
 * makes it. Kept in browser storage, so the same map is offered after a visit to the map gallery or
 * the editor, or a reload. The map itself is made from these whenever it is needed.
 */
export interface RandomChoice {
  readonly size: MapSize;
  readonly relief: MapRelief;
  readonly cover: MapCover;
  readonly seed: number;
}

/** The map picker's id for the random battlefield. A made map has its own id (`RANDOM_MAP_PREFIX`). */
export const RANDOM_MAP_ID = "random";

const KEY = "age-of-heroes:random-map:v1";
const SIZES: readonly MapSize[] = ["small", "medium", "large"];
const RELIEFS: readonly MapRelief[] = ["flat", "moderate", "mountainous"];
const COVERS: readonly MapCover[] = ["low", "medium", "high"];

/** A new seed: any whole number up to a billion, so it reads as a short map number. */
export function freshSeed(): number {
  return Math.floor(Math.random() * 1_000_000_000);
}

function load(): RandomChoice {
  const fallback: RandomChoice = { size: "medium", relief: "moderate", cover: "medium", seed: freshSeed() };
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<RandomChoice> | null;
    if (!v) return fallback;
    return {
      size: SIZES.includes(v.size as MapSize) ? (v.size as MapSize) : fallback.size,
      relief: RELIEFS.includes(v.relief as MapRelief) ? (v.relief as MapRelief) : fallback.relief,
      cover: COVERS.includes(v.cover as MapCover) ? (v.cover as MapCover) : fallback.cover,
      seed: Number.isInteger(v.seed) && v.seed! >= 0 ? v.seed! : fallback.seed,
    };
  } catch {
    return fallback;
  }
}

let choice: RandomChoice = load();
const listeners = new Set<() => void>();

export function setRandomChoice(change: Partial<RandomChoice>): void {
  choice = { ...choice, ...change };
  try {
    localStorage.setItem(KEY, JSON.stringify(choice));
  } catch {
    // Kept for this visit only.
  }
  for (const l of listeners) l();
}

export function useRandomChoice(): RandomChoice {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => choice,
  );
}

/** The size to make: the one chosen, or the smallest bigger one that hosts this many players. */
export function sizeFor(size: MapSize, players: number): MapSize {
  if (sizeFits(size, players)) return size;
  return SIZES.find((s) => sizeFits(s, players)) ?? "large";
}

/**
 * Another random battlefield with the same size, ground and cover: a new seed, kept as the choice
 * (so the setup screen offers it too), and the map it makes for up to `players` players.
 */
export function regenerateRandomMap(players: number): MapDefinition {
  setRandomChoice({ seed: freshSeed() });
  return randomMapFor(choice, players);
}

let made: { key: string; map: MapDefinition } | null = null;

/** The random battlefield for these choices and up to `players` players (made once, then kept). */
export function randomMapFor(c: RandomChoice, players: number): MapDefinition {
  const size = sizeFor(c.size, players);
  const most = Math.min(Math.max(2, players), MAP_SIZES[size].maxPlayers);
  const key = `${size}|${c.relief}|${c.cover}|${most}|${c.seed}`;
  if (made?.key !== key) made = { key, map: generateMap({ size, relief: c.relief, cover: c.cover, players: most, seed: c.seed }) };
  return made.map;
}
