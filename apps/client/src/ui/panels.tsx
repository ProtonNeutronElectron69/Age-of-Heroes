import { highestFirst, initiativeLinger, rollTotals, rollsShown, type AbilityDice } from "@aoh/content";
import type { CpuPause } from "../cpu/usePause";
import {
  BLUFF_TOKEN,
  DEFAULT_BATTLE_SCORE,
  battleTally,
  findFigure,
  livingUnitsOf,
  tokenIdsFor,
  tokensInOrder,
  tokensToPlace,
  tuningOf,
  viewFor,
  type DieFace,
  type GameEvent,
  type GameState,
  type PlayerId,
  type RulesContext,
  type TokenAssignment,
  type TokenId,
} from "@aoh/rules";
import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type ReactNode, type SyntheticEvent } from "react";
import { createPortal } from "react-dom";
import { logEntry, type LogEntry, type LogKind, type LogLook, type Names } from "../describe";
import { placeToken } from "./placeToken";

// ---------------------------------------------------------------------------
// Pass-the-device screen

export function PassScreen({ name, color, onReady }: { name: string; color: string; onReady: () => void }) {
  return (
    <div className="overlay pass-screen" role="dialog" aria-modal="true" aria-label={`Pass to ${name}`}>
      <div className="panel sheet pass-card" style={{ "--player": color } as CSSProperties}>
        <p className="muted">Pass the device to</p>
        <h2 className="sheet-title pass-name">
          <span className="swatch" style={{ background: color }} />
          {name}
        </h2>
        <p className="muted small">Everyone else, look away while {name} places their activation tokens.</p>
        <button type="button" className="primary" onClick={onReady} autoFocus>
          I am {name}: show my units
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Secret token placement

export function TokenPanel({
  state,
  player,
  names,
  onSubmit,
}: {
  state: GameState;
  player: PlayerId;
  names: Names;
  onSubmit: (tokens: TokenAssignment) => void;
}) {
  const units = livingUnitsOf(state, player);
  const [assigned, setAssigned] = useState<TokenAssignment>({});
  /** Newer games: one token per unit, and as many tokens as there are units, up to the player's tokens. */
  const spread = state.config.tokenRule === "onePerUnit";
  const ids = tokenIdsFor(state, player);
  const numbered = ids.length - 1;
  const needed = tokensToPlace(state, player);
  const count = ids.filter((t) => assigned[t]).length;
  const complete = spread ? count === needed : ids.every((t) => assigned[t]);
  /** Fewer units than tokens: 1 goes down before 2, 2 before 3 and so on, so the highest numbers stay off. */
  const inOrder = tokensInOrder(state, player);
  const after = (t: TokenId, unitId: string) => placeToken(assigned, t, unitId, ids, spread, inOrder);

  return (
    <section className="panel token-panel" aria-label="Place activation tokens">
      <h2>{names.player(player)}: place your tokens</h2>
      <p className="muted small">
        {numbered === 1
          ? "Token 1 decides which unit acts on your turn this round."
          : `Tokens 1 to ${numbered} decide which unit acts on each of your ${numbered} turns this round.`}{" "}
        X is a bluff.{" "}
        {!spread
          ? "One unit can hold several tokens."
          : needed < ids.length
            ? `Each unit holds one token. With ${needed} unit${needed === 1 ? "" : "s"} left, place ${needed} token${needed === 1 ? "" : "s"}${inOrder ? (needed === 1 ? ": the 1" : ", 1 before 2 and so on; X can go on once the 1 is down") : ""}. The rest stay off, and a turn whose token is off is skipped.`
            : "Each unit holds one token."}
      </p>
      <table className="token-table">
        <thead>
          <tr>
            <th scope="col">Unit</th>
            {ids.map((t) => (
              <th key={t} scope="col">
                {t}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {units.map((u) => (
            <tr key={u.id}>
              <th scope="row">
                {names.unit(u.id)}
                <span className="muted small"> ({u.figures.filter((f) => !f.destroyed).length} left)</span>
              </th>
              {ids.map((t) => (
                <td key={t}>
                  <button
                    type="button"
                    className={`token-chip ${assigned[t] === u.id ? "on" : ""} ${t === BLUFF_TOKEN ? "bluff" : ""}`}
                    aria-pressed={assigned[t] === u.id}
                    aria-label={`Token ${t} on ${names.unit(u.id)}`}
                    // A token whose turn to go down has not come cannot be chosen yet.
                    disabled={assigned[t] !== u.id && !after(t, u.id)[t]}
                    title={assigned[t] !== u.id && !after(t, u.id)[t] ? "Place the lower numbers first" : undefined}
                    onClick={() => setAssigned(after(t, u.id))}
                  >
                    {t}
                  </button>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <button
        type="button"
        className="primary"
        disabled={!complete}
        onClick={() => complete && onSubmit(assigned as TokenAssignment)}
      >
        {complete
          ? "Lock in tokens"
          : spread
            ? `Place ${needed - count} more token${needed - count === 1 ? "" : "s"}`
            : `Place ${ids.filter((t) => !assigned[t]).join(", ")}`}
      </button>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Round and initiative bar

/** Battle scoring: each player's points won and lost, rounded as their score is. */
function battlePoints(state: GameState, ctx: RulesContext): Record<PlayerId, { won: number; lost: number }> | null {
  if (state.config.scoring !== "battle") return null;
  const tally = battleTally(state, ctx);
  return Object.fromEntries(Object.entries(tally).map(([id, t]) => [id, { won: Math.round(t.won), lost: Math.round(t.lost) }]));
}

/** Something in the round bar that explains itself in a short tooltip while pointed at or focused. */
function Explained({ className, label, tip, children }: { className: string; label?: string; tip: ReactNode; children: ReactNode }) {
  const [at, setAt] = useState<{ left: number; top: number } | null>(null);
  const tipId = useId();
  const show = (e: SyntheticEvent<HTMLElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    // Under it, kept inside the window.
    const left = Math.min(window.innerWidth - SCORE_TIP_WIDTH - 8, Math.max(8, box.left + box.width / 2 - SCORE_TIP_WIDTH / 2));
    setAt({ left, top: box.bottom + 14 });
  };
  const hide = () => setAt(null);
  return (
    <>
      <span
        className={className}
        {...(label ? { role: "img", "aria-label": label } : {})}
        tabIndex={0}
        aria-describedby={at ? tipId : undefined}
        onMouseEnter={show}
        onMouseLeave={hide}
        onFocus={show}
        onBlur={hide}
      >
        {children}
      </span>
      {at &&
        // Outside the bar, which scrolls sideways and would cut it off.
        createPortal(
          <div id={tipId} className="score-tip" role="tooltip" style={at}>
            {tip}
          </div>,
          document.body,
        )}
    </>
  );
}

/** As wide as `.score-tip` in styles.css. */
const SCORE_TIP_WIDTH = 270;

/** A player's score in the round bar. Pointing at it says what it is made of and when the game ends. */
function Score({ state, ctx, name, won, lost }: { state: GameState; ctx: RulesContext; name: string; won: number; lost: number }) {
  const { loss } = tuningOf(ctx).battleScore ?? DEFAULT_BATTLE_SCORE;
  const { roundLimit } = state.config;
  const ends = [state.pointGoal !== undefined && `when a score reaches ${state.pointGoal}`, roundLimit && `after round ${roundLimit}`].filter(Boolean).join(" or ");
  return (
    <Explained
      className="score"
      label={`${name}'s score: ${won - lost}`}
      tip={
        <>
          <strong>
            {name}'s score: {won - lost}
          </strong>
          <dl>
            <dt>Won</dt>
            <dd className="amount">{won}</dd>
            <dd>for enemy figures destroyed</dd>
            <dt>Lost</dt>
            <dd className="amount">{lost}</dd>
            <dd>for own figures lost, at {Math.round(loss * 100)}%</dd>
          </dl>
          <p>The game ends {ends || "when one army is left"}. The best score wins.</p>
        </>
      }
    >
      {won - lost}
    </Explained>
  );
}

export function RoundBar({
  state,
  ctx,
  names,
  presence,
  pause,
}: {
  state: GameState;
  ctx: RulesContext;
  names: Names;
  /** Online: whether each player is connected ("on") or has gone ("away"); left out on one device. */
  presence?: (playerId: string) => "on" | "away" | undefined;
  /** With CPU players in the game: the button that pauses them. */
  pause?: CpuPause | null;
}) {
  const view = viewFor(state, null);
  const order = state.initiative ?? state.players.filter((p) => !p.eliminated).map((p) => p.id);
  const active = state.active;
  const points = useMemo(() => battlePoints(state, ctx), [state, ctx]);
  return (
    <div className="panel round-bar" aria-label="Round status">
      <span className="round-label">
        Round {state.round}
        {state.config.roundLimit ? ` of ${state.config.roundLimit}` : ""}
        {active ? `, turn ${active.token}` : ""}
        {state.pointGoal !== undefined && (
          <>
            {", "}
            <Explained
              className="point-goal"
              tip={
                <>
                  <strong>Point goal: {state.pointGoal}</strong>
                  <p>The game ends when a turn finishes with a score of {state.pointGoal} or more. The best score wins.</p>
                </>
              }
            >
              first to {state.pointGoal}
            </Explained>
          </>
        )}
      </span>
      <ol className="initiative">
        {order.map((id) => {
          const p = state.players.find((x) => x.id === id)!;
          const shown = view.tokens[id] ?? {};
          return (
            <li key={id} className={`${active?.player === id ? "active" : ""} ${p.eliminated ? "out" : ""}`} style={{ "--player": p.color } as CSSProperties}>
              <span className="swatch" style={{ background: p.color }} />
              <span>{names.player(id)}</span>
              {presence?.(id) && (
                <span className={`presence ${presence(id)}`} role="img" aria-label={presence(id) === "on" ? "connected" : "away"} title={presence(id) === "on" ? "Connected" : "Away"} />
              )}
              {points?.[id] && (
                <Score state={state} ctx={ctx} name={names.player(id)} won={points[id].won} lost={points[id].lost} />
              )}
              <span className="revealed">
                {tokenIdsFor(state, id).filter((t) => t !== BLUFF_TOKEN).map((t) => (
                  <span key={t} className={`mini-token ${shown[t] ? "shown" : ""}`} title={shown[t] ? names.unit(shown[t]!) : "Hidden"}>
                    {t}
                  </span>
                ))}
              </span>
            </li>
          );
        })}
      </ol>
      {pause && (pause.toggle || pause.paused) && (
        <button
          type="button"
          className={`cpu-pause${pause.paused ? " paused" : ""}`}
          aria-pressed={pause.paused}
          disabled={!pause.toggle}
          title={pause.paused ? "Let the CPU players go on (K)" : "Hold the CPU players while you look around the board and read cards (K)"}
          // Let go of the focus, or the next press of Space would take it as a click.
          onClick={(e) => {
            e.currentTarget.blur();
            pause.toggle?.();
          }}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            {pause.paused ? <path d="M7 4l13 8-13 8Z" /> : <path d="M6 4h4v16H6ZM14 4h4v16h-4Z" />}
          </svg>
          {pause.paused ? "Resume CPUs" : "Pause CPUs"}
        </button>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Dice results

export function Die({ face, kind }: { face: DieFace; kind: "attack" | "defense" }) {
  return (
    <span className={`die die-${face} die-${kind}`} title={face}>
      {face === "skull" && (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 3c-4.4 0-8 3.2-8 7.4 0 2.5 1.3 4.6 3.3 5.9V19c0 .6.4 1 1 1h1.2v-2h1.5v2h2v-2h1.5v2h1.2c.6 0 1-.4 1-1v-2.7c2-1.3 3.3-3.4 3.3-5.9C20 6.2 16.4 3 12 3Zm-3.2 9.6a1.8 1.8 0 1 1 0-3.6 1.8 1.8 0 0 1 0 3.6Zm6.4 0a1.8 1.8 0 1 1 0-3.6 1.8 1.8 0 0 1 0 3.6Z" />
        </svg>
      )}
      {face === "shield" && (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5l-8-3Z" />
        </svg>
      )}
    </span>
  );
}

/** The initiative result stays up at least this long before it goes by itself, longer with more players; its fade (styles.css) ends then too. */
const INITIATIVE_STRIP_MS = 5000;

/**
 * Shows the dice from the latest command: attacks, swamp, lava and ice rolls,
 * ability rolls (d20s, and defense dice as for Quake Stomp) and the initiative roll. It stays up until it is closed or the
 * next command replaces it, but for the initiative roll, which fades by itself (the log keeps it).
 */
export function DiceOverlay({ events, names, stamp }: { events: readonly GameEvent[]; names: Names; stamp: number }) {
  // Everyone who rolled for one use of an ability (Quake Stomp) is one entry, where the first of them rolled.
  const abilityDice = rollsShown(events).filter((r): r is AbilityDice => r.type === "abilityDice");
  const rolls = events.flatMap((e): (AbilityDice | Extract<GameEvent, { type: "attackRolled" | "terrainRoll" | "abilityRoll" | "initiativeRolled" }>)[] => {
    if (e.type === "attackRolled" || e.type === "terrainRoll" || e.type === "abilityRoll" || e.type === "initiativeRolled") return [e];
    return e.type === "abilityUsed" && e.defense ? abilityDice.filter((r) => r.targets[0]!.defense === e.defense) : [];
  });
  const [dismissed, setDismissed] = useState<number | null>(null);
  const passing = rolls.length > 0 && rolls.every((e) => e.type === "initiativeRolled");
  const stay = Math.max(INITIATIVE_STRIP_MS, ...rolls.map((e) => (e.type === "initiativeRolled" ? initiativeLinger(e.rolls.length) : 0)));
  useEffect(() => {
    if (!passing) return;
    const timer = window.setTimeout(() => setDismissed(stamp), stay);
    return () => window.clearTimeout(timer);
  }, [passing, stamp, stay]);
  if (rolls.length === 0 || dismissed === stamp) return null;

  return (
    <div className={`panel sheet dice-overlay${passing ? " passing" : ""}`} role="status" aria-label="Dice" style={passing ? ({ "--stay": `${stay}ms` } as CSSProperties) : undefined}>
      <button type="button" className="dice-close" aria-label="Close dice" onClick={() => setDismissed(stamp)}>
        ×
      </button>
      {rolls.map((e, i) => {
        if (e.type === "initiativeRolled") {
          return (
            <div key={i} className="roll initiative-roll">
              <div className="roll-title">Initiative</div>
              <div className="initiative-dice">
                {highestFirst(e.rolls).map((r) => (
                  <span key={r.player} className="initiative-entry">
                    <span className="swatch" style={{ background: names.playerColor(r.player) }} />
                    {names.player(r.player)}
                    {/* A player who tied has a die for each roll, the tie-breaker last. */}
                    {rollTotals(r).map((total, n) => (
                      <span key={n} className={`d20${n < r.values.length - 1 ? " roll-before" : ""}`} title={r.bonus ? `${r.values[n]} + ${r.bonus}` : undefined}>{total}</span>
                    ))}
                  </span>
                ))}
              </div>
            </div>
          );
        }
        if (e.type === "abilityRoll") {
          return (
            <div key={i} className="roll">
              <span className="d20">{e.roll}</span>
              <span>
                {names.figure(e.figureId)}: {names.ability(e.figureId, e.ability)}
                {e.targetId !== e.figureId ? ` on ${names.figure(e.targetId)}` : ""}, needs {e.needed}:{" "}
                <strong>{e.success ? "success" : "no effect"}</strong>
              </span>
            </div>
          );
        }
        if (e.type === "abilityDice") {
          return (
            <div key={i} className="roll">
              <div className="roll-title">
                {names.figure(e.figureId)}: {names.ability(e.figureId, e.ability)}
              </div>
              <div className="ability-dice">
                {e.targets.map((t) => (
                  <span key={t.id}>
                    {t.defense.map((f, j) => (
                      <Die key={j} face={f} kind="defense" />
                    ))}
                    <span>
                      {names.figure(t.id)}: <strong>{t.wounds > 0 ? `${t.wounds} wound${t.wounds === 1 ? "" : "s"}` : "no damage"}</strong>
                    </span>
                  </span>
                ))}
              </div>
            </div>
          );
        }
        if (e.type === "terrainRoll") {
          const result =
            e.outcome === "destroyed" ? "destroyed" : e.outcome === "slipped" ? "slips" : e.outcome === "wounded" ? "wounded" : "safe";
          return (
            <div key={i} className="roll">
              <span className="d20">{e.roll}</span>
              <span>
                {names.figure(e.figureId)} on {names.terrain(e.terrain)}: <strong>{result}</strong>
              </span>
            </div>
          );
        }
        if (e.type !== "attackRolled") return null;
        return (
          <div key={i} className="roll">
            <div className="roll-title">
              {e.source === "fall"
                ? `${names.figure(e.targetId)} falls`
                : e.source === "swamp"
                  ? `Swamp vs ${names.figure(e.targetId)}`
                  : e.source === "passingStrike"
                    ? `${names.figure(e.attackerId!)} strikes ${names.figure(e.targetId)} as it leaves`
                    : e.ability
                      ? `${names.figure(e.attackerId!)}: ${names.ability(e.attackerId!, e.ability)} on ${names.figure(e.targetId)}`
                      : `${names.figure(e.attackerId!)} vs ${names.figure(e.targetId)}`}
            </div>
            {e.notes && e.notes.length > 0 && <div className="muted small">{e.notes.join(", ")}</div>}
            <div className="dice-row rolling">
              {e.attack.map((f, j) => (
                <Die key={`a${j}`} face={f} kind="attack" />
              ))}
            </div>
            <div className="dice-row rolling">
              {e.defense.length === 0 ? <span className="muted small">No defense dice</span> : null}
              {e.defense.map((f, j) => (
                <Die key={`d${j}`} face={f} kind="defense" />
              ))}
            </div>
            <div className={`roll-result ${e.wounds > 0 ? "hit" : "miss"}`}>
              {e.hits} hit{e.hits === 1 ? "" : "s"}, {e.blocks} block{e.blocks === 1 ? "" : "s"}:{" "}
              <strong>{e.wounds > 0 ? `${e.wounds} wound${e.wounds === 1 ? "" : "s"}` : "no damage"}</strong>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Game log

/** The most lines the log shows; older ones scroll away. */
const LOG_LINES = 80;
/** What the log can show: everything, or only attacks or moves. Round headings always show. */
const LOG_FILTERS: readonly { readonly id: LogKind | "all"; readonly label: string }[] = [
  { id: "all", label: "All" },
  { id: "attack", label: "Attacks" },
  { id: "move", label: "Moves" },
];

/**
 * The game log: a heading for each round, then a line for each thing that happened, marked in
 * its player's colour. A line with a place on the board is a button that turns the camera there.
 */
export function EventLog({
  events,
  names,
  state,
  onLook,
}: {
  events: readonly GameEvent[];
  names: Names;
  state: GameState;
  onLook?: (look: LogLook) => void;
}) {
  const [filter, setFilter] = useState<LogKind | "all">("all");
  const entries = useMemo(() => {
    const all: { entry: LogEntry; key: number }[] = [];
    events.forEach((e, key) => {
      const entry = logEntry(e, names);
      if (entry && (filter === "all" || entry.kind === "round" || entry.kind === filter)) all.push({ entry, key });
    });
    return all.slice(-LOG_LINES);
  }, [events, names, filter]);
  const end = useRef<HTMLLIElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [entries.length, filter]);
  // Made taller or shorter (the drawer's grip, or a smaller window), the log still ends on its newest line.
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const box = list.current?.closest(".drawer-body");
    if (!box || typeof ResizeObserver === "undefined") return;
    const watch = new ResizeObserver(() => end.current?.scrollIntoView({ block: "end" }));
    watch.observe(box);
    return () => watch.disconnect();
  }, []);
  /** A line can show its place while it has a spot, or one of its figures is still on the board. */
  const canLook = (look: LogLook | null): look is LogLook => !!look && (!!look.at || !!look.figures?.some((id) => findFigure(state, id)?.figure.position));
  return (
    <section className="panel event-log" aria-label="Game log">
      <h2>Log</h2>
      <div className="segmented log-filter" role="radiogroup" aria-label="Show in the log">
        {LOG_FILTERS.map((f) => (
          <button key={f.id} type="button" role="radio" aria-checked={filter === f.id} className={filter === f.id ? "on" : ""} onClick={() => setFilter(f.id)}>
            {f.label}
          </button>
        ))}
      </div>
      <ol className="log-lines" ref={list}>
        {entries.map(({ entry, key }, i) => {
          const last = i === entries.length - 1 ? end : undefined;
          if (entry.kind === "round") {
            return (
              <li key={key} ref={last} className="log-round">
                {entry.text}
              </li>
            );
          }
          const style = entry.player ? ({ "--who": names.playerColor(entry.player) } as CSSProperties) : undefined;
          return (
            <li key={key} ref={last} className={`log-line${entry.player ? " by" : ""}`} style={style}>
              {onLook && canLook(entry.look) ? (
                <button type="button" className="log-jump" title="Show where this happened" onClick={() => onLook(entry.look!)}>
                  {entry.text}
                </button>
              ) : (
                entry.text
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Turn timer

/** Minutes and seconds, as "4:05". */
export function formatClock(ms: number): string {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

/**
 * The time the turn being played has left (games with a turn timer). `onTimeUp` is called once
 * when it reaches 0 (hot-seat, to end the turn; online the server ends it).
 */
export function TurnClock({ endsAt, onTimeUp }: { endsAt: number; onTimeUp?: () => void }) {
  const [now, setNow] = useState(() => Date.now());
  const fired = useRef(false);
  const timeUp = useRef(onTimeUp);
  timeUp.current = onTimeUp;
  useEffect(() => {
    fired.current = false;
    const tick = () => {
      const t = Date.now();
      setNow(t);
      if (t >= endsAt && !fired.current) {
        fired.current = true;
        timeUp.current?.();
      }
    };
    tick();
    const timer = window.setInterval(tick, 250);
    return () => window.clearInterval(timer);
  }, [endsAt]);
  const left = endsAt - now;
  const tone = left <= 30_000 ? " low" : left <= 60_000 ? " short" : "";
  return (
    <p className={`turn-clock${tone}`} role="timer" aria-label="Time left this turn" title="Time left this turn; when it runs out the turn ends">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="13" r="8" />
        <path d="M12 9v4l3 2M10 3h4" />
      </svg>
      <span>{formatClock(left)}</span>
    </p>
  );
}

// ---------------------------------------------------------------------------
// Hot keys

/** The play screen's keys and mouse controls, as [what to press, what it does]. */
export function hotKeys(online: boolean, cpus = false): readonly (readonly [string, string])[] {
  return [
    ["Left click", "Choose, move (twice for a risky move), or see an enemy's reach"],
    ["Right click", "Attack"],
    ["Left drag", "Turn the camera"],
    ["Right drag", "Move the camera"],
    ["WASD", "Move the camera"],
    ["Wheel", "Zoom"],
    ["Middle click", "Terrain of a hex"],
    ["1 to 4", "Pick a squad figure"],
    ["R", "Turn a figure; for a big one, point at it (then click) or at a move"],
    ["E", "Eye view (arrows look)"],
    ["H", "Find the chosen figure"],
    ["Space", "End the turn"],
    ["U", "Undo the last move"],
    ["C", "Fold or open the unit card"],
    ["T", "Models or tokens"],
    ["N", "Name tags: all, on hover or off"],
    ["B", "Detailed or classic look"],
    ["Esc", "Cancel a risky move, stop aiming a blast, or hide an enemy's reach"],
    ...(cpus ? ([["K", "Pause the CPU players, or let them go on"]] as const) : []),
    ...(online ? ([["P", "Ping the spot under the pointer"]] as const) : []),
  ];
}

/** The hot keys as a short two-column list (the Keys tab of the play screen's drawer). */
export function HotKeys({ online, cpus }: { online: boolean; cpus: boolean }) {
  return (
    <dl className="keys-list" aria-label="Hot keys">
      {hotKeys(online, cpus).map(([key, does]) => (
        <div key={key}>
          <dt>{key}</dt>
          <dd>{does}</dd>
        </div>
      ))}
    </dl>
  );
}

// ---------------------------------------------------------------------------
// Game over

export function GameOver({
  state,
  ctx,
  names,
  onNewGame,
  onSummary,
  onClose,
}: {
  state: GameState;
  ctx: RulesContext;
  names: Names;
  onNewGame: () => void;
  /** Opens the after-game summary (`BattleSummary`). */
  onSummary: () => void;
  onClose: () => void;
}) {
  const result = state.result!;
  const winners = result.winners.map((w) => names.player(w));
  const points = useMemo(() => battlePoints(state, ctx), [state, ctx]);
  const scoreLabel = points ? "Score" : "Points left";
  const why =
    result.reason === "pointGoal"
      ? `A score reached the point goal of ${state.pointGoal} in round ${state.round}.`
      : result.reason === "roundLimit"
        ? `The round limit was reached after round ${state.round}.`
        : points
          ? "Only one army is left. The best score wins."
          : "Last army standing.";
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label="Game over">
      <div className="panel sheet game-over">
        <h2 className="sheet-title">{winners.length === 0 ? "Nobody wins" : `${winners.join(" and ")} ${winners.length > 1 ? "share the win" : "wins"}!`}</h2>
        <p className="muted">{why}</p>
        <table className="scores">
          <thead>
            <tr>
              <th scope="col">Player</th>
              {points && <th scope="col">Won</th>}
              {points && <th scope="col">Lost</th>}
              <th scope="col">{scoreLabel}</th>
            </tr>
          </thead>
          <tbody>
            {state.players.map((p) => (
              <tr key={p.id} className={result.winners.includes(p.id) ? "winner" : ""}>
                <td>
                  <span className="swatch" style={{ background: p.color }} /> {p.name}
                </td>
                {points && <td>{points[p.id]?.won ?? 0}</td>}
                {points && <td>{points[p.id]?.lost ?? 0}</td>}
                <td>{result.scores[p.id]}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="actions">
          <button type="button" className="primary" onClick={onSummary}>
            Battle summary
          </button>
          <button type="button" onClick={onNewGame}>
            New game
          </button>
          <button type="button" onClick={onClose}>
            View battlefield
          </button>
        </div>
      </div>
    </div>
  );
}

export type { TokenId };
