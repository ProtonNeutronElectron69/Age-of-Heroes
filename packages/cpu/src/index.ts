import { currentDeployment, Rng, waitingOn, type Command, type CpuPlayer, type GameState, type PlayerId, type RulesContext } from "@aoh/rules";
import { Battle } from "./battle";
import { planGlyph } from "./glyphs";
import { planDeploy, planDraft, planTokens } from "./setup";
import { WEIGHTS, type Weights } from "./styles";
import { planTurn } from "./turn";

export { WEIGHTS, type Weights } from "./styles";

/** How a CPU plays when its seat does not say. */
const PLAIN: CpuPlayer = { difficulty: "normal", army: "balanced", style: "balanced" };

/**
 * The next commands for a seat the computer plays: one thing it wants to do (move a figure and
 * attack, place a unit, hand out its tokens), or the end of its turn. Empty when the game is not
 * waiting on it. Ask again once they are played: the dice may have changed everything.
 *
 * `state` should be the game as that player sees it (`stateFromView(viewFor(state, player))`), so
 * the CPU knows no more than a person in its seat. It never reads the game's own dice: what it
 * tries out, and every choice between things as good as each other, uses `seed`.
 */
export function think(state: GameState, player: PlayerId, ctx: RulesContext, seed: number, weights?: Weights): Command[] {
  if (!waitingOn(state).includes(player)) return [];
  const cpu = state.players.find((p) => p.id === player)?.cpu ?? PLAIN;
  const cares = weights ?? WEIGHTS[cpu.style];
  const rng = new Rng(seed);
  // Undo keeps a copy of the game at every move, which trying things out has no use for.
  const plain: GameState = { ...state, rng: rng.int(1, 2 ** 31 - 1), config: { ...state.config, undos: 0 } };
  switch (state.phase) {
    case "draft":
      return [planDraft(plain, player, cpu, rng, ctx)];
    case "deploy":
      return [planDeploy(plain, player, currentDeployment(plain)!.unitId, cares, rng, ctx)];
    case "placeTokens":
      return [planTokens(plain, player, cares, rng, ctx)];
    case "initiative":
      return [{ type: "rollInitiative", player }];
    case "turns": {
      const glyph = planGlyph(plain, player, ctx);
      if (glyph) return [glyph];
      const plan = planTurn(new Battle(plain, player, ctx), cares, rng);
      return plan.length > 0 ? plan : [{ type: "endTurn", player }];
    }
    default:
      return [];
  }
}
