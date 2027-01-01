import { CARD_CATALOG, SCENERY, TERRAIN } from "@aoh/content";
import type { GameEvent } from "@aoh/rules";
import { sketchMap, type Cell } from "./maps";
import { BLUE, RED, figure, type Lesson, type Scene, type Step } from "./scenes";

/**
 * The advanced lessons: castles, flying and big figures. Each stands alone, in any order: a guided
 * battlefield or two, then a small battle against the computer with the armies already in place.
 */

const card = (id: string) => CARD_CATALOG.get(id)!;
const scenery = (id: string) => SCENERY.find((s) => s.id === id)!;

type Attack = Extract<GameEvent, { type: "attackRolled" }>;
const rollsOf = (events: readonly GameEvent[]) => events.filter((e): e is Attack => e.type === "attackRolled");
const destroyed = (events: readonly GameEvent[]) => events.filter((e) => e.type === "figureDestroyed").length;

const CARD = { ui: [".unit-card-main", ".card-tab"] } as const;

/** The hexes of some columns, on these rows. */
const block = (columns: readonly number[], rows: readonly number[]): Cell[] => columns.flatMap((c) => rows.map((r): Cell => [c, r]));

/** The tips of a battle that ends an advanced lesson: its goal, then the player's own way. */
function battleSteps(title: string, goal: string, advice: string): Step[] {
  return [
    {
      title,
      text: `${goal} You may do anything now, and the computer plays the Blue Army. Give your units their tokens, then press **Lock in tokens**.`,
      point: { ui: [".token-panel"] },
      until: (_, s) => s.state.phase !== "placeTokens",
    },
    { title: "Your battle", text: advice, until: (_, s) => s.state.phase === "gameOver" },
    { title: "The battle is over", text: "**Battle summary** shows how it went, turn by turn. Play it again whenever you like: the dice will fall another way.", point: { ui: [".game-over"] } },
  ];
}

// ---------------------------------------------------------------------------
// Castles

const [CLIMBER, BREAKER, RUNNER] = [figure(RED, 0, 0), figure(RED, 0, 1), figure(RED, 0, 2)];
const [WALL_GUARD, GATE_GUARD] = [figure(BLUE, 0, 0), figure(BLUE, 0, 1)];
const GATE = scenery("castle-gate").gate!;
const wall = (column: number, rows: readonly number[]) => rows.map((r) => ({ kind: "castle-wall", at: [column, r] as Cell }));

