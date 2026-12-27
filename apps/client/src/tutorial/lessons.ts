import { CARD_CATALOG, TERRAIN, TUNING } from "@aoh/content";
import { NEW_GAME_RULES, type GameEvent } from "@aoh/rules";
import type { Session } from "../session";
import { sketchMap } from "./maps";
import { BLUE, RED, figure, redFirst, type Scene } from "./scenes";

/** A lesson of the tutorial: one or more small battlefields, played step by step. */
export interface Lesson {
  readonly id: string;
  readonly title: string;
  /** One line for the lesson list. */
  readonly about: string;
  /** What the player has learned, for the panel at its end. */
  readonly learned: readonly string[];
  /** The player may do anything; the tips only advise (the last lesson). Otherwise only the step's own action is let through. */
  readonly free?: boolean;
  readonly scenes: readonly Scene[];
}

type Attack = Extract<GameEvent, { type: "attackRolled" }>;
const rollsOf = (events: readonly GameEvent[]) => events.filter((e): e is Attack => e.type === "attackRolled");
const destroys = (events: readonly GameEvent[]) => events.some((e) => e.type === "figureDestroyed");
const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** The last attack made, told in words. */
function lastRoll({ events }: Session): string {
  const roll = rollsOf(events).at(-1);
  if (!roll) return "";
  const dealt = roll.wounds > 0 ? `**${count(roll.wounds, "wound")}** got through` : "nothing got through";
  return `You rolled **${count(roll.hits, "skull")}**. The defender rolled **${count(roll.blocks, "shield")}**, so ${dealt}.`;
}

// The numbers the tips name, from the content data.
const card = (id: string) => CARD_CATALOG.get(id)!;
const terrain = (id: string) => TERRAIN.find((t) => t.id === id);

const END_TURN = { ui: ['[data-guide="end-turn"]'] } as const;
/** A token's button beside a unit, while the token is not on it. */
const tokenOn = (token: string, unit: string) => `[aria-label^="Token ${token} on ${unit}"][aria-pressed="false"]`;
const CARD = { ui: [".unit-card-main", ".card-tab"] } as const;

// ---------------------------------------------------------------------------
// 1. Look around and move

const ROWENA = figure(RED, 0);

const field: Scene = {
  map: sketchMap({
    id: "tutorial-field",
    name: "Training field",
    rows: [
      "f1 g1 g1 g1 g2 g2 g3 g3 g2", //
      "g1 g1 g1 g1 g1 g2 g2 g3 g2",
      "g1 g1 g1 g1 g1 g1 g2 g2 g1",
      "g1 g1 g1 g1 g1 g1 g1 g1 g1",
      "s1 g1 g1 g1 g1 g1 g1 g1 f1",
      "s1 s1 g1 g1 g1 g1 g1 f1 f1",
      "s1 s1 g1 g1 g1 g1 g1 g1 f1",
    ],
    scenery: [
      { kind: "tree", at: [0, 0] },
      { kind: "tree", at: [8, 5] },
      { kind: "boulder", at: [2, 1] },
    ],
    zones: [[[1, 5]], [[7, 0]]],
  }),
  red: [{ card: "dame-rowena", at: [[1, 5]], facing: 90 }],
  blue: [{ card: "vorhal", at: [[7, 0]], facing: 270 }],
  steps: [
    {
      title: "Welcome",
      text: "You lead the **Red Army**. This is your hero, **Dame Rowena**. Her card on the right shows what she can do: **Life** is the wounds she can take, and **Move** is how many hexes she can travel in a turn.",
      point: CARD,
    },
    {
      title: "Turn the camera",
      text: "Hold the **left** mouse button on the board and drag to look around.",
      until: (f) => f.camera.turned,
    },
    {
      title: "Move the camera",
      text: "Hold the **right** mouse button and drag to slide the view, or use the [W] [A] [S] [D] keys.",
      until: (f) => f.camera.moved,
    },
    {
      title: "Zoom",
      text: "Roll the **mouse wheel** to come closer or pull back. If you ever lose your figure, press [H] and it jumps.",
      until: (f) => f.camera.zoomed,
    },
    {
      title: "Move Rowena",
      text: "It is her turn. The **green outline** rings every hex she can reach. **Left-click the glowing hex** to send her there.",
      point: { hex: [4, 5] },
      action: { type: "move", figure: ROWENA, to: [4, 5] },
    },
    {
      title: "Keep going",
      text: `That took 3 of her ${card("dame-rowena").move} Move, so she can still go on. You can move in as many pieces as you like. **Click the glowing hex.**`,
      point: { hex: [5, 3] },
      action: { type: "move", figure: ROWENA, to: [5, 3] },
    },
    {
      title: "Changed your mind?",
      text: `**Undo** takes back your last move. You have ${NEW_GAME_RULES.undos} undos a game. Press the button, or the [U] key.`,
      point: { ui: ['[data-guide="undo"]'] },
      action: { type: "undoMove" },
    },
    {
      title: "Your choice",
      text: "Now move her **anywhere** inside the green outline. You can click a hex, or drag her there.",
      point: { figure: ROWENA },
      action: { type: "moveAnywhere", figure: ROWENA },
    },
    {
      title: "Which way she looks",
      text: "Figures only see and attack what is **in front** of them. Press [R] to turn her. Turning is free until she attacks.",
      point: { figure: ROWENA },
      action: { type: "face", figure: ROWENA },
    },
    {
      title: "Display",
      text: "This button holds everything about how the game looks and sounds: graphics, camera, dice, music and more. Have a look whenever you like.",
      point: { ui: [".display-toggle"] },
    },
    {
      title: "All the controls",
      text: "The **Keys** tab lists every key and mouse button, and the **?** in the bottom right corner opens How to play. Both are there in every game.",
      point: { ui: ["#drawer-tab-keys"] },
    },
    {
      title: "End your turn",
      text: "When a unit is finished, press **End turn**, or the [Space] key.",
      point: END_TURN,
      action: { type: "endTurn" },
    },
  ],
};

