import { DEFENSE_DIE, countFaces, rollDice } from "../dice";
import { hexDistance, isAdjacent } from "../hex";
import { Rng } from "../rng";
import type { Ability, UnitCard } from "../schema";
import { isSquad } from "../schema";
import { faceTowardsMiddle } from "./facing";
import { figureSpots, placementSpots } from "./placement";
import { unitCard, type Occupant } from "./queries";
import { figureHealed, reviveFigure, woundFigure } from "./rounds";
import type { FigureState, GameEvent, GameState, RulesContext, Step, UnitState } from "./types";

/**
 * Special abilities. Cards name their abilities by id (with tunable numbers
 * in `params`); the code for each id lives here and is called from the rule
 * steps it changes.
 *
 * Ability ids:
 * - Movement: flying, trample, smoke-step, war-drums (aura), corpse-feast (a move after a kill),
 *   amphibious (wades through water and swamp, and swamp never wounds it)
 * - Attack bonuses: massed-volley, grove-song (aura), command-the-dead (aura), hive-command (aura), charge,
 *   pack-hunt, duelist, steady-aim, longshot, bloodrage, fury, smite-the-unholy, piercing (one fewer defense die),
 *   numbing-glare (a d20 before the attack; on a success the target rolls no defense dice)
 * - Defense bonuses: rally-the-line (aura), deflector-field (aura), hidden-in-the-leaves, moss-armor, brace, shield-wall,
 *   bog-skin (on water or swamp, and swamp never wounds it)
 * - Who can be attacked: will-o-wisp (not from afar), challenge (neighbours must attack this figure)
 * - Reactions: answering-blade, thick-hide, salvage-protocol, soul-reap, reboot, pin (no move next turn),
 *   shove (push back 1 hex), last-stand (strike back when destroyed), volatile-core (bursts when destroyed)
 * - End of turn: field-dressing, reassemble, regrowth, mending-hymn, spawn-pool (if the squad did not attack)
 * - Special actions (used instead of a normal attack): ember-spit, mortar-barrage, arc-lightning (area attacks),
 *   lantern-gaze (mind control), grapple-line (pull an enemy close; with `attackAfter`, before a normal attack), fae-step (swap places with a friend)
 *
 * Added with the second ability drop (each is used once in the roster; see RULES.md):
 * - More attacks: blood-surge (a d20 after a normal attack for one more), second-arrow (one more after a kill),
 *   twin-cannons (two normal attacks if it has not moved)
 * - Special actions aimed at a figure (`attack` with `ability`): life-tap (drain), constrict (a d20 to destroy),
 *   circle-cut (hit every enemy next to it)
 * - Powers (`power` command): hurl (throw an enemy), quake-stomp (wound and root everything next to it),
 *   fire-breath (a line of fire), bonecall (bring back a fallen Orc or Undead), call-to-arms (a squad takes a turn next)
 * - Movement: blink (teleport), treewalk (forest to forest), phase-walk (through figures, no passing strikes),
 *   mag-lock-boots (climb any height, never fall), wings-of-refuge (carry a friend while flying)
 * - Reactions and defence: grave-dread (enemies beside it may lose their nerve), mist-form (dodge ranged attacks),
 *   shieldbearers (take a hero's wound), second-wind (once a game, a hero stays up), lurk (attack what ends a move
 *   beside it in water or swamp), harry (passing strikes become full attacks)
 * - Attacks that reach further: bolt-through (the bolt hits the next figure behind), spotters-call (shoot what a friend sees),
 *   caustic-spores (poison that wounds over the victim's next turns)
 *
 * Added with Elemental Fracture (each ignores its own terrain's hazard and has a bonus while it stands on it):
 * - Water: ebb-and-flow (wades through water; a short move through water after attacking from it),
 *   current-walk (wades through water; from water, one step may reach any water hex within reach)
 * - Lava (lava never destroys them): kindling (fallen figures return beside one standing in lava),
 *   molten-heart (heals at the end of its turn in lava)
 * - Ice (never slip): frozen-shell (1 less wound from each attack on ice), frostbite (on ice or snow, its wounds pin)
 * - Swamp (swamp never wounds them): fen-haze (on swamp, out of reach of everything from afar, blasts too), festering-touch
 *   (on swamp, its attacks poison)
 * - Anywhere: restoring-tide (heals the most wounded other friendly Elemental near it), searing-hide (burns
 *   an adjacent attacker), bitter-cold (enemies near it have less Move), choking-miasma (enemies next to it
 *   cannot use special actions or powers)
 *
 * Added with the Wildlands Beasts:
 * - Movement: swimmer (a trait like flying: water and swamp cost part of a Move and never stop or wound it),
 *   pounce (leap over anything instead of walking), blood-scent (more Move near a wounded enemy),
 *   back-to-perch (after attacking, a flight back to where the turn began),
 *   carry-off (a flyer takes an enemy with it, instead of attacking)
 * - Attack: sea-ice-hunter (on ice, snow or water; never slips, and wades through water), stampede (after a run-up,
 *   harder and with a push back), death-roll (d20s after a wound, each success one more)
 * - Defense: herd-mother (aura for friendly Beasts), huddle (each squadmate beside it; never slips),
 *   spiteful-tusks (strikes back when wounded)
 */

/** Species that Smite the Unholy is aimed at. */
export const UNHOLY_SPECIES: readonly string[] = ["Undead", "Oni"];

/** Terrain that Mire Skin and the Spawning Pool count as wet. */
export const WET_TERRAIN: readonly string[] = ["water", "swamp"];

/** Does any of these spots stand on water or swamp? */
export function onWetTerrain(spots: readonly Step[], ctx: RulesContext): boolean {
  return spots.some((s) => WET_TERRAIN.includes(ctx.board.surfaceAt(s.hex, s.elevation)?.terrain ?? ""));
}

/** Does any of these spots stand on this terrain? A figure on several hexes stands on it if any of them does. */
export function standsOn(spots: readonly Step[], terrain: string, ctx: RulesContext): boolean {
  return spots.some((s) => ctx.board.surfaceAt(s.hex, s.elevation)?.terrain === terrain);
}

/** Swamp never wounds a figure with Long Strides (amphibious), Mire Skin (bog-skin), Lurk, Fen Haze, Festering Touch or Swimmer. */
export function ignoresSwamp(card: UnitCard): boolean {
  return ["amphibious", "bog-skin", "lurk", "fen-haze", "festering-touch", "swimmer"].some((id) => hasAbility(card, id));
}

/** Lava never destroys a figure with Kindling or Molten Heart. */
export function lavaProof(card: UnitCard): boolean {
  return hasAbility(card, "kindling") || hasAbility(card, "molten-heart");
}

/** A figure with Frozen Shell, Frostbite, Sea Ice Hunter or Huddle never slips on ice. */
export function neverSlips(card: UnitCard): boolean {
  return ["frozen-shell", "frostbite", "sea-ice-hunter", "huddle"].some((id) => hasAbility(card, id));
}

