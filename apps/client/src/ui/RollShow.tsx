import { highestFirst, initiativeLinger, rollTotals, type AbilityDice } from "@aoh/content";
import { Canvas } from "@react-three/fiber";
import { LEVEL_HEIGHT, findFigure, unitCard, type DieFace, type GameEvent, type GameState, type PlayerId, type RollOff, type RulesContext } from "@aoh/rules";
import { Fragment, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { Names } from "../describe";
import { rollBonus, type AttackRoll } from "../fight";
import { useReducedMotion } from "../motion";
import { playSound } from "../sfx";
import { CardFigure } from "../scene/Figures";
import { CastShadows, CubeDie, D20Die, FELT_HEIGHT, FrameView, ThrownDice, TraySet, WALL_THICK } from "../scene/DiceTray";
import { restingOf, throwD20s, throwDice, trayFor, type PlayedDie } from "../scene/diceRoll";
import type { DiceShow } from "../settings";
import { HexCard } from "./HexCard";

/**
 * The dice show: both units' cards and their models standing at the two ends of a
 * dice tray into which the 3D dice are thrown ("scene"), filling the screen for a
 * person whose figures are in the fight and in a band below it for anyone else, or
 * just the dice and the tray ("dice");
 * initiative throws a d20 for each player into the same tray. The rules have already
 * rolled everything; this only shows it, and a click skips it (online, an attack's
 * skip waits for every player: the play screen decides). An ability that makes figures
 * roll defense dice (Volatile Core, Quake Stomp) is a throw of its own. An attack's dice follow
 * its intro on the board (`scene/FightFx.tsx`). Afterwards the dice panel keeps
 * the result, as without the show.
 */

export type InitiativeRoll = Extract<GameEvent, { type: "initiativeRolled" }>;

export function initiativeIn(events: readonly GameEvent[]): InitiativeRoll | null {
  return (events.find((e) => e.type === "initiativeRolled") as InitiativeRoll | undefined) ?? null;
}

/** How long a finished attack stays on screen before the show moves on or closes (a click closes it sooner). */
const LINGER_MS = 6900;
/** The top of the screen an attack's title takes while its dice are shown, in pixels (`.scene-title`). */
export const FIGHT_TITLE_ROOM = 104;
/** How much of the bottom of a window this tall an attack's dice take, in pixels, as styles.css lays them out: the fight on the board is shown above it. */
export const diceRoom = (mode: Exclude<DiceShow, "none">, height: number): number => (mode === "scene" ? Math.min(height * 0.3, 320) + 110 : 350);

/** The moment the empty initiative tray is seen before the dice are thrown on one device. */
const INITIATIVE_START_MS = 700;

/** How much of the board's size a figure is drawn at by the tray: tall enough to see, whatever its Height. */
function figureScale(height: number, footprint: string): number {
  const size = Math.min(3.2, Math.max(1.9, 4.6 / (height * LEVEL_HEIGHT)));
  return size * (footprint === "1" ? 1 : footprint === "2x1" ? 0.75 : 0.6);
}

/** "Archer attacks Knight": the heading of an attack's intro and dice. */
export function attackTitle(roll: AttackRoll, names: Names): string {
  if (roll.source === "passingStrike") return `${names.figure(roll.attackerId)} strikes ${names.figure(roll.targetId)} as it leaves`;
  if (roll.ability) return `${names.figure(roll.attackerId)}: ${names.ability(roll.attackerId, roll.ability)} on ${names.figure(roll.targetId)}`;
  return `${names.figure(roll.attackerId)} attacks ${names.figure(roll.targetId)}`;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const woundsText = (n: number) => (n > 0 ? plural(n, "wound") : "no damage");

/** One throw of the show. An ability's has only defense dice, which one figure or several roll at once. */
interface ShownThrow {
  readonly attackerId: string;
  readonly targets: readonly string[];
  readonly attack: readonly DieFace[];
  readonly defense: readonly DieFace[];
  readonly title: string;
  readonly wounds: number;
  /** What each side's number of dice has gained or lost. */
  readonly bonus: { readonly attack: number; readonly defense: number };
  readonly roll: AttackRoll | AbilityDice;
}

function shownThrow(roll: AttackRoll | AbilityDice, state: GameState, ctx: RulesContext, names: Names): ShownThrow {
  if (roll.type === "attackRolled") {
    const { attackerId, targetId, attack, defense, wounds } = roll;
    return { attackerId, targets: [targetId], attack, defense, wounds, title: attackTitle(roll, names), bonus: rollBonus(roll, state, ctx), roll };
  }
  const targets = roll.targets.map((t) => t.id);
  const on = targets.length === 1 ? names.figure(targets[0]!) : `${targets.length} figures`;
  return {
    attackerId: roll.figureId,
    targets,
    attack: [],
    defense: roll.targets.flatMap((t) => t.defense),
    wounds: roll.targets.reduce((n, t) => n + t.wounds, 0),
    title: `${names.figure(roll.figureId)}: ${names.ability(roll.figureId, roll.ability)} on ${on}`,
    bonus: { attack: 0, defense: 0 },
    roll,
  };
}

/** The result line: hits in red, blocks in blue, wounds in orange. */
function resultText({ roll, defense, wounds }: ShownThrow) {
  const blocks = roll.type === "attackRolled" ? roll.blocks : defense.filter((f) => f === "shield").length;
  return (
    <>
      {roll.type === "attackRolled" && <><span className="result-hits">{plural(roll.hits, "hit")}</span>, </>}
      <span className="result-blocks">{plural(blocks, "block")}</span>: <span className="result-wounds">{woundsText(wounds)}</span>
    </>
  );
}

/** The bar that runs down while a result stays up, before the show moves on or closes by itself. */
function LingerBar({ ms }: { ms: number }) {
  return (
    <div className="show-linger" aria-hidden="true">
      <span style={{ "--linger": `${ms}ms` } as CSSProperties} />
    </div>
  );
}

/** A unit's model for the scene, standing on the table at one end of the tray, turned to face the other end. */
function SceneModel({ figureId, state, ctx, names, x, z = -0.4, yaw, size = 1 }: { figureId: string; state: GameState; ctx: RulesContext; names: Names; x: number; z?: number; yaw: number; size?: number }) {
  const hit = findFigure(state, figureId);
  if (!hit) return null;
  const card = unitCard(hit.unit, ctx)!;
  return (
    <group position={[x, -FELT_HEIGHT, z]} rotation={[0, yaw, 0]} scale={figureScale(card.height, card.footprint) * size}>
      <CastShadows>
        <CardFigure
          cardId={card.id}
          footprint={card.footprint}
          pose={hit.unit.figures.indexOf(hit.figure)}
          faction={card.faction}
          color={names.playerColor(hit.unit.owner)}
          height={card.height}
        />
      </CastShadows>
    </group>
  );
}

/** How far a unit's figure reaches from its middle at the tray's scale, and how tall it stands. */
function figureReach(figureId: string, state: GameState, ctx: RulesContext): { reach: number; height: number } {
  const hit = findFigure(state, figureId);
  const card = hit ? unitCard(hit.unit, ctx) : undefined;
  if (!card) return { reach: 1, height: 2 };
  const scale = figureScale(card.height, card.footprint);
  const hexes = card.footprint === "1" ? 1 : card.footprint === "2x2" ? 2 : card.footprint === "3x1" ? 3 : 2;
  return { reach: 0.85 * scale * hexes, height: card.height * LEVEL_HEIGHT * scale };
}

/**
 * "+2" in red or "−1" in blue: how many dice more or fewer than usual a side rolls, from high ground, cover, glyphs,
 * abilities and so on. It sits on the unit's card, or at that end of the tray where no card is shown. Nothing for none.
 */
function BonusBadge({ kind, bonus, onTray = false }: { kind: "attack" | "defense"; bonus: number; onTray?: boolean }) {
  if (bonus === 0) return null;
  const text = `${bonus > 0 ? "+" : "\u2212"}${Math.abs(bonus)}`;
  return (
    <div className={`bonus-badge ${kind}${onTray ? " on-tray" : ""}`} role="img" aria-label={`${text} ${kind} ${Math.abs(bonus) === 1 ? "die" : "dice"}`}>
      {text}
    </div>
  );
}

function SceneCard({ figureId, state, ctx, names, kind, bonus }: { figureId: string; state: GameState; ctx: RulesContext; names: Names; kind: "attack" | "defense"; bonus: number }) {
  const hit = findFigure(state, figureId);
  if (!hit) return null;
  const card = unitCard(hit.unit, ctx)!;
  return (
    <div className="scene-card">
      <HexCard card={card} ownerColor={names.playerColor(hit.unit.owner)} wounds={hit.figure.wounds} />
      <BonusBadge kind={kind} bonus={bonus} />
    </div>
  );
}

/** When several figures roll at once (Quake Stomp), as many as this stand at the tray's end, each this much smaller, this far apart. */
const CROWD = { most: 3, size: 0.6, apart: 2.3 } as const;

/** One throw (or a command's several, in turn) as the full scene or as dice only. */
export function AttackShow({
  rolls,
  mode,
  state,
  ctx,
  names,
  onClose,
  onSkip,
  hint = "Click to skip",
  through = false,
  below = false,
}: {
  rolls: readonly (AttackRoll | AbilityDice)[];
  mode: Exclude<DiceShow, "none">;
  state: GameState;
  ctx: RulesContext;
  names: Names;
  /** The show has played to the end. */
  onClose: () => void;
  /** The player clicked to skip it. */
  onSkip: () => void;
  /** The line at the bottom: how to skip, or (online) who has still to skip. */
  hint?: string;
  /** Let the pointer through to the board behind, so the camera stays free (a CPU's attack). */
  through?: boolean;
  /** The full scene as the small dice board: a band at the bottom, with the fight on the board in sight above it. */
  below?: boolean;
}) {
  const reduced = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [landed, setLanded] = useState({ attack: 0, defense: 0 });
  const roll = useMemo(() => shownThrow(rolls[index]!, state, ctx, names), [rolls[index], state, ctx, names]);
  const attackDown = landed.attack >= roll.attack.length;
  const defenseDown = landed.defense >= roll.defense.length;
  const done = attackDown && defenseDown;
  // The throw is worked out once per roll; the same roll always tumbles the same way.
  const thrown = useMemo(() => throwDice(roll.attack, roll.defense, rollSeed(roll, index)), [rolls[index], index]);
  useEffect(() => {
    if (!done) return;
    const t = window.setTimeout(() => {
      if (index + 1 < rolls.length) {
        setIndex(index + 1);
        setLanded({ attack: 0, defense: 0 });
      } else onClose();
    }, LINGER_MS);
    return () => window.clearTimeout(t);
  }, [done, index]);
  // The attack dice are heard as they are thrown, and the defense dice when they follow (`onDefenseThrown`).
  useEffect(() => {
    if (roll.attack.length > 0 || (roll.defense.length > 0 && reduced)) playSound("dice");
  }, [index]);
  const land = (n: number) => {
    const kind = thrown.dice[n]!.kind;
    setLanded((count) => ({ ...count, [kind]: count[kind] + 1 }));
  };
  const full = mode === "scene";
  const { halfX, halfZ } = thrown.tray;
  const attacker = full ? figureReach(roll.attackerId, state, ctx) : null;
  const crowd = roll.targets.length > 1;
  // (A castle gate has no figure to stand there.)
  const standing = roll.targets.filter((id) => findFigure(state, id)).slice(0, CROWD.most);
  const defender = full ? standing.map((id) => figureReach(id, state, ctx)).reduce((a, b) => (b.reach * b.height > a.reach * a.height ? b : a), { reach: 1, height: 2 }) : null;
  // The figures stand on the table just outside the tray's ends.
  const attackerX = -(halfX + WALL_THICK + 0.25 + (attacker?.reach ?? 0));
  const defenderX = halfX + WALL_THICK + 0.25 + (defender?.reach ?? 0);
  const halfWidth = full ? Math.max(-attackerX + (attacker?.reach ?? 0), defenderX + (defender?.reach ?? 0)) : halfX + WALL_THICK;
  const tallest = Math.max(attacker?.height ?? 0, defender?.height ?? 0, 1);
  return (
    <div
      className={`roll-show attack-show ${full ? `full${below ? " below" : ""}` : "dice-only sheet"}${through ? " through" : ""}`}
      role="dialog"
      aria-label="Attack"
      data-done={done ? "true" : undefined}
      onClick={onSkip}
    >
      {full && <SceneCard figureId={roll.attackerId} state={state} ctx={ctx} names={names} kind="attack" bonus={roll.bonus.attack} />}
      <div className="scene-stage">
        <div className="scene-title">{roll.title}</div>
        <div className="scene-tray">
          {/* Measured by its layout size: the scene zooms in as it opens, and a size read then would stay too small. */}
          <Canvas key={index} className="scene-canvas" resize={{ offsetSize: true }} frameloop="demand" shadows camera={{ position: [0, 9, 10], fov: full ? 30 : 34 }} dpr={[1, 2]}>
            <TraySet halfX={halfX} halfZ={halfZ} />
            <FrameView halfWidth={halfWidth} halfDepth={halfZ + WALL_THICK} height={full ? tallest : 0.5} pitch={full ? 0.6 : 1.0} aim={[0, full ? tallest * 0.3 : 0, full ? 0.1 : 0]} />
            {full && <SceneModel figureId={roll.attackerId} state={state} ctx={ctx} names={names} x={attackerX} yaw={Math.PI / 2 - 0.5} />}
            {full &&
              standing.map((id, n) => (
                <SceneModel
                  key={id}
                  figureId={id}
                  state={state}
                  ctx={ctx}
                  names={names}
                  x={defenderX}
                  yaw={-Math.PI / 2 + 0.5}
                  {...(crowd ? { z: (n - (standing.length - 1) / 2) * CROWD.apart, size: CROWD.size } : {})}
                />
              ))}
            <ThrownDice
              dice={thrown.dice}
              frameCount={thrown.frameCount}
              draw={(n) => <CubeDie kind={thrown.dice[n]!.kind} />}
              still={reduced}
              onLanded={land}
              cueAt={roll.defense.length > 0 ? thrown.defenseThrown : undefined}
              onCue={() => playSound("dice")}
            />
          </Canvas>
          {!full && <BonusBadge kind="attack" bonus={roll.bonus.attack} onTray />}
          {/* (A castle gate has no card either.) */}
          {(!full || standing.length === 0) && <BonusBadge kind="defense" bonus={roll.bonus.defense} onTray />}
        </div>
        <div className="scene-faces">
          {/* Each side's faces show once its dice have landed, so the text does not give the roll away. */}
          {roll.roll.type === "abilityDice" ? (
            roll.roll.targets.map((t) => (
              <span key={t.id}>
                {names.figure(t.id)}: {defenseDown ? `${t.defense.join(", ")}, ${woundsText(t.wounds)}` : "rolling..."}
              </span>
            ))
          ) : (
            <>
              <span>Attack: {!roll.attack.length ? "no dice" : attackDown ? roll.attack.join(", ") : "rolling..."}</span>
              <span>Defense: {!roll.defense.length ? "no dice" : defenseDown ? roll.defense.join(", ") : attackDown ? "rolling..." : "waiting"}</span>
            </>
          )}
        </div>
        <div className={`scene-result ${roll.wounds > 0 ? "hit" : "miss"}`} hidden={!done}>
          {resultText(roll)}
        </div>
        {done && <LingerBar ms={LINGER_MS} />}
        <div className="scene-hint">{rolls.length > 1 ? `Roll ${index + 1} of ${rolls.length}. ` : ""}{hint}</div>
      </div>
      {/* Several figures who roll at once are named under the tray; no one card stands for them all. */}
      {full && !crowd && <SceneCard figureId={roll.targets[0]!} state={state} ctx={ctx} names={names} kind="defense" bonus={roll.bonus.defense} />}
    </div>
  );
}

/** A seed for a roll's throw, from the roll itself, so every player sees the same tumble. */
function rollSeed(roll: ShownThrow, index: number): number {
  let h = 2166136261 + index;
  for (const ch of `${roll.attackerId}|${roll.targets.join("|")}|${roll.attack.join("")}|${roll.defense.join("")}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

/** "15 then 18": a player's initiative rolls. The latest stands out; those it settled a tie of are faint. */
function RollTotals({ totals }: { totals: readonly number[] }) {
  return totals.map((total, n) => (
    <Fragment key={n}>
      {n > 0 && <span className="roll-before"> then </span>}
      <span className={n < totals.length - 1 ? "roll-before" : undefined}>{total}</span>
    </Fragment>
  ));
}

/**
 * One throw of initiative d20s: the dice thrown, at which of their players' rolls, and the dice
 * already lying in the tray, which the throw may push about. A throw draws every die in it until a
 * later throw takes that die over.
 */
interface D20Toss {
  /** The player of each die: first the `thrown` dice, then those that were lying in the tray. */
  readonly owners: readonly number[];
  readonly thrown: number;
  /** Which of its player's rolls each thrown die shows. */
  readonly stages: readonly number[];
  readonly dice: readonly PlayedDie[];
  readonly frameCount: number;
  /** Shown at its end at once (a skip). */
  readonly still: boolean;
}

/**
 * Initiative: a d20 for each player, all thrown at once. On one device they are thrown by
 * themselves; online each player clicks to roll their own (`onRoll`). The dice are thrown into the
 * same tray as an attack's, each in its player's colour, from the left and the right in turn by
 * seat, and land on the values the rules rolled. Then the players are listed from first to last,
 * left to right, each with what they rolled, tie-breakers after the first roll (they only order the
 * players who tied, so a tie-breaker may be lower than the roll of a player further on), and the
 * result stays up longer the more of them there are.
 *
 * A tie throws the tied dice again once the tray is still, in among the dice lying there, which
 * they can knock about without turning any onto another number. A skip throws every die again at
 * once, shown already landed.
 *
 * Where players roll for themselves (online games, `onRoll`), the rules make no
 * roll until every player has clicked: until then `event` is null and the dice
 * wait, each player's row saying whether they have rolled. When the roll comes,
 * every die is thrown at once, so nobody sees a result before they have rolled.
 */
export function InitiativeShow({
  event,
  players,
  ready = [],
  onRoll,
  busy = false,
  names,
  mayRoll = () => false,
  onClose,
}: {
  event: InitiativeRoll | null;
  /** The players rolling, in seat order (the order of the event's rolls). */
  players: readonly PlayerId[];
  /** Players who have rolled, while waiting for the rest. */
  ready?: readonly PlayerId[];
  /** Send this device's roll for a player; the dice then wait for everyone. Without it the rules have already rolled. */
  onRoll?: (player: PlayerId) => void;
  /** A roll is on its way to the server. */
  busy?: boolean;
  names: Names;
  /** With `onRoll`: whether this device rolls for the player (online: its own player). */
  mayRoll?: (player: PlayerId) => boolean;
  onClose: () => void;
}) {
  const reduced = useReducedMotion();
  const together = onRoll !== undefined;
  const rolls: readonly RollOff[] = event?.rolls ?? players.map((player) => ({ player, values: [] }));
  const tray = useMemo(() => trayFor(rolls.length * 2), [rolls.length]);
  /** For each player, which of their values their die is to show (-1 before it is rolled), and which has landed. */
  const [stage, setStage] = useState<number[]>(() => rolls.map(() => -1));
  const [landedStage, setLandedStage] = useState<number[]>(() => rolls.map(() => -1));
  const [tosses, setTosses] = useState<D20Toss[]>([]);
  /** Skipped: every die shows its last value at once. */
  const [skipped, setSkipped] = useState(false);
  const landed = (i: number) => stage[i]! >= 0 && landedStage[i]! >= stage[i]!;
  const finished = (i: number) => stage[i] === rolls[i]!.values.length - 1 && landed(i);
  const allDone = event !== null && rolls.every((_, i) => finished(i));
  const latest = tosses.at(-1);
  const flying = latest !== undefined && latest.stages.some((stage, k) => landedStage[latest.owners[k]!]! < stage);

  /** The next throw of these players' dice, in among the dice lying in the tray from earlier throws. */
  const toss = (earlier: readonly D20Toss[], who: readonly number[], stages: readonly number[], still: boolean): D20Toss => {
    // Each other player's die as the latest throw left it.
    const lying = rolls.flatMap((_, i): { player: number; die: PlayedDie }[] => {
      if (who.includes(i)) return [];
      for (let t = earlier.length - 1; t >= 0; t--) {
        const k = earlier[t]!.owners.indexOf(i);
        if (k >= 0) return [{ player: i, die: earlier[t]!.dice[k]! }];
      }
      return [];
    });
    const dice = who.map((i, k) => ({ value: rolls[i]!.values[stages[k]!]!, from: (i % 2 === 0 ? -1 : 1) as -1 | 1 }));
    // Seeded from the rolls, so every player online sees the same throws.
    let seed = 2166136261 + earlier.length;
    for (const n of [...who, ...stages, ...dice.map((d) => d.value)]) seed = Math.imul(seed ^ n, 16777619);
    const roll = throwD20s(dice, tray, seed >>> 0, lying.map((l) => restingOf(l.die)));
    return {
      owners: [...who, ...lying.map((l) => l.player)],
      thrown: who.length,
      stages,
      // A lying die keeps the drawing's turn from the throw that threw it, so it shows the same number.
      dice: [...roll.dice, ...lying.map((l, n) => ({ frames: roll.lying[n]!, thrown: 0, landed: 0, remap: l.die.remap }))],
      frameCount: roll.frameCount,
      still,
    };
  };

  // On one device the rules have rolled already, and every die is thrown at once by itself.
  useEffect(() => {
    if (together) return;
    // A skip may have come first: its dice show their last rolls.
    const timer = window.setTimeout(() => setStage((s) => s.map((x) => Math.max(x, 0))), INITIATIVE_START_MS);
    return () => window.clearTimeout(timer);
  }, []);
  // Everyone has rolled and the result is in: every die is thrown at once.
  useEffect(() => {
    if (together && event) setStage(event.rolls.map(() => 0));
  }, [together, event]);
  // Dice rolled and not yet thrown are thrown together once the tray is still.
  useEffect(() => {
    if (flying || skipped || !event) return;
    const thrownStage = (i: number) => {
      for (let t = tosses.length - 1; t >= 0; t--) {
        const k = tosses[t]!.owners.indexOf(i);
        if (k >= 0 && k < tosses[t]!.thrown) return tosses[t]!.stages[k]!;
      }
      return -1;
    };
    const due = rolls.map((_, i) => i).filter((i) => stage[i]! >= 0 && thrownStage(i) < stage[i]!);
    if (due.length) setTosses((t) => [...t, toss(t, due, due.map((i) => stage[i]!), false)]);
  }, [stage, flying, skipped, event]);
  // Once every die has landed the result stays up a moment, then the show closes by itself.
  const linger = initiativeLinger(rolls.length);
  const closeLatest = useRef(onClose);
  closeLatest.current = onClose;
  useEffect(() => {
    if (!allDone) return;
    const timer = window.setTimeout(() => closeLatest.current(), linger);
    return () => window.clearTimeout(timer);
  }, [allDone]);
  // A tie throws the tied dice again a moment after the tray comes to rest.
  useEffect(() => {
    if (flying || skipped) return;
    const tied = rolls.map((_, i) => i).filter((i) => landed(i) && stage[i]! < rolls[i]!.values.length - 1);
    if (!tied.length) return;
    const timer = window.setTimeout(() => setStage((s) => s.map((x, j) => (tied.includes(j) ? x + 1 : x))), 900);
    return () => window.clearTimeout(timer);
  }, [stage, landedStage, flying, skipped]);

  // Each throw of the d20s is heard (a skip shows every result without a sound).
  useEffect(() => {
    if (tosses.length > 0 && !tosses.at(-1)!.still) playSound("dice");
  }, [tosses.length]);

  const skip = () => {
    const last = rolls.map((r) => r.values.length - 1);
    setSkipped(true);
    setStage(last);
    setLandedStage(last);
    setTosses((t) => [...t, toss([], rolls.map((_, i) => i), last, true)]);
  };
  // Only thrown dice land; dice that were lying in the tray had landed already.
  const land = (t: D20Toss, k: number) => {
    if (k < t.thrown) setLandedStage((l) => l.map((x, j) => (j === t.owners[k] ? Math.max(x, t.stages[k]!) : x)));
  };
  /** The throw that last threw each player's die: only that one draws it. */
  const lastToss = rolls.map((_, i) => tosses.findLastIndex((t) => t.owners.includes(i)));
  return (
    <div className="roll-show initiative-show" role="dialog" aria-label="Initiative" data-done={allDone ? "true" : undefined} onClick={allDone ? onClose : undefined}>
      <div className="panel sheet initiative-panel" onClick={(e) => e.stopPropagation()}>
        <h2>Initiative</h2>
        <p className="muted small">Each player rolls a d20; the highest goes first.</p>
        <div className="initiative-stage">
          <Canvas className="scene-canvas" frameloop="demand" shadows camera={{ position: [0, 9, 10], fov: 34 }} dpr={[1, 2]}>
            <TraySet halfX={tray.halfX} halfZ={tray.halfZ} />
            <FrameView halfWidth={tray.halfX + WALL_THICK} halfDepth={tray.halfZ + WALL_THICK} height={0.5} pitch={1.0} />
            {tosses.map((t, n) =>
              t.owners.some((i) => lastToss[i] === n) ? (
                <ThrownDice
                  key={n}
                  dice={t.dice}
                  frameCount={t.frameCount}
                  draw={(k) => <D20Die color={names.playerColor(rolls[t.owners[k]!]!.player)} />}
                  still={reduced || t.still}
                  hidden={t.owners.map((i) => lastToss[i] !== n)}
                  onLanded={(k) => land(t, k)}
                />
              ) : null,
            )}
          </Canvas>
        </div>
        <div className="initiative-players">
          {/* In seat order while the dice roll, so the list gives nothing away, then the highest first. */}
          {(allDone ? highestFirst(rolls) : rolls).map((r) => {
            const i = rolls.indexOf(r);
            const s = stage[i]!;
            // Every roll that has landed: the first, then any tie-breakers.
            const totals = rollTotals(r).slice(0, landed(i) ? s + 1 : Math.max(0, s));
            return (
              <div key={r.player} className="initiative-player" data-player={r.player}>
                <span className="initiative-name" title={names.player(r.player)}>
                  <span className="swatch" style={{ background: names.playerColor(r.player) }} /> {names.player(r.player)}
                </span>
                {together && !event ? (
                  mayRoll(r.player) && !ready.includes(r.player) ? (
                    <button type="button" className="primary" aria-label={`Roll for ${names.player(r.player)}`} disabled={busy} onClick={() => onRoll(r.player)}>
                      Roll
                    </button>
                  ) : (
                    <span className="initiative-value" data-ready={ready.includes(r.player) ? "true" : undefined}>
                      {ready.includes(r.player) ? "ready" : "waiting to roll"}
                    </span>
                  )
                ) : (
                  <span className="initiative-value" data-value={totals.at(-1)}>
                    {totals.length === 0 ? "rolling..." : totals.length === 1 && r.bonus ? `${r.values[0]} + ${r.bonus} = ${totals[0]}` : null}
                    {(totals.length > 1 || !r.bonus) && <RollTotals totals={totals} />}
                    {totals.length > 0 && !finished(i) ? ", tied: rolling again" : ""}
                  </span>
                )}
              </div>
            );
          })}
        </div>
        {!event ? (
          <p className="muted small">The dice roll once every player has rolled.</p>
        ) : allDone ? (
          <>
            <LingerBar ms={linger} />
            <button type="button" className="primary" onClick={onClose}>
              Continue
            </button>
          </>
        ) : (
          <button type="button" onClick={skip}>
            Skip
          </button>
        )}
      </div>
    </div>
  );
}
