import { sceneryTable, type SceneryRules } from "@aoh/rules";

/** Scenery kinds. They fill one hex or more, and block movement and line of sight. */
export const SCENERY: readonly SceneryRules[] = [
  // A tree's leaves reach 1.2 from its trunk, overlapping its neighbours' (`canopy`, games with `treeShapes`).
  { id: "tree", name: "Tree", height: 9, shape: "cylinder", radius: 0.55, color: "#2e7d32", canopy: { trunkRadius: 0.35, leavesFrom: 2.16, leavesRadius: 1.2 } },
  { id: "wall", name: "Ruined wall", height: 3, shape: "prism", color: "#9e968a" },
  { id: "boulder", name: "Boulder", height: 2, shape: "cylinder", radius: 0.7, color: "#7d776d" },
  // A tall conifer on a base of four hexes.
  // A large tree's leaves fill its 2 by 2 block across its narrow width. It was 12 levels tall (`oldHeight`).
  {
    id: "large-tree",
    name: "Large tree",
    height: 14,
    oldHeight: 12,
    shape: "cylinder",
    radius: 0.8,
    color: "#2f7a3b",
    footprint: "2x2",
    canopy: { trunkRadius: 0.36, leavesFrom: 0.84, leavesRadius: 1.73 },
  },
  // A broken castle wall three hexes long: it hides all but the biggest figures from a Height 5
  // shooter. It was 7 levels tall (`oldHeight`, games without `wallHeights`).
  { id: "large-wall", name: "Large wall", height: 6, oldHeight: 7, shape: "prism", color: "#b8ad90", footprint: "3x1" },
  // A broken stretch of wall two hexes long: it hides small figures and about half of the Height 5
  // ones from a Height 5 shooter. It was 5 levels tall (`oldHeight`, games without `wallHeights`).
  { id: "small-ruin", name: "Small ruined wall", height: 4, oldHeight: 5, shape: "prism", color: "#b3a98d", footprint: "2x1" },
  // A low stone wall three hexes long; figures behind it are harder to hit from range.
  { id: "low-wall", name: "Low wall", height: 3, shape: "prism", color: "#8f8b80", footprint: "3x1", cover: 1, climb: 1 },
  // A castle wall, one hex at a time: wall hexes beside each other join into one wall, with a
  // post every fourth hex and at each end and bend. Figures walk along its battlements.
  { id: "castle-wall", name: "Castle wall", height: 10, shape: "prism", color: "#b9b6ad", castle: true, topTerrain: "rock" },
  // A gate two hexes wide under the battlements. It faces out: figures may leave through it but
  // not come in until it is broken.
  {
    id: "castle-gate",
    name: "Castle gate",
    height: 10,
    shape: "prism",
    color: "#7a4f2c",
    footprint: "2x1",
    castle: true,
    topTerrain: "rock",
    gate: { passage: 9, defense: 2, life: 10 },
  },
  // A wooden ladder fixed upright to a cliff or a castle wall: half the cost of climbing, rung by rung.
  { id: "ladder", name: "Ladder", height: 0, shape: "prism", color: "#7b5432", ladder: { rung: 2 } },
];

export const SCENERY_TABLE = sceneryTable(SCENERY);