/**
 * The terrains a figure wades through as open ground: Long Strides and Swimmer (water and swamp),
 * Ebb and Flow, Current Walk and Sea Ice Hunter (water).
 */
export function wadesThrough(card: UnitCard): ReadonlySet<string> {
  if (hasAbility(card, "amphibious") || hasAbility(card, "swimmer")) return new Set(WET_TERRAIN);
  if (["ebb-and-flow", "current-walk", "sea-ice-hunter"].some((id) => hasAbility(card, id))) return new Set(["water"]);
  return new Set();
}

/** How many hexes of water or swamp a figure swims for 1 Move: more than 1 only for a Swimmer. */
export function swimPace(card: UnitCard): number {
  const swimmer = abilityOf(card, "swimmer");
  return swimmer ? param(swimmer, "hexesPerMove", 2) : 1;
}

export function abilityOf(card: UnitCard, id: string): Ability | undefined {
  return card.abilities.find((a) => a.id === id);
}

/** Does this card have the ability? */
export function hasAbility(card: UnitCard, id: string): boolean {
  return abilityOf(card, id) !== undefined;
}

export function param(ability: Ability | undefined, key: string, fallback: number): number {
  return ability?.params?.[key] ?? fallback;
}

/** A figure on the battlefield with everything abilities need to know about it. */
export interface Combatant {
  readonly unit: UnitState;
  readonly figure: FigureState;
  readonly card: UnitCard;
  readonly spots: Step[];
}

export function combatant(unit: UnitState, figure: FigureState, ctx: RulesContext): Combatant {
  const card = unitCard(unit, ctx)!;
  return { unit, figure, card, spots: figureSpots(figure, card.footprint, card.height, ctx) };
}

export function spotDistance(a: readonly Step[], b: readonly Step[]): number {
  let best = Infinity;
  for (const x of a) for (const y of b) best = Math.min(best, hexDistance(x.hex, y.hex));
  return best;
}

/** Living figures of one player (other than `except`) whose card has the ability. */
function friendsWith(state: GameState, owner: string, id: string, ctx: RulesContext, except?: string): Combatant[] {
  const result: Combatant[] = [];
  for (const unit of state.units) {
    if (unit.owner !== owner) continue;
    const card = unitCard(unit, ctx);
    if (!card || !hasAbility(card, id)) continue;
    for (const figure of unit.figures) {
      if (figure.destroyed || !figure.position || figure.id === except) continue;
      result.push(combatant(unit, figure, ctx));
    }
  }
  return result;
}

// ---------------------------------------------------------------------------
// Attack and defense modifiers

export interface Modifiers {
  attack: number;
  defense: number;
  notes: string[];
}

/**
 * Extra dice from abilities for one attack. Auras of the same
 * kind do not stack: a figure gets each named bonus at most once.
 */