const keep: Scene = {
  map: sketchMap({
    id: "tutorial-keep",
    name: "The old keep",
    rows: [
      "g1 g1 g1 g1 g1 g1 r1 r1 g1 g1", //
      "g1 g1 g1 g1 g1 g1 r1 r1 r1 g1",
      "g1 g1 g1 g1 g1 g1 r1 r1 r1 g1",
      "s1 g1 g1 g1 g1 g1 r1 r1 r1 r1",
      "p1 p1 p1 p1 p1 r1 r1 r1 r1 r1",
      "s1 g1 g1 g1 g1 r1 r1 r1 r1 r1",
      "g1 g1 g1 g1 g1 g1 r1 r1 r1 r1",
      "g1 g1 g1 g3 g3 g1 r1 r1 r1 g1",
      "g1 g1 g3 g5 g5 g1 r1 r1 r1 g1",
    ],
    scenery: [
      ...wall(5, [0, 1, 2, 3, 6, 7, 8]),
      { kind: "castle-gate", at: [5, 5], turn: 2 },
      { kind: "ladder", at: [4, 8] },
      { kind: "ladder", at: [6, 8], turn: 3 },
      { kind: "tree", at: [0, 0] },
      { kind: "boulder", at: [1, 7] },
    ],
    zones: [
      [
        [3, 8],
        [4, 4],
        [3, 6],
      ],
      [
        [7, 7],
        [8, 4],
        [8, 1],
      ],
    ],
  }),
  battered: GATE.life - 2,
  red: [
    {
      card: "duskfang-prowlers",
      at: [
        [3, 8],
        [4, 4],
        [3, 6],
      ],
      facing: 90,
    },
  ],
  blue: [
    {
      card: "teppo-gunners",
      at: [
        [7, 7],
        [8, 4],
        [8, 1],
      ],
      facing: 270,
    },
  ],
  steps: [
    {
      title: "A castle",
      text: `Castle walls stand ${scenery("castle-wall").height} levels high: nobody can see through them or climb them by hand. Your **Duskfang Prowlers** want the gunners inside. There are three ways in: over the wall by **ladder**, through the **gate**, or by **flying**.`,
      point: { hex: [5, 8] },
    },
    {
      title: "Up the ladder",
      text: "A ladder stands before the first Prowler. Climbing one takes half the Move of climbing a slope. **Click the glowing hex** on top of the wall.",
      point: { hex: [5, 8] },
      action: { type: "move", figure: CLIMBER, to: [5, 8] },
    },
    {
      title: "On the battlements",
      text: "The top of a wall is ground like any other: walk along it, or fight down from it with extra dice for high ground. A figure that runs out of Move can also stop halfway up a ladder, but it cannot attack while it holds on.",
      point: { figure: CLIMBER },
    },
    {
      title: "Down the other side",
      text: "Climbing down is quick, and nobody falls off a ladder. Another one stands on the inside. **Click the glowing hex** just past its foot.",
      // Past the foot, as the ladder's own rungs are drawn over the foot and would take the click.
      point: { hex: [7, 8] },
      action: { type: "move", figure: CLIMBER, to: [7, 8] },
    },
    {
      title: "Inside!",
      text: "The first gunner never saw it coming. **Right-click it.**",
      point: { figure: WALL_GUARD },
      action: { type: "attack", figure: CLIMBER, target: WALL_GUARD },
      want: (events) => destroyed(events) > 0,
    },
    // The game has chosen the next figure itself, now that the first is done.
    {
      title: "Closed to you",
      text: `The second Prowler stands before the gate. A closed gate lets figures **out** but never **in**. To enter, break it: a gate takes ${GATE.life} wounds, and any figure can attack it. This one is nearly down. **Right-click the red gate.**`,
      point: { hex: [5, 4], door: GATE.passage },
      action: { type: "attackGate", figure: BREAKER, gate: "s8" },
      want: (events) => events.some((e) => e.type === "gateBroken"),
    },
    {
      title: "Broken open",
      text: "The door is gone, and from now on anyone can walk through, both ways. **Click the glowing hex** to run the third Prowler in under the arch.",
      point: { hex: [7, 5] },
      action: { type: "move", figure: RUNNER, to: [7, 5] },
    },
    {
      title: "Finish it",
      text: "**Right-click the gunner** behind the gate.",
      point: { figure: GATE_GUARD },
      action: { type: "attack", figure: RUNNER, target: GATE_GUARD },
      want: (events) => destroyed(events) > 0,
    },
    {
      title: "The castle is yours",
      text: "Next comes a siege of your own, with a bigger army and a stronger garrison.",
    },
  ],
};

const siege: Scene = {
  free: true,
  map: sketchMap({
    id: "tutorial-siege",
    name: "The siege",
    rows: [
      "g1 g1 g1 g1 g1 g1 g1 r1 r1 r1 r1 r1", //
      "g1 g1 g1 g2 g1 g1 g1 r1 r1 r1 r1 r1",
      "g1 g1 g1 g1 g1 g1 r1 r1 r1 r1 r1 r1",
      "p1 p1 p1 p1 p1 p1 r1 r1 r1 r1 r1 r1",
      "g1 g1 g1 g1 g1 g1 g1 r1 r1 r1 r1 r1",
      "g1 g1 g1 g1 g1 g1 g1 r1 r1 r1 r1 r1",
      "g1 g1 g1 g2 g2 g1 g1 r1 r1 r1 r1 r1",
      "g1 g1 g1 g2 g1 g1 g1 r1 r1 r1 r1 r1",
    ],
    scenery: [
      ...wall(6, [0, 1, 4, 5, 6, 7]),
      { kind: "castle-gate", at: [6, 3], turn: 2 },
      { kind: "ladder", at: [5, 0] },
      { kind: "ladder", at: [5, 6] },
      { kind: "ladder", at: [7, 0], turn: 3 },
      { kind: "ladder", at: [7, 6], turn: 3 },
      { kind: "boulder", at: [3, 4] },
      { kind: "tree", at: [2, 0] },
    ],
    zones: [block([0, 1], [0, 1, 2, 3, 4, 5, 6, 7]), block([9, 10, 11], [0, 1, 2, 3, 4, 5, 6, 7])],
  }),
  battered: GATE.life / 2,
  red: [
    { card: "brannock", at: [[1, 3]], facing: 90 },
    { card: "duskfang-prowlers", at: block([1], [5, 6, 7]), facing: 90 },
    { card: "harrow-riflemen", at: block([1], [0, 1, 2]), facing: 90 },
  ],
  blue: [
    { card: "teppo-gunners", at: block([9], [1, 3, 6]), facing: 270 },
    { card: "barrow-legion", at: block([10], [0, 2, 4, 5]), facing: 270 },
  ],
  steps: battleSteps(
    "Take the castle",
    `Destroy the garrison. The gate has taken ${GATE.life / 2} wounds already, and ${GATE.life - GATE.life / 2} more will break it.`,
    "Climb a ladder, break the gate, or do both at once. Riflemen on the battlements can shoot down at the whole courtyard, but watch out: the garrison can use the walls too.",
  ),
};

