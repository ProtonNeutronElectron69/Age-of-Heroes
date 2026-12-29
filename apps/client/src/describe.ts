import { GLYPHS, glyphEffect } from "@aoh/content";
import { findFigure, gateById, turnsAbout, unitCard, type GameConfig, type GameEvent, type GameState, type PlayerId, type RulesContext, type Step, type TerrainRules, type UnitCard } from "@aoh/rules";

/** Human-readable names for players, units and figures. */
export class Names {
  constructor(
    private readonly state: GameState,
    private readonly ctx: RulesContext,
  ) {}

  player(id: string): string {
    return this.state.players.find((p) => p.id === id)?.name ?? id;
  }

  playerColor(id: string): string {
    return this.state.players.find((p) => p.id === id)?.color ?? "#999";
  }

  card(unitId: string): UnitCard | undefined {
    const unit = this.state.units.find((u) => u.id === unitId);
    return unit ? unitCard(unit, this.ctx) : undefined;
  }

  /** A card's name, for a unit that may no longer be in the game (a draft pick taken back). */
  cardName(cardId: string): string {
    return this.ctx.cards.get(cardId)?.name ?? cardId;
  }

  unit(unitId: string): string {
    return this.card(unitId)?.name ?? unitId;
  }

  /** The unit a figure belongs to now (a mind-controlled figure moves to a new unit). */
  unitOf(figureId: string) {
    return findFigure(this.state, figureId)?.unit;
  }

  /** "Concord Fusiliers 2" for squad figures, the hero's name otherwise. */
  figure(figureId: string): string {
    // A castle gate is attacked like a figure; its id is a scenery id.
    if (!figureId.includes("#")) {
      const gate = gateById(this.ctx, figureId);
      if (gate) return `the ${gate.rules.name.toLowerCase()}`;
    }
    const n = figureId.split("#")[1];
    const card = this.cardOfFigure(figureId);
    const name = card?.name ?? figureId;
    return card && card.figureCount > 1 ? `${name} ${n}` : name;
  }

  /** Short label shown on a figure's token, e.g. "CF2". */
  tokenLabel(figureId: string): string {
    const n = figureId.split("#")[1];
    const card = this.cardOfFigure(figureId);
    const label = card?.tokenLabel ?? "?";
    return card && card.figureCount > 1 ? `${label}${n}` : label;
  }

  cardOfFigure(figureId: string): UnitCard | undefined {
    const unit = this.unitOf(figureId);
    return unit ? unitCard(unit, this.ctx) : undefined;
  }

  /** An ability's printed name, from the figure's card. */
  ability(figureId: string, abilityId: string): string {
    return this.cardOfFigure(figureId)?.abilities.find((a) => a.id === abilityId)?.name ?? abilityId;
  }

