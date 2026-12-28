import { describe, expect, it } from "vitest";
import type { MoveRisk, TokenId } from "@aoh/rules";
import type { Names } from "../src/describe";
import { warningLines, warningSpots } from "../src/moveWarnings";
import { placeToken } from "../src/ui/placeToken";

const names = { figure: (id: string) => `Figure ${id}`, terrain: (id: string) => id[0]!.toUpperCase() + id.slice(1) } as unknown as Names;
const at = (q: number) => ({ hex: { q, r: 0 }, elevation: 1 });
const lines = (...risks: MoveRisk[]) => warningLines(risks, names, true);

describe("the words of a move's warning", () => {
  it("say which enemies strike and why", () => {
    expect(
      lines(
        { kind: "strike", at: at(0), figureId: "a", why: "beside" },
        { kind: "strike", at: at(1), figureId: "a", why: "leaves" },
        { kind: "strike", at: at(1), figureId: "b", why: "leaves" },
      ),
    ).toEqual(["Keeps moving beside Figure a: a passing strike.", "Leaves Figure a and Figure b: 2 passing strikes."]);
  });

  it("say what each special tile may do, with no odds", () => {
    const all = lines(
      { kind: "lava", at: at(1), terrain: "lava" },
      { kind: "ice", at: at(2), terrain: "ice" },
      { kind: "ice", at: at(3), terrain: "ice" },
      { kind: "stop", at: at(4), terrain: "swamp" },
      { kind: "swamp", at: at(4), terrain: "swamp" },
    );
    expect(all).toEqual([
      "Steps into lava: it may be destroyed.",
      "Steps onto 2 hexes of ice: it may slip and lose the rest of its turn.",
      "Enters swamp: its movement ends there.",
      "Ending its turn on swamp may wound it.",
    ]);
    expect(lines({ kind: "lurk", at: at(1), figureId: "a" }, { kind: "lurk", at: at(1), figureId: "b" })).toEqual(["Stops beside Figure a and Figure b, lurking in the wet: they attack at once."]);
  });

  it("mark the tiles and the enemies that strike, each once", () => {
    const risks: MoveRisk[] = [
      { kind: "strike", at: at(0), figureId: "a", why: "beside" },
      { kind: "strike", at: at(1), figureId: "a", why: "leaves" },
      { kind: "stop", at: at(4), terrain: "swamp" },
      { kind: "swamp", at: at(4), terrain: "swamp" },
    ];
    expect(warningSpots(risks, () => [at(9)])).toEqual([at(9), at(4)]);
  });
});

describe("placing tokens in the panel", () => {
  const ids: TokenId[] = ["1", "2", "3", "X"];
  const inOrder = (assigned: Partial<Record<TokenId, string>>, token: TokenId, unit: string) => placeToken(assigned, token, unit, ids, true, true);

  it("in order, takes 1 before 2 and the bluff only after the 1", () => {
    expect(inOrder({}, "2", "a")).toEqual({});
    expect(inOrder({}, "X", "a")).toEqual({});
    expect(inOrder({}, "1", "a")).toEqual({ "1": "a" });
    expect(inOrder({ "1": "a" }, "2", "b")).toEqual({ "1": "a", "2": "b" });
    expect(inOrder({ "1": "a" }, "X", "b")).toEqual({ "1": "a", X: "b" });
    expect(inOrder({ "1": "a", "2": "b" }, "X", "b")).toEqual({ "1": "a", X: "b" });
  });

  it("in order, swaps two units' tokens and leaves no gap when one comes off", () => {
    expect(inOrder({ "1": "a", "2": "b" }, "1", "b")).toEqual({ "1": "b", "2": "a" });
    expect(inOrder({ "1": "a", "2": "b" }, "1", "a")).toEqual({});
    expect(inOrder({ "1": "a", "2": "b", X: "c" }, "2", "b")).toEqual({ "1": "a", X: "c" });
  });

  it("otherwise places any token, and a unit keeps one", () => {
    expect(placeToken({}, "3", "a", ids, true, false)).toEqual({ "3": "a" });
    expect(placeToken({ "1": "a", "2": "b" }, "2", "a", ids, true, false)).toEqual({ "2": "a" });
    expect(placeToken({ "1": "a" }, "2", "a", ids, false, false)).toEqual({ "1": "a", "2": "a" });
  });
});