// ---------------------------------------------------------------------------
// 2. Attack

const VASHKA = figure(RED, 0);
const HIDDEN = figure(BLUE, 0, 0);

const range: Scene = {
  map: sketchMap({
    id: "tutorial-range",
    name: "Broken wall",
    rows: [
      "g1 g1 g1 g1 f1 g1 g1 g1 g1 g1", //
      "g1 g1 g1 g1 g1 g1 g1 g1 g1 g1",
      "s1 g1 g1 g1 g1 g1 g1 g1 g1 r1",
      "s1 s1 g1 g1 g1 g1 g1 g1 r1 r1",
      "s1 s1 g1 g1 g1 g1 g1 g1 g1 r1",
      "s1 g1 g1 g1 g1 g1 g1 g1 g1 g1",
      "g1 g1 g1 g1 g1 g1 g1 g1 g1 g1",
      "g1 g1 g1 g1 g1 g1 g1 g1 f1 g1",
    ],
    scenery: [
      { kind: "large-wall", at: [4, 4], turn: 1 },
      { kind: "tree", at: [4, 0] },
    ],
    zones: [
      [[1, 4]],
      [
        [6, 4],
        [8, 2],
        [9, 5],
        [9, 1],
      ],
    ],
  }),
  red: [{ card: "vashka", at: [[1, 4]], facing: 90 }],
  blue: [
    {
      card: "barrow-legion",
      at: [
        [6, 4],
        [8, 2],
        [9, 5],
        [9, 1],
      ],
      facing: 270,
    },
  ],
  steps: [
    {
      title: "An attacker from afar",
      text: `**Vashka** fights from a distance. Her card says **Range ${card("vashka").range}**, so she can hit enemies up to ${card("vashka").range} hexes away. **Attack** is the dice she rolls, and **Defense** the dice she rolls to protect herself.`,
      point: CARD,
    },
    {
      title: "Know your enemy",
      text: "**Left-click this skeleton** to see its reach.",
      point: { figure: HIDDEN },
      until: (f) => f.reach === HIDDEN,
    },
    {
      title: "Its reach",
      text: "The **thick** red line rings the hexes it could move to next turn, and the **thin** one what it could then attack. This works for every enemy.",
      point: { ui: [".reach-key"] },
    },
    {
      title: "Line of sight",
      text: "You can only attack what you can see, and the wall hides this skeleton. Enemies you can attack have a **red ring**. **Move to the glowing hex** to see past the wall.",
      point: { hex: [3, 6] },
      action: { type: "move", figure: VASHKA, to: [3, 6] },
    },
    {
      title: "Through her eyes",
      text: "The skeleton has a red ring now. Press **Eye view**, or the [E] key, to see the battlefield as Vashka does. You can drag to look around.",
      point: { ui: ['[data-guide="eye-view"]'] },
      until: (f) => f.eyeView,
    },
    {
      title: "And back",
      text: "Press [E] again, or **Exit eye view**, to come back.",
      point: { ui: ['[data-guide="eye-view"]'] },
      until: (f) => !f.eyeView,
    },
    {
      title: "Attack!",
      text: "Attacks use the **right** mouse button. **Right-click the skeleton.**",
      point: { figure: HIDDEN },
      action: { type: "attack", figure: VASHKA, target: HIDDEN },
      want: (events) => rollsOf(events).some((r) => r.hits === 2 && r.blocks === 1 && r.wounds === 1),
    },
    {
      title: "Reading the dice",
      text: (s) => `${lastRoll(s)} Each shield stops one skull, and every skull left over is a wound. This skeleton has ${card("barrow-legion").life} Life, so it is still standing.`,
      point: { ui: [".dice-overlay"] },
    },
    {
      title: "Done for now",
      text: "A figure can move and then attack, but it cannot move after attacking. Press **End turn**.",
      point: END_TURN,
      action: { type: "endTurn" },
    },
  ],
};