  terrain(id: string): string {
    return this.ctx.terrain.get(id)?.name ?? id;
  }
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : /[sx]$/.test(word) ? "es" : "s"}`;

/** One line of the game log, or null for events not worth showing. */
export function describeEvent(e: GameEvent, names: Names): string | null {
  switch (e.type) {
    case "draftStarted":
      return `Draft roll-off: ${names.player(e.order[0]!)} picks first.`;
    case "cardDrafted":
      return `${names.player(e.player)} drafts ${names.cardName(e.cardId)}.`;
    case "draftEnded":
      return "The draft is complete.";
    case "initiativeReady":
      return `${names.player(e.player)} is ready to roll for initiative.`;
    case "deploymentStarted":
      return "Deploy your armies in your start zones.";
    case "unitDeployed":
      return `${names.player(e.player)} deploys ${names.unit(e.unitId)}.`;
    case "startZoneGrown":
      return `${names.player(e.player)}'s start zone grows by ${e.added} ${e.added === 1 ? "hex" : "hexes"} to fit the army.`;
    case "unitNotDeployed":
      return `${names.unit(e.unitId)} cannot fit in ${names.player(e.player)}'s start zone and sits this game out.`;
    case "deploymentEnded":
      return "All armies are on the battlefield.";
    case "roundStarted":
      return `Round ${e.round} begins. Place your activation tokens.`;
    case "tokensPlaced":
      return `${names.player(e.player)} has placed their tokens.`;
    case "initiativeRolled": {
      const rolls = e.rolls
        .map((r) => `${names.player(r.player)} ${r.values.map((v) => (r.bonus ? `${v}+${r.bonus}` : `${v}`)).join(" then ")}`)
        .join(", ");
      return `Initiative: ${rolls}. ${names.player(e.order[0]!)} goes first.`;
    }
    case "tokenRevealed":
      return e.token === "X"
        ? `${names.player(e.player)}'s X token was on ${names.unit(e.unitId)}.`
        : `${names.player(e.player)} reveals token ${e.token} on ${names.unit(e.unitId)}.`;
    case "turnLost":
      return `${names.unit(e.unitId)} has been destroyed, so ${names.player(e.player)} loses turn ${e.token}.`;
    case "turnStarted":
      return null;
    case "figureMoved": {
      let hexes = 0;
      let prev = e.from;
      const footprint = names.cardOfFigure(e.figureId)?.footprint ?? "1";
      for (const s of e.path) {
        if ((s.hex.q !== prev.hex.q || s.hex.r !== prev.hex.r) && !turnsAbout(footprint, prev, s)) hexes++;
        prev = s;
      }
      return hexes === 0 ? `${names.figure(e.figureId)} turns.` : `${names.figure(e.figureId)} moves ${plural(hexes, "hex")}.`;
    }
    case "terrainRoll": {
      const what =
        e.outcome === "destroyed"
          ? "and is destroyed"
          : e.outcome === "slipped"
            ? "and slips"
            : e.outcome === "wounded"
              ? "and is wounded"
              : "and is safe";
      return `${names.figure(e.figureId)} rolls ${e.roll} on ${names.terrain(e.terrain)} ${what}.`;
    }
    case "figureSlid":
      return `${names.figure(e.figureId)} slides.`;
    case "figureFaced":
      // Turning is shown on the board; each press of R would fill the log.
      return null;
    case "attackRolled": {
      const extras = e.notes && e.notes.length > 0 ? ` (${e.notes.join(", ")})` : "";
      const result = `${plural(e.hits, "hit")}, ${plural(e.blocks, "block")}, ${plural(e.wounds, "wound")}${extras}`;
      if (e.ability && e.attackerId) {
        return `${names.figure(e.attackerId)} uses ${names.ability(e.attackerId, e.ability)} on ${names.figure(e.targetId)}: ${result}.`;
      }
      if (e.source === "fall") return `${names.figure(e.targetId)} falls: ${plural(e.wounds, "wound")}.`;
      if (e.source === "passingStrike") {
        return `${names.figure(e.attackerId!)} strikes ${names.figure(e.targetId)} as it walks away: ${plural(e.wounds, "wound")}.`;
      }
      const who = e.attackerId ? names.figure(e.attackerId) : "The swamp";
      return `${who} attacks ${names.figure(e.targetId)}: ${result}.`;
    }
    case "figureWounded":
      return null;
    case "gateWounded":
      return `The castle gate has ${plural(e.total, "wound")}.`;
    case "gateBroken":
      return `${names.figure(e.attackerId)} breaks the castle gate open!`;
    case "figureDestroyed":
      return `${names.figure(e.figureId)} is destroyed.`;
    case "turnEnded":
      return null;
    case "turnTimedOut":
      return `${names.player(e.player)}'s time runs out: the turn of ${names.unit(e.unitId)} ends.`;
    case "moveUndone":
      return `${names.player(e.player)} takes back ${names.figure(e.figureId)}'s move (${plural(e.undosLeft, "undo")} left).`;
    case "roundEnded":
      return `Round ${e.round} is over.`;
    case "playerConceded":
      return `${names.player(e.player)} concedes.`;
    case "playerEliminated":
      return `${names.player(e.player)} is out of the game.`;
    case "draftPassed":
      return `${names.player(e.player)} is done drafting.`;
    case "draftUndone":
      return e.cardId === null
        ? `${names.player(e.player)} goes on drafting.`
        : `${names.player(e.player)} takes back ${names.cardName(e.cardId)}.`;
    case "abilityUsed": {
      // Details normally start with the ability's name; an older one may start with its id.
      const detail = e.detail.startsWith(`${e.ability}:`)
        ? names.ability(e.figureId, e.ability) + e.detail.slice(e.ability.length)
        : e.detail;
      return `${names.figure(e.figureId)}: ${detail}.`;
    }
    case "abilityRoll":
      // Grave Dread: the figure beside it rolls to keep its nerve. Poison: the poisoned figure rolls to shake it off.
      if (e.ability === "grave-dread") {
        return `${names.figure(e.targetId)} faces ${names.figure(e.figureId)}'s ${names.ability(e.figureId, e.ability)}: rolls ${e.roll}, needs ${e.needed}. ${e.success ? "It holds its nerve." : "It loses its nerve!"}`;
      }
      if (e.ability === "caustic-spores") {
        return `${names.figure(e.figureId)} rolls against the poison: ${e.roll}, needs ${e.needed}. ${e.success ? "It shakes it off." : "It takes 1 wound."}`;
      }
      return e.targetId === e.figureId
        ? `${names.figure(e.figureId)} rolls for ${names.ability(e.figureId, e.ability)}: ${e.roll}, needs ${e.needed}. ${e.success ? "Success!" : "No effect."}`
        : `${names.figure(e.figureId)} uses ${names.ability(e.figureId, e.ability)} on ${names.figure(e.targetId)}: rolls ${e.roll}, needs ${e.needed}. ${e.success ? "Success!" : "No effect."}`;
    case "figureHealed":
      return `${names.figure(e.figureId)} is healed (${plural(e.total, "wound")} left).`;
    case "figureRevived":
      return `${names.figure(e.figureId)} returns to the battle.`;
    case "figureControlled":
      return `${names.figure(e.figureId)} now fights for ${names.player(e.player)}.`;
    case "glyphsPlaced":
      return `${plural(e.glyphs.length, "glyph")} ${e.glyphs.length === 1 ? "lies" : "lie"} face down on the battlefield.`;
    case "glyphTaken":
      return e.trap
        ? `${names.figure(e.figureId)} picks up the ${GLYPHS[e.trap].name}: ${glyphEffect(e.trap)}`
        : `${names.figure(e.figureId)} picks up a glyph for ${names.player(e.player)}.`;
    case "glyphUsed":
      return `${names.player(e.player)} uses the ${GLYPHS[e.kind].name} on ${names.unit(e.unitId)}.`;
    case "glyphCancelled":
      return `The ${GLYPHS[e.kind].name} on ${names.unit(e.unitId)} is cancelled.`;
    case "glyphSpent":
      return `The ${GLYPHS[e.kind].name} on ${names.unit(e.unitId)} has had its roll and is spent.`;
    case "curseStruck":
      return `The curse takes ${names.figure(e.figureId)}.`;
    case "gameOver": {
      const winners = e.result.winners.map((w) => names.player(w)).join(" and ");
      return winners ? `${winners} ${e.result.winners.length > 1 ? "share the win" : "wins"}!` : "Nobody wins.";
    }
  }
}

