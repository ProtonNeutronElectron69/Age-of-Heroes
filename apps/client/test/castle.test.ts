import { describe, expect, it } from "vitest";
import { hex, hexKey, type MapDefinition, type PlacedPiece, type SceneryPlacement } from "@aoh/rules";
import { buildBoard } from "@aoh/content";
import { castleLayout, cellLook, ladderReach, POST_EVERY } from "../src/scene/castleLayout";

/** A flat field of grass (q -8 to 8, r -3 to 3) with the given scenery on it. */
function board(scenery: SceneryPlacement[]) {
  const pieces: PlacedPiece[] = [];
  for (let q = -8; q <= 8; q++) {
    for (let r = -3; r <= 3; r++) pieces.push({ id: `g${q}_${r}`, shape: "single", terrain: "grass", origin: hex(q, r), rotation: 0, layer: 0 });
  }
  const map: MapDefinition = { formatVersion: 1, id: "c", name: "C", description: "", pieces, scenery, startZones: [], layouts: {} };
  const built = buildBoard(map);
  expect(built.issues.filter((i) => i.sceneryId)).toEqual([]);
  return built.board;
}
const wall = (q: number, r: number): SceneryPlacement => ({ id: `w${q}_${r}`, kind: "castle-wall", hex: hex(q, r), elevation: 1 });
const postsOf = (looks: ReturnType<typeof castleLayout>) =>
  [...looks].filter(([, l]) => l.post).map(([k]) => k.replace("@1", "")).sort();

describe("the castle's look", () => {
  it("puts a post at each end of a straight wall and every fourth hex along it", () => {
    const looks = castleLayout(board([-8, -7, -6, -5, -4, -3, -2, -1, 0].map((q) => wall(q, 0))));
    expect(POST_EVERY).toBe(4);
    expect(postsOf(looks)).toEqual(["-4,0", "-8,0", "0,0"].sort());
  });

  it("keeps a post off the hex beside a post at the end of a stretch", () => {
    // Ends at -5 and 0: the fourth hex from -5 is -1, beside the end post, so it stays plain.
    const looks = castleLayout(board([-5, -4, -3, -2, -1, 0].map((q) => wall(q, 0))));
    expect(postsOf(looks)).toEqual(["-5,0", "0,0"]);
  });

  it("puts posts at bends and forks, and lets a gate end a stretch", () => {
    const scenery = [
      ...[-6, -5, -4, -3, -2].map((q) => wall(q, 0)),
      { id: "gate", kind: "castle-gate", hex: hex(-1, 0), elevation: 1, rotation: 0 },
      ...[1, 2, 3].map((q) => wall(q, 0)),
      // A bend at (3,0): the wall turns south-east.
      wall(3, 1),
      wall(3, 2),
    ];
    const looks = castleLayout(board(scenery));
    // Counted from the end post at -6, the fourth hex stands beside the gate.
    expect(postsOf(looks)).toEqual(["-2,0", "-6,0", "3,0", "3,2"].sort());
    expect(cellLook(looks, hex(-1, 0), 1).post).toBe(false);
  });

  it("opens the edges that face out, not those joined to the castle", () => {
    const looks = castleLayout(board([wall(0, 0), wall(1, 0), wall(2, 0)]));
    // The middle hex joins east (0) and west (3).
    expect(cellLook(looks, hex(1, 0), 1).open).toEqual([false, true, true, false, true, true]);
    // Off the board's castle, every edge is open.
    expect(cellLook(looks, hex(5, 5), 1).open.every(Boolean)).toBe(true);
    expect(looks.has(`${hexKey(hex(1, 0))}@1`)).toBe(true);
  });

  it("finds how high a ladder reaches", () => {
    const b = board([wall(0, 0)]);
    expect(ladderReach(b, hex(0, 1), 1, 2)).toBe(11);
    expect(ladderReach(b, hex(0, 2), 1, 2)).toBeNull();
  });
});
