import { contextFor } from "@aoh/content";
import { think } from "@aoh/cpu";
import { stateFromView } from "@aoh/protocol";
import type { Command, GameState, MapDefinition, PlayerView, RulesContext } from "@aoh/rules";

/** What the worker is asked: a seat's next commands, from the game as that seat may see it. */
export interface Question {
  readonly id: number;
  /** Which game this is, so the worker makes its board once. */
  readonly game: string;
  /** Sent with the first question of a game. */
  readonly map?: MapDefinition;
  readonly state: GameState;
  readonly player: string;
  readonly seed: number;
}

export type Answer = { readonly id: number; readonly commands: Command[] } | { readonly id: number; readonly error: string };

let worker: Worker | null = null;
/** The game whose map the worker has. */
let told: MapDefinition | null = null;
let games = 0;
let asked = 0;
const waiting = new Map<number, { resolve: (c: Command[]) => void; reject: (e: Error) => void }>();

function start(): Worker {
  const w = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
  w.onmessage = ({ data }: MessageEvent<Answer>) => {
    const asker = waiting.get(data.id);
    waiting.delete(data.id);
    if ("error" in data) asker?.reject(new Error(data.error));
    else asker?.resolve(data.commands);
  };
  // It could not start (an old browser, a blocked file): everyone waiting falls back to thinking here.
  w.onerror = () => {
    for (const { reject } of waiting.values()) reject(new Error("The CPU's worker failed"));
    waiting.clear();
    broken = true;
    w.terminate();
    worker = null;
  };
  return w;
}
let broken = typeof Worker === "undefined";

/** The rules' board for thinking on the page, made once a map. */
let here: { readonly map: MapDefinition; readonly ctx: RulesContext } | null = null;

/**
 * What a CPU seat wants to do next. `view` is the game as a person in that seat would see it: no
 * rival's tokens or glyphs, and none of the game's dice.
 */
export async function askCpu(map: MapDefinition, view: PlayerView, player: string, seed: number): Promise<Command[]> {
  const state = stateFromView(view);
  if (!broken) {
    try {
      worker ??= start();
      const fresh = told !== map;
      if (fresh) {
        told = map;
        games++;
      }
      const id = ++asked;
      const question: Question = { id, game: String(games), ...(fresh ? { map } : {}), state, player, seed };
      return await new Promise<Command[]>((resolve, reject) => {
        waiting.set(id, { resolve, reject });
        worker!.postMessage(question);
      });
    } catch {
      // Think here instead: slower to draw meanwhile, but the game goes on.
    }
  }
  if (here?.map !== map) here = { map, ctx: contextFor(map).ctx };
  return think(state, player, here.ctx, seed);
}

/** The game is over or left: stop any thinking still going on. */
export function restCpu(): void {
  worker?.terminate();
  worker = null;
  told = null;
  waiting.clear();
}