export function abilityModifiers(
  state: GameState,
  ctx: RulesContext,
  attacker: Combatant,
  defender: Combatant,
  distance: number,
): Modifiers {
  const mods: Modifiers = { attack: 0, defense: 0, notes: [] };
  const add = (kind: "attack" | "defense", amount: number, name: string) => {
    if (amount <= 0) return;
    mods[kind] += amount;
    mods.notes.push(`${name} +${amount} ${kind}`);
  };

  // Massed Volley: the third (or later) attack by the same squad on one target this turn.
  const volley = abilityOf(attacker.card, "massed-volley");
  if (volley && state.active) {
    const squadmates = new Set(attacker.unit.figures.map((f) => f.id));
    const earlier = state.active.attackLog.filter(
      (a) => squadmates.has(a.attackerId) && a.targetId === defender.figure.id,
    ).length;
    if (earlier + 1 >= param(volley, "attacks", 3)) add("attack", param(volley, "bonus", 2), volley.name);
  }

  // Grove Song: other friendly Elves near the singer attack harder.
  if (attacker.card.species === "Elf") {
    const singer = friendsWith(state, attacker.unit.owner, "grove-song", ctx, attacker.figure.id).find(
      (s) => spotDistance(s.spots, attacker.spots) <= param(abilityOf(s.card, "grove-song"), "range", 3),
    );
    if (singer) {
      const a = abilityOf(singer.card, "grove-song")!;
      add("attack", param(a, "bonus", 1), a.name);
    }
  }

  // Command the Dead: other friendly Undead near the necromancer attack harder.
  if (attacker.card.species === "Undead") {
    const master = friendsWith(state, attacker.unit.owner, "command-the-dead", ctx, attacker.figure.id).find(
      (s) => spotDistance(s.spots, attacker.spots) <= param(abilityOf(s.card, "command-the-dead"), "range", 4),
    );
    if (master) {
      const a = abilityOf(master.card, "command-the-dead")!;
      add("attack", param(a, "bonus", 1), a.name);
    }
  }

  // Hive Command: other friendly Aliens near the overmind attack harder.
  if (attacker.card.species === "Alien") {
    const master = friendsWith(state, attacker.unit.owner, "hive-command", ctx, attacker.figure.id).find(
      (s) => spotDistance(s.spots, attacker.spots) <= param(abilityOf(s.card, "hive-command"), "range", 3),
    );
    if (master) {
      const a = abilityOf(master.card, "hive-command")!;
      add("attack", param(a, "bonus", 1), a.name);
    }
  }

  const moved = state.active?.moved.includes(attacker.figure.id) ?? false;

  // Charge: a melee attack straight after moving.
  const charge = abilityOf(attacker.card, "charge");
  if (charge && distance <= 1 && moved) add("attack", param(charge, "bonus", 1), charge.name);

  // Steady Aim: the figure has not moved this turn.
  const aim = abilityOf(attacker.card, "steady-aim");
  if (aim && !moved) add("attack", param(aim, "bonus", 1), aim.name);

  // Longshot: a distant target.
  const longshot = abilityOf(attacker.card, "longshot");
  if (longshot && distance >= param(longshot, "minDistance", 5)) add("attack", param(longshot, "bonus", 1), longshot.name);

  // Pack Hunt: another figure of the same squad is next to the target.
  const pack = abilityOf(attacker.card, "pack-hunt");
  if (pack) {
    const flanked = attacker.unit.figures.some(
      (f) =>
        f.id !== attacker.figure.id &&
        !f.destroyed &&
        f.position &&
        spotDistance(figureSpots(f, attacker.card.footprint, attacker.card.height, ctx), defender.spots) <= 1,
    );
    if (flanked) add("attack", param(pack, "bonus", 1), pack.name);
  }

  // Duelist: a melee attack on a hero.
  const duelist = abilityOf(attacker.card, "duelist");
  if (duelist && distance <= 1 && !isSquad(defender.card)) add("attack", param(duelist, "bonus", 1), duelist.name);

  // Bloodrage: the squad has lost at least one figure.
  const rage = abilityOf(attacker.card, "bloodrage");
  if (rage && attacker.unit.figures.some((f) => f.destroyed)) add("attack", param(rage, "bonus", 1), rage.name);

  // Fury: the figure is wounded.
  const fury = abilityOf(attacker.card, "fury");
  if (fury && attacker.figure.wounds > 0) add("attack", param(fury, "bonus", 1), fury.name);

  // Sea Ice Hunter: at home on ice, snow and water.
  const seaIce = abilityOf(attacker.card, "sea-ice-hunter");
  if (seaIce && ["ice", "snow", "water"].some((t) => standsOn(attacker.spots, t, ctx))) add("attack", param(seaIce, "bonus", 1), seaIce.name);

  // Stampede: a run-up before the attack.
  const stampede = stampedeOf(state, attacker);
  if (stampede && distance <= 1) add("attack", param(stampede, "bonus", 1), stampede.name);

  // Smite the Unholy: against the undead and demons.
  const smite = abilityOf(attacker.card, "smite-the-unholy");
  if (smite && UNHOLY_SPECIES.includes(defender.card.species)) add("attack", param(smite, "bonus", 2), smite.name);

  // Shield Wall: a squadmate stands next to the defender.
  const wall = abilityOf(defender.card, "shield-wall");
  if (wall) {
    const braced = defender.unit.figures.some(
      (f) =>
        f.id !== defender.figure.id &&
        !f.destroyed &&
        f.position &&
        spotDistance(figureSpots(f, defender.card.footprint, defender.card.height, ctx), defender.spots) <= 1,
    );
    if (braced) add("defense", param(wall, "bonus", 1), wall.name);
  }

  // Huddle: each squadmate next to the defender counts, up to a limit.
  const huddle = abilityOf(defender.card, "huddle");
  if (huddle) {
    const beside = defender.unit.figures.filter(
      (f) =>
        f.id !== defender.figure.id &&
        !f.destroyed &&
        f.position &&
        spotDistance(figureSpots(f, defender.card.footprint, defender.card.height, ctx), defender.spots) <= 1,
    ).length;
    add("defense", Math.min(param(huddle, "most", 3), beside) * param(huddle, "bonus", 1), huddle.name);
  }

  // Herd Mother: other friendly Beasts near the matriarch defend better.
  if (defender.card.species === "Beast") {
    const mother = friendsWith(state, defender.unit.owner, "herd-mother", ctx, defender.figure.id).find(
      (s) => spotDistance(s.spots, defender.spots) <= param(abilityOf(s.card, "herd-mother"), "range", 3),
    );
    if (mother) {
      const a = abilityOf(mother.card, "herd-mother")!;
      add("defense", param(a, "bonus", 1), a.name);
    }
  }

  // Rally the Line: friendly Disciplined squads near the commander defend better.
  if (isSquad(defender.card) && defender.card.personality === "Disciplined") {
    const leader = friendsWith(state, defender.unit.owner, "rally-the-line", ctx, defender.figure.id).find(
      (s) => spotDistance(s.spots, defender.spots) <= param(abilityOf(s.card, "rally-the-line"), "range", 4),
    );
    if (leader) {
      const a = abilityOf(leader.card, "rally-the-line")!;
      add("defense", param(a, "bonus", 1), a.name);
    }
  }

  // Deflector Field: friends next to the guardian are shielded from long-range attacks.
  const shield = friendsWith(state, defender.unit.owner, "deflector-field", ctx, defender.figure.id).find((s) => {
    const a = abilityOf(s.card, "deflector-field");
    return spotDistance(s.spots, defender.spots) <= 1 && distance >= param(a, "minDistance", 3);
  });
  if (shield) {
    const a = abilityOf(shield.card, "deflector-field")!;
    add("defense", param(a, "bonus", 1), a.name);
  }

  // Hidden in the Leaves: in forest, hard to hit from afar.
  const leaves = abilityOf(defender.card, "hidden-in-the-leaves");
  if (leaves && distance >= param(leaves, "minDistance", 4)) {
    const inForest = defender.spots.some((s) => ctx.board.surfaceAt(s.hex, s.elevation)?.terrain === "forest");
    if (inForest) add("defense", param(leaves, "bonus", 2), leaves.name);
  }

  // Moss Armor: thick hide against distant attacks.
  const moss = abilityOf(defender.card, "moss-armor");
  if (moss && distance >= param(moss, "minDistance", 4)) add("defense", param(moss, "bonus", 1), moss.name);

  // Mire Skin: hard to hit while half sunk in water or swamp.
  const bog = abilityOf(defender.card, "bog-skin");
  if (bog && onWetTerrain(defender.spots, ctx)) add("defense", param(bog, "bonus", 2), bog.name);

  // Brace: set against an enemy that charged in this turn.
  const brace = abilityOf(defender.card, "brace");
  if (brace && distance <= 1 && state.active?.moved.includes(attacker.figure.id)) {
    add("defense", param(brace, "bonus", 2), brace.name);
  }

  // Piercing: the target rolls fewer defense dice.
  const piercing = abilityOf(attacker.card, "piercing");
  if (piercing) {
    const cut = param(piercing, "reduce", 1);
    mods.defense -= cut;
    mods.notes.push(`${piercing.name} -${cut} defense`);
  }
  return mods;
}

/** Stampede, if this figure now stands far enough from where it began the turn for it to count. */
export function stampedeOf(state: GameState, attacker: Combatant): Ability | undefined {
  const stampede = abilityOf(attacker.card, "stampede");
  const began = state.active?.startedAt?.[attacker.figure.id];
  if (!stampede || !began || !attacker.figure.position) return undefined;
  return hexDistance(began.hex, attacker.figure.position.hex) >= param(stampede, "distance", 3) ? stampede : undefined;
}

/**
 * Why abilities stop `attacker` from targeting `target` with an attack or a
 * special action, or null. Will-o'-the-Wisp cannot be targeted from afar, and
 * a figure next to an enemy with Challenge may only attack that enemy.
 */
export function targetingProblem(
  state: GameState,
  ctx: RulesContext,
  attacker: Combatant,
  target: Combatant,
  distance: number,
): string | null {
  const wisp = abilityOf(target.card, "will-o-wisp");
  if (wisp && distance > param(wisp, "maxDistance", 4)) {
    return `${wisp.name}: it cannot be targeted from more than ${param(wisp, "maxDistance", 4)} hexes away`;
  }
  // Fen Haze: in the swamp's haze, it cannot be targeted from afar.
  const haze = abilityOf(target.card, "fen-haze");
  if (haze && distance > param(haze, "maxDistance", 2) && standsOn(target.spots, "swamp", ctx)) {
    return `${haze.name}: in the swamp it cannot be targeted from more than ${param(haze, "maxDistance", 2)} hexes away`;
  }
  const challengers: Combatant[] = [];
  for (const unit of state.units) {
    if (unit.owner === attacker.unit.owner) continue;
    const card = unitCard(unit, ctx);
    if (!card || !hasAbility(card, "challenge")) continue;
    for (const figure of unit.figures) {
      if (figure.destroyed || !figure.position) continue;
      const c = combatant(unit, figure, ctx);
      if (spotDistance(c.spots, attacker.spots) <= 1) challengers.push(c);
    }
  }
  if (challengers.length > 0 && !challengers.some((c) => c.figure.id === target.figure.id)) {
    const c = challengers[0]!;
    return `${abilityOf(c.card, "challenge")!.name}: it must attack ${c.card.name} first`;
  }
  return null;
}