// ---------------------------------------------------------------------------
// Flying

const [DIVER, SNIPER, ESCAPER] = [figure(RED, 0, 0), figure(RED, 0, 1), figure(RED, 0, 2)];
const [BELOW] = [figure(BLUE, 0, 0)];
const CRAG = 8;

const crag: Scene = {
  map: sketchMap({
    id: "tutorial-crag",
    name: "Lone crag",
    rows: [
      "g1 g1 g1 g1 g1 g1 g1 g1 g1 g1", //
      "g1 g1 l1 g1 g1 g1 g1 g1 g1 g1",
      "g1 g1 l1 l1 g1 g1 g1 g1 g1 g1",
      `g1 g1 l1 l1 r${CRAG} g1 g1 g1 g1 r1`,
      `g1 g1 l1 r${CRAG} r${CRAG} g1 g1 g1 g1 r1`,
      `g1 g1 l1 l1 r${CRAG} g1 g1 g1 g1 g1`,
      "g1 m1 m1 l1 g1 g1 g1 g1 g1 g1",
      "m1 m1 m1 g1 g1 g1 g1 g1 g1 g1",
      "m1 m1 m1 g1 g1 g1 g1 g1 f1 g1",
    ],
    scenery: [
      { kind: "tree", at: [8, 8] },
      { kind: "boulder", at: [7, 0] },
    ],
    zones: [
      [
        [1, 4],
        [1, 2],
        [5, 7],
      ],
      [
        [7, 3],
        [6, 7],
        [9, 5],
        [8, 1],
      ],
    ],
  }),
  red: [
    {
      card: "marsh-glimmers",
      at: [
        [1, 4],
        [1, 2],
        [5, 7],
      ],
      facing: 90,
    },
  ],
  blue: [
    {
      card: "barrow-legion",
      at: [
        [7, 3],
        [6, 7],
        [9, 5],
        [8, 1],
      ],
      facing: 270,
    },
  ],
  steps: [
    {
      title: "Flying",
      text: `The **Marsh Glimmers** can fly: their card says so. A flyer counts its Move straight to where it lands, so lava, cliffs, walls and enemies on the way do not matter. The Glimmers fly up to ${card("marsh-glimmers").move} hexes.`,
      point: CARD,
    },
    {
      title: "Up the crag",
      text: `This crag is ${CRAG} levels high with lava at its foot. For a flyer it is only 3 hexes away, and rising costs nothing. **Click the glowing hex.**`,
      point: { hex: [4, 4] },
      action: { type: "move", figure: DIVER, to: [4, 4] },
    },
    {
      title: "Down again",
      text: "Anyone else would be badly hurt by a drop like this one. Flyers never are. **Click the glowing hex** to dive.",
      point: { hex: [6, 4] },
      action: { type: "move", figure: DIVER, to: [6, 4] },
    },
    {
      title: "The second Glimmer",
      text: "Choose the second Glimmer: click it, or press [2].",
      point: { figure: SNIPER },
      until: (f) => f.selected === SNIPER,
    },
    {
      title: "A perch",
      text: "Flyers can take high places that others need a long climb for. **Click the glowing hex** to land on the crag.",
      point: { hex: [4, 3] },
      action: { type: "move", figure: SNIPER, to: [4, 3] },
    },
    {
      title: "Attack from above",
      text: "It sees far from up here, and rolls extra dice for high ground. **Right-click the skeleton.**",
      point: { figure: BELOW },
      action: { type: "attack", figure: SNIPER, target: BELOW },
      want: (events) => rollsOf(events).some((r) => r.wounds > 0),
    },
    {
      title: "Taking off",
      text: "A skeleton stands right beside the third Glimmer. Flying away from an enemy's side still draws a **passing strike**, as walking away does, but a flyer can go where nobody follows. **Click the glowing hex twice.**",
      point: { hex: [2, 7] },
      action: { type: "move", figure: ESCAPER, to: [2, 7] },
      want: (events) => rollsOf(events).every((r) => r.wounds === 0) && destroyed(events) === 0,
    },
    {
      title: "Where it lands",
      text: `The strike missed! Only the hex a flyer **lands** on counts: lava can still burn it, and most are hurt by ending their turn in ${TERRAIN.find((t) => t.id === "swamp")!.name.toLowerCase()}. Glimmers are at home there. A flyer cannot land on trees, boulders or other figures.`,
      point: { figure: ESCAPER },
    },
    {
      title: "Your turn to fly",
      text: "Next comes a battle with a whole army that flies.",
    },
  ],
};

