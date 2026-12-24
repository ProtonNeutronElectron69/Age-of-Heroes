import { contextFor } from "@aoh/content";
import { think } from "@aoh/cpu";
import type { MapDefinition, RulesContext } from "@aoh/rules";
import type { Answer, Question } from "./brain";

/**
 * The CPU's thinking, off the main thread so the camera and the board never stutter while it
 * works out a turn. It keeps the map's board between questions.
 */
const scope = globalThis as unknown as { onmessage: ((e: MessageEvent<Question>) => void) | null; postMessage: (a: Answer) => void };

let board: { key: string; ctx: RulesContext } | null = null;
let lastMap: MapDefinition | null = null;

scope.onmessage = ({ data }) => {
  try {
    // The map comes with the first question about it only.
    if (data.map) lastMap = data.map;
    if (!lastMap) throw new Error("No map to think about");
    if (board?.key !== data.game) board = { key: data.game, ctx: contextFor(lastMap).ctx };
    scope.postMessage({ id: data.id, commands: think(data.state, data.player, board.ctx, data.seed) });
  } catch (e) {
    scope.postMessage({ id: data.id, error: e instanceof Error ? e.message : String(e) });
  }
};
