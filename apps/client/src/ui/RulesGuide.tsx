import { CARD_CATALOG, CARDS, CPU_ARMIES, CPU_DIFFICULTIES, CPU_STYLES, GLYPHS, GLYPH_SCOPES, SCENERY_TABLE, TERRAIN, TUNING, glyphEffect } from "@aoh/content";
import { ONLINE_TURN_TIMER } from "@aoh/protocol";
import { NEW_GAME_RULES, TURN_TIMER_CHOICES } from "@aoh/rules";
import { useEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useOnline } from "../online";
import { currentSession, useSession } from "../session";
import { ADVANCED } from "../tutorial/advanced";
import { LESSONS } from "../tutorial/lessons";
import type { Lesson } from "../tutorial/scenes";
import { allLessonsDone, nextAdvanced, nextLesson, startLesson, useFinishedLessons } from "../tutorial/tutorial";
import { HexCard } from "./HexCard";
import { Die, hotKeys } from "./panels";
import "./rules-guide.css";

/**
 * How to play: a short guide to the rules, opened from the main menu's How to play choice and
 * from the round "?" button in the corner of the menu, the lobby, the draft and the play screen.
 * It explains docs/RULES.md in plain words; the tuned numbers come from the content data. Its first
 * section opens the interactive tutorial (`src/tutorial`).
 */

const SECTIONS = [
  { id: "tutorial", title: "Play the tutorial" },
  { id: "start", title: "Quick start" },
  { id: "cards", title: "Unit cards" },
  { id: "setup", title: "Setting up" },
  { id: "round", title: "Each round" },
  { id: "turn", title: "Your turn" },
  { id: "moving", title: "Moving" },
  { id: "combat", title: "Combat" },
  { id: "battlefield", title: "The battlefield" },
  { id: "winning", title: "Winning" },
  { id: "controls", title: "Controls" },
] as const;

export type GuideSection = (typeof SECTIONS)[number]["id"];

// ---------------------------------------------------------------------------
// Open or closed, and the section last read (kept while the page is open).

// It opens on the tutorial until the player has finished every lesson of it.

let guide: { open: boolean; section: GuideSection | null } = { open: false, section: null };
const listeners = new Set<() => void>();
let opener: HTMLElement | null = null;

function setGuide(next: typeof guide): void {
  guide = next;
  for (const l of listeners) l();
}

/** The section to open on: where the guide was last left, but not on the tutorial in the middle of a game. */
function firstSection(): GuideSection {
  const session = currentSession();
  const playing = session !== null && !session.practice;
  if (guide.section && !(playing && guide.section === "tutorial")) return guide.section;
  return playing || allLessonsDone() ? "start" : "tutorial";
}

/** Opens the guide, at a section or where it was last left. */
export function openRulesGuide(section?: GuideSection): void {
  opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  setGuide({ open: true, section: section ?? firstSection() });
}

export function closeRulesGuide(): void {
  setGuide({ ...guide, open: false });
  opener?.focus();
  opener = null;
}

function useGuide() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => guide,
  );
}

/**
 * The round "?" button. `floating` pins it to the window's bottom right corner (the menu, the lobby
 * and the draft); without it, it sits in a row of round buttons (the play screen's corner).
 */
export function HelpButton({ floating = false }: { floating?: boolean }) {
  return (
    <button
      type="button"
      className={floating ? "help-fab" : "round-button help-round"}
      aria-label="How to play"
      title="How to play"
      onClick={() => openRulesGuide()}
    >
      <span aria-hidden="true">?</span>
    </button>
  );
}

// ---------------------------------------------------------------------------
// The numbers, from the content data.