const GUNNER = figure(BLUE, 0, 0);

const behind: Scene = {
  map: sketchMap({
    id: "tutorial-behind",
    name: "Gunners' post",
    rows: [
      "g1 g1 g1 g1 g1 g1 g1 g1", //
      "g1 g1 g1 g1 g1 g1 g1 g1",
      "g1 g1 g1 g1 g1 s1 s1 g1",
      "g1 g1 g1 g1 s1 s1 s1 s1",
      "g1 g1 g1 g1 s1 s1 s1 g1",
      "g1 g1 g1 g1 g1 s1 s1 g1",
      "g1 g1 g1 g1 g1 g1 g1 g1",
    ],
    scenery: [
      { kind: "boulder", at: [0, 0] },
      { kind: "boulder", at: [7, 6] },
    ],
    zones: [
      [[1, 3]],
      [
        [4, 3],
        [6, 1],
        [6, 5],
      ],
    ],
  }),
  red: [{ card: "dame-rowena", at: [[1, 3]], facing: 90 }],
  blue: [
    {
      card: "teppo-gunners",
      at: [
        [4, 3],
        [6, 1],
        [6, 5],
      ],
      facing: 90,
    },
  ],
  steps: [
    {
      title: "Up close",
      text: "Rowena has **Range 1**: she must stand next to her enemy. These gunners are looking the other way, so she can come at them **from behind**. **Move to the glowing hex.**",
      point: { hex: [3, 3] },
      action: { type: "move", figure: ROWENA, to: [3, 3] },
    },
    {
      title: "Strike from behind",
      text: `Units with Range 1 roll **${TUNING.behindBonus} extra attack dice** from behind. Keep it in mind for your own figures' backs too! **Right-click the gunner.**`,
      point: { figure: GUNNER },
      action: { type: "attack", figure: ROWENA, target: GUNNER },
      want: destroys,
    },
    {
      title: "Destroyed",
      text: (s) => `${lastRoll(s)} The gunner had only ${card("teppo-gunners").life} Life, so it is out of the battle.`,
    },
  ],
};

// ---------------------------------------------------------------------------
// 3. Close combat and squads

const [ONE, TWO, THREE] = [figure(RED, 0, 0), figure(RED, 0, 1), figure(RED, 0, 2)];
const [NEAR, CROWD] = [figure(BLUE, 0, 0), figure(BLUE, 0, 1)];
const GRENADE = "mortar-barrage";

