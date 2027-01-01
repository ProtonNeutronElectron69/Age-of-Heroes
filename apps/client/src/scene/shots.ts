import type { UnitCard } from "@aoh/rules";

/**
 * The battle effects in an attack's intro: how each ranged unit's shot looks, the abilities with a
 * look of their own (Arc Lightning, blasts, Fire Breath, Quake Stomp), and where a shot is at each
 * moment. The red arc draws first (`FightFx.tsx`); the shot then flies under it from `SHOT_START`
 * and reaches the target well before the dice at `INTRO_SECONDS`. A shot always arrives at its
 * target: whether it hurt is told after the dice, so the intro never gives the result away.
 *
 * Pure (no DOM, no three.js), so it can be tested; `ShotFx.tsx` draws it.
 */

export type ShotKind = "arrow" | "bolt" | "gun" | "lob" | "spell" | "lightning" | "beam" | "blades";
/** What a lobbed shot is, for its look and the burst where it lands. */
export type LobKind = "grenade" | "spore" | "shell" | "ember";

export interface ShotLook {
  readonly kind: ShotKind;
  readonly lob?: LobKind;
}

const arrow: ShotLook = { kind: "arrow" };
const bolt: ShotLook = { kind: "bolt" };
const gun: ShotLook = { kind: "gun" };
const spell: ShotLook = { kind: "spell" };
const beam: ShotLook = { kind: "beam" };
const blades: ShotLook = { kind: "blades" };

/** Each unit that attacks from range, by card id, and its shot. `shots.test.ts` checks none is missed. */
export const SHOT_LOOKS: Readonly<Record<string, ShotLook>> = {
  "sunbound-archers": arrow,
  "bonebow-archers": arrow,
  "glade-wardens": arrow,
  "lady-suzume": arrow,
  "covenant-crossbowmen": bolt,
  "harrow-riflemen": gun,
  "teppo-gunners": gun,
  "concord-fusiliers": gun,
  "marisol-vance": gun,
  "sister-maren": gun,
  "concord-grenadiers": { kind: "lob", lob: "grenade" },
  "spore-lobbers": { kind: "lob", lob: "spore" },
  "hive-spawn": { kind: "lob", lob: "spore" },
  "siege-walker-atlas": { kind: "lob", lob: "shell" },
  "orrin-vael": spell,
  "queen-ilyth": spell,
  morvane: spell,
  grubnak: spell,
  sylvanne: spell,
  "dawn-acolytes": spell,
  ulshae: spell,
  ixaru: spell,
  "nexus-reclaimers": beam,
  "sentinel-k7": beam,
  "skyhook-raiders": beam,
  "hollow-reed-shinobi": blades,
  "briar-sprites": blades,
  "ruinmaw-raiders": blades,
  cinderhurlers: { kind: "lob", lob: "ember" },
  nerith: spell,
  vashka: spell,
  "marsh-glimmers": spell,
};

/** A spell's colour, by its caster's faction: solid, so it reads on any ground. */
export const SPELL_COLORS: Readonly<Record<string, string>> = {
  "Iron Concord": "#4470ac",
  "House Kagero": "#d24a52",
  "Verdant Court": "#5b9a58",
  "Nexus Collective": "#3db6b1",
  "Ashen Host": "#8465b3",
  "Dawnhold Covenant": "#f2d27a",
  "Sunken Hive": "#8f9a45",
  "Elemental Fracture": "#e8833a",
  "Wildlands Beasts": "#c58347",
};

/** What the intro shows between the red arc and the dice, if anything. */
export type FightEffect =
  /** A shot from attacker to target; `blast` adds a flash and ring where it lands, `over` lobs it over what stands in the way. */
  | { readonly kind: "shot"; readonly look: ShotLook; readonly color: string; readonly blast: boolean; readonly over?: boolean }
  /** Fire Breath: flames rolling along the row toward the target. */
  | { readonly kind: "breath" }
  /** Quake Stomp: a ring of dust running out round the attacker. */
  | { readonly kind: "stomp" };

/**
 * The effect for an attack: by the ability used, if it has a look of its own, else by the
 * attacker's shot when the attack is from range. A blow in melee has none (the lunge shows it).
 */
export function fightEffect(card: UnitCard, ability: string | undefined, ranged: boolean): FightEffect | null {
  const color = SPELL_COLORS[card.faction] ?? "#4470ac";
  if (ability === "fire-breath") return { kind: "breath" };
  if (ability === "quake-stomp") return { kind: "stomp" };
  if (ability === "arc-lightning") return { kind: "shot", look: { kind: "lightning" }, color, blast: false };
  if (ability === "ember-spit") return { kind: "shot", look: { kind: "lob", lob: "ember" }, color, blast: true };
  if (ability === "mortar-barrage") {
    const own = SHOT_LOOKS[card.id];
    return { kind: "shot", look: own?.kind === "lob" ? own : { kind: "lob", lob: "grenade" }, color, blast: true, over: true };
  }
  if (!ranged) return null;
  return { kind: "shot", look: SHOT_LOOKS[card.id] ?? arrow, color, blast: false };
}

// ---------------------------------------------------------------------------
// Timing, in seconds from the start of the intro