/**
 * Fen Haze: a figure in the swamp's haze is out of reach of anything from further away than its
 * ability allows: attacks and special actions aimed at it (`targetingProblem`), and the splash of
 * blasts, flames along a row and bolts flying on that would catch it.
 */
export function hazeHides(from: Combatant, target: Combatant, ctx: RulesContext): boolean {
  const haze = abilityOf(target.card, "fen-haze");
  return haze !== undefined && standsOn(target.spots, "swamp", ctx) && spotDistance(from.spots, target.spots) > param(haze, "maxDistance", 2);
}

/**
 * Move changed by auras for a figure starting a move: War Drums (other friendly Orcs near the drummer
 * get more), Blood Scent (more with a wounded enemy near) and Bitter Cold (enemies near the frostcaller
 * get less). Each counts once, however many are near.
 */
export function moveBonus(state: GameState, ctx: RulesContext, mover: Combatant): { bonus: number; notes: string[] } {
  let bonus = 0;
  const notes: string[] = [];
  if (mover.card.species === "Orc") {
    const drummer = friendsWith(state, mover.unit.owner, "war-drums", ctx, mover.figure.id).find(
      (s) => spotDistance(s.spots, mover.spots) <= param(abilityOf(s.card, "war-drums"), "range", 3),
    );
    if (drummer) {
      const a = abilityOf(drummer.card, "war-drums")!;
      bonus += param(a, "move", 2);
      notes.push(`${a.name} +${param(a, "move", 2)} move`);
    }
  }
  const scent = abilityOf(mover.card, "blood-scent");
  if (scent && woundedEnemyWithin(state, ctx, mover, param(scent, "range", 8))) {
    bonus += param(scent, "move", 2);
    notes.push(`${scent.name} +${param(scent, "move", 2)} move`);
  }
  const cold = enemiesWith(state, mover.unit.owner, "bitter-cold", ctx).find(
    (s) => spotDistance(s.spots, mover.spots) <= param(abilityOf(s.card, "bitter-cold"), "range", 2),
  );
  if (cold) {
    const a = abilityOf(cold.card, "bitter-cold")!;
    bonus -= param(a, "move", 2);
    notes.push(`${a.name} -${param(a, "move", 2)} move`);
  }
  return { bonus, notes };
}

/** Is a wounded enemy figure within this many hexes? */
function woundedEnemyWithin(state: GameState, ctx: RulesContext, from: Combatant, range: number): boolean {
  return state.units.some(
    (u) =>
      u.owner !== from.unit.owner &&
      u.figures.some((f) => !f.destroyed && f.position && f.wounds > 0 && spotDistance(combatant(u, f, ctx).spots, from.spots) <= range),
  );
}

/** Living figures of every other player whose card has the ability. */
function enemiesWith(state: GameState, owner: string, id: string, ctx: RulesContext): Combatant[] {
  const owners = new Set(state.units.map((u) => u.owner).filter((o) => o !== owner));
  return [...owners].flatMap((o) => friendsWith(state, o, id, ctx));
}

/**
 * Choking Miasma: why a figure next to an enemy with it cannot use a special action or a power, or null.
 */
export function miasmaProblem(state: GameState, ctx: RulesContext, actor: Combatant): string | null {
  const choker = enemiesWith(state, actor.unit.owner, "choking-miasma", ctx).find((s) => spotDistance(s.spots, actor.spots) <= 1);
  if (!choker) return null;
  return `${abilityOf(choker.card, "choking-miasma")!.name}: next to ${choker.card.name} it cannot use special actions or powers`;
}

/** Is this figure pinned (it cannot move this turn)? */
export function isPinned(state: GameState, figureId: string): boolean {
  return state.pinned?.includes(figureId) ?? false;
}

/**
 * Wounds after defensive abilities that reduce damage (Thick Hide; Mist Form, which needs a shield among
 * the defense dice; Frozen Shell, on ice).
 */
export function reduceWounds(
  defender: Combatant,
  distance: number,
  wounds: number,
  notes: string[],
  blocks: number,
  ctx: RulesContext,
): number {
  const mist = abilityOf(defender.card, "mist-form");
  if (mist && wounds > 0 && blocks > 0 && distance >= param(mist, "minDistance", 2)) {
    notes.push(`${mist.name}: no wounds`);
    return 0;
  }
  const hide = hasAbility(defender.card, "thick-hide") ? abilityOf(defender.card, "thick-hide") : undefined;
  if (hide && wounds > 0 && distance >= param(hide, "minDistance", 3)) {
    const cut = Math.min(wounds, param(hide, "reduce", 1));
    notes.push(`${hide.name} -${cut} wound${cut === 1 ? "" : "s"}`);
    return wounds - cut;
  }
  const shell = abilityOf(defender.card, "frozen-shell");
  if (shell && wounds > 0 && standsOn(defender.spots, "ice", ctx)) {
    const cut = Math.min(wounds, param(shell, "reduce", 1));
    notes.push(`${shell.name} -${cut} wound${cut === 1 ? "" : "s"}`);
    return wounds - cut;
  }
  return wounds;
}

/**
 * Shieldbearers: a friendly figure with the ability next to a hero that is about to take wounds
 * from an attack, which takes one of them. The hero must be of another unit.
 */
export function shieldbearerFor(state: GameState, ctx: RulesContext, defender: Combatant): Combatant | undefined {
  if (defender.card.figureCount !== 1) return undefined;
  return friendsWith(state, defender.unit.owner, "shieldbearers", ctx).find(
    (c) => c.unit.id !== defender.unit.id && spotDistance(c.spots, defender.spots) <= 1,
  );
}