const melee: Scene = {
  map: sketchMap({
    id: "tutorial-melee",
    name: "Skirmish line",
    rows: [
      "g1 g1 g1 g1 g1 g1 f1 g1 g1", //
      "g1 g1 g1 g1 g1 g1 g1 g1 g1",
      "s1 g1 g1 g1 g1 g1 g1 g1 r1",
      "s1 s1 g1 g1 g1 g1 g1 g1 r1",
      "s1 s1 g1 g1 g1 g1 g1 g1 r1",
      "s1 s1 g1 g1 g1 g1 g1 g1 g1",
      "s1 g1 g1 g1 g1 g1 g1 g1 g1",
      "g1 g1 f1 g1 g1 g1 g1 g1 g1",
    ],
    scenery: [
      { kind: "tree", at: [6, 0] },
      { kind: "tree", at: [8, 6] },
    ],
    zones: [
      [
        [3, 3],
        [2, 5],
        [3, 6],
      ],
      [
        [4, 3],
        [5, 5],
        [6, 5],
        [7, 1],
      ],
    ],
  }),
  red: [
    {
      card: "concord-grenadiers",
      at: [
        [3, 3],
        [2, 5],
        [3, 6],
      ],
      facing: 90,
    },
  ],
  blue: [
    {
      card: "barrow-legion",
      at: [
        [4, 3],
        [5, 5],
        [6, 5],
        [7, 1],
      ],
      facing: 270,
    },
  ],
  steps: [
    {
      title: "A squad",
      text: "The **Concord Grenadiers** are a squad: three figures that share one card and act in the same turn. Each may move once and attack once, in any order you like.",
      point: { ui: [".figure-list"] },
    },
    {
      title: "Engaged",
      text: "This grenadier has an enemy right beside it, so the two are **engaged**. While engaged, its normal attack can only hit the enemies beside it.",
      point: { figure: ONE },
    },
    {
      title: "Getting away",
      text: "Walking away from an enemy lets it swing at you: a **passing strike**. Risky hexes have an **orange** outline. Take the risk: **click the glowing hex.**",
      point: { hex: [1, 3] },
      action: { type: "move", figure: ONE, to: [1, 3] },
      want: (events) => rollsOf(events).every((r) => r.hits === 0),
    },
    {
      title: "It missed!",
      text: "A skull would have been a wound, with no shields to stop it. You may take **one** step a turn that stays beside the same enemy for free; after that, every step draws a strike.",
    },
    {
      title: "Next figure",
      text: "Choose the second grenadier: click it, or press [2].",
      point: { figure: TWO },
      until: (f) => f.selected === TWO,
    },
    {
      title: "A special ability",
      text: "Every unit has at least one ability, explained on its card. Many work by themselves. Those you choose to use have a button here: press **Lobbed Grenade**.",
      point: { ui: ['[data-guide="ability"]'] },
      until: (f) => f.mode === GRENADE,
    },
    {
      title: "Throw it",
      text: "A grenade also hits every figure next to its target, friends too. **Right-click this skeleton** to catch the one beside it as well.",
      point: { figure: CROWD },
      action: { type: "attack", figure: TWO, target: CROWD, ability: GRENADE },
      want: (events) => rollsOf(events).length === 2 && rollsOf(events).every((r) => r.wounds >= 1),
    },
    {
      title: "Third grenadier",
      text: "Choose the third grenadier: click it, or press [3].",
      point: { figure: THREE },
      until: (f) => f.selected === THREE,
    },
    {
      title: "One more",
      text: "Now **right-click** any skeleton with a red ring.",
      action: { type: "attack", figure: THREE },
      want: (events) => rollsOf(events).some((r) => r.wounds >= 1),
    },
    {
      title: "End your turn",
      text: "Every grenadier has acted. Press **End turn**, and see what the enemy does.",
      point: END_TURN,
      action: { type: "endTurn" },
    },
    {
      title: "The enemy's turn",
      text: "The computer shows each action before it makes it. You can move the camera while you watch.",
      enemy: [
        { type: "move", figure: NEAR, to: [2, 3] },
        { type: "attack", figure: NEAR, target: ONE },
      ],
      want: (events) => rollsOf(events).every((r) => r.wounds === 0 && r.hits > 0),
    },
    {
      title: "Well blocked",
      text: "Your figures roll their Defense by themselves when they are attacked, and this time the shields held.",
      point: { figure: ONE },
    },
  ],
};