/** Where the camera looks for a line of the log: a spot, or the first of these figures still on the board. */
export interface LogLook {
  readonly at?: Step;
  readonly figures?: readonly string[];
}

/** What a line of the log is about, for the log's filter. */
export type LogKind = "attack" | "move" | "other";

/** One entry of the game log: a round's heading, or a line in its player's colour that may show where it happened. */
export type LogEntry =
  | { readonly kind: "round"; readonly text: string }
  | { readonly kind: LogKind; readonly text: string; readonly player: PlayerId | null; readonly look: LogLook | null };

/** The figure an event is mostly about: the one that acted, or the one it happened to. */
function eventFigure(e: GameEvent): string | null {
  switch (e.type) {
    case "figureMoved":
    case "figureSlid":
    case "terrainRoll":
    case "figureWounded":
    case "figureDestroyed":
    case "figureHealed":
    case "figureRevived":
    case "figureFaced":
    case "figureControlled":
    case "curseStruck":
    case "glyphTaken":
    case "abilityUsed":
    case "abilityRoll":
    case "moveUndone":
      return e.figureId;
    case "attackRolled":
      return e.attackerId ?? e.targetId;
    case "gateBroken":
      return e.attackerId;
    default:
      return null;
  }
}

const ATTACKS: ReadonlySet<GameEvent["type"]> = new Set(["attackRolled", "abilityRoll", "gateWounded", "gateBroken", "figureDestroyed", "curseStruck"]);
const MOVES: ReadonlySet<GameEvent["type"]> = new Set(["figureMoved", "figureSlid", "terrainRoll", "moveUndone", "unitDeployed"]);