/** Reactions after an attack has been resolved against a defender. */
export function afterAttack(
  state: GameState,
  ctx: RulesContext,
  rng: Rng,
  attacker: Combatant,
  defender: Combatant,
  distance: number,
  hits: number,
  blocks: number,
  wounds: number,
  events: GameEvent[],
): void {
  // Death Roll: a wounded Small or Medium figure is dragged round and round, a wound each time, until a roll fails.
  const death = abilityOf(attacker.card, "death-roll");
  if (death && wounds > 0 && distance <= 1 && !attacker.figure.destroyed && (defender.card.size === "small" || defender.card.size === "medium")) {
    const needed = param(death, "needed", 11);
    while (!defender.figure.destroyed) {
      const roll = rng.d20();
      const success = roll >= needed;
      events.push({ type: "abilityRoll", ability: death.id, figureId: attacker.figure.id, targetId: defender.figure.id, roll, needed, success });
      if (!success) break;
      woundFigure(state, defender.unit, defender.figure, param(death, "wounds", 1), defender.card.life, "attack", attacker.unit.owner, events, ctx);
    }
  }

  // Pin: a figure wounded (and still standing) cannot move on its next turn.
  // Frostbite does the same while the attacker stands on ice or snow.
  const frost = abilityOf(attacker.card, "frostbite");
  const frozen = frost && (standsOn(attacker.spots, "ice", ctx) || standsOn(attacker.spots, "snow", ctx));
  const pin = abilityOf(attacker.card, "pin") ?? (frozen ? frost : undefined);
  if (pin && wounds > 0 && !defender.figure.destroyed && !isPinned(state, defender.figure.id)) {
    state.pinned = [...(state.pinned ?? []), defender.figure.id];
    events.push({
      type: "abilityUsed",
      ability: pin.id,
      figureId: attacker.figure.id,
      targetId: defender.figure.id,
      detail: `${pin.name}: ${defender.card.name} cannot move on its next turn`,
    });
  }

  // Caustic Spores: a figure struck by at least one skull is poisoned for its unit's next turns.
  // Festering Touch does the same while the attacker stands on swamp.
  const fester = abilityOf(attacker.card, "festering-touch");
  const spores = abilityOf(attacker.card, "caustic-spores") ?? (fester && standsOn(attacker.spots, "swamp", ctx) ? fester : undefined);
  if (spores && hits > 0 && !defender.figure.destroyed) {
    const turns = param(spores, "turns", 2);
    const entry = {
      figureId: defender.figure.id,
      turnsLeft: turns,
      woundOnOrBelow: param(spores, "woundOnOrBelow", 7),
      ...(state.config.scoring === "battle" ? { by: attacker.unit.owner } : {}),
    };
    state.poisoned = [...(state.poisoned ?? []).filter((p) => p.figureId !== defender.figure.id), entry];
    events.push({
      type: "abilityUsed",
      ability: spores.id,
      figureId: attacker.figure.id,
      targetId: defender.figure.id,
      detail: `${spores.name}: ${defender.card.name} is poisoned`,
    });
  }

  // Volatile Core: a destroyed machine bursts, hitting every figure next to where it stood.
  const core = abilityOf(defender.card, "volatile-core");
  if (core && defender.figure.destroyed && defender.unit.figures.includes(defender.figure)) {
    for (const unit of state.units) {
      const card = unitCard(unit, ctx);
      if (!card) continue;
      for (const figure of unit.figures) {
        if (figure.destroyed || !figure.position || figure.id === defender.figure.id) continue;
        if (spotDistance(figureSpots(figure, card.footprint, card.height, ctx), defender.spots) > 1) continue;
        const dice = rollDice(rng, DEFENSE_DIE, param(core, "defenseDice", 1));
        const safe = countFaces(dice, "shield") > 0;
        events.push({
          type: "abilityUsed",
          ability: core.id,
          figureId: defender.figure.id,
          targetId: figure.id,
          defense: dice,
          wounds: safe ? 0 : param(core, "wounds", 1),
          detail: safe ? `${core.name}: ${card.name} shields itself` : `${core.name}: ${card.name} takes 1 wound`,
        });
        if (!safe) woundFigure(state, unit, figure, param(core, "wounds", 1), card.life, "ability", defender.unit.owner, events);
      }
    }
  }

  // Reboot: a destroyed machine may get straight back up where it fell.
  const reboot = abilityOf(defender.card, "reboot");
  const fell = defender.spots[0];
  if (reboot && defender.card.footprint === "1" && defender.figure.destroyed && fell && defender.unit.figures.includes(defender.figure)) {
    const roll = rng.d20();
    const needed = param(reboot, "needed", 17);
    events.push({
      type: "abilityRoll",
      ability: reboot.id,
      figureId: defender.figure.id,
      targetId: defender.figure.id,
      roll,
      needed,
      success: roll >= needed,
    });
    if (roll >= needed) {
      reviveFigure(defender.figure);
      defender.figure.position = { hex: fell.hex, elevation: fell.elevation, rotation: 0 };
      events.push({ type: "figureRevived", figureId: defender.figure.id, at: fell });
    }
  }

  // Soul Reap: a kill restores the reaper.
  const reap = abilityOf(attacker.card, "soul-reap");
  if (reap && defender.figure.destroyed && !attacker.figure.destroyed && attacker.figure.wounds > 0) {
    const amount = Math.min(attacker.figure.wounds, param(reap, "heal", 1));
    attacker.figure.wounds -= amount;
    figureHealed(attacker.figure);
    events.push({ type: "figureHealed", figureId: attacker.figure.id, amount, total: attacker.figure.wounds });
    events.push({
      type: "abilityUsed",
      ability: reap.id,
      figureId: attacker.figure.id,
      detail: `${reap.name}: ${amount} wound removed`,
    });
  }

  // Searing Hide: an adjacent attacker is burned, unless it shields itself.
  const searing = abilityOf(defender.card, "searing-hide");
  if (searing && distance <= 1 && !attacker.figure.destroyed && attacker.figure.position) {
    const dice = rollDice(rng, DEFENSE_DIE, param(searing, "defenseDice", 1));
    const safe = countFaces(dice, "shield") > 0;
    events.push({
      type: "abilityUsed",
      ability: searing.id,
      figureId: defender.figure.id,
      targetId: attacker.figure.id,
      defense: dice,
      wounds: safe ? 0 : param(searing, "wounds", 1),
      detail: safe ? `${searing.name}: ${attacker.card.name} shields itself` : `${searing.name}: ${attacker.card.name} takes ${param(searing, "wounds", 1)} wound`,
    });
    if (!safe) woundFigure(state, attacker.unit, attacker.figure, param(searing, "wounds", 1), attacker.card.life, "ability", defender.unit.owner, events);
  }

  // Answering Blade: a parried melee attack cuts the attacker.
  const blade = abilityOf(defender.card, "answering-blade");
  if (blade && !defender.figure.destroyed && distance <= 1 && blocks > hits && !attacker.figure.destroyed) {
    events.push({
      type: "abilityUsed",
      ability: blade.id,
      figureId: defender.figure.id,
      targetId: attacker.figure.id,
      detail: `${blade.name}: the attacker takes ${param(blade, "wounds", 1)} wound`,
    });
    woundFigure(state, attacker.unit, attacker.figure, param(blade, "wounds", 1), attacker.card.life, "ability", defender.unit.owner, events);
  }

  // Salvage Protocol: a kill brings a fallen squadmate back.
  const salvage = abilityOf(attacker.card, "salvage-protocol");
  if (salvage && defender.figure.destroyed && !attacker.figure.destroyed) {
    const fallen = attacker.unit.figures.find((f) => f.destroyed);
    if (fallen) {
      const spot = freeSpotNear(state, ctx, attacker.spots, attacker.card);
      if (spot) {
        reviveFigure(fallen);
        fallen.position = { hex: spot.hex, elevation: spot.elevation, rotation: 0 };
        faceTowardsMiddle(state, fallen, attacker.card.footprint, ctx);
        events.push({ type: "figureRevived", figureId: fallen.id, at: spot });
        events.push({
          type: "abilityUsed",
          ability: salvage.id,
          figureId: attacker.figure.id,
          targetId: fallen.id,
          detail: `${salvage.name}: a fallen squadmate returns`,
        });
      }
    }
  }
}

