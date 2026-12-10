import { CARDS, FACTIONS } from "@aoh/content";
import { describe, expect, it } from "vitest";
import {
  INTRO_SECONDS,
  SHOT_LOOKS,
  SHOT_SECONDS,
  SHOT_START,
  SPELL_COLORS,
  arcPoint,
  attackArc,
  effectSeconds,
  fightEffect,
  shotPoint,
  type ShotKind,
} from "../src/scene/shots";

/** The battle effects in an attack's intro: every shot has a look, follows its path and ends before the dice. */

const card = (id: string) => CARDS.find((c) => c.id === id)!;
const from = { x: 0, z: 0, base: 0.3, top: 1.8 };
const to = { x: 6, z: 2, base: 0.9, top: 2.4 };
const KINDS = Object.keys(SHOT_SECONDS) as ShotKind[];

describe("shot looks", () => {
  it("give every unit that attacks from range a shot, and name no unit that does not exist", () => {
    const ranged = CARDS.filter((c) => c.range > 1).map((c) => c.id);
    for (const id of ranged) expect(SHOT_LOOKS[id], id).toBeDefined();
    for (const id of Object.keys(SHOT_LOOKS)) expect(CARDS.some((c) => c.id === id), id).toBe(true);
  });

  it("give every faction a spell colour", () => {
    for (const f of FACTIONS) expect(SPELL_COLORS[f], f).toMatch(/^#[0-9a-f]{6}$/i);
  });

  it("pick the ability's own look first, the unit's shot from range, and nothing for a blow in melee", () => {
    expect(fightEffect(card("orrin-vael"), "arc-lightning", true)).toMatchObject({ kind: "shot", look: { kind: "lightning" } });
    expect(fightEffect(card("orrin-vael"), undefined, true)).toMatchObject({ kind: "shot", look: { kind: "spell" }, color: SPELL_COLORS["Dawnhold Covenant"] });
    expect(fightEffect(card("siege-walker-atlas"), "mortar-barrage", true)).toEqual({ kind: "shot", look: { kind: "lob", lob: "shell" }, color: SPELL_COLORS["Nexus Collective"], blast: true });
    expect(fightEffect(card("concord-grenadiers"), "mortar-barrage", true)).toMatchObject({ look: { kind: "lob", lob: "grenade" }, blast: true });
    expect(fightEffect(card("brannock"), "ember-spit", true)).toMatchObject({ look: { kind: "lob", lob: "ember" }, blast: true });
    expect(fightEffect(card("cinderjaw"), "fire-breath", false)).toEqual({ kind: "breath" });
    expect(fightEffect(card("siege-walker-atlas"), "quake-stomp", false)).toEqual({ kind: "stomp" });
    expect(fightEffect(card("sunbound-archers"), undefined, true)).toMatchObject({ look: { kind: "arrow" }, blast: false });
    expect(fightEffect(card("sunbound-archers"), undefined, false)).toBeNull();
    expect(fightEffect(card("silverlance-knights"), undefined, false)).toBeNull();
  });
});

describe("shot paths", () => {
  const arc = attackArc(from, to);

  it("start at the attacker's chest and end at the target's", () => {
    for (const kind of KINDS) {
      expect(shotPoint(kind, arc, 0), kind).toEqual(arc.start);
      const end = shotPoint(kind, arc, 1);
      expect(end.x).toBeCloseTo(arc.end.x);
      expect(end.y).toBeCloseTo(arc.end.y);
      expect(end.z).toBeCloseTo(arc.end.z);
    }
  });

  it("follow the red arc for arrows, bolts, spells and blades, and rise higher for a lobbed shot", () => {
    for (const kind of ["arrow", "bolt", "spell", "blades"] as const) expect(shotPoint(kind, arc, 0.4)).toEqual(arcPoint(arc, 0.4));
    expect(shotPoint("lob", arc, 0.5).y).toBeGreaterThan(arcPoint(arc, 0.5).y);
    const straight = shotPoint("gun", arc, 0.5);
    expect(straight.y).toBeCloseTo((arc.start.y + arc.end.y) / 2);
  });

  it("finish before the dice, every one", () => {
    for (const kind of KINDS) {
      for (const blast of [false, true]) {
        expect(SHOT_START + effectSeconds({ kind: "shot", look: { kind }, color: "#ffffff", blast }), kind).toBeLessThanOrEqual(INTRO_SECONDS);
      }
    }
    expect(SHOT_START + effectSeconds({ kind: "breath" })).toBeLessThanOrEqual(INTRO_SECONDS);
    expect(SHOT_START + effectSeconds({ kind: "stomp" })).toBeLessThanOrEqual(INTRO_SECONDS);
  });
});
