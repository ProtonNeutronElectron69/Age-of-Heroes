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
  shotPath,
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
    expect(fightEffect(card("siege-walker-atlas"), "mortar-barrage", true)).toEqual({ kind: "shot", look: { kind: "lob", lob: "shell" }, color: SPELL_COLORS["Nexus Collective"], blast: true, over: true });
    expect(fightEffect(card("concord-grenadiers"), "mortar-barrage", true)).toMatchObject({ look: { kind: "lob", lob: "grenade" }, blast: true });
    expect(fightEffect(card("brannock"), "ember-spit", true)).toMatchObject({ look: { kind: "lob", lob: "ember" }, blast: true });
    expect(fightEffect(card("brannock"), "ember-spit", true)).not.toHaveProperty("over");
    expect(fightEffect(card("cinderjaw"), "fire-breath", false)).toEqual({ kind: "breath" });
    expect(fightEffect(card("siege-walker-atlas"), "quake-stomp", false)).toEqual({ kind: "stomp" });
    expect(fightEffect(card("sunbound-archers"), undefined, true)).toMatchObject({ look: { kind: "arrow" }, blast: false });
    expect(fightEffect(card("sunbound-archers"), undefined, false)).toBeNull();
    expect(fightEffect(card("silverlance-knights"), undefined, false)).toBeNull();
  });
});

describe("shot paths", () => {
  const arc = attackArc(from, to, 0.25);
  const straight = shotPath(from, to, false);
  const lobbed = shotPath(from, to, true);

  it("have the red arc hover over both figures, and over the attacker's raised weapon", () => {
    expect(arc.start).toEqual({ x: from.x, y: from.top + 0.25, z: from.z });
    expect(arc.end).toEqual({ x: to.x, y: to.top + 0.25, z: to.z });
    expect(attackArc({ ...from, crown: 2.9 }, to, 0.25).start.y).toBeCloseTo(3.15);
    // A lance at the target's side does not lift the end off its head; a plume does.
    expect(attackArc(from, { ...to, crown: 3.5 }, 0.25).end.y).toBeCloseTo(to.top + 0.25);
    expect(attackArc(from, { ...to, crown: 3.5, brow: 2.6 }, 0.25).end.y).toBeCloseTo(2.85);
    // It climbs away from each end, never dipping towards a model.
    for (let i = 1; i < 20; i++) expect(arcPoint(arc, i / 20).y).toBeGreaterThan(Math.min(arc.start.y, arc.end.y));
  });

  it("bring the red arc steeply down onto the target, near or far", () => {
    for (const x of [1.7, 6, 14]) {
      const a = attackArc(from, { ...to, x }, 0.25);
      const before = arcPoint(a, 0.97);
      expect(before.y - a.end.y).toBeGreaterThan(1.5 * Math.hypot(a.end.x - before.x, a.end.z - before.z));
    }
  });

  it("go from the attacker's body to the target's", () => {
    for (const path of [straight, lobbed]) {
      expect(shotPoint(path, 0)).toEqual(path.start);
      expect(shotPoint(path, 1).x).toBeCloseTo(to.x);
      expect(shotPoint(path, 1).z).toBeCloseTo(to.z);
      for (const [y, a] of [[path.start.y, from], [shotPoint(path, 1).y, to]] as const) {
        expect(y).toBeGreaterThan(a.base);
        expect(y).toBeLessThan(a.top);
      }
    }
  });

  it("are straight, but for a shot lobbed over what stands in the way, and stay well under the red arc", () => {
    expect(shotPoint(straight, 0.5).y).toBeCloseTo((straight.start.y + straight.end.y) / 2);
    expect(shotPoint(lobbed, 0.5).y).toBeGreaterThan(shotPoint(straight, 0.5).y + 1);
    for (const path of [straight, lobbed]) {
      for (let i = 0; i <= 20; i++) {
        const over = arcPoint(arc, i / 20);
        expect(over.y - shotPoint(path, over.x / to.x).y).toBeGreaterThan(0.5);
      }
    }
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