/** A free spot next to some hexes where a single-hex figure of this card could stand. */
export function freeSpotNear(state: GameState, ctx: RulesContext, around: readonly Step[], card: UnitCard): Step | null {
  const taken = new Set<string>();
  for (const unit of state.units) {
    const c = unitCard(unit, ctx);
    if (!c) continue;
    for (const f of unit.figures) for (const s of figureSpots(f, c.footprint, c.height, ctx)) taken.add(key(s));
  }
  for (const h of ctx.board.hexes()) {
    if (!around.some((a) => isAdjacent(a.hex, h))) continue;
    for (const s of ctx.board.surfaces(h)) {
      const spot = { hex: h, elevation: s.elevation };
      if (taken.has(key(spot))) continue;
      if (placementSpots("1", card.height, { ...spot, rotation: 0 }, ctx)) return spot;
    }
  }
  return null;
}

const key = (s: Step) => `${s.hex.q},${s.hex.r}@${s.elevation}`;

// ---------------------------------------------------------------------------
// End of turn

/**
 * End-of-turn abilities of the unit that just acted: Field Dressing (the medic patches
 * up the most wounded hero next to her, or herself) and Reassemble (a fallen figure of
 * the squad may pull itself together).
 */
export function endOfTurnAbilities(state: GameState, unitId: string, ctx: RulesContext, events: GameEvent[]): void {
  const unit = state.units.find((u) => u.id === unitId);
  const card = unit ? unitCard(unit, ctx) : undefined;
  if (!unit || !card) return;
  // Pins last for one turn of the pinned figure's unit.
  if (state.pinned) {
    const mine = new Set(unit.figures.map((f) => f.id));
    state.pinned = state.pinned.filter((id) => !mine.has(id));
    if (state.pinned.length === 0) delete state.pinned;
  }
  poison(state, unit, card, ctx, events);
  reassemble(state, unit, card, ctx, events);
  spawnPool(state, unit, card, ctx, events);
  regrowth(unit, card, ctx, events);
  mendingHymn(state, unit, card, ctx, events);
  kindling(state, unit, card, ctx, events);
  moltenHeart(unit, card, ctx, events);
  restoringTide(state, unit, card, ctx, events);
  const dressing = abilityOf(card, "field-dressing");
  if (!dressing) return;
  for (const medic of unit.figures) {
    if (medic.destroyed || !medic.position) continue;
    const medicSpots = figureSpots(medic, card.footprint, card.height, ctx);
    const patients: { unit: UnitState; figure: FigureState }[] = [];
    for (const u of state.units) {
      if (u.owner !== unit.owner) continue;
      const c = unitCard(u, ctx);
      if (!c || c.figureCount !== 1) continue;
      for (const f of u.figures) {
        if (f.destroyed || f.wounds === 0) continue;
        const near = f.id === medic.id || spotDistance(figureSpots(f, c.footprint, c.height, ctx), medicSpots) <= 1;
        if (near) patients.push({ unit: u, figure: f });
      }
    }
    patients.sort((a, b) => b.figure.wounds - a.figure.wounds || a.figure.id.localeCompare(b.figure.id));
    const patient = patients[0];
    if (!patient) continue;
    const amount = Math.min(patient.figure.wounds, param(dressing, "heal", 1));
    patient.figure.wounds -= amount;
    figureHealed(patient.figure);
    events.push({ type: "figureHealed", figureId: patient.figure.id, amount, total: patient.figure.wounds });
    events.push({
      type: "abilityUsed",
      ability: dressing.id,
      figureId: medic.id,
      targetId: patient.figure.id,
      detail: `${dressing.name}: ${amount} wound removed`,
    });
  }
}

/**
 * Caustic Spores: each poisoned figure of the unit that just acted rolls the d20 and is wounded on a
 * low roll; the poison wears off after its last roll.
 */
function poison(state: GameState, unit: UnitState, card: UnitCard, ctx: RulesContext, events: GameEvent[]): void {
  if (!state.poisoned?.length) return;
  const rng = new Rng(state.rng);
  for (const figure of unit.figures) {
    const entry = state.poisoned.find((p) => p.figureId === figure.id);
    if (!entry) continue;
    entry.turnsLeft -= 1;
    if (figure.destroyed) continue;
    const roll = rng.d20();
    const woundOn = entry.woundOnOrBelow;
    const hurt = roll <= woundOn;
    events.push({ type: "abilityRoll", ability: "caustic-spores", figureId: figure.id, targetId: figure.id, roll, needed: woundOn + 1, success: !hurt });
    if (hurt) woundFigure(state, unit, figure, 1, card.life, "ability", entry.by ?? null, events, ctx);
  }
  state.poisoned = state.poisoned.filter((p) => p.turnsLeft > 0 && !unit.figures.some((f) => f.id === p.figureId && f.destroyed));
  if (state.poisoned.length === 0) delete state.poisoned;
  state.rng = rng.state;
}

/** Heal one figure and log it. */
function heal(figure: FigureState, amount: number, ability: Ability, by: string, events: GameEvent[]): void {
  const n = Math.min(figure.wounds, amount);
  if (n <= 0) return;
  figure.wounds -= n;
  figureHealed(figure);
  events.push({ type: "figureHealed", figureId: figure.id, amount: n, total: figure.wounds });
  events.push({
    type: "abilityUsed",
    ability: ability.id,
    figureId: by,
    ...(by !== figure.id ? { targetId: figure.id } : {}),
    detail: `${ability.name}: ${n} wound removed`,
  });
}

/** Regrowth: each wounded figure of the unit standing on the right terrain (forest) heals. */
function regrowth(unit: UnitState, card: UnitCard, ctx: RulesContext, events: GameEvent[]): void {
  const ability = abilityOf(card, "regrowth");
  if (!ability) return;
  for (const f of unit.figures) {
    if (f.destroyed || !f.position || f.wounds === 0) continue;
    const spots = figureSpots(f, card.footprint, card.height, ctx);
    const onForest = spots.some((s) => ctx.board.surfaceAt(s.hex, s.elevation)?.terrain === "forest");
    if (onForest) heal(f, param(ability, "heal", 1), ability, f.id, events);
  }
}

/** Mending Hymn: the most wounded friendly hero within range of any figure of the unit heals. */
function mendingHymn(state: GameState, unit: UnitState, card: UnitCard, ctx: RulesContext, events: GameEvent[]): void {
  const ability = abilityOf(card, "mending-hymn");
  if (!ability) return;
  const singers = unit.figures.filter((f) => !f.destroyed && f.position);
  if (singers.length === 0) return;
  const range = param(ability, "range", 3);
  let best: { figure: FigureState; singer: string } | null = null;
  for (const u of state.units) {
    if (u.owner !== unit.owner) continue;
    const c = unitCard(u, ctx);
    if (!c || c.figureCount !== 1) continue;
    for (const f of u.figures) {
      if (f.destroyed || !f.position || f.wounds === 0) continue;
      const spots = figureSpots(f, c.footprint, c.height, ctx);
      const singer = singers.find((s) => spotDistance(figureSpots(s, card.footprint, card.height, ctx), spots) <= range);
      if (!singer) continue;
      if (!best || f.wounds > best.figure.wounds || (f.wounds === best.figure.wounds && f.id < best.figure.id)) {
        best = { figure: f, singer: singer.id };
      }
    }
  }
  if (best) heal(best.figure, param(ability, "heal", 1), ability, best.singer, events);
}