// ---------------------------------------------------------------------------
// 4. The ground

const LOW = figure(BLUE, 0, 0);

const hill: Scene = {
  map: sketchMap({
    id: "tutorial-hill",
    name: "The knoll",
    rows: [
      "g1 g1 g2 g3 g2 g1 g1 g1 g1", //
      "g1 g2 g3 r4 g3 g1 g1 g1 g1",
      "g1 g1 g3 r4 r3 g1 g1 g1 g1",
      "g1 g1 g2 g2 g2 g1 g1 g1 g1",
      "g1 g1 g1 g1 g1 g1 g1 g1 g1",
      "s1 g1 g1 g1 g1 g1 g1 g1 f1",
      "s1 s1 g1 g1 g1 g1 g1 g1 g1",
    ],
    scenery: [{ kind: "tree", at: [8, 5] }],
    zones: [
      [[1, 3]],
      [
        [7, 3],
        [8, 1],
        [8, 4],
        [8, 2],
      ],
    ],
  }),
  red: [{ card: "vashka", at: [[1, 3]], facing: 90 }],
  blue: [
    {
      card: "barrow-legion",
      at: [
        [7, 3],
        [8, 1],
        [8, 4],
        [8, 2],
      ],
      facing: 270,
    },
  ],
  steps: [
    {
      title: "High ground",
      text: "Climbing costs **1 extra Move for each level up**, and coming down is free. Hover over a hex to see the way there and what it costs, then **click the glowing hex.**",
      point: { hex: [3, 2] },
      action: { type: "move", figure: VASHKA, to: [3, 2] },
    },
    {
      title: "Worth the climb",
      text: "Attacking from **higher ground** rolls an extra attack die. Defending from higher ground rolls an extra defense die. **Right-click the skeleton below.**",
      point: { figure: LOW },
      action: { type: "attack", figure: VASHKA, target: LOW },
      want: (events) => rollsOf(events).some((r) => r.wounds >= 1),
    },
    {
      title: "Mind the drop",
      text: (s) =>
        `${lastRoll(s)} One warning about heights: dropping as far as a figure is tall can wound it. Such a hex gets the orange outline too.`,
    },
  ],
};

const ground: Scene = {
  map: sketchMap({
    id: "tutorial-ground",
    name: "Rough country",
    rows: [
      "g1 g1 g1 g1 g1 g1 g1 g1 g1 g1", //
      "p1 p1 p1 p1 p1 p1 p1 p1 p1 p1",
      "g1 g1 g1 g1 g1 g1 g1 g1 g1 g1",
      "g1 g1 g1 w1 w1 g1 l1 l1 g1 g1",
      "g1 g1 g1 w1 w1 w1 g1 l1 g1 g1",
      "g1 g1 g1 w1 w1 g1 g1 g1 g1 g1",
      "g1 g1 g1 i1 i1 i1 g1 m1 m1 g1",
      "s1 s1 i1 i1 i1 g1 g1 m1 m1 g1",
      "s1 s1 s1 i1 i1 i1 g1 g1 g1 g1",
    ],
    scenery: [{ kind: "low-wall", at: [5, 2] }],
    zones: [
      [
        [0, 1],
        [1, 4],
        [1, 7],
      ],
      [[9, 5]],
    ],
  }),
  red: [
    {
      card: "harrow-riflemen",
      at: [
        [0, 1],
        [1, 4],
        [1, 7],
      ],
      facing: 90,
    },
  ],
  blue: [{ card: "gulpmaw", at: [[9, 5]], facing: 270 }],
  steps: [
    {
      title: "Road",
      text: `These riflemen have Move ${card("harrow-riflemen").move}, but a figure that stays **on the road** for its whole turn gets ${terrain("road")?.stayOnBonusMove} more. **Click the glowing hex** at its far end.`,
      point: { hex: [8, 1] },
      action: { type: "move", figure: ONE, to: [8, 1] },
    },
    {
      title: "Second rifleman",
      text: "Choose the second rifleman: click it, or press [2].",
      point: { figure: TWO },
      until: (f) => f.selected === TWO,
    },
    {
      title: "Water",
      text: `Water costs **${terrain("water")?.moveCost} Move** a hex, and stepping into it from dry land **ends the move**. Wade in: **click the glowing hex.**`,
      point: { hex: [3, 4] },
      action: { type: "move", figure: TWO, to: [3, 4] },
    },
    {
      title: "Third rifleman",
      text: "It has stopped there until its next turn. Now choose the third rifleman: click it, or press [3].",
      point: { figure: THREE },
      until: (f) => f.selected === THREE,
    },
    {
      title: "Ice",
      text: "Every step onto ice may make a figure **slip**. Try to cross: **click the glowing hex.**",
      point: { hex: [5, 7] },
      action: { type: "move", figure: THREE, to: [5, 7] },
      want: (events) => events.some((e) => e.type === "terrainRoll" && e.outcome === "slipped"),
    },
    {
      title: "Slipped!",
      text: "It stops where it fell and can do nothing more this turn. Ice is a gamble, so go around when you can.",
      point: { figure: THREE },
    },
    {
      title: "Lava",
      text: "Lava is far worse: stepping in often **destroys** a figure outright. To read about any hex, click it with the **middle** mouse button (press the wheel). Try it on the lava.",
      point: { hex: [7, 4] },
      until: (f) => f.hexTip,
    },
    {
      title: "The small print",
      text: "The box beside the hex says what it is and what it does. It closes with your next click.",
    },
    {
      title: "Swamp",
      text: "Swamp slows a figure as water does, and one that **ends its turn** there may take a wound.",
      point: { hex: [7, 6] },
    },
    {
      title: "Cover",
      text: "A figure beside a **low wall** rolls an extra defense die against shots that come over it. Taller walls, trees and hills hide a figure altogether.",
      point: { hex: [6, 2] },
    },
  ],
};

