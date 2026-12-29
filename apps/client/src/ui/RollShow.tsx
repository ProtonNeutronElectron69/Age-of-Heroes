import { Canvas } from "@react-three/fiber";
import { LEVEL_HEIGHT, findFigure, unitCard, type GameEvent, type GameState, type PlayerId, type RulesContext } from "@aoh/rules";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { Names } from "../describe";
import type { AttackRoll } from "../fight";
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
 * skip waits for every player: the play screen decides). An attack's dice follow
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
export const diceRoom = (mode: Exclude<DiceShow, "none">, height: number): number => (mode === "scene" ? Math.min(height * 0.3, 320) + 110 : 340);

/** How long the initiative result stays up once every die has landed, before the show closes by itself. */
const INITIATIVE_LINGER_MS = 2600;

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

/** The result line: hits in red, blocks in blue, wounds in orange. */
function resultText(roll: AttackRoll) {
  const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
  return (
    <>
      <span className="result-hits">{plural(roll.hits, "hit")}</span>, <span className="result-blocks">{plural(roll.blocks, "block")}</span>:{" "}
      <span className="result-wounds">{roll.wounds > 0 ? plural(roll.wounds, "wound") : "no damage"}</span>
    </>
  );
}

/** A unit's model for the scene, standing on the table at one end of the tray, turned to face the other end. */
function SceneModel({ figureId, state, ctx, names, x, yaw }: { figureId: string; state: GameState; ctx: RulesContext; names: Names; x: number; yaw: number }) {
  const hit = findFigure(state, figureId);
  if (!hit) return null;
  const card = unitCard(hit.unit, ctx)!;
  return (
    <group position={[x, -FELT_HEIGHT, -0.4]} rotation={[0, yaw, 0]} scale={figureScale(card.height, card.footprint)}>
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

function SceneCard({ figureId, state, ctx, names, side }: { figureId: string; state: GameState; ctx: RulesContext; names: Names; side: string }) {
  const hit = findFigure(state, figureId);
  if (!hit) return null;
  const card = unitCard(hit.unit, ctx)!;
  return (
    <div className={`scene-card ${side}`}>
      <HexCard card={card} ownerColor={names.playerColor(hit.unit.owner)} wounds={hit.figure.wounds} />
    </div>
  );
}

/** One attack (or a command's several, in turn) as the full scene or as dice only. */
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
  rolls: readonly AttackRoll[];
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
  const roll = rolls[index]!;
  const attackDown = landed.attack >= roll.attack.length;
  const defenseDown = landed.defense >= roll.defense.length;
  const done = attackDown && defenseDown;
  // The throw is worked out once per roll; the same roll always tumbles the same way.
  const thrown = useMemo(() => throwDice(roll.attack, roll.defense, rollSeed(roll, index)), [roll, index]);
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
  const title = attackTitle(roll, names);
  const { halfX, halfZ } = thrown.tray;
  const attacker = full ? figureReach(roll.attackerId, state, ctx) : null;
  const defender = full ? figureReach(roll.targetId, state, ctx) : null;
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
      {full && <SceneCard figureId={roll.attackerId} state={state} ctx={ctx} names={names} side="attacker" />}
      <div className="scene-stage">
        <div className="scene-title">{title}</div>
        <Canvas key={index} className="scene-canvas" frameloop="demand" shadows camera={{ position: [0, 9, 10], fov: full ? 30 : 34 }} dpr={[1, 2]}>
          <TraySet halfX={halfX} halfZ={halfZ} />
          <FrameView halfWidth={halfWidth} halfDepth={halfZ + WALL_THICK} height={full ? tallest : 0.5} pitch={full ? 0.6 : 1.0} aim={[0, full ? tallest * 0.3 : 0, full ? 0.1 : 0]} />
          {full && <SceneModel figureId={roll.attackerId} state={state} ctx={ctx} names={names} x={attackerX} yaw={Math.PI / 2 - 0.5} />}
          {full && <SceneModel figureId={roll.targetId} state={state} ctx={ctx} names={names} x={defenderX} yaw={-Math.PI / 2 + 0.5} />}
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
        <div className="scene-faces">
          {/* Each side's faces show once its dice have landed, so the text does not give the roll away. */}
          <span>Attack: {!roll.attack.length ? "no dice" : attackDown ? roll.attack.join(", ") : "rolling..."}</span>
          <span>Defense: {!roll.defense.length ? "no dice" : defenseDown ? roll.defense.join(", ") : attackDown ? "rolling..." : "waiting"}</span>
        </div>
        <div className={`scene-result ${roll.wounds > 0 ? "hit" : "miss"}`} hidden={!done}>
          {resultText(roll)}
        </div>
        <div className="scene-hint">{rolls.length > 1 ? `Roll ${index + 1} of ${rolls.length}. ` : ""}{hint}</div>
      </div>
      {full && <SceneCard figureId={roll.targetId} state={state} ctx={ctx} names={names} side="defender" />}
    </div>
  );
}