const terrain = (id: string) => TERRAIN.find((t) => t.id === id);
const WET_COST = terrain("water")?.moveCost ?? 2;
const SWAMP_ROLL = terrain("swamp")?.endTurnRoll?.woundOnOrBelow ?? 5;
const LAVA_ROLL = terrain("lava")?.entryDestroyOnOrBelow ?? 12;
const ICE = terrain("ice")?.slip;
const ICE_ROLL = ICE?.stopOnOrBelow ?? ICE?.onOrBelow ?? 10;
const ROAD_BONUS = terrain("road")?.stayOnBonusMove ?? 3;
const GATE = SCENERY_TABLE.get("castle-gate");
const CASTLE_HEIGHT = SCENERY_TABLE.get("castle-wall")?.height ?? 10;
const LOW_WALL = SCENERY_TABLE.get("low-wall");
const SIGHT_SHARE = Math.round((TUNING.sightShare ?? 0.2) * 100);
/** Battle scoring: what a point of fallen figures costs its owner, and the point goals offered. */
const LOSS = TUNING.battleScore?.loss ?? 0.8;
const GOALS = TUNING.battleScore?.goals ?? [];
const percents = (list: readonly number[]) => list.map((n) => `${n}%`).join(", ").replace(/, ([^,]*)$/, " or $1");
const dice = (n: number) => `${n} ${n === 1 ? "die" : "dice"}`;
const UNDOS = NEW_GAME_RULES.undos;
/** Names in a sentence: "balanced, melee heavy or totally random". */
const listed = (list: readonly { readonly name: string }[]) => list.map((x) => x.name.toLowerCase()).join(", ").replace(/, ([^,]*)$/, " or $1");
const TIMERS = TURN_TIMER_CHOICES.map((n) => `${n}`).join(", ").replace(/, ([^,]*)$/, " or $1");

const EXAMPLE = CARD_CATALOG.get("marisol-vance") ?? CARDS[0]!;

// ---------------------------------------------------------------------------
// The card picture, with numbered marks on its parts. Positions are in the card drawing's units
// (532 by 512, from HexCard.tsx).

const CARD_PARTS: readonly { x: number; y: number; name: string; text: string }[] = [
  { x: 112, y: 98, name: "Name and faction", text: "Who the unit is, and the faction it fights for. In a game with One faction per army, every unit you draft shares your first pick's faction." },
  { x: 282, y: 140, name: "Abilities", text: "What makes the unit special. Every hero has two and every squad one, besides Flying and Swimmer. They can bend or break the usual rules." },
  { x: 30, y: 230, name: "Traits", text: "Species, unit type, class and personality. The type says hero or squad, unique or common; a squad shows how many figures it has (×3). Abilities can name a trait, such as \"friendly Disciplined squads\"." },
  { x: 30, y: 300, name: "Size and Height", text: "Small, Medium, Large or Huge, and the figure's height in levels. A figure cannot climb a step taller than its Height; Height also decides how far it can drop safely and whether it can fight a figure above or below it." },
  { x: 386, y: 38, name: "Token label", text: "The letters on the unit's figures and tokens on the board, in its player's color." },
  { x: 500, y: 196, name: "Hit zone", text: `The figure's body in red: the part an attack must see (${SIGHT_SHARE}% of it) and can hit. Weapons, shields, horns and tusks only block the view.` },
  { x: 376, y: 262, name: "Life", text: "Wounds a figure can take. Each figure of a squad has this much. In play the gem counts what is left." },
  { x: 438, y: 364, name: "Stats", text: "Move: hexes it may travel a turn. Range: how far it can attack (1 means only the hexes next to it). Attack and Defense: the dice it rolls." },
  { x: 386, y: 458, name: "Points", text: "What the unit costs to draft." },
];

function AnnotatedCard() {
  return (
    <div className="rg-card-wrap">
      <div className="rg-card">
        <HexCard card={EXAMPLE} />
        {CARD_PARTS.map((p, i) => (
          <span key={p.name} className="rg-mark" style={{ left: `${((p.x + 6) / 532) * 100}%`, top: `${((p.y + 6) / 512) * 100}%` }} aria-hidden="true">
            {i + 1}
          </span>
        ))}
      </div>
      <ol className="rg-parts">
        {CARD_PARTS.map((p) => (
          <li key={p.name}>
            <b>{p.name}.</b> {p.text}
          </li>
        ))}
      </ol>
    </div>
  );
}

// ---------------------------------------------------------------------------
// The sections.

function Steps({ children }: { children: ReactNode }) {
  return <ol className="rg-steps">{children}</ol>;
}

function Tip({ children }: { children: ReactNode }) {
  return (
    <p className="rg-tip">
      <b>Tip:</b> {children}
    </p>
  );
}