const skies: Scene = {
  free: true,
  map: sketchMap({
    id: "tutorial-skies",
    name: "Broken crags",
    rows: [
      "g1 g1 g1 g1 r5 r5 g1 g1 g1 g1 g1 g1", //
      "g1 g1 g1 g1 r5 r8 w1 g1 g1 g1 g1 g1",
      "g1 g1 g1 g1 w1 w1 w1 g1 r4 g1 g1 g1",
      "s1 g1 g1 g1 g1 w1 w1 g1 r4 g1 g1 s1",
      "s1 g1 g1 r4 g1 w1 w1 g1 g1 g1 g1 s1",
      "g1 g1 g1 r4 g1 w1 w1 w1 g1 g1 g1 g1",
      "g1 g1 g1 g1 g1 g1 r8 r5 g1 g1 g1 g1",
      "g1 g1 g1 g1 g1 g1 r5 r5 g1 g1 g1 g1",
    ],
    scenery: [
      { kind: "tree", at: [2, 0] },
      { kind: "tree", at: [9, 7] },
    ],
    zones: [block([0, 1], [0, 1, 2, 3, 4, 5, 6, 7]), block([10, 11], [0, 1, 2, 3, 4, 5, 6, 7])],
  }),
  red: [
    { card: "solenne", at: [[1, 3]], facing: 90 },
    { card: "skyhook-raiders", at: block([1], [0, 1, 2]), facing: 90 },
    { card: "marsh-glimmers", at: block([1], [5, 6, 7]), facing: 90 },
  ],
  blue: [
    { card: "barrow-legion", at: block([10], [2, 3, 4, 5]), facing: 270 },
    { card: "bonebow-archers", at: block([11], [1, 3, 6]), facing: 270 },
  ],
  steps: battleSteps(
    "Rule the skies",
    "Destroy the Undead army. Every unit you lead can fly, and none of theirs can.",
    "Land on the crags and shoot down from them, out of the skeletons' reach. The archers can still hit you up there, so strike them first. **Solenne** is deadly to the Undead, and she can carry a friend beside her as she flies.",
  ),
};

// ---------------------------------------------------------------------------
// Big figures

const [LEAD, WING, RIDER] = [figure(RED, 0, 0), figure(RED, 0, 1), figure(RED, 0, 2)];
const CORNERED = figure(BLUE, 0, 2);

