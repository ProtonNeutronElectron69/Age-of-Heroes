import type { Hex, MapDefinition } from "@aoh/rules";

/** A hex of a tutorial map, as [column, row] from its back left corner. Odd rows stand half a hex to the right. */
export type Cell = readonly [column: number, row: number];

export const hexOf = ([column, row]: Cell): Hex => ({ q: column - Math.floor(row / 2), r: row });

const TERRAIN: Record<string, string> = { g: "grass", s: "sand", r: "rock", f: "forest", w: "water", m: "swamp", l: "lava", i: "ice", p: "road" };

interface Sketch {
  readonly id: string;
  readonly name: string;
  /** Each row from the back to the front: a letter for the ground (TERRAIN) and its level, "g1 g1 w1". */
  readonly rows: readonly string[];
  /** Scenery by kind and where it stands; `turn` is its rotation in sixths. */
  readonly scenery?: readonly { readonly kind: string; readonly at: Cell; readonly turn?: number }[];
  /** The hexes each side starts on: red's, then blue's. */
  readonly zones: readonly [readonly Cell[], readonly Cell[]];
  readonly growZones?: boolean;
}

/** Tutorial maps are smaller than this, so everything a lesson talks about is in view. */
export const MOST_HEXES = 100;

/** A small map for a lesson, from a sketch of its rows. */
export function sketchMap({ id, name, rows, scenery = [], zones, growZones }: Sketch): MapDefinition {
  const pieces: MapDefinition["pieces"] = [];
  const levels = new Map<string, number>();
  rows.forEach((line, row) =>
    line.split(/\s+/).forEach((code, column) => {
      const terrain = TERRAIN[code[0]!];
      const height = Number(code.slice(1));
      if (!terrain || !(height >= 1)) throw new Error(`${id}: "${code}" is no ground`);
      levels.set(`${column},${row}`, height);
      for (let layer = 0; layer < height; layer++) pieces.push({ id: `p${pieces.length + 1}`, shape: "single", terrain, origin: hexOf([column, row]), rotation: 0, layer });
    }),
  );
  return {
    formatVersion: 1,
    id,
    name,
    description: "",
    pieces,
    scenery: scenery.map((s, i) => ({ id: `s${i + 1}`, kind: s.kind, hex: hexOf(s.at), elevation: levels.get(s.at.join())!, ...(s.turn ? { rotation: s.turn } : {}) })),
    startZones: zones.map((hexes, seat) => ({ seat, hexes: hexes.map(hexOf) })),
    layouts: { "2": [0, 1] },
    ...(growZones ? { growZones } : {}),
  };
}