/** Some of the lessons, each with a button that plays it. */
function LessonList({ lessons, called, playable, play }: { lessons: readonly Lesson[]; called: string; playable: boolean; play: (id: string) => void }) {
  const done = useFinishedLessons();
  return (
    <ol className="rg-lessons">
      {lessons.map((l, i) => {
        const finished = done.includes(l.id);
        return (
          <li key={l.id} className={finished ? "done" : undefined}>
            <span className="rg-lesson-mark" aria-label={finished ? "Finished" : undefined}>
              {finished ? "✓" : i + 1}
            </span>
            <span className="rg-lesson-text">
              <b>{l.title}</b>
              {l.about}
            </span>
            <button type="button" disabled={!playable} aria-label={`Play ${called} ${i + 1}: ${l.title}`} onClick={() => play(l.id)}>
              {finished ? "Play again" : "Play"}
            </button>
          </li>
        );
      })}
    </ol>
  );
}

/** The tutorial's lessons and the advanced ones, each playable on its own. Not over another game: it would be put aside. */
function Tutorial() {
  const done = useFinishedLessons();
  const session = useSession();
  const online = useOnline();
  const playable = (!session || !!session.practice) && online.status === "idle";
  const complete = LESSONS.every((l) => done.includes(l.id));
  // After the tutorial, on to the advanced lessons.
  const next = (complete && nextAdvanced(done)) || nextLesson(done);
  const play = (id: string) => {
    closeRulesGuide();
    startLesson(id);
  };
  return (
    <>
      <p className="rg-lead">
        The best way to learn: play small battles made for it, one idea at a time, with a tip at every step. There are {LESSONS.length} short lessons, and the last is a whole battle.
      </p>
      <div className="rg-tutorial-start">
        <button type="button" className="primary" disabled={!playable} onClick={() => play(next.id)}>
          {LESSONS.every((l) => !done.includes(l.id)) ? "Start the tutorial" : done.includes(next.id) ? "Play it again" : `Continue: ${next.title}`}
        </button>
        <span className="muted">
          {playable ? "You can leave at any time. Your saved and unfinished games are not touched." : "Finish or leave this game first, then open How to play from the main menu."}
        </span>
      </div>
      <LessonList lessons={LESSONS} called="lesson" playable={playable} play={play} />
      <h3>Advanced lessons</h3>
      <p>Play these in any order once you know the basics. Each shows you how something works, then gives you an army and a small battle to try it in.</p>
      <LessonList lessons={ADVANCED} called="advanced lesson" playable={playable} play={play} />
    </>
  );
}

function QuickStart() {
  return (
    <>
      <button type="button" className="rg-banner" onClick={() => setGuide({ open: true, section: "tutorial" })}>
        <b>New here? Play the tutorial</b>
        Short lessons on small battlefields, with a tip at every step
      </button>
      <p className="rg-lead">
        Age of Heroes is a turn-based tactics game for 2 to 6 players. Each player leads an army of heroes and squads across a 3D battlefield of stacked hexes. Destroying enemy figures scores points and losing your own costs some; the best score wins when the game ends.
      </p>
      <h3>Your first game</h3>
      <Steps>
        <li>
          On the main menu, choose <b>Play against CPU</b> to play alone, <b>Hot seat</b> to share one screen, or <b>Play online</b> to play on separate devices.
        </li>
        <li>
          Pick the number of players, the army points and a battlefield, then press <b>Start draft</b>.
        </li>
        <li>
          <b>Draft:</b> take turns picking units until your points run out, or press <b>Done drafting</b>.
        </li>
        <li>
          <b>Deploy:</b> place each unit's figures in your start zone and press <b>Confirm</b>.
        </li>
        <li>
          <b>Each round:</b> put your activation tokens on your units in secret, roll for initiative, then take turns with the unit holding each token.
        </li>
        <li>
          <b>On your turn:</b> move and attack with that unit's figures, then press <b>End turn</b>.
        </li>
      </Steps>
      <Tip>
        <b>Quick battle</b> on the main menu drafts random armies on a random map and starts at deployment, the quickest way into a game.
      </Tip>
    </>
  );
}

function Cards() {
  return (
    <>
      <p className="rg-lead">Every unit has one card. It holds everything the unit can do.</p>
      <AnnotatedCard />
      <h3>Heroes and squads</h3>
      <ul>
        <li>
          A <b>hero</b> is a single figure with 2 to 8 Life. A <b>squad</b> is 2 to 4 figures that share one card and act together.
        </li>
        <li>
          Every unit can be drafted only once a game, so no two armies share one. Abilities that control a figure, carry it off or destroy it outright work only on <b>common</b> units, never on <b>unique</b> ones.
        </li>
        <li>Some figures stand on 2, 3 or 4 hexes. They move by shifting or turning their whole base.</li>
      </ul>
      <Tip>Click a unit card during play to see it large. The Unit gallery on the main menu shows every card and figure.</Tip>
    </>
  );
}

