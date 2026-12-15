import { HEX_SIZE } from "@aoh/rules";

/**
 * Where everything sits on the gaming table: the board in the middle, each
 * player's unit cards in a band along a side of the table, chosen by where
 * their start zone lies. Up to four players get a side each; five or six
 * share, two to a side. The table is a rectangle the shape of the board, with a band
 * round it at least one row of cards deep on every side, so a side with no cards
 * has room for the decorations (`placeDecor`).
 * All distances are in board units (a hex is HEX_SIZE from centre to corner).
 */

/** A unit card lying on the table is seven hexes of the board's own size. */
export const TABLE_CARD = { width: 3 * Math.sqrt(3) * HEX_SIZE, depth: 5 * HEX_SIZE } as const;

/** Space between two cards, between two players' cards, and between rows. */
const CARD_GAP = 0.5;
const PLAYER_GAP = 1.6;
/** Clear table between the board and the cards, and between the cards and the table's edge. */
const BOARD_MARGIN = 1.6;
const EDGE_MARGIN = 1.2;

export type TableSide = "south" | "north" | "east" | "west";

export interface Bounds {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

export interface TablePlayer {
  readonly id: string;
  /** The middle of the player's start zone, or null to seat players evenly round the table. */
  readonly home: { readonly x: number; readonly z: number } | null;
  /** The player's units, in the order their cards are laid out. */
  readonly units: readonly string[];
}

export interface CardSpot {
  readonly unitId: string;
  readonly player: string;
  readonly side: TableSide;
  /** The middle of the card. */
  readonly x: number;
  readonly z: number;
  /** Turn about the y axis; the foot of the card points at the table's edge. */
  readonly yaw: number;
}

export interface TableLayout {
  /** The table top. */
  readonly table: Bounds;
  /** The board with a little room round it (where a play mat lies). */
  readonly mat: Bounds;
  readonly cards: readonly CardSpot[];
}

const SIDES: readonly TableSide[] = ["south", "north", "east", "west"];
const YAW: Record<TableSide, number> = { south: 0, north: Math.PI, east: Math.PI / 2, west: -Math.PI / 2 };
/** Seats when start zones are unknown: opposite sides first, as players sit down at a table. */
const SEAT_ORDER: readonly TableSide[] = ["south", "north", "east", "west", "south", "north"];

const OUTWARD: Record<TableSide, readonly [number, number]> = { south: [0, 1], north: [0, -1], east: [1, 0], west: [-1, 0] };

/**
 * How badly a side suits a player: 0 when their start zone lies straight out from the board's
 * middle towards it, up to 2 when it lies the other way. Without a start zone, their usual seat costs nothing.
 */
function sideCost(player: TablePlayer, index: number, side: TableSide, mat: Bounds): number {
  if (!player.home) return side === SEAT_ORDER[index % SEAT_ORDER.length] ? 0 : 1;
  const dx = (player.home.x - (mat.minX + mat.maxX) / 2) / Math.max(mat.maxX - mat.minX, 1e-6);
  const dz = (player.home.z - (mat.minZ + mat.maxZ) / 2) / Math.max(mat.maxZ - mat.minZ, 1e-6);
  const length = Math.hypot(dx, dz);
  if (length < 1e-9) return 1;
  const [sx, sz] = OUTWARD[side];
  return 1 - (dx * sx + dz * sz) / length;
}

/**
 * A side for each player. Up to four players each get a side of their own; five or six share,
 * at most two to a side. Of those seatings, the one that best fits where the start zones lie wins.
 */
function assignSides(players: readonly TablePlayer[], mat: Bounds): TableSide[] {
  const perSide = Math.max(1, Math.ceil(players.length / SIDES.length));
  const used: Record<TableSide, number> = { south: 0, north: 0, east: 0, west: 0 };
  const chosen: TableSide[] = [];
  let best: TableSide[] = [];
  let bestCost = Infinity;
  const search = (i: number, cost: number) => {
    if (cost >= bestCost) return;
    if (i === players.length) {
      best = [...chosen];
      bestCost = cost;
      return;
    }
    for (const side of SIDES) {
      if (used[side] >= perSide) continue;
      used[side]++;
      chosen.push(side);
      search(i + 1, cost + sideCost(players[i]!, i, side, mat));
      chosen.pop();
      used[side]--;
    }
  };
  search(0, 0);
  return best;
}

interface Seat {
  readonly player: TablePlayer;
  /** Where along the side the player sits (x for south and north, z for east and west). */
  readonly along: number;
}

/** One side's cards in rows: each player gets an equal stretch of the side. */
function rowsFor(seats: readonly Seat[], length: number) {
  const pitch = TABLE_CARD.width + CARD_GAP;
  const stretch = length / Math.max(seats.length, 1);
  const perRow = Math.max(1, Math.floor((stretch - PLAYER_GAP + CARD_GAP) / pitch));
  const rows = Math.max(0, ...seats.map((s) => Math.ceil(s.player.units.length / perRow)));
  return { pitch, stretch, perRow, rows };
}

export function layoutTable(board: Bounds, players: readonly TablePlayer[]): TableLayout {
  const mat: Bounds = {
    minX: board.minX - BOARD_MARGIN,
    maxX: board.maxX + BOARD_MARGIN,
    minZ: board.minZ - BOARD_MARGIN,
    maxZ: board.maxZ + BOARD_MARGIN,
  };
  const bySide: Record<TableSide, Seat[]> = { south: [], north: [], east: [], west: [] };
  const sides = assignSides(players, mat);
  players.forEach((player, i) => {
    const side = sides[i]!;
    const across = side === "south" || side === "north";
    bySide[side].push({ player, along: player.home ? (across ? player.home.x : player.home.z) : i });
  });
  for (const side of SIDES) bySide[side].sort((a, b) => a.along - b.along);

  const rowDepth = TABLE_CARD.depth + CARD_GAP;
  // Every side is at least one row deep, cards or not, so the table keeps the board's shape.
  const band = (rows: number) => Math.max(1, rows) * rowDepth - CARD_GAP + EDGE_MARGIN;
  // Every side's cards keep to the board's length (a side with many takes another row), so the
  // table's corners stay clear for the decorations. Opposite sides get the same band, so the
  // board stays in the middle of the table.
  const deep = mat.maxZ - mat.minZ;
  const east = rowsFor(bySide.east, deep);
  const west = rowsFor(bySide.west, deep);
  const bandX = Math.max(band(east.rows), band(west.rows));
  const wide = mat.maxX - mat.minX;
  const south = rowsFor(bySide.south, wide);
  const north = rowsFor(bySide.north, wide);
  const bandZ = Math.max(band(south.rows), band(north.rows));
  const plans = { south, north, east, west };

  const cards: CardSpot[] = [];
  for (const side of SIDES) {
    const { pitch, stretch, perRow } = plans[side];
    const across = side === "south" || side === "north";
    const start = across ? mat.minX : mat.minZ;
    bySide[side].forEach((seat, n) => {
      const middle = start + stretch * (n + 0.5);
      seat.player.units.forEach((unitId, i) => {
        const row = Math.floor(i / perRow);
        const inRow = Math.min(perRow, seat.player.units.length - row * perRow);
        const along = middle + ((i % perRow) - (inRow - 1) / 2) * pitch;
        const out = TABLE_CARD.depth / 2 + row * rowDepth;
        const spot =
          side === "south"
            ? { x: along, z: mat.maxZ + out }
            : side === "north"
              ? { x: along, z: mat.minZ - out }
              : side === "east"
                ? { x: mat.maxX + out, z: along }
                : { x: mat.minX - out, z: along };
        cards.push({ unitId, player: seat.player.id, side, ...spot, yaw: YAW[side] });
      });
    });
  }

  // The table: the board with its band of cards round it, a rectangle with the board in the middle.
  return {
    table: { minX: mat.minX - bandX, maxX: mat.maxX + bandX, minZ: mat.minZ - bandZ, maxZ: mat.maxZ + bandZ },
    mat,
    cards,
  };
}

/** The box a card covers on the table; a card on the east or west side lies turned. */
export function cardBox(c: CardSpot): Bounds {
  const turned = c.side === "east" || c.side === "west";
  const w = (turned ? TABLE_CARD.depth : TABLE_CARD.width) / 2;
  const d = (turned ? TABLE_CARD.width : TABLE_CARD.depth) / 2;
  return { minX: c.x - w, maxX: c.x + w, minZ: c.z - d, maxZ: c.z + d };
}

// ---- Decorations on the table ------------------------------------------------------

/** A decoration and the size of the table it covers (x across, z deep, before it is turned). */
export interface DecorItem {
  readonly id: string;
  readonly width: number;
  readonly depth: number;
  /** Always on the table: shrunk a little rather than left off. */
  readonly always?: boolean;
}

/** The tavern's decorations, most wanted first: the rulebook is always there. */
export const TAVERN_DECOR: readonly DecorItem[] = [
  { id: "rulebook", width: 5.2, depth: 7, always: true },
  { id: "diceTray", width: 7.2, depth: 5.2 },
  { id: "candle", width: 4, depth: 4 },
  { id: "tankard", width: 4.4, depth: 3.4 },
  { id: "scorePad", width: 4.6, depth: 6.4 },
  { id: "dice", width: 2.6, depth: 2 },
];

/** The felt gaming table's decorations, most wanted first: the rulebook is always there. */
export const FELT_DECOR: readonly DecorItem[] = [
  { id: "rulebook", width: 5.2, depth: 7, always: true },
  { id: "diceTower", width: 4.2, depth: 4.2 },
  { id: "hexTray", width: 6, depth: 6 },
  { id: "mug", width: 3.8, depth: 3 },
  { id: "tokens", width: 3.4, depth: 3.4 },
  { id: "scorePad", width: 4.6, depth: 6.4 },
];

/** The workbench's decorations, most wanted first: the rulebook is always there. */
export const BENCH_DECOR: readonly DecorItem[] = [
  { id: "rulebook", width: 5.2, depth: 7, always: true },
  { id: "cuttingMat", width: 7.5, depth: 5.5 },
  { id: "paintRack", width: 6.2, depth: 3.4 },
  { id: "brushJar", width: 2.6, depth: 2.6 },
  { id: "mug", width: 3.6, depth: 3 },
  { id: "partsBox", width: 5, depth: 3.6 },
];

/** Where a decoration stands: its middle, whether it is turned a quarter, and its size (1, or less for the rulebook). */
export interface DecorSpot {
  readonly id: string;
  readonly x: number;
  readonly z: number;
  readonly turned: boolean;
  readonly scale: number;
  /** The table it covers. */
  readonly box: Bounds;
}

/** Clear table kept round the board, the cards, the table's edge and each decoration. */
const DECOR_CLEAR = { board: 0.6, card: 0.3, edge: 0.5, between: 0.4 } as const;
/** The grid the decorations are tried on, and the sizes the rulebook may shrink to. */
const DECOR_STEP = 0.5;
const ALWAYS_SCALES = [1, 0.9, 0.8, 0.7, 0.6, 0.5] as const;

const overlaps = (a: Bounds, b: Bounds) => a.minX < b.maxX && b.minX < a.maxX && a.minZ < b.maxZ && b.minZ < a.maxZ;
const grow = (b: Bounds, by: number): Bounds => ({ minX: b.minX - by, maxX: b.maxX + by, minZ: b.minZ - by, maxZ: b.maxZ + by });

/**
 * Where the decorations go: each in turn at the free spot nearest a corner of the table where it
 * fits (turned a quarter if that fits better), never on the board, a card, another decoration or
 * over the table's edge. One that is always there shrinks a little rather than be left off; the
 * rest are left off where there is no room. Pure: the same layout always places them the same.
 */
export function placeDecor(layout: TableLayout, items: readonly DecorItem[]): DecorSpot[] {
  const { table } = layout;
  // The board itself, with a little clear table round it (the mat is the board and a wider margin).
  const board = grow(layout.mat, DECOR_CLEAR.board - BOARD_MARGIN);
  const busy: Bounds[] = [board, ...layout.cards.map((c) => grow(cardBox(c), DECOR_CLEAR.card))];
  const corners = [
    [table.minX, table.minZ],
    [table.maxX, table.maxZ],
    [table.maxX, table.minZ],
    [table.minX, table.maxZ],
  ] as const;
  // Spots on a grid of the table, leaving out those on the board or a card (nothing can stand there).
  const within = (b: Bounds, x: number, z: number) => x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ;
  const spots: [number, number][] = [];
  for (let x = table.minX; x <= table.maxX + 1e-9; x += DECOR_STEP) {
    for (let z = table.minZ; z <= table.maxZ + 1e-9; z += DECOR_STEP) if (!busy.some((b) => within(b, x, z))) spots.push([x, z]);
  }
  const near = ([x, z]: [number, number]) => Math.min(...corners.map(([cx, cz]) => Math.hypot(x - cx, z - cz)));
  spots.sort((a, b) => near(a) - near(b) || a[0] - b[0] || a[1] - b[1]);
  const placed: DecorSpot[] = [];
  for (const item of items) {
    let found: DecorSpot | null = null;
    for (const scale of item.always ? ALWAYS_SCALES : [1]) {
      for (const turned of [false, true]) {
        const hw = ((turned ? item.depth : item.width) * scale) / 2;
        const hd = ((turned ? item.width : item.depth) * scale) / 2;
        for (const [x, z] of spots) {
          const box = { minX: x - hw, maxX: x + hw, minZ: z - hd, maxZ: z + hd };
          const e = DECOR_CLEAR.edge;
          if (box.minX < table.minX + e || box.maxX > table.maxX - e || box.minZ < table.minZ + e || box.maxZ > table.maxZ - e) continue;
          if (busy.some((b) => overlaps(b, box))) continue;
          found = { id: item.id, x, z, turned, scale, box };
          break;
        }
        if (found) break;
      }
      if (found) break;
    }
    if (!found) continue;
    placed.push(found);
    busy.push(grow(found.box, DECOR_CLEAR.between));
  }
  return placed;
}

/**
 * Where a unit's figures stand or lie on its card: the card's own hexes, in
 * the card's frame (x to its right, z to its foot). One figure takes the
 * middle; a squad spreads over the upper hexes.
 */
export function cardSlot(index: number, count: number): { x: number; z: number } {
  if (count <= 1) return { x: 0, z: 0 };
  const a = (Math.sqrt(3) / 2) * HEX_SIZE;
  const slots = [
    { x: -a, z: -1.5 },
    { x: a, z: -1.5 },
    { x: -2 * a, z: 0 },
    { x: 2 * a, z: 0 },
  ];
  return slots[index % slots.length]!;
}