/** Molten Heart: a figure standing in lava at the end of its turn heals. */
function moltenHeart(unit: UnitState, card: UnitCard, ctx: RulesContext, events: GameEvent[]): void {
  const ability = abilityOf(card, "molten-heart");
  if (!ability) return;
  for (const f of unit.figures) {
    if (f.destroyed || !f.position || f.wounds === 0) continue;
    if (standsOn(figureSpots(f, card.footprint, card.height, ctx), "lava", ctx)) heal(f, param(ability, "heal", 2), ability, f.id, events);
  }
}

/** Restoring Tide: the most wounded other friendly Elemental figure within range of the tidecaller heals. */
function restoringTide(state: GameState, unit: UnitState, card: UnitCard, ctx: RulesContext, events: GameEvent[]): void {
  const ability = abilityOf(card, "restoring-tide");
  if (!ability) return;
  const range = param(ability, "range", 3);
  for (const caller of unit.figures) {
    if (caller.destroyed || !caller.position) continue;
    const here = figureSpots(caller, card.footprint, card.height, ctx);
    let best: FigureState | null = null;
    for (const u of state.units) {
      if (u.owner !== unit.owner) continue;
      const c = unitCard(u, ctx);
      if (!c || c.species !== "Elemental") continue;
      for (const f of u.figures) {
        if (f.id === caller.id || f.destroyed || !f.position || f.wounds === 0) continue;
        if (spotDistance(figureSpots(f, c.footprint, c.height, ctx), here) > range) continue;
        if (!best || f.wounds > best.wounds || (f.wounds === best.wounds && f.id < best.id)) best = f;
      }
    }
    if (best) heal(best, param(ability, "heal", 1), ability, caller.id, events);
  }
}

/**
 * Kindling: each standing figure of the squad that stands in lava rolls the d20 in turn while any
 * are destroyed; a success brings one back next to the figure that rolled.
 */
function kindling(state: GameState, unit: UnitState, card: UnitCard, ctx: RulesContext, events: GameEvent[]): void {
  const ability = abilityOf(card, "kindling");
  if (!ability) return;
  const needed = param(ability, "needed", 8);
  const rollers = unit.figures.filter((f) => !f.destroyed && f.position && standsOn(figureSpots(f, card.footprint, card.height, ctx), "lava", ctx));
  if (rollers.length === 0) return;
  const rng = new Rng(state.rng);
  for (const roller of rollers) {
    const fallen = unit.figures.find((f) => f.destroyed);
    if (!fallen) break;
    const spots = figureSpots(roller, card.footprint, card.height, ctx);
    const roll = rng.d20();
    const spot = roll >= needed ? freeSpotNear(state, ctx, spots, card) : null;
    events.push({ type: "abilityRoll", ability: ability.id, figureId: roller.id, targetId: fallen.id, roll, needed, success: roll >= needed });
    if (!spot) continue;
    reviveFigure(fallen);
    fallen.position = { hex: spot.hex, elevation: spot.elevation, rotation: 0 };
    faceTowardsMiddle(state, fallen, card.footprint, ctx);
    events.push({ type: "figureRevived", figureId: fallen.id, at: spot });
  }
  state.rng = rng.state;
}

/** Reassemble: roll for one destroyed figure; on a high roll it returns next to a living squadmate. */
function reassemble(state: GameState, unit: UnitState, card: UnitCard, ctx: RulesContext, events: GameEvent[]): void {
  const ability = abilityOf(card, "reassemble");
  if (!ability) return;
  const fallen = unit.figures.find((f) => f.destroyed);
  const living = unit.figures.filter((f) => !f.destroyed && f.position);
  if (!fallen || living.length === 0) return;
  const rng = new Rng(state.rng);
  const roll = rng.d20();
  state.rng = rng.state;
  const needed = param(ability, "needed", 15);
  const success = roll >= needed;
  events.push({ type: "abilityRoll", ability: ability.id, figureId: living[0]!.id, targetId: fallen.id, roll, needed, success });
  if (!success) return;
  const around = living.flatMap((f) => figureSpots(f, card.footprint, card.height, ctx));
  const spot = freeSpotNear(state, ctx, around, card);
  if (!spot) return;
  reviveFigure(fallen);
  fallen.position = { hex: spot.hex, elevation: spot.elevation, rotation: 0 };
  faceTowardsMiddle(state, fallen, card.footprint, ctx);
  events.push({ type: "figureRevived", figureId: fallen.id, at: spot });
}

/**
 * Spawning Pool: if no figure of the squad attacked this turn, each standing figure rolls a d20 in
 * turn while any are destroyed; a success brings one back next to the figure that rolled. A figure
 * on water or swamp needs less.
 */
function spawnPool(state: GameState, unit: UnitState, card: UnitCard, ctx: RulesContext, events: GameEvent[]): void {
  const ability = abilityOf(card, "spawn-pool");
  if (!ability) return;
  const mine = new Set(unit.figures.map((f) => f.id));
  if (state.active?.attacked.some((id) => mine.has(id))) return;
  const rollers = unit.figures.filter((f) => !f.destroyed && f.position);
  const rng = new Rng(state.rng);
  for (const roller of rollers) {
    const fallen = unit.figures.find((f) => f.destroyed);
    if (!fallen) break;
    const spots = figureSpots(roller, card.footprint, card.height, ctx);
    const needed = onWetTerrain(spots, ctx) ? param(ability, "wetNeeded", 12) : param(ability, "needed", 16);
    const roll = rng.d20();
    const spot = roll >= needed ? freeSpotNear(state, ctx, spots, card) : null;
    events.push({ type: "abilityRoll", ability: ability.id, figureId: roller.id, targetId: fallen.id, roll, needed, success: roll >= needed });
    if (!spot) continue;
    reviveFigure(fallen);
    fallen.position = { hex: spot.hex, elevation: spot.elevation, rotation: 0 };
    faceTowardsMiddle(state, fallen, card.footprint, ctx);
    events.push({ type: "figureRevived", figureId: fallen.id, at: spot });
  }
  state.rng = rng.state;
}

// ---------------------------------------------------------------------------
// Trample

/** Trample: each Small or Medium enemy the behemoth moves through rolls 1 defense die; a blank is a wound. */
export function canTrample(mover: UnitCard, victim: UnitCard): boolean {
  return hasAbility(mover, "trample") && (victim.size === "small" || victim.size === "medium");
}