/** A seed for a roll's throw, from the roll itself, so every player sees the same tumble. */
function rollSeed(roll: AttackRoll, index: number): number {
  let h = 2166136261 + index;
  for (const ch of `${roll.attackerId}|${roll.targetId}|${roll.attack.join("")}|${roll.defense.join("")}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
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
 * Initiative: a d20 for each player. On one device the dice are thrown by themselves, one by one;
 * online each player clicks to roll their own (`onRoll`). The dice are thrown into the same tray
 * as an attack's, each in its player's colour, from the left and the right in turn by seat, and
 * land on the values the rules rolled; a tie throws the tied dice again.
 *
 * One throw is in the tray at a time: a die rolled while others are still tumbling waits for them
 * to settle, then is thrown in among the dice already lying there, which it can knock about
 * without turning any onto another number. A skip throws every die again at once, shown already landed.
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
  mayRoll,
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
  /** Whether the player clicks to roll here (online: this device's own player); everyone else's die is thrown by itself. */
  mayRoll: (player: PlayerId) => boolean;
  onClose: () => void;
}) {
  const reduced = useReducedMotion();
  const together = onRoll !== undefined;
  const rolls: readonly { player: PlayerId; values: readonly number[]; bonus?: number }[] =
    event?.rolls ?? players.map((player) => ({ player, values: [] as number[] }));
  const tray = useMemo(() => trayFor(rolls.length * 2), [rolls.length]);
  /** For each player, which of their values their die is to show (-1 before it is rolled), and which has landed. */
  const [stage, setStage] = useState<number[]>(() => rolls.map(() => -1));
  const [landedStage, setLandedStage] = useState<number[]>(() => rolls.map(() => -1));
  const [tosses, setTosses] = useState<D20Toss[]>([]);
  /** Skipped: every die shows its last value at once. */
  const [skipped, setSkipped] = useState(false);
  const roll = (i: number) => setStage((s) => (s[i] !== -1 ? s : s.map((x, j) => (j === i ? 0 : x))));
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

  // Hot-seat: the rules have rolled already, and the dice are thrown by themselves, in seat order.
  useEffect(() => {
    if (together) return;
    const timers = rolls.flatMap((r, i) => (mayRoll(r.player) ? [] : [window.setTimeout(() => roll(i), 700 + i * 400)]));
    return () => timers.forEach((t) => window.clearTimeout(t));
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
  const closeLatest = useRef(onClose);
  closeLatest.current = onClose;
  useEffect(() => {
    if (!allDone) return;
    const timer = window.setTimeout(() => closeLatest.current(), INITIATIVE_LINGER_MS);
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
          {rolls.map((r, i) => {
            const s = stage[i]!;
            const value = landed(i) ? r.values[s] : null;
            return (
              <div key={r.player} className="initiative-player" data-player={r.player}>
                <span className="swatch" style={{ background: names.playerColor(r.player) }} /> {names.player(r.player)}
                {together && !event ? (
                  mayRoll(r.player) && !ready.includes(r.player) ? (
                    <button type="button" className="primary" disabled={busy} onClick={() => onRoll(r.player)}>
                      Roll for {names.player(r.player)}
                    </button>
                  ) : (
                    <span className="initiative-value" data-ready={ready.includes(r.player) ? "true" : undefined}>
                      {ready.includes(r.player) ? "ready" : "waiting to roll"}
                    </span>
                  )
                ) : s < 0 && mayRoll(r.player) && !together ? (
                  <button type="button" className="primary" onClick={() => roll(i)}>
                    Roll for {names.player(r.player)}
                  </button>
                ) : (
                  <span className="initiative-value" data-value={value ?? undefined}>
                    {value == null ? "rolling..." : r.bonus ? `${value} + ${r.bonus} = ${value + r.bonus}` : value}
                    {value !== null && s < r.values.length - 1 ? ", tied: rolling again" : ""}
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
            <p className="roll-result">
              <strong>{names.player(event!.order[0]!)}</strong> goes first
              {event!.order.length > 2 ? `, then ${event!.order.slice(1).map((p) => names.player(p)).join(", then ")}` : ""}.
            </p>
            <div className="initiative-linger" aria-hidden="true">
              <span style={{ "--linger": `${INITIATIVE_LINGER_MS}ms` } as CSSProperties} />
            </div>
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