const plain: Scene = {
  map: sketchMap({
    id: "tutorial-plain",
    name: "Open plain",
    rows: [
      "g1 g1 g1 g1 g1 g1 g1 g1 g1 g1", //
      "g1 g1 g1 g1 g1 g1 g1 g1 g1 g1",
      "s1 g1 g1 g1 g1 g1 g1 g1 g1 g1",
      "s1 s1 g1 g1 g1 g1 g1 g1 g1 r1",
      "s1 s1 g1 g1 g1 g1 g1 g1 r1 r1",
      "s1 s1 g1 g1 g1 g1 g1 g1 g1 r1",
      "s1 g1 g1 g1 g1 g1 g1 g1 g1 g1",
      "g1 g1 g1 g1 g1 g1 g1 g1 g1 g1",
    ],
    scenery: [
      { kind: "tree", at: [5, 0] },
      { kind: "boulder", at: [9, 3] },
    ],
    zones: [block([1, 2], [2, 4, 6]), block([5, 6, 8, 9], [1, 6])],
  }),
  red: [{ card: "brass-hussars", at: block([2], [2, 4, 6]), turn: 3 }],
  blue: [
    {
      card: "ghoul-pack",
      at: [
        [5, 6],
        [6, 6],
        [9, 6],
        [8, 1],
      ],
      facing: 270,
    },
  ],
  steps: [
    {
      title: "Big figures",
      text: "The **Brass Hussars** ride tall horses, and each covers **2 hexes**. Some figures cover 3 or 4. Any hex of the base can lead the way, and the rest follows.",
      point: CARD,
    },
    {
      title: "Ride out",
      text: "Point at the glowing hex: a see-through copy shows where the whole figure will stand. Then **click** to go there.",
      point: { hex: [5, 2] },
      action: { type: "move", figure: LEAD, to: [5, 2] },
    },
    {
      title: "The second Hussar",
      text: "Choose the second Hussar: click it, or press [2].",
      point: { figure: WING },
      until: (f) => f.selected === WING,
    },
    {
      title: "Which way around",
      text: "Point at any hex in the green outline and press [R] a few times. The copy turns, so you can choose which way the Hussar will stand. **Click** when you like it. Pointing at the Hussar itself, [R] and a click turn it where it stands, for free.",
      point: { figure: WING },
      action: { type: "moveAnywhere", figure: WING },
    },
    {
      title: "Room to stand",
      text: "Every hex under a big figure must be free and nearly level. That keeps it off narrow ledges and out of crowded corners.",
      point: { figure: WING },
    },
    {
      title: "The third Hussar",
      text: "Choose the third Hussar: click it, or press [3].",
      point: { figure: RIDER },
      until: (f) => f.selected === RIDER,
    },
    {
      title: "Ride them down",
      text: "Two ghouls bar the way, but some big figures simply go **through** smaller enemies and may wound each one. The Hussars' card says so. **Click the glowing hex** beyond them.",
      point: { hex: [8, 6] },
      action: { type: "move", figure: RIDER, to: [8, 6] },
      want: (events) => destroyed(events) === 2,
    },
    {
      title: "And strike",
      text: "Both ghouls are down, and the Hussar can still attack. **Right-click the last one in its way.**",
      point: { figure: CORNERED },
      action: { type: "attack", figure: RIDER, target: CORNERED },
      want: (events) => destroyed(events) > 0,
    },
  ],
};

const ATLAS = figure(RED, 0);
const STOMP = "quake-stomp";

const giant: Scene = {
  map: sketchMap({
    id: "tutorial-giant",
    name: "Giant's walk",
    rows: [
      "g1 g1 g1 g1 g1 g1 g1 g1 g1", //
      "g1 g1 g1 g1 g1 g1 g1 g1 g1",
      "s1 g1 g1 g1 g1 g1 g1 g1 g1",
      "s1 s1 g1 g1 g1 g1 g1 g1 r1",
      "s1 s1 g1 g1 g1 g1 g1 r1 r1",
      "s1 g1 g1 g1 g1 g1 g1 g1 r1",
      "g1 g1 g1 g1 g1 g1 g1 g1 g1",
      "g1 g1 g1 g1 g1 g1 g1 g1 g1",
    ],
    scenery: [
      { kind: "large-wall", at: [7, 1], turn: 5 },
      { kind: "tree", at: [2, 0] },
    ],
    zones: [block([0, 1, 2], [2, 3, 4]), block([5, 6], [2, 3, 4, 5])],
  }),
  red: [{ card: "siege-walker-atlas", at: [[2, 3]], turn: 3 }],
  blue: [
    {
      card: "barrow-legion",
      at: [
        [5, 3],
        [5, 4],
        [5, 2],
        [6, 5],
      ],
      facing: 270,
    },
  ],
  steps: [
    {
      title: "A giant",
      text: `**Siege Walker Atlas** covers **4 hexes** and has **Height ${card("siege-walker-atlas").height}**. He sees over most walls, and steps up ledges that stop smaller figures. But he is hard to hide, more enemies fit around him, and a hit on any of his hexes counts.`,
      point: CARD,
    },
    {
      title: "Wade in",
      text: "Being surrounded is nothing to worry about. **Click the glowing hex** to walk right up to the skeletons.",
      point: { hex: [4, 3] },
      action: { type: "move", figure: ATLAS, to: [4, 3] },
    },
    {
      title: "Quake Stomp",
      text: "Some big figures can hurt everyone next to them at once, friends too. Press **Quake Stomp** on the turn sheet, then press the button that appears.",
      // The power's button, then the one that uses it.
      point: { ui: [".power-actions .primary", `[data-guide="${STOMP}"]`] },
      action: { type: "power", figure: ATLAS, ability: STOMP },
      want: (events) => events.filter((e) => e.type === "figureWounded").length >= 2,
    },
    {
      title: "Shaken",
      text: "Whoever the stomp wounds cannot move on its next turn either. Next comes a battle with big figures of your own.",
    },
  ],
};