function Setup() {
  return (
    <>
      <h3>Game options</h3>
      <ul>
        <li>
          <b>Players:</b> 2 to 6. The order of the seats is the order around the table, for the draft and placing armies; each round, initiative decides who plays first.
        </li>
        <li>
          <b>Army points:</b> each player's budget for the draft (500, 750, 1000 or 1500, any other number, or no limit).
        </li>
        <li>
          <b>Round limit:</b> none, or a number of rounds; then the best score wins (see Winning).
        </li>
        <li>
          <b>Point goal:</b> none, or a score ({percents(GOALS)} of the average army's points) that wins as soon as a turn ends with a player on it or above.
          With neither, the game goes on until only one army is left.
        </li>
        <li>
          <b>Glyphs:</b> how many magic tiles lie face down on the battlefield (see The battlefield).
        </li>
        <li>
          <b>Turn timer:</b> off, or {TIMERS} minutes for each turn. When a turn's time runs out, the turn ends there. Online games always have one ({ONLINE_TURN_TIMER} minutes unless the host picks another), so a player who has left does not hold everyone up.
        </li>
        <li>
          <b>CPU players</b>: up to four armies, each led by the CPU or by a person, at this screen (Play against CPU) or online, where the host adds them in the lobby. Each CPU has a kind of army ({listed(CPU_ARMIES)}) and a behavior ({listed(CPU_STYLES)}, or a surprise). One difficulty goes for all of them: {CPU_DIFFICULTIES.map((d) => `on ${d.name}, ${d.text[0]!.toLowerCase()}${d.text.slice(1, -1)}`).join("; ")}. Its units always have the stats on their cards. With three or more armies, the CPU would rather attack a player who is far ahead, but not always. It sees only what a player in its seat would, never your hidden tokens.
        </li>
        <li>
          <b>One faction per army:</b> every unit must share the faction of your first pick.
        </li>
        <li>
          <b>Battlefield:</b> the map. <b>Preview maps</b> shows each one in 3D with its start zones. A <b>Random battlefield</b> is made from your
          choice of size, ground (flat, moderate or mountainous) and cover (how much scenery); <b>New map</b> makes another, and <b>Edit</b> opens it in
          the map editor to change and save.
        </li>
      </ul>
      <h3>The draft</h3>
      <ul>
        <li>A d20 roll decides who picks first.</li>
        <li>
          On one device the order snakes: it reverses every round of picks (1, 2, 3, then 3, 2, 1, and so on). Online, everyone drafts at the same time, and CPU players pick no faster than the people do.
        </li>
        <li>A unit one player takes is gone for everyone.</li>
        <li>Each pick must fit your remaining points, and your army must fit in your start zone.</li>
        <li>
          Press <b>Done drafting</b> to stop early. The draft ends when nobody can or will pick.
        </li>
        <li>
          <b>Undo pick</b> takes back the latest pick (online, your own), until the draft ends.
        </li>
      </ul>
      <h3>Deployment</h3>
      <ul>
        <li>Units are placed one at a time, in the order they were drafted (online, one unit each in turn, roll-off winner first).</li>
        <li>Your start zone is drawn in your color. On the premade maps it grows to fit your army.</li>
        <li>
          Click the highlighted hexes to place each figure, or press <b>Auto place</b>, then <b>Confirm</b>. A big figure shows see-through where it would stand; R turns it. <b>Place the rest of my army</b> does it all for you.
        </li>
        <li>Figures start facing the middle of the battlefield. Then the glyphs are scattered.</li>
      </ul>
    </>
  );
}

function Round() {
  return (
    <>
      <p className="rg-lead">A round has three steps: place tokens, roll initiative, take turns.</p>
      <h3>1. Place activation tokens</h3>
      <ul>
        <li>
          You have numbered tokens for half of the unit cards your army started with, rounded up, plus a bluff token <b>X</b>. An army of 5 cards has tokens 1, 2 and 3, and X.
        </li>
        <li>In secret, put one token on each of your units' cards. Token 1 marks the unit that acts on your first turn, token 2 on your second, and so on.</li>
        <li>With fewer living units than tokens, place 1 before 2, 2 before 3, and so on; X can go on once the 1 is down. The rest stay off, and a turn whose token is off is skipped.</li>
        <li>X does nothing. It hides which unit will sit still.</li>
        <li>Everyone can see which cards hold a token, but only you see the numbers until each is revealed. On one device, the others look away while you place yours.</li>
      </ul>
      <h3>2. Roll initiative</h3>
      <ul>
        <li>Everyone rolls a d20. Turns go from the highest roll to the lowest for the whole round. Players who tie roll again, only to decide which of them goes before the other.</li>
      </ul>
      <h3>3. Take turns</h3>
      <Steps>
        <li>In initiative order, each player reveals token 1 and takes a turn with that unit.</li>
        <li>Then everyone, in the same order, reveals token 2, and so on up to the highest token.</li>
        <li>If the unit under a token has been destroyed, that turn is lost.</li>
        <li>When all tokens are used, a new round begins.</li>
      </Steps>
      <Tip>A unit can act at the end of one round and again at the start of the next, if your highest token is on it now and token 1 next round.</Tip>
    </>
  );
}

function Turn() {
  return (
    <>
      <p className="rg-lead">The unit under your revealed token activates. Each of its figures may make one move and then one attack. Both are optional.</p>
      <ul>
        <li>A squad's figures act in any order: one can move, a second move and attack, then the first attack.</li>
        <li>A move can be made in pieces (3 hexes, then 2 more) until the figure attacks.</li>
        <li>Glyphs you hold can be used at any time during your turn.</li>
        <li>
          <b>Undo:</b> each player may take back {UNDOS} moves a game, at any time during their turn. Undo takes back the last move, putting the figure where
          it was to move again; used again, it takes back the move before. Attacks cannot be undone, nor can a move that rolled dice (lava, ice, a fall
          or a passing strike) or any move made before one of these.
        </li>
        <li>With a turn timer, the time left shows on the turn sheet; when it runs out, the turn ends.</li>
      </ul>
      <h3>On screen</h3>
      <Steps>
        <li>Click a figure of the active unit (1 to 4 pick a squad's figures).</li>
        <li>
          A <b>green outline</b> rings where it can go; an <b>orange</b> outline inside a hex marks a risky move (a passing strike, a fall, lava, ice, water or swamp). Hover a hex to see the path, what it costs and what is risky about it, then click it or drag the figure there. A risky move takes a <b>second click</b>; Esc cancels it.
        </li>
        <li>
          A <b>red ring</b> marks an enemy it can attack: <b>right-click</b> it. Abilities that you use, such as blasts and powers, have buttons on the turn sheet; aim those with a right click too.
        </li>
        <li>
          Click any <b>enemy</b> to see its reach: a thick red outline around where it could move next turn, and a thin one around what it could then attack.
        </li>
        <li>R turns the figure to face another way; turning is free until it attacks.</li>
        <li>
          Press <b>End turn</b> (Space) when you are done, or <b>Undo</b> (U) to take back a move. If some figures have not acted, it asks for a second press.
        </li>
      </Steps>
      <Tip>The help line on the turn sheet always says what you can do next. Click a line of the log to see where it happened.</Tip>
    </>
  );
}

function Moving() {
  return (
    <>
      <ul>
        <li>
          Each hex costs 1 Move; water and swamp cost {WET_COST}. Climbing costs 1 extra Move for each level up; going down is free.
        </li>
        <li>A figure cannot climb a single step taller than its Height, and needs room for its Height wherever it stands (under a bridge, say).</li>
        <li>Figures pass through friends but not enemies, and never end on another figure.</li>
        <li>
          <b>Falling:</b> a drop of at least the figure's Height rolls {dice(TUNING.falling.minorDice)} against it, and at least double its Height {dice(TUNING.falling.majorDice)}, 1 wound for each skull.
        </li>
      </ul>
      <h3>Engagement</h3>
      <ul>
        <li>Two enemies next to each other are engaged, unless one stands so far above the other that the lower one's Height cannot reach.</li>
        <li>An engaged figure's normal attack can only target enemies it is engaged with.</li>
        <li>
          <b>Passing strikes:</b> stepping out of engagement lets each of those enemies roll {dice(TUNING.passingStrikeDice)} against the figure, 1 wound for each skull.
        </li>
        <li>
          <b>Zone of control:</b> one step a turn that stays beside the same enemy is free; every later one draws passing strikes too.
        </li>
      </ul>
      <h3>Facing</h3>
      <ul>
        <li>A figure sees and attacks only the half of the battlefield in front of it, its front cone.</li>
        <li>After a move it faces along its last step. Before it attacks, it may turn any way for free (R).</li>
        <li>Big figures face along their base. Turning around on the hexes they cover is free too, even beside enemies: point at the figure, press R, then click it.</li>
      </ul>
      <h3>Big figures</h3>
      <ul>
        <li>Click any hex you want a figure on 2 or more hexes to cover. The see-through copy shows where it would stand; R turns it.</li>
        <li>No hex of its base may end farther from where it stood than its Move. Turning around on the way adds nothing.</li>
        <li>One hex of its base leads, whichever makes the best way, and the rest follows around it. That hex pays for climbs and slow ground, and leads for the rest of the turn.</li>
        <li>Its base cannot pass over enemies or scenery, but for low walls. Over ground higher than the leading hex it can, for 1 Move a level of the highest of it, paid once a turn.</li>
        <li>Water and swamp stop it, and ice can make it slip, only when all of its base is on them. Lava is rolled for as soon as any hex of it touches some.</li>
      </ul>
      <h3>Flying</h3>
      <ul>
        <li>A flying figure counts its move in hexes straight to where it lands. Terrain, height and figures on the way do not matter, and it never takes falling damage.</li>
        <li>A big flying figure counts to the furthest hex it lands on, and may land facing any way it fits.</li>
        <li>It still draws passing strikes when it takes off from beside an enemy.</li>
      </ul>
    </>
  );
}

function Combat() {
  return (
    <>
      <h3>Choosing a target</h3>
      <ul>
        <li>The target must be within the attacker's Range, counted in hexes. Range 1 means the hexes next to it, and the two must be engaged.</li>
        <li>Some of the target must be in the attacker's front cone.</li>
        <li>
          <b>Line of sight:</b> from the top of the attacker, at least {SIGHT_SHARE}% of the target's body must be in view. Terrain, scenery and other figures block it, friends too. Hover an enemy to see how much is in view; E shows the figure's own view.
        </li>
      </ul>
      <h3>Rolling</h3>
      <Steps>
        <li>The attacker rolls its Attack in attack dice. Half their faces are skulls.</li>
        <li>The defender rolls its Defense in defense dice. Half their faces are shields.</li>
        <li>Each shield blocks one skull. Every skull left over is a wound.</li>
      </Steps>
      <figure className="rg-dice">
        <div className="rg-roll" aria-label="Attack dice: skull, skull, blank, skull">
          <Die face="skull" kind="attack" />
          <Die face="skull" kind="attack" />
          <Die face="blank" kind="attack" />
          <Die face="skull" kind="attack" />
        </div>
        <span className="rg-vs">against</span>
        <div className="rg-roll" aria-label="Defense dice: shield, blank">
          <Die face="shield" kind="defense" />
          <Die face="blank" kind="defense" />
        </div>
        <figcaption>3 skulls, 1 shield: 2 wounds.</figcaption>
      </figure>
      <h3>Bonus dice</h3>
      <ul>
        <li>
          <b>Higher ground:</b> a higher attacker rolls {TUNING.elevationBonus.higher} more attack die, and {TUNING.elevationBonus.extreme} more if it is higher by at least the defender's Height. A higher defender gets the same in defense dice.
        </li>
        <li>
          <b>From behind:</b> a melee attack on a figure from outside its front cone rolls {TUNING.behindBonus} more attack {TUNING.behindBonus === 1 ? "die" : "dice"}. Only units with Range 1 get it.
        </li>
        <li>Abilities and glyphs can add more.</li>
      </ul>
      <h3>Wounds</h3>
      <ul>
        <li>Wounds stay on the figure. When they reach its Life, it is destroyed and leaves the battlefield.</li>
      </ul>
      <Tip>On average each die is a coin toss: 4 attack dice make 2 skulls, and 2 defense dice block 1.</Tip>
    </>
  );
}

function Battlefield() {
  return (
    <>
      <h3>Terrain</h3>
      <table className="rg-table">
        <tbody>
          <tr>
            <th scope="row">Grass, sand, rock, snow, forest</th>
            <td>No special rules.</td>
          </tr>
          <tr>
            <th scope="row">Water</th>
            <td>Costs {WET_COST} Move a hex. Stepping in from dry ground ends the figure's move.</td>
          </tr>
          <tr>
            <th scope="row">Swamp</th>
            <td>
              As water, and a figure that ends its turn there rolls a d20: on {SWAMP_ROLL} or less it takes a wound.
            </td>
          </tr>
          <tr>
            <th scope="row">Lava</th>
            <td>Each lava hex entered rolls a d20: on {LAVA_ROLL} or less the figure is destroyed.</td>
          </tr>
          <tr>
            <th scope="row">Ice</th>
            <td>Each ice hex entered rolls a d20: on {ICE_ROLL} or less the figure slips, stops there and can do nothing more this turn.</td>
          </tr>
          <tr>
            <th scope="row">Road</th>
            <td>Start, move and end the turn on road for {ROAD_BONUS} extra Move.</td>
          </tr>
        </tbody>
      </table>
      <h3>Scenery</h3>
      <ul>
        <li>Trees, walls and boulders block movement and line of sight.</li>
        {LOW_WALL && (
          <li>
            A low wall can be climbed across for {LOW_WALL.climb ?? 1} extra Move (never stopping on it), and gives {dice(LOW_WALL.cover ?? 1)} of cover against attacks from range across it.
          </li>
        )}
      </ul>
      <h3>Castles</h3>
      <ul>
        <li>Castle walls are {CASTLE_HEIGHT} levels tall. Figures walk along the top; they get up by ladder, from ground as high, or by flying.</li>
        {GATE?.gate && (
          <li>
            A gate lets figures out but not in. Any figure can attack it: it rolls {dice(GATE.gate.defense)} and breaks after {GATE.gate.life} wounds, leaving an open gateway.
          </li>
        )}
        <li>Single-hex figures climb ladders at half the cost of climbing. They may stop on a rung, but cannot attack from it.</li>
      </ul>
      <h3>Glyphs</h3>
      <ul>
        <li>Glyphs lie face down on the battlefield, mostly toward its middle and never within {TUNING.glyphs?.zoneGap} hexes of a start zone. A figure picks one up by ending its turn on it; only its player learns what it is.</li>
        <li>Use a held glyph at any time during your turn, from the Glyphs tab. Each is used once. “Army card” means every figure on that card; a glyph that affects fewer says “figure”.</li>
      </ul>
      <dl className="rg-glyphs">
        {Object.values(GLYPHS).map((g) => (
          <div key={g.kind}>
            <dt>
              <span className="rg-glyph" style={{ background: g.color }} aria-hidden="true">
                {g.mark}
              </span>
              {g.name}
            </dt>
            <dd>
              <strong>{GLYPH_SCOPES[g.scope]}.</strong> {glyphEffect(g.kind)}
            </dd>
          </div>
        ))}
      </dl>
    </>
  );
}

function Winning() {
  return (
    <>
      <h3>Score</h3>
      <ul>
        <li>
          Everyone starts at 0. Each figure is worth its card's points, shared among its figures (a 3-figure squad of 60 points: 20 each).
        </li>
        <li>
          <b>Destroying</b> an enemy figure wins its worth, shared by the wounds each player dealt it. Life it still had when destroyed outright (lava after a shove, a crushing grip) goes to whoever did it. Wounds from terrain, traps or its own side win nothing.
        </li>
        <li>
          <b>Losing</b> one of your own figures costs {LOSS} of its worth, so an even trade still gains a little.
        </li>
        <li>
          A figure that <b>comes back</b> (a revival or the Glyph of Resurrection) undoes the points its fall won and lost. One healed of every wound starts fresh.
        </li>
        <li>
          A figure taken by <b>mind control</b> wins its worth for the taker and costs its first owner {LOSS} of it.
        </li>
      </ul>
      <h3>The end</h3>
      <ul>
        <li>
          <b>Last army standing:</b> a player with no figures left is out. When only one army is left the game ends, and the best score wins, even if it belongs to a player who is out.
        </li>
        <li>
          <b>Round limit:</b> when the last round ends, the best score wins.
        </li>
        <li>
          <b>Point goal:</b> when a turn ends with a score at the goal or above, the best score wins.
        </li>
        <li>Ties share the win. Games saved before scoring changed still score the points left on the battlefield.</li>
        <li>
          <b>Conceding:</b> a player may quit at any time; they are out and cannot win. Online, leaving a game concedes; a dropped connection does not.
        </li>
      </ul>
      <Tip>When the game ends, Battle summary shows the score through every turn, award cards for the standout units and rolls, each side's dice luck and every unit's record.</Tip>
    </>
  );
}

function Controls() {
  return (
    <>
      <p className="rg-lead">Left-click to choose and move, right-click to attack. The keys below do the rest; the Keys tab on the play screen lists them too.</p>
      <dl className="rg-keys">
        {[...hotKeys(false, true), ["P", "Ping the spot under the pointer (online)"] as const].map(([key, does]) => (
          <div key={key}>
            <dt>
              <kbd>{key}</kbd>
            </dt>
            <dd>{does}</dd>
          </div>
        ))}
      </dl>
      <Tip>Display, in the play screen's corner, sets graphics quality, the table and how bright its light is (Table light), the dice show, camera follow, music and sound. Under CPU players it sets CPU turn speed, how long a CPU shows each action before making it (online, the host's choice), and whether the camera goes to its figures and fights. Pause CPUs, in the bar at the top, holds them while you look around. At High graphics, Battle effects turns off the shots, blasts, dust and sparks in a fight.</Tip>
    </>
  );
}

const CONTENT: Record<GuideSection, () => ReactNode> = {
  tutorial: Tutorial,
  start: QuickStart,
  cards: Cards,
  setup: Setup,
  round: Round,
  turn: Turn,
  moving: Moving,
  combat: Combat,
  battlefield: Battlefield,
  winning: Winning,
  controls: Controls,
};

// ---------------------------------------------------------------------------
// The dialog.

/** The guide, drawn over the whole page while it is open. Mounted once, in App. */
export function RulesGuide() {
  const { open, section: left } = useGuide();
  const section = left ?? "tutorial";
  const body = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLElement>(null);

  // Focus moves into the guide, so the board's keys do not act while it is open.
  useEffect(() => {
    if (open) panel.current?.focus();
  }, [open]);
  useEffect(() => {
    body.current?.scrollTo({ top: 0 });
  }, [section]);
  if (!open) return null;

  const index = SECTIONS.findIndex((s) => s.id === section);
  const current = SECTIONS[index]!;
  const prev = SECTIONS[index - 1];
  const next = SECTIONS[index + 1];
  const Body = CONTENT[section];
  const go = (id: GuideSection) => setGuide({ open: true, section: id });

  return createPortal(
    <div className="overlay page-overlay rules-guide-overlay" onClick={closeRulesGuide}>
      <section
        ref={panel}
        className="panel rules-guide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="rg-title"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          // Keys stay in the guide: the board and the menu do not see them.
          e.stopPropagation();
          if (e.key === "Escape") closeRulesGuide();
        }}
      >
        <header className="rg-head">
          <h2 id="rg-title">How to play</h2>
          <button type="button" className="rg-close" aria-label="Close" onClick={closeRulesGuide}>
            ×
          </button>
        </header>
        <nav className="rg-nav" aria-label="Guide sections">
          {SECTIONS.map((s, i) => (
            <button
              key={s.id}
              type="button"
              className={s.id === "tutorial" ? "rg-nav-tutorial" : undefined}
              aria-current={s.id === section ? "page" : undefined}
              onClick={() => go(s.id)}
            >
              <span className="rg-num">{s.id === "tutorial" ? "▶" : i}</span>
              {s.title}
            </button>
          ))}
        </nav>
        <div className="rg-body" ref={body}>
          <h2 className="rg-section-title">{current.title}</h2>
          <Body />
        </div>
        <footer className="rg-foot">
          <button type="button" disabled={!prev} onClick={() => prev && go(prev.id)}>
            {prev ? `Back: ${prev.title}` : "Back"}
          </button>
          {next ? (
            <button type="button" className="primary" onClick={() => go(next.id)}>
              Next: {next.title}
            </button>
          ) : (
            <button type="button" className="primary" onClick={closeRulesGuide}>
              Done
            </button>
          )}
        </footer>
      </section>
    </div>,
    document.body,
  );
}
