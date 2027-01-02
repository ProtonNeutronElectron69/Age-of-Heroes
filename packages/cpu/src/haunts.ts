import { abilityOf, isSquad, param, spotDistance, standsOn, type FigureState, type UnitCard } from "@aoh/rules";
import type { Fighter } from "./battle";
import type { Acting, Place } from "./places";
import { woundWorth } from "./value";

/** Ground on which a unit's ability works, and what standing there is worth to a figure, as a share of its points. */
const LIKES: Readonly<Record<string, { readonly on: readonly string[]; readonly share: number }>> = {
  "fen-haze": { on: ["swamp"], share: 0.08 },
  "festering-touch": { on: ["swamp"], share: 0.05 },
  "frozen-shell": { on: ["ice"], share: 0.06 },
  frostbite: { on: ["ice", "snow"], share: 0.05 },
  "hidden-in-the-leaves": { on: ["forest"], share: 0.04 },
  lurk: { on: ["water", "swamp"], share: 0.06 },
  "sea-ice-hunter": { on: ["ice", "snow", "water"], share: 0.04 },
};

/** Abilities that help friends nearby: how near they must be, whom they help, and what each helped figure is worth to the helper, as a share of that figure's points. */
const HELPS: Readonly<Record<string, { readonly range: number; readonly share: number; readonly whom: (card: UnitCard) => boolean }>> = {
  "hive-command": { range: 3, share: 0.03, whom: (c) => c.species === "Alien" },
  "grove-song": { range: 3, share: 0.03, whom: (c) => c.species === "Elf" },
  "herd-mother": { range: 3, share: 0.03, whom: (c) => c.species === "Beast" },
  "war-drums": { range: 3, share: 0.02, whom: (c) => c.species === "Orc" },
  "rally-the-line": { range: 4, share: 0.03, whom: (c) => isSquad(c) && c.personality === "Disciplined" },
  "deflector-field": { range: 1, share: 0.04, whom: () => true },
  shieldbearers: { range: 1, share: 0.05, whom: (c) => !isSquad(c) },
  "second-wind": { range: 2, share: 0.04, whom: (c) => !isSquad(c) },
};

/** Abilities that heal a friend as the turn ends: how near it must be, and whom they heal. */
const HEALS: Readonly<Record<string, { readonly range: number; readonly whom: (card: UnitCard) => boolean }>> = {
  "field-dressing": { range: 1, whom: (c) => !isSquad(c) },
  "mending-hymn": { range: 3, whom: (c) => !isSquad(c) },
  "restoring-tide": { range: 3, whom: (c) => c.species === "Elemental" },
};

/** The most figures an aura counts: it need not gather the whole army round it. */
const MOST_HELPED = 4;

/**
 * What a figure's own abilities make of a place, in points: ground they work on (a swamp for the Rot
 * Mother), wounds they would heal as the turn ends, a fallen squadmate they could bring back, and
 * friends near enough to help. What they do to an attack's dice is counted with the attack.
 */
export function haunt(acting: Acting, figure: FigureState, place: Place): number {
  const { battle, card, unit, worth } = acting;
  const { ctx, fighters, me } = battle;
  const { spots } = place;
  const on = (terrains: readonly string[]) => terrains.some((t) => standsOn(spots, t, ctx));
  const fallen = unit.figures.filter((f) => f.destroyed).length;
  const healed = (wounds: number, life: number, points: number, heal: number) => woundWorth(points, life, wounds - Math.min(wounds, heal), Math.min(wounds, heal));
  let value = 0;
  for (const ability of card.abilities) {
    const { id } = ability;
    const likes = LIKES[id];
    if (likes && on(likes.on)) value += likes.share * worth;
    if (id === "regrowth" && figure.wounds > 0 && on(["forest"])) value += healed(figure.wounds, card.life, worth, param(ability, "heal", 1));
    if (id === "molten-heart" && figure.wounds > 0 && on(["lava"])) value += healed(figure.wounds, card.life, worth, param(ability, "heal", 2));
    if (id === "kindling" && fallen > 0 && on(["lava"])) value += ((21 - param(ability, "needed", 13)) / 20) * worth;
    if (id === "spawn-pool" && fallen > 0 && on(["water", "swamp"])) value += ((param(ability, "needed", 16) - param(ability, "wetNeeded", 12)) / 20) * worth;
    const heals = HEALS[id];
    const helps = HELPS[id];
    if (!heals && !helps) continue;
    const near = (f: Fighter, range: number) => f.unit.owner === me && f.figure.id !== figure.id && spotDistance(spots, f.spots) <= param(ability, "range", range);
    if (heals) {
      const amount = param(ability, "heal", 1);
      const own = id === "field-dressing" && figure.wounds > 0 ? healed(figure.wounds, card.life, worth, amount) : 0;
      const patients = fighters.filter((f) => f.figure.wounds > 0 && heals.whom(f.card) && near(f, heals.range));
      value += Math.max(own, ...patients.map((f) => healed(f.figure.wounds, f.card.life, f.worth, amount)));
    }
    if (helps) {
      const helped = fighters.filter((f) => f.unit !== unit && helps.whom(f.card) && near(f, helps.range)).map((f) => f.worth * helps.share);
      value += helped.sort((a, b) => b - a).slice(0, MOST_HELPED).reduce((sum, v) => sum + v, 0);
    }
  }
  return value;
}

/**
 * Spawning Pool: what keeping the whole squad from attacking this turn should bring back, in points,
 * for each of its figures. Nothing once one has attacked.
 */
export function heldBack(acting: Acting): number {
  const { unit, card, worth, battle } = acting;
  const pool = abilityOf(card, "spawn-pool");
  const fallen = unit.figures.filter((f) => f.destroyed).length;
  const standing = battle.fighters.filter((f) => f.unit === unit);
  if (!pool || fallen === 0 || standing.length === 0 || standing.some((f) => battle.state.active!.attacked.includes(f.figure.id))) return 0;
  const returns = standing.reduce((sum, f) => {
    const wet = ["water", "swamp"].some((t) => standsOn(f.spots, t, battle.ctx));
    return sum + (21 - (wet ? param(pool, "wetNeeded", 12) : param(pool, "needed", 16))) / 20;
  }, 0);
  return (Math.min(fallen, returns) * worth * 0.85) / standing.length;
}
