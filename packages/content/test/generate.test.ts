import { applyCommand, createGame, currentDeployment, deploymentPlacements, hexDistance, hexKey, hexNeighbors, type MapDefinition, type Step } from "@aoh/rules";
import { describe, expect, it } from "vitest";
import {
  MAP_COVERS,
  MAP_SIZES,
  RANDOM_MAP_PREFIX,
  TERRAIN_TABLE,
  buildBoard,
  contextFor,
  generateMap,
  layoutFor,
  loadMap,
  sizeFits,
  type MapCover,
  type MapRelief,
  type MapSize,
  type RandomMapOptions,
} from "../src";

const SIZES: MapSize[] = ["small", "medium", "large"];
const RELIEFS: MapRelief[] = ["flat", "moderate", "mountainous"];
const COVERS: MapCover[] = ["low", "medium", "high"];

/** One map of every choice, for the most players each size hosts, and one for two players. */
const made: { options: RandomMapOptions; map: MapDefinition }[] = [];
for (const size of SIZES) {
  for (const relief of RELIEFS) {
    for (const [k, cover] of COVERS.entries()) {
      const players = k === 0 ? 2 : MAP_SIZES[size].maxPlayers;
      const options = { size, relief, cover, players, seed: 1000 + made.length * 7 };
      made.push({ options, map: generateMap(options) });
    }
  }
}