export function trampleRoll(
  state: GameState,
  rng: Rng,
  mover: Combatant,
  victim: Occupant,
  ctx: RulesContext,
  events: GameEvent[],
): void {
  const ability = abilityOf(mover.card, "trample")!;
  const card = unitCard(victim.unit, ctx)!;
  const dice = rollDice(rng, DEFENSE_DIE, param(ability, "defenseDice", 1));
  const safe = countFaces(dice, "shield") > 0;
  events.push({
    type: "abilityUsed",
    ability: ability.id,
    figureId: mover.figure.id,
    targetId: victim.figure.id,
    defense: dice,
    wounds: safe ? 0 : 1,
    detail: safe ? `${ability.name}: dodged` : `${ability.name}: trampled for 1 wound`,
  });
  if (!safe) woundFigure(state, victim.unit, victim.figure, 1, card.life, "ability", mover.unit.owner, events);
}

// ---------------------------------------------------------------------------
// Special actions

export interface AreaAttackSpec {
  readonly id: string;
  readonly name: string;
  readonly range: number;
  readonly minRange: number;
  readonly dice: number;
  readonly splashDice: number;
  readonly ignoresSight: boolean;
  /** May be aimed at an empty hex, not only at a figure (`hexTarget: 1` on the card). */
  readonly hexTarget: boolean;
}

export interface MindControlSpec {
  readonly id: string;
  readonly name: string;
  readonly range: number;
  /** d20 roll needed (or higher). */
  readonly needed: number;
}

export interface ReachSpec {
  readonly id: string;
  readonly name: string;
  readonly range: number;
}

export interface PullSpec extends ReachSpec {
  /** The pull comes before the figure's normal attack, not instead of it (`attackAfter: 1` on the card). */
  readonly attackAfter: boolean;
}

const AREA_IDS = ["ember-spit", "mortar-barrage", "arc-lightning"] as const;
const MIND_IDS = ["lantern-gaze"] as const;
const PULL_IDS = ["grapple-line"] as const;
const SWAP_IDS = ["fae-step"] as const;

function reachOf(card: UnitCard, id: string, ids: readonly string[], range: number): ReachSpec | undefined {
  if (!ids.includes(id)) return undefined;
  const a = abilityOf(card, id);
  return a ? { id, name: a.name, range: param(a, "range", range) } : undefined;
}

/** Grapple Line: pull an enemy into a hex next to the figure. */
export function pullOf(card: UnitCard, id: string): PullSpec | undefined {
  const reach = reachOf(card, id, PULL_IDS, 3);
  return reach && { ...reach, attackAfter: param(abilityOf(card, id), "attackAfter", 0) === 1 };
}

/** Fae Step: swap places with a friendly single-hex figure. */
export function swapOf(card: UnitCard, id: string): ReachSpec | undefined {
  return reachOf(card, id, SWAP_IDS, 5);
}

/**
 * The kinds of special action. The first four, and drain, crush and sweep, are aimed at a figure
 * with the `attack` command; throw, stomp, breath and raise use the `power` command. Orders (Call
 * to Arms) is not instead of attacking: it picks the squad that takes a turn when this one ends.
 */
export type SpecialKind = "area" | "mindControl" | "pull" | "swap" | "drain" | "crush" | "sweep" | "throw" | "stomp" | "breath" | "raise" | "orders";

/** The new powers, by ability id. */
const POWER_KINDS: Readonly<Record<string, SpecialKind>> = {
  "life-tap": "drain",
  constrict: "crush",
  "circle-cut": "sweep",
  hurl: "throw",
  "quake-stomp": "stomp",
  "fire-breath": "breath",
  bonecall: "raise",
  "call-to-arms": "orders",
};

/** Kinds used with the `power` command rather than `attack`. */
export const POWER_COMMAND_KINDS: readonly SpecialKind[] = ["throw", "stomp", "breath", "raise", "orders"];

/** A power and its numbers (only those its kind uses mean anything). */
export interface PowerSpec {
  readonly id: string;
  readonly name: string;
  readonly kind: SpecialKind;
  /** How far it reaches, in hexes (drain, throw: how far the target is thrown, breath: the line's length, orders: to the squad). */
  readonly range: number;
  /** Attack dice it rolls (drain, breath). */
  readonly dice: number;
  /** d20 roll needed, or higher (crush). */
  readonly needed: number;
  /** Wounds it deals outright (throw: on landing; stomp: on a blank). */
  readonly wounds: number;
}

/** One of the new powers on a card, with its numbers. */
export function powerOf(card: UnitCard, id: string): PowerSpec | undefined {
  const kind = POWER_KINDS[id];
  const a = abilityOf(card, id);
  if (!kind || !a) return undefined;
  return {
    id,
    name: a.name,
    kind,
    range: param(a, "range", kind === "breath" ? 4 : kind === "throw" ? 3 : kind === "orders" ? 4 : 1),
    dice: param(a, "dice", kind === "breath" ? 3 : 2),
    needed: param(a, "needed", 16),
    wounds: param(a, "wounds", 1),
  };
}

function specialKind(card: UnitCard, id: string): SpecialKind | null {
  if (areaAttackOf(card, id)) return "area";
  if (mindControlOf(card, id)) return "mindControl";
  if (pullOf(card, id)) return "pull";
  if (swapOf(card, id)) return "swap";
  return powerOf(card, id)?.kind ?? null;
}

export function areaAttackOf(card: UnitCard, id: string): AreaAttackSpec | undefined {
  if (!(AREA_IDS as readonly string[]).includes(id)) return undefined;
  const a = abilityOf(card, id);
  if (!a) return undefined;
  return {
    id,
    name: a.name,
    range: param(a, "range", 3),
    minRange: param(a, "minRange", 1),
    dice: param(a, "dice", 2),
    splashDice: param(a, "splashDice", 1),
    ignoresSight: param(a, "ignoresSight", 0) === 1,
    hexTarget: param(a, "hexTarget", 0) === 1,
  };
}

export function mindControlOf(card: UnitCard, id: string): MindControlSpec | undefined {
  if (!(MIND_IDS as readonly string[]).includes(id)) return undefined;
  const a = abilityOf(card, id);
  if (!a) return undefined;
  return { id, name: a.name, range: param(a, "range", 4), needed: param(a, "needed", 16) };
}

/** Is this ability a special action or power, used in place of an attack (Carry Off as part of a flight), or, for Call to Arms, beside one? */
export const isSpecialAction = (id: string): boolean => [...AREA_IDS, ...MIND_IDS, ...PULL_IDS, ...SWAP_IDS, "carry-off"].some((x) => x === id) || id in POWER_KINDS;

/** Special actions a card can use instead of a normal attack. */
export function specialActions(card: UnitCard): { id: string; name: string; kind: SpecialKind }[] {
  const result: { id: string; name: string; kind: SpecialKind }[] = [];
  for (const a of card.abilities) {
    const kind = specialKind(card, a.id);
    if (kind) result.push({ id: a.id, name: a.name, kind });
  }
  return result;
}
