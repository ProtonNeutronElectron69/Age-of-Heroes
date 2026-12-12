import { MAPS, contextFor } from "@aoh/content";
import { createGame, type DieFace, type GameEvent, type GameSetup, type GameState } from "@aoh/rules";
import { describe, expect, it } from "vitest";
import { battleSummary, chanceAtLeast, oneIn } from "../src/summary";

/**
 * The after-game summary is worked out from the finished game and its event log. These build a
 * short battle by hand, so every number in it can be checked.
 */

const map = MAPS.find((m) => m.id === "proving-grounds")!;
const { ctx } = contextFor(map);

/** Ana: two squads of Briar Sprites and Marrowcoil (115 points, Life 6). Bo: Covenant Crossbowmen (130 points, 3 figures of Life 2). */
function game(extra: Partial<GameSetup> = {}): GameState {
  return createGame(
    {
      seed: 1,
      mapId: map.id,
      players: [
        { id: "p1", name: "Ana", color: "#e53935" },
        { id: "p2", name: "Bo", color: "#1e88e5" },
      ],
      armies: { p1: ["briar-sprites", "briar-sprites", "marrowcoil"], p2: ["covenant-crossbowmen"] },
      ...extra,
    },
    ctx,
  ).state;
}

const unit = (state: GameState, cardId: string, n = 0) => state.units.filter((u) => u.cardId === cardId)[n]!;
const faces = (face: DieFace, n: number, blanks = 0): DieFace[] => [...Array<DieFace>(n).fill(face), ...Array<DieFace>(blanks).fill("blank")];

function roll(attackerId: string, targetId: string, attack: DieFace[], defense: DieFace[], wounds: number, extra: Partial<Extract<GameEvent, { type: "attackRolled" }>> = {}): GameEvent {
  const hits = attack.filter((f) => f === "skull").length;
  const blocks = defense.filter((f) => f === "shield").length;
  return { type: "attackRolled", source: "attack", attackerId, targetId, attack, defense, hits, blocks, wounds, attackBonus: 0, defenseBonus: 0, ...extra };
}

/** Round 1: Marrowcoil destroys a crossbowman with four skulls; a crossbowman shoots back and misses. Round 2: Bo's squad wounds a sprite. */
function battle(state: GameState) {
  const wyrm = unit(state, "marrowcoil");
  const bows = unit(state, "covenant-crossbowmen");
  const sprites = unit(state, "briar-sprites", 1);
  const w = wyrm.figures[0]!.id;
  const [b1, b2] = [bows.figures[0]!.id, bows.figures[1]!.id];
  const s1 = sprites.figures[0]!.id;
  // The crossbowman and the sprite are gone at the end.
  const end = structuredClone(state);
  end.units.find((u) => u.id === bows.id)!.figures[0]!.destroyed = true;
  end.units.find((u) => u.id === sprites.id)!.figures[0]!.destroyed = true;
  end.round = 2;
  const events: GameEvent[] = [
    { type: "roundStarted", round: 1 },
    roll(w, b1, faces("skull", 4), faces("blank", 2), 2),
    { type: "figureDestroyed", figureId: b1, unitId: bows.id, cause: "attack" },
    { type: "turnEnded", player: "p1", token: "1", unitId: wyrm.id, scores: { p1: 43, p2: -35 } },
    roll(b2, w, faces("blank", 3), faces("shield", 2, 1), 0),
    { type: "turnEnded", player: "p2", token: "1", unitId: bows.id, scores: { p1: 43, p2: -35 } },
    { type: "roundStarted", round: 2 },
    { type: "moveUndone", player: "p1", figureId: s1, undosLeft: 2 },
    { type: "glyphTaken", player: "p1", figureId: s1, glyphId: "g1" },
    { type: "glyphTaken", player: "p1", figureId: s1, glyphId: "g2", trap: "curse" },
    roll(b2, s1, faces("skull", 1, 1), faces("blank", 1), 1, { source: "passingStrike" }),
    { type: "figureDestroyed", figureId: s1, unitId: sprites.id, cause: "passingStrike" },
    { type: "gameOver", result: { winners: ["p1"], reason: "roundLimit", scores: { p1: 32, p2: -21 } } },
  ];
  return { end, events, wyrm, bows, sprites };
}