describe("random maps", () => {
  it("make the same map from the same choices and seed, and another from another seed", () => {
    const o: RandomMapOptions = { size: "medium", relief: "moderate", cover: "medium", players: 4, seed: 42 };
    expect(generateMap(o)).toEqual(generateMap(o));
    expect(generateMap({ ...o, seed: 43 }).pieces).not.toEqual(generateMap(o).pieces);
  });

  it("are ordinary maps: they load, build without problems and host every player count from 2", () => {
    for (const { options, map } of made) {
      const what = JSON.stringify(options);
      expect(loadMap(JSON.parse(JSON.stringify(map))), what).toEqual(map);
      const { board, issues } = buildBoard(map);
      expect(issues.filter((i) => i.severity === "error"), what).toEqual([]);
      expect(board.playerCounts(), what).toEqual(Array.from({ length: options.players - 1 }, (_, i) => i + 2));
      expect(map.id.startsWith(RANDOM_MAP_PREFIX), what).toBe(true);
      expect(map.growZones, what).toBe(true);
    }
  });

  it("are the size chosen", () => {
    for (const { options, map } of made) {
      const { cols, rows } = MAP_SIZES[options.size];
      expect(buildBoard(map).board.hexes().length).toBe(cols * rows);
    }
  });

  it("start two players at least 12 hexes apart, on flat ground with room and no scenery", () => {
    for (const { options, map } of made) {
      const { board } = buildBoard(map);
      const two = [board.startZone(board.zoneFor(0, 2)), board.startZone(board.zoneFor(1, 2))];
      const gap = Math.min(...two[0]!.flatMap((h) => two[1]!.map((k) => hexDistance(h, k))));
      expect(gap, JSON.stringify(options)).toBeGreaterThanOrEqual(12);
      for (const zone of map.startZones) {
        expect(zone.hexes.length).toBeGreaterThanOrEqual(16);
        const heights = new Set(zone.hexes.map((h) => board.topSurface(h)!.elevation));
        expect([...heights], JSON.stringify(options)).toEqual([1]);
        expect(zone.hexes.every((h) => board.sceneryIn(h).length === 0)).toBe(true);
      }
    }
  });

  it("place more scenery for more cover, about one piece for each so many hexes", () => {
    for (const size of SIZES) {
      const counts = COVERS.map((cover) => generateMap({ size, relief: "moderate", cover, players: 2, seed: 7 }).scenery.length);
      expect(counts[0]!).toBeLessThan(counts[1]!);
      expect(counts[1]!).toBeLessThan(counts[2]!);
      const { cols, rows } = MAP_SIZES[size];
      // The open ground is the board less the start zones and any river, so a little under the board's hexes.
      expect(counts[2]!).toBeGreaterThanOrEqual(Math.floor((cols * rows * 0.75) / MAP_COVERS.high.hexesPerPiece));
      expect(counts[2]!).toBeLessThanOrEqual(Math.ceil((cols * rows) / MAP_COVERS.high.hexesPerPiece));
    }
  });

  it("raise the ground more for more relief", () => {
    const top = (relief: MapRelief) => {
      const tops = [1, 2, 3, 4].map((seed) => buildBoard(generateMap({ size: "large", relief, cover: "low", players: 2, seed })).board.maxElevation());
      return Math.max(...tops);
    };
    // Flat ground rises a level at most (and a bridge deck stands at 3); mountains reach well above the hills.
    expect(top("flat")).toBeLessThanOrEqual(3);
    expect(top("moderate")).toBeGreaterThan(top("flat"));
    expect(top("mountainous")).toBeGreaterThanOrEqual(top("moderate") + 3);
  });

  it("raise moderate hills to 5 or 6 levels on most maps", () => {
    const tops = Array.from({ length: 10 }, (_, k) => buildBoard(generateMap({ size: "medium", relief: "moderate", cover: "medium", players: 6, seed: 500 + k })).board.maxElevation());
    expect(tops.filter((t) => t >= 5).length).toBeGreaterThanOrEqual(7);
    expect(Math.max(...tops)).toBeLessThanOrEqual(6);
  });

  it("mix grounds across the land, with rock in outcrops and only a little sand by the water", () => {
    for (let seed = 1; seed <= 8; seed++) {
      const { board } = buildBoard(generateMap({ size: "medium", relief: "moderate", cover: "medium", players: 6, seed }));
      const tops = new Map<string, number>();
      for (const h of board.hexes()) {
        const t = board.topSurface(h)!.terrain;
        tops.set(t, (tops.get(t) ?? 0) + 1);
      }
      const share = (t: string) => (tops.get(t) ?? 0) / board.hexes().length;
      // No one ground covers the land: a second ground has its patches.
      const grounds = ["grass", "sand", "snow"].map(share).sort((a, b) => b - a);
      expect(grounds[0]!, `seed ${seed}`).toBeLessThan(0.8);
      expect(grounds[1]!, `seed ${seed}`).toBeGreaterThanOrEqual(0.04);
      // Rock is outcrops, not every hill.
      expect(share("rock"), `seed ${seed}`).toBeLessThan(0.2);
    }
  });

  it("dress the sides of raised ground in its own ground near the top, rock only deep down", () => {
    let checked = 0;
    for (const { map, options } of made) {
      const { board } = buildBoard(map);
      for (const h of board.hexes()) {
        const column = [...board.column(h)].sort((a, b) => a.layer - b.layer);
        const top = column.at(-1)!;
        if (top.terrain === "rock" || top.terrain === "lava") continue;
        // The three layers under the top (a bridge's water aside) are not rock.
        const under = column.filter((c) => c.layer >= top.layer - 3 && c.layer < top.layer && c.terrain !== "water");
        expect(under.map((c) => c.terrain).includes("rock"), `${JSON.stringify(options)} ${JSON.stringify(h)}`).toBe(false);
        checked += under.length;
      }
    }
    expect(checked).toBeGreaterThan(1000);
  });

  it("hold water, swamp and lava in: each lies level, no higher than any ground beside it", () => {
    let raised = 0;
    for (const relief of RELIEFS) {
      for (let seed = 1; seed <= 25; seed++) {
        const { board } = buildBoard(generateMap({ size: "small", relief, cover: "low", players: 2, seed }));
        for (const h of board.hexes()) {
          const pool = board.surfaces(h)[0]!;
          if (!TERRAIN_TABLE.get(pool.terrain)!.liquid) continue;
          if (pool.elevation > 1) raised++;
          for (const n of hexNeighbors(h)) {
            const beside = board.surfaces(n)[0];
            const what = `${relief} ${seed}: ${pool.terrain} at ${hexKey(h)}`;
            if (!beside) expect(pool.elevation, what).toBe(1);
            else if (TERRAIN_TABLE.get(beside.terrain)!.liquid) expect(beside.elevation, what).toBe(pool.elevation);
            else expect(beside.elevation, what).toBeGreaterThanOrEqual(pool.elevation);
          }
        }
      }
    }
    // Pools still lie up in the hills, where the ground holds them.
    expect(raised).toBeGreaterThan(0);
  }, 30_000);

  it("build bridges that stand over the water, with room under them", () => {
    const bridged = made.map((m) => m.map).find((map) => map.pieces.some((p) => p.terrain === "road" && p.layer === 2));
    expect(bridged).toBeDefined();
    const { board } = buildBoard(bridged!);
    const decks = bridged!.pieces.filter((p) => p.terrain === "road" && p.layer === 2 && board.surfaces(p.origin).length === 2);
    expect(decks.length).toBeGreaterThan(0);
    for (const d of decks) expect(board.surfaces(d.origin).map((s) => s.terrain)).toEqual(["water", "road"]);
  });

  it("fit a full army in every start zone", () => {
    const army = ["barrow-legion", "barrow-legion", "siege-walker-atlas", "marrowcoil", "old-rootback"];
    for (const { options, map } of made.filter((m) => m.options.players >= 4)) {
      const { ctx } = contextFor(map);
      const players = Array.from({ length: options.players }, (_, i) => ({ id: `p${i + 1}`, name: `P${i + 1}`, color: "#fff" }));
      let { state } = createGame({ seed: 1, mapId: map.id, roundLimit: null, players, armies: Object.fromEntries(players.map((p) => [p.id, army])) }, ctx);
      for (let guard = 0; state.phase === "deploy" && guard < 100; guard++) {
        const { player, unitId } = currentDeployment(state)!;
        const unit = state.units.find((u) => u.id === unitId)!;
        const card = ctx.cards.get(unit.cardId)!;
        const taken: Step[] = [];
        const placements = unit.figures.map((f) => {
          const choice = deploymentPlacements(state, player, card, ctx, taken)[0];
          if (!choice) throw new Error(`${JSON.stringify(options)}: no room for ${unit.cardId}`);
          taken.push(...choice.spots);
          return { figureId: f.id, ...choice.placement };
        });
        const r = applyCommand(state, { type: "deployUnit", player, unitId, placements }, ctx);
        if (!r.ok) throw new Error(r.error);
        state = r.state;
      }
      expect(state.phase, JSON.stringify(options)).not.toBe("deploy");
    }
  });

  it("refuse more players than a size hosts", () => {
    expect(sizeFits("small", 4)).toBe(true);
    expect(sizeFits("small", 5)).toBe(false);
    expect(sizeFits("medium", 6)).toBe(true);
    expect(() => generateMap({ size: "small", relief: "flat", cover: "low", players: 5, seed: 1 })).toThrow();
  });

  it("use zones spread round the table for fewer players", () => {
    expect(layoutFor(6, 2)).toEqual([0, 3]);
    expect(layoutFor(6, 3)).toEqual([0, 2, 4]);
    expect(layoutFor(4, 2)).toEqual([0, 2]);
    expect(layoutFor(5, 5)).toEqual([0, 1, 2, 3, 4]);
  });
});