/** Where an event happened, for the camera. */
function eventLook(e: GameEvent): LogLook | null {
  switch (e.type) {
    case "figureMoved":
      return { at: e.path[e.path.length - 1] ?? e.from, figures: [e.figureId] };
    case "figureSlid":
      return { at: e.to, figures: [e.figureId] };
    case "figureRevived":
      return { at: e.at, figures: [e.figureId] };
    case "unitDeployed":
      return e.placements[0] ? { at: e.placements[0] } : null;
    case "attackRolled":
      // A gate's id is no figure: look at its attacker.
      return e.gate ? (e.attackerId ? { figures: [e.attackerId] } : null) : { figures: [e.targetId, ...(e.attackerId ? [e.attackerId] : [])] };
    case "abilityRoll":
      return { figures: [e.targetId, e.figureId] };
    case "abilityUsed":
      return { figures: [...(e.targetId ? [e.targetId] : []), e.figureId] };
    default: {
      const figure = eventFigure(e);
      return figure ? { figures: [figure] } : null;
    }
  }
}

/** The game log's entry for an event, or null for events not worth showing. */
export function logEntry(e: GameEvent, names: Names): LogEntry | null {
  if (e.type === "roundStarted") return { kind: "round", text: `Round ${e.round}` };
  const text = describeEvent(e, names);
  if (text === null) return null;
  const figure = eventFigure(e);
  const player = "player" in e && typeof e.player === "string" ? e.player : figure ? (names.unitOf(figure)?.owner ?? null) : null;
  return { kind: ATTACKS.has(e.type) ? "attack" : MOVES.has(e.type) ? "move" : "other", text, player, look: eventLook(e) };
}

/**
 * What a special terrain does, in plain words, from its rules data. Null for standard terrain.
 * Without a game's `config` it describes the rules of a new game.
 */
export function terrainEffect(t: TerrainRules, config?: Pick<GameConfig, "iceSlip">): string | null {
  if (t.category !== "special") return null;
  const parts: string[] = [];
  if (t.stopGroup) parts.push("Stepping in from dry ground ends the figure's move.");
  if (t.moveCost && t.moveCost > 1) parts.push(`Each hex costs ${t.moveCost} move.`);
  if (t.endTurnRoll) {
    parts.push(
      `A figure that ends its turn here rolls a d20: on 1 to ${t.endTurnRoll.woundOnOrBelow} it takes ${t.endTurnRoll.wounds} ${t.endTurnRoll.wounds === 1 ? "wound" : "wounds"}.`,
    );
  } else if (t.endTurnSelfAttack) {
    const { attackDice, defenseDice } = t.endTurnSelfAttack;
    parts.push(
      `A figure that ends its turn here rolls ${attackDice} attack ${attackDice === 1 ? "die" : "dice"} against itself, with ${defenseDice} defense.`,
    );
  }
  if (t.entryDestroyOnOrBelow) {
    parts.push(`Each time a figure enters, roll a d20: on 1 to ${t.entryDestroyOnOrBelow} it is destroyed.`);
  }
  if (t.slip && (!config || config.iceSlip === "stop")) {
    parts.push(
      `Each time a single-hex figure enters, roll a d20: on 1 to ${t.slip.stopOnOrBelow ?? t.slip.onOrBelow} it slips and stops there, and can do nothing more this turn.`,
    );
  } else if (t.slip) {
    parts.push(
      `Each time a figure enters, roll a d20: on 1 to ${t.slip.onOrBelow} it slides ${t.slip.slideHexes} more ${t.slip.slideHexes === 1 ? "hex" : "hexes"} and stops.`,
    );
  }
  if (t.stayOnBonusMove) {
    parts.push(`A figure that starts, moves and ends its turn only on this terrain gets +${t.stayOnBonusMove} move.`);
  }
  return parts.length > 0 ? parts.join(" ") : null;
}