// ---------------------------------------------------------------------------
// 5. A full round

const [SCOUT, GHOUL] = [figure(BLUE, 0, 0), figure(BLUE, 0, 1)];
const FROST = figure(RED, 1);

const round: Scene = {
  map: sketchMap({
    id: "tutorial-round",
    name: "Crossroads",
    rows: [
      "g1 g1 g1 f1 g1 g1 g1 g1 g2 g2", //
      "g1 g1 g1 g1 g1 g1 g1 g1 g1 g2",
      "s1 g1 g1 g1 g1 g1 g1 g1 g1 g1",
      "s1 s1 g1 g1 g1 g1 g1 g1 g1 g1",
      "s1 s1 g1 g1 g1 g1 g1 g1 r1 r1",
      "s1 s1 g1 g1 g1 g1 g1 g1 r1 r1",
      "s1 g1 g1 g1 g1 g1 g1 g1 g1 r1",
      "g1 g1 g1 g1 g1 f1 g1 g1 g1 g1",
      "g2 g1 g1 g1 g1 g1 g1 g1 g1 g1",
    ],
    scenery: [
      { kind: "tree", at: [3, 0] },
      { kind: "tree", at: [5, 7] },
    ],
    zones: [
      [
        [1, 3],
        [1, 5],
        [0, 7],
        [1, 8],
        [0, 8],
      ],
      [
        [8, 5],
        [9, 6],
        [9, 5],
        [9, 7],
        [8, 1],
        [9, 1],
        [9, 2],
        [9, 3],
      ],
    ],
  }),
  red: [
    { card: "dame-rowena", at: [[1, 3]], facing: 90 },
    { card: "vashka", at: [[1, 5]], facing: 90 },
    {
      card: "concord-grenadiers",
      at: [
        [0, 7],
        [1, 8],
        [0, 8],
      ],
      facing: 90,
    },
  ],
  blue: [
    {
      card: "ghoul-pack",
      at: [
        [8, 5],
        [9, 6],
        [9, 5],
        [9, 7],
      ],
      facing: 270,
    },
    {
      card: "barrow-legion",
      at: [
        [8, 1],
        [9, 1],
        [9, 2],
        [9, 3],
      ],
      facing: 270,
    },
  ],
  tokens: { blue: { 1: `${BLUE}:0`, X: `${BLUE}:1` } },
  glyph: { kind: "attack", at: [4, 3] },
  steps: [
    {
      title: "Who acts this round?",
      text: "Each round starts in secret. A numbered token on a unit says when it acts: 1 on your first turn, 2 on your second. The **X** is a bluff that does nothing but fool the enemy.",
      point: { ui: [".token-panel"] },
    },
    {
      title: "Place your tokens",
      text: "Click **1** beside Dame Rowena, **2** beside Vashka and **X** beside the Concord Grenadiers. Then press **Lock in tokens**.",
      // The next one to press: each token until it is on, then the button.
      point: { ui: [tokenOn("1", "Dame Rowena"), tokenOn("2", "Vashka"), tokenOn("X", "Concord Grenadiers"), ".token-panel > .primary"] },
      action: { type: "placeTokens", tokens: { 1: `${RED}:0`, 2: `${RED}:1`, X: `${RED}:2` } },
      want: redFirst,
    },
    {
      title: "Initiative",
      text: "Everyone rolls a 20-sided die, and the highest goes first. This bar shows the order of play, each player's score and the tokens revealed so far.",
      point: { ui: [".round-bar"] },
    },
    {
      title: "A glyph",
      text: "Token 1 is up, so Rowena acts. That tile on the ground is a **glyph**, a magic surprise lying face down. **Move onto it.**",
      point: { hex: [4, 3] },
      action: { type: "move", figure: ROWENA, to: [4, 3] },
    },
    {
      title: "Pick it up",
      text: "A figure picks up a glyph by **ending its turn** on it. Press **End turn**.",
      point: END_TURN,
      action: { type: "endTurn" },
    },
    {
      title: "Blue's turn",
      text: "Now the Blue Army plays the unit with its token 1. Players take turns like this until every token is used.",
      enemy: [
        { type: "move", figure: SCOUT, to: [5, 3] },
        { type: "attack", figure: SCOUT, target: ROWENA },
        { type: "move", figure: GHOUL, to: [6, 5] },
        { type: "endTurn" },
      ],
      want: (events) => rollsOf(events).every((r) => r.wounds === 0),
    },
    {
      title: "Use the glyph",
      text: "Token 2 is up: Vashka's turn. You picked up the **Glyph of Fury**, which adds an attack die. Open the **Glyphs** tab, press **Use**, then choose **Vashka**.",
      point: { ui: [".glyph-targets", "#drawer-panel-glyphs:not([hidden]) .glyph-use", "#drawer-tab-glyphs"] },
      action: { type: "useGlyph", unit: `${RED}:1` },
    },
    {
      title: "Put it to use",
      text: `Vashka now rolls ${card("vashka").attack + 1} attack dice, for as long as she lives. **Right-click this ghoul.**`,
      point: { figure: GHOUL },
      action: { type: "attack", figure: FROST, target: GHOUL },
      want: destroys,
    },
    {
      title: "Scoring",
      text: "Destroying enemies wins their points, and losing your own figures costs you some. When the battle ends, usually with one army left, the **best score wins**.",
      point: { ui: [".round-bar"] },
    },
    {
      title: "End the round",
      text: "That was your last token. Press **End turn**, and a new round begins with new tokens.",
      point: END_TURN,
      action: { type: "endTurn" },
    },
  ],
};