describe("the after-game summary", () => {
  it("works out exact odds for 50/50 dice", () => {
    expect(chanceAtLeast(3, 3)).toBe(1 / 8);
    expect(chanceAtLeast(4, 2)).toBe(11 / 16);
    expect(chanceAtLeast(5, 0)).toBe(1);
    expect(oneIn(1 / 16)).toBe(16);
  });

  it("charts the score after every turn, and as the game ended", () => {
    const { end, events, wyrm } = battle(game({ scoring: "battle" }));
    const s = battleSummary(end, events, ctx);
    expect(s.battle).toBe(true);
    expect(s.timeline.map((t) => t.scores)).toEqual([
      { p1: 0, p2: 0 },
      { p1: 43, p2: -35 },
      { p1: 43, p2: -35 },
      { p1: 32, p2: -21 },
    ]);
    expect(s.timeline[1]).toMatchObject({ turn: 1, round: 1, player: "p1", unitId: wyrm.id });
    expect(s.timeline[1]!.fell).toEqual([{ unitId: unit(end, "covenant-crossbowmen").id, cause: "attack" }]);
    // The game ended mid-turn in round 2, with a sprite falling.
    expect(s.timeline[3]).toMatchObject({ turn: 3, round: 2, player: null });
    expect(s.timeline[3]!.fell).toHaveLength(1);
  });

  it("keeps each unit's record, numbering a player's two squads of one card", () => {
    const { end, events, wyrm, bows, sprites } = battle(game({ scoring: "battle" }));
    const s = battleSummary(end, events, ctx);
    const rec = (id: string) => s.units.find((u) => u.id === id)!;
    expect(s.units.map((u) => u.label)).toEqual(["Briar Sprites I", "Briar Sprites II", "Marrowcoil, the Bone Wyrm", "Covenant Crossbowmen"]);
    expect(rec(wyrm.id)).toMatchObject({ dealt: 2, kills: 1, taken: 0, survived: 1, alive: 1, lostRound: null });
    // A crossbowman is worth 130 / 3 points, all of it Marrowcoil's.
    expect(rec(wyrm.id).won).toBeCloseTo(130 / 3);
    expect(rec(wyrm.id).destroyed).toBeCloseTo(130 / 3);
    expect(rec(bows.id)).toMatchObject({ dealt: 1, kills: 1, taken: 2, survived: 0, alive: 2 });
    expect(rec(bows.id).won).toBeCloseTo(55 / 4);
    expect(rec(sprites.id)).toMatchObject({ taken: 1, alive: 3, lostRound: null });
  });

  it("gives the awards, the luck and the facts", () => {
    const { end, events, wyrm, bows } = battle(game({ scoring: "battle" }));
    const s = battleSummary(end, events, ctx);
    const award = (kind: string) => s.awards.find((a) => a.kind === kind)!;
    expect(award("mvp")).toEqual({ kind: "mvp", unitId: wyrm.id });
    expect(award("deadly")).toMatchObject({ unitId: wyrm.id, targetId: bows.id, wounds: 2, round: 1 });
    expect(award("tough")).toEqual({ kind: "tough", unitId: wyrm.id });
    // Four skulls from four dice is 1 in 16; no skulls from three is 1 in 8.
    expect(award("lucky")).toMatchObject({ unitId: wyrm.id, roll: { face: "skull", dice: 4, rolled: 4, chance: 1 / 16 } });
    expect(award("unlucky")).toMatchObject({ unitId: bows.id, roll: { face: "skull", dice: 3, rolled: 0, chance: 1 / 8 } });
    expect(s.luck).toEqual([
      { player: "p1", skulls: { dice: 4, rolled: 4 }, shields: { dice: 4, rolled: 2 } },
      { player: "p2", skulls: { dice: 5, rolled: 1 }, shields: { dice: 2, rolled: 0 } },
    ]);
    // The trap is not a glyph taken.
    expect(s.facts).toEqual({
      rounds: 2,
      turns: 2,
      attacks: 3,
      passingStrikes: 1,
      figuresLost: { p1: 1, p2: 1 },
      glyphsTaken: { p1: 1, p2: 0 },
      undos: { p1: 1, p2: 0 },
    });
  });

  it("charts points left for older games, and picks the most valuable unit by wounds", () => {
    const { end, events, wyrm } = battle(game());
    const s = battleSummary(end, events, ctx);
    expect(s.battle).toBe(false);
    expect(s.goal).toBeNull();
    // Each army's full worth at the start.
    expect(s.timeline[0]!.scores).toEqual({ p1: 55 + 55 + 115, p2: 130 });
    expect(s.awards.find((a) => a.kind === "mvp")).toEqual({ kind: "mvp", unitId: wyrm.id });
  });

  it("follows a figure taken by mind control", () => {
    const state = game({ scoring: "battle" });
    const bows = unit(state, "covenant-crossbowmen");
    const wyrm = unit(state, "marrowcoil");
    const taken = bows.figures[2]!;
    // At the end the crossbowman stands in a unit of Ana's.
    const end = structuredClone(state);
    const from = end.units.find((u) => u.id === bows.id)!;
    from.figures = from.figures.filter((f) => f.id !== taken.id);
    end.units.find((u) => u.id === wyrm.id)!.figures.push({ ...taken, takenFrom: "p2" });
    const events: GameEvent[] = [
      { type: "figureControlled", figureId: taken.id, fromUnitId: bows.id, toUnitId: wyrm.id, player: "p1" },
      roll(taken.id, bows.figures[0]!.id, faces("skull", 2), faces("blank", 2), 2),
    ];
    const s = battleSummary(end, events, ctx);
    const rec = (id: string) => s.units.find((u) => u.id === id)!;
    // Its shot counts for the unit holding it then, and Bo's squad has lost it to the other side.
    expect(rec(wyrm.id).dealt).toBe(2);
    expect(rec(bows.id)).toMatchObject({ dealt: 0, taken: 2, alive: 2, lostToControl: 1 });
  });
});