/** The intro's length; the dice show follows it. */
export const INTRO_SECONDS = 2;
/** When the red arc starts to draw, and how long it takes. */
export const ARC_START = 0.2;
export const ARC_FLIGHT = 0.7;
/** When the shot sets off (once the arc has reached the target), and how long the arc takes to fade. */
export const SHOT_START = 0.9;
export const ARC_FADE = 0.3;
/** How faint the arc becomes as the shot flies under it. */
export const ARC_FAINT = 0.22;

/** How long each shot takes to reach its target. */
export const SHOT_SECONDS: Readonly<Record<ShotKind, number>> = {
  arrow: 0.75,
  bolt: 0.55,
  gun: 0.3,
  lob: 0.75,
  spell: 0.5,
  lightning: 0.35,
  beam: 0.35,
  blades: 0.6,
};
/** How long a blast's ring spreads, Fire Breath burns and Quake Stomp's ring runs out. */
export const BLAST_SECONDS = 0.35;
export const BREATH_SECONDS = 0.6;
export const STOMP_SECONDS = 0.55;

/** How long an effect lasts from `SHOT_START`, all of it before the dice. */
export function effectSeconds(effect: FightEffect): number {
  if (effect.kind === "breath") return BREATH_SECONDS;
  if (effect.kind === "stomp") return STOMP_SECONDS;
  return SHOT_SECONDS[effect.look.kind] + (effect.blast ? BLAST_SECONDS : 0);
}

// ---------------------------------------------------------------------------
// Paths

export interface Vec3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/** A figure as the effects see it: the middle of its base, its feet and head heights. */
export interface Anchor {
  readonly x: number;
  readonly z: number;
  readonly base: number;
  readonly top: number;
  /** The top of all of it, a raised weapon or a plume included, where that is above its head. */
  readonly crown?: number;
  /** The top of what stands over the middle of its base: its head and a plume, but not a lance held at its side. */
  readonly brow?: number;
}

/**
 * The red arc, a cubic Bézier: from over the attacker, rising with the distance, and then down
 * onto the target's head, so steeply at the end that it is clear which figure it points at.
 */
export interface Arc {
  readonly start: Vec3;
  readonly rise: Vec3;
  readonly fall: Vec3;
  readonly end: Vec3;
}

/** How far back from the target the arc turns down, as a share of the distance. */
const FALL_SHARE = 0.1;
/** The arc's height over the higher of its two ends (its control points': the line itself stays a little lower). */
const arcHeight = (apart: number) => 0.6 + apart * 0.35;

/** The arc between two figures: it starts `hover` above all of the attacker and ends `hover` above the target's head. */
export function attackArc(from: Anchor, to: Anchor, hover: number): Arc {
  const start = { x: from.x, y: Math.max(from.top, from.crown ?? from.top) + hover, z: from.z };
  const end = { x: to.x, y: Math.max(to.top, to.brow ?? to.top) + hover, z: to.z };
  const apart = Math.hypot(end.x - start.x, end.y - start.y, end.z - start.z);
  const high = Math.max(start.y, end.y) + arcHeight(apart);
  const along = (k: number, y: number) => ({ x: start.x + (end.x - start.x) * k, y, z: start.z + (end.z - start.z) * k });
  return { start, rise: along(1 / 3, start.y + ((high - start.y) * 2) / 3), fall: along(1 - FALL_SHARE, high), end };
}

/** A point on the arc's curve. */
export function arcPoint(arc: Arc, u: number): Vec3 {
  const v = 1 - u;
  const a = v * v * v;
  const b = 3 * v * v * u;
  const c = 3 * v * u * u;
  const d = u * u * u;
  return {
    x: a * arc.start.x + b * arc.rise.x + c * arc.fall.x + d * arc.end.x,
    y: a * arc.start.y + b * arc.rise.y + c * arc.fall.y + d * arc.end.y,
    z: a * arc.start.z + b * arc.rise.z + c * arc.fall.z + d * arc.end.z,
  };
}

/** The way a shot flies: from the attacker's chest to the target's, straight unless it has a `rise`. */
export interface ShotPath {
  readonly start: Vec3;
  readonly end: Vec3;
  /** How far over the straight line it climbs at the middle. */
  readonly rise: number;
}

/**
 * A shot's path, well under the red arc: straight, but for one lobbed `over` whatever stands in
 * the way (Mortar Barrage reaches figures out of sight), which climbs under the arc.
 */
export function shotPath(from: Anchor, to: Anchor, over: boolean): ShotPath {
  const start = { x: from.x, y: from.base + (from.top - from.base) * 0.65, z: from.z };
  const end = { x: to.x, y: to.base + (to.top - to.base) * 0.6, z: to.z };
  const apart = Math.hypot(end.x - start.x, end.y - start.y, end.z - start.z);
  return { start, end, rise: over ? (arcHeight(apart) + Math.abs(end.y - start.y) / 2) / 2 : 0 };
}

/** Where a shot is, `u` of the way through its flight (0 to 1). */
export function shotPoint({ start, end, rise }: ShotPath, u: number): Vec3 {
  const k = Math.min(1, Math.max(0, u));
  return {
    x: start.x + (end.x - start.x) * k,
    y: start.y + (end.y - start.y) * k + rise * 4 * k * (1 - k),
    z: start.z + (end.z - start.z) * k,
  };
}
