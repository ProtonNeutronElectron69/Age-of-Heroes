import { isSpecialAction, type DieFace, type GameEvent } from "@aoh/rules";

/**
 * Which commands are shown before play goes on: an attack, an ability that makes figures roll
 * defense dice, or a special action that rolls no attack dice. The play screen plays the show and the server waits until everyone has seen it, so both ask here.
 */

/** A special action used without an attack roll (Hurl, Quake Stomp, Lantern Gaze, Bonecall and so on), read from its events. */
export interface SpecialUse {
  readonly figureId: string;
  readonly ability: string;
  /** The figures it was used on, castle gates included; none for one with no target. */
  readonly targets: readonly string[];
  /** The squad called by Call to Arms. */
  readonly unitId?: string;
}

const isAttack = (e: GameEvent): e is Extract<GameEvent, { type: "attackRolled" }> => e.type === "attackRolled" && e.attackerId !== null;

/**
 * The special action in a command's events, or null: none was used, or it rolled attack dice and so shows as an
 * attack. Blows it draws from others (passing strikes as Carry Off flies away) do not count: their dice come after.
 */
export function specialIn(events: readonly GameEvent[]): SpecialUse | null {
  const uses = events.filter((e) => e.type === "abilityUsed" || e.type === "abilityRoll").filter((e) => isSpecialAction(e.ability));
  const first = uses[0];
  if (!first) return null;
  const attacks = events.filter(isAttack);
  if (attacks.some((e) => e.attackerId === first.figureId) || (attacks[0] && events.indexOf(attacks[0]) < events.indexOf(first))) return null;
  // Quake Stomp tells what became of each figure in an event of its own.
  const targets = uses.flatMap((e) => (e.ability === first.ability && e.figureId === first.figureId && e.targetId ? [e.targetId] : []));
  return {
    figureId: first.figureId,
    ability: first.ability,
    targets: [...new Set(targets)],
    ...(first.type === "abilityUsed" && first.unitId ? { unitId: first.unitId } : {}),
  };
}

/** An attack a figure made, with its dice. */
export type AttackRoll = Extract<GameEvent, { type: "attackRolled" }> & { readonly attackerId: string };

/** The defense dice an ability made figures roll, all at once (Volatile Core, Quake Stomp, Searing Hide, Trample). */
export interface AbilityDice {
  readonly type: "abilityDice";
  readonly ability: string;
  /** The figure whose ability it is. */
  readonly figureId: string;
  /** Everyone who rolled, castle gates included. */
  readonly targets: readonly { readonly id: string; readonly defense: readonly DieFace[]; readonly wounds: number }[];
}

/**
 * The throws of dice in a command that the dice show plays, in order: each attack, and each ability that
 * makes figures roll defense dice. One use of an ability is one throw, however many figures roll for it.
 */
export function rollsShown(events: readonly GameEvent[]): (AttackRoll | AbilityDice)[] {
  const rolls: (AttackRoll | AbilityDice)[] = [];
  for (const e of events) {
    if (isAttack(e)) rolls.push(e as AttackRoll);
    if (e.type !== "abilityUsed" || !e.defense || !e.targetId) continue;
    const { ability, figureId } = e;
    const target = { id: e.targetId, defense: e.defense, wounds: e.wounds ?? 0 };
    const last = rolls.at(-1);
    if (last?.type === "abilityDice" && last.ability === ability && last.figureId === figureId) rolls[rolls.length - 1] = { ...last, targets: [...last.targets, target] };
    else rolls.push({ type: "abilityDice", ability, figureId, targets: [target] });
  }
  return rolls;
}

/** Does this command open a show on every screen? */
export const opensShow = (events: readonly GameEvent[]): boolean => rollsShown(events).length > 0 || specialIn(events) !== null;

/**
 * How long (ms) people may take over a show before a CPU goes on without them: the intro, then the
 * throw and the result of each roll at the client's pace (`ui/RollShow.tsx`), with room for a slow machine.
 */
export const showLimit = (events: readonly GameEvent[]): number => 8_000 + 14_000 * rollsShown(events).length;
