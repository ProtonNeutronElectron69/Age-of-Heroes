import { MAPS, buildBoard, contextFor } from "@aoh/content";
import { think } from "@aoh/cpu";
import { stateFromView } from "@aoh/protocol";
import {
  applyCommand,
  cardOf,
  createGame,
  currentDeployment,
  currentDrafter,
  deploymentPlacements,
  draftableCards,
  facingMiddle,
  viewFor,
  type Command,
  type GameSetup,
  type GameState,
  type MapDefinition,
  type PlayerId,
  type RulesContext,
  type Step,
} from "@aoh/rules";
import { loadGame } from "./session";

/** The premade maps that host this many players. */
export function quickMaps(players: number): MapDefinition[] {
  return MAPS.filter((m) => buildBoard(m).board.playerCounts().includes(players));
}

/**
 * Draft picks that build every army at random, each player in turn until nobody can add a unit. They
 * are ordinary picks, so the budget, the start zones and One faction per army hold as in any draft.
 * A unit nobody has yet is taken first, so the armies differ. A CPU drafts the kind of army it was
 * given, as it would in a draft.
 */
export function randomDraft(state: GameState, ctx: RulesContext, random: () => number): Command[] {
  const commands: Command[] = [];
  let s = state;
  while (s.phase === "draft") {
    const player = currentDrafter(s);
    if (!player) break;
    const command = s.players.some((p) => p.id === player && p.cpu)
      ? think(stateFromView(viewFor(s, player)), player, ctx, Math.floor(random() * 2 ** 31))[0]!
      : randomPick(s, player, ctx, random);
    const result = applyCommand(s, command, ctx);
    if (!result.ok) throw new Error(result.error);
    s = result.state;
    commands.push(command);
  }
  return commands;
}

function randomPick(s: GameState, player: PlayerId, ctx: RulesContext, random: () => number): Command {
  const open = draftableCards(s, ctx, player);
  const fresh = open.filter((id) => !s.units.some((u) => u.cardId === id));
  const from = fresh.length > 0 ? fresh : open;
  return { type: "draftPick", player, cardId: from[Math.floor(random() * from.length)]! };
}

/** The deploy commands that place every unit, one after another, on the first free spots of each zone, big figures looking at the battlefield. */
export function deployAll(state: GameState, ctx: RulesContext): Command[] {
  const commands: Command[] = [];
  let s = state;
  while (s.phase === "deploy") {
    const entry = currentDeployment(s);
    if (!entry) break;
    const unit = s.units.find((u) => u.id === entry.unitId)!;
    const card = cardOf(unit, ctx);
    const taken: Step[] = [];
    const placements = unit.figures.map((f) => {
      const choice = facingMiddle(deploymentPlacements(s, entry.player, card, ctx, taken), ctx);
      if (!choice) throw new Error(`No room to deploy ${card.name}`);
      taken.push(...choice.spots);
      return { figureId: f.id, ...choice.placement };
    });
    const command: Command = { type: "deployUnit", player: entry.player, unitId: unit.id, placements };
    const result = applyCommand(s, command, ctx);
    if (!result.ok) throw new Error(result.error);
    s = result.state;
    commands.push(command);
  }
  return commands;
}

/** A quick battle's game: the setup on a premade map picked at random, with every army drafted at random. */
export function quickBattle(setup: Omit<GameSetup, "mapId">, random: () => number = Math.random): { setup: GameSetup; map: MapDefinition; commands: Command[] } {
  const maps = quickMaps(setup.players.length);
  const map = maps[Math.floor(random() * maps.length)];
  if (!map) throw new Error(`No premade map hosts ${setup.players.length} players`);
  const { ctx } = contextFor(map);
  const full: GameSetup = { ...setup, mapId: map.id };
  return { setup: full, map, commands: randomDraft(createGame(full, ctx).state, ctx, random) };
}

/** Start a quick battle on this device: it opens at deployment. Returns an error to show, or null. */
export function startQuickBattle(setup: Omit<GameSetup, "mapId">): string | null {
  try {
    return loadGame(quickBattle(setup));
  } catch (err) {
    return err instanceof Error ? err.message : String(err);
  }
}