const stampede: Scene = {
  free: true,
  map: sketchMap({
    id: "tutorial-stampede",
    name: "Stampede",
    rows: [
      "g1 g1 g1 g1 g1 g1 g1 f1 f1 g1 g1 g1", //
      "g1 g1 g1 g1 g1 g1 g1 f1 g1 g1 g1 g1",
      "g1 g1 g1 g1 g2 g2 g1 g1 g1 g1 g1 g1",
      "s1 g1 g1 g1 g2 g2 g1 g1 g1 g1 g1 s1",
      "s1 g1 g1 g1 g1 g1 g1 g2 g2 g1 g1 s1",
      "g1 g1 g1 g1 g1 g1 g1 g2 g2 g1 g1 g1",
      "g1 g1 g1 g1 f1 g1 g1 g1 g1 g1 g1 g1",
      "g1 g1 g1 f1 f1 g1 g1 g1 g1 g1 g1 g1",
    ],
    scenery: [
      { kind: "tree", at: [7, 0] },
      { kind: "tree", at: [4, 7] },
      { kind: "boulder", at: [6, 4] },
    ],
    zones: [block([0, 1, 2], [0, 1, 2, 3, 4, 5, 6, 7]), block([9, 10, 11], [0, 1, 2, 3, 4, 5, 6, 7])],
  }),
  red: [
    { card: "old-rootback", at: [[2, 3]], turn: 3 },
    { card: "brass-hussars", at: block([2], [0, 5, 7]), turn: 3 },
  ],
  blue: [
    { card: "barrow-legion", at: block([9], [1, 3, 5, 7]), facing: 270 },
    { card: "concord-grenadiers", at: block([11], [2, 4, 6]), facing: 270 },
  ],
  steps: battleSteps(
    "Stampede",
    "Destroy the Blue Army with your cavalry and the giant beast **Old Rootback**.",
    "Rootback and the Hussars can both ride small enemies down, so aim beyond the skeletons, not at them. The grenadiers' blasts catch figures that stand close together: spread out, and reach them quickly.",
  ),
};

// ---------------------------------------------------------------------------

export const ADVANCED: readonly Lesson[] = [
  {
    id: "castle",
    title: "Storm the castle",
    about: "Walls, ladders and gates, then a siege of your own",
    learned: ["Ladders take you over a wall; a figure on one cannot attack", "A closed gate lets figures out, never in, until it is broken", "The top of a wall is high ground"],
    scenes: [keep, siege],
  },
  {
    id: "flying",
    title: "Take to the air",
    about: "Flying over anything, then a battle from above",
    learned: ["Flyers count their Move straight to where they land", "They climb for free and are never hurt by a fall", "Leaving an enemy's side still draws a passing strike"],
    scenes: [crag, skies],
  },
  {
    id: "big",
    title: "Big figures",
    about: "Cavalry and giants, then a stampede",
    learned: ["Click any hex a big figure should cover, and press R to choose which way it will stand", "Some big figures ride through smaller enemies", "Tall figures see over walls, but are hard to hide"],
    scenes: [plain, giant, stampede],
  },
];