// ---------------------------------------------------------------------------
// 6. The first battle

const BATTLE_POINTS = 300;

const battle: Scene = {
  map: sketchMap({
    id: "tutorial-battle",
    name: "Two hills",
    rows: [
      "g1 g1 g1 g1 g2 g2 g1 g1 f1 g1 g1 g1", //
      "g1 g1 g1 g2 g3 g2 g1 f1 f1 g1 g1 g1",
      "g1 g1 g1 g2 g2 g1 g1 g1 g1 g1 g1 g1",
      "s1 g1 g1 g1 g1 w1 w1 g1 g1 g1 g1 s1",
      "s1 g1 g1 g1 g1 w1 w1 g1 g1 g1 g1 s1",
      "g1 g1 g1 g1 g1 g1 g2 g2 g1 g1 g1 g1",
      "g1 g1 g1 f1 f1 g1 g2 g3 g2 g1 g1 g1",
      "g1 g1 f1 g1 g1 g1 g2 g2 g1 g1 g1 g1",
    ],
    scenery: [
      { kind: "tree", at: [8, 1] },
      { kind: "tree", at: [3, 6] },
      { kind: "boulder", at: [4, 4] },
      { kind: "boulder", at: [7, 3] },
    ],
    zones: [
      [
        [0, 1],
        [0, 2],
        [0, 3],
        [0, 4],
        [0, 5],
        [0, 6],
        [1, 2],
        [1, 3],
        [1, 4],
        [1, 5],
      ],
      [
        [11, 1],
        [11, 2],
        [11, 3],
        [11, 4],
        [11, 5],
        [11, 6],
        [10, 2],
        [10, 3],
        [10, 4],
        [10, 5],
      ],
    ],
    growZones: true,
  }),
  budget: BATTLE_POINTS,
  steps: [
    {
      title: "The battlefield",
      text: "Now a whole battle against the computer, and this time you may do anything. The coloured hexes are the two start zones. When you have looked around, press **Go to the draft**.",
      point: { ui: [".draft-actions button"] },
      until: (f, s) => f.draftCards || s.state.phase !== "draft",
    },
    {
      title: "Draft your army",
      text: `Take turns picking units until your ${BATTLE_POINTS} points run out, or press **Done drafting**. A few that fight up close and one or two that shoot make a good first army.`,
      until: (_, s) => s.state.phase !== "draft",
    },
    {
      title: "Deploy",
      text: "Click the highlighted hexes to place each figure, then press **Confirm**. **Auto place** or **Place the rest of my army** does it for you.",
      point: { ui: ['section[aria-label="Deployment"]'] },
      until: (_, s) => s.state.phase !== "deploy",
    },
    {
      title: "Place your tokens",
      text: "Give token 1 to the unit you want to act first, then press **Lock in tokens**.",
      point: { ui: [".token-panel"] },
      until: (_, s) => s.state.phase !== "placeTokens",
    },
    {
      title: "Fight!",
      text: "Move, attack, end your turn. Use the hills, keep your figures together, and don't leave their backs to the enemy. The line on the turn sheet always says what you can do next.",
      until: (_, s) => s.state.phase === "gameOver",
    },
    {
      title: "The battle is over",
      text: "You have played a whole game of Age of Heroes. **Battle summary** shows how it went, turn by turn.",
      point: { ui: [".game-over"] },
    },
  ],
};

// ---------------------------------------------------------------------------

export const LESSONS: readonly Lesson[] = [
  {
    id: "move",
    title: "Look around and move",
    about: "The camera, moving, turning, undo and ending your turn",
    learned: ["Left-drag turns the camera, right-drag moves it, the wheel zooms", "Left-click to move inside the green outline", "R turns a figure, U takes back a move, Space ends the turn"],
    scenes: [field],
  },
  {
    id: "attack",
    title: "Attack",
    about: "Range, line of sight, the dice and striking from behind",
    learned: ["Right-click an enemy with a red ring to attack it", "Skulls hit, shields block", "Units with Range 1 hit harder from behind"],
    scenes: [range, behind],
  },
  {
    id: "melee",
    title: "Close combat and squads",
    about: "Engagement, passing strikes and special abilities",
    learned: ["A squad's figures each move and attack, in any order", "Leaving an enemy's side draws a passing strike", "Abilities you choose to use have a button on the turn sheet"],
    scenes: [melee],
  },
  {
    id: "ground",
    title: "The ground",
    about: "High ground, roads, water, ice, lava and cover",
    learned: ["Higher ground gives an extra die", "Roads speed you up; water, swamp and ice hold you back", "Middle-click any hex to read about it"],
    scenes: [hill, ground],
  },
  {
    id: "round",
    title: "A full round",
    about: "Tokens, initiative, glyphs and scoring",
    learned: ["Numbered tokens decide which units act, and X is a bluff", "End a turn on a glyph to pick it up, then use it on your turn", "The best score wins"],
    scenes: [round],
  },
  {
    id: "battle",
    title: "Your first battle",
    about: "Draft a small army and fight the computer, on Easy",
    learned: ["You have drafted, deployed and fought a whole battle", "Castles, flying and big figures come next: How to play explains them"],
    free: true,
    scenes: [battle],
  },
];
