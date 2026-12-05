import {
  BLUFF_TOKEN,
  battleTally,
  livingUnitsOf,
  tokenIdsFor,
  tokensToPlace,
  viewFor,
  type DieFace,
  type GameEvent,
  type GameState,
  type PlayerId,
  type RulesContext,
  type TokenAssignment,
  type TokenId,
} from "@aoh/rules";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { describeEvent, type Names } from "../describe";

// ---------------------------------------------------------------------------
// Pass-the-device screen

export function PassScreen({ name, color, onReady }: { name: string; color: string; onReady: () => void }) {
  return (
    <div className="overlay pass-screen" role="dialog" aria-modal="true" aria-label={`Pass to ${name}`}>
      <div className="panel pass-card" style={{ borderColor: color }}>
        <p className="muted">Pass the device to</p>
        <h2 className="pass-name" style={{ color }}>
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
  const choose = (t: TokenId, unitId: string) => {
    // A second click takes the token off again.
    if (assigned[t] === unitId) {
      const { [t]: _off, ...rest } = assigned;
      return setAssigned(rest);
    }
    const next: TokenAssignment = { ...assigned, [t]: unitId };
    // A unit holds one token: the one it had goes back.
    if (spread) for (const other of ids) if (other !== t && next[other] === unitId) delete next[other];
    setAssigned(next);
  };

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
            ? `Each unit holds one token. With ${needed} unit${needed === 1 ? "" : "s"} left, place ${needed} token${needed === 1 ? "" : "s"}; the rest stay off, and a turn whose token is off is skipped.`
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
                    onClick={() => choose(t, u.id)}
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

export function RoundBar({ state, ctx, names }: { state: GameState; ctx: RulesContext; names: Names }) {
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
        {state.pointGoal !== undefined ? `, first to ${state.pointGoal}` : ""}
      </span>
      <ol className="initiative">
        {order.map((id) => {
          const p = state.players.find((x) => x.id === id)!;
          const shown = view.tokens[id] ?? {};
          return (
            <li key={id} className={`${active?.player === id ? "active" : ""} ${p.eliminated ? "out" : ""}`} style={{ "--player": p.color } as CSSProperties}>
              <span className="swatch" style={{ background: p.color }} />
              <span>{names.player(id)}</span>
              {points?.[id] && (
                <span className="score" aria-label={`${names.player(id)}'s score`} title={`Won ${points[id].won}, lost ${points[id].lost}`}>
                  {points[id].won - points[id].lost}
                </span>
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

/**
 * Shows the dice from the latest command: attacks, swamp, lava and ice rolls,
 * ability rolls and the initiative roll. It stays up until it is closed or the
 * next command replaces it.
 */
export function DiceOverlay({ events, names, stamp }: { events: readonly GameEvent[]; names: Names; stamp: number }) {
  const rolls = events.filter(
    (e) => e.type === "attackRolled" || e.type === "terrainRoll" || e.type === "abilityRoll" || e.type === "initiativeRolled",
  );
  const [dismissed, setDismissed] = useState<number | null>(null);
  if (rolls.length === 0 || dismissed === stamp) return null;

  return (
    <div className="panel dice-overlay" role="status" aria-label="Dice">
      <button type="button" className="dice-close" aria-label="Close dice" onClick={() => setDismissed(stamp)}>
        ×
      </button>
      {rolls.map((e, i) => {
        if (e.type === "initiativeRolled") {
          return (
            <div key={i} className="roll initiative-roll">
              <div className="roll-title">Initiative</div>
              <div className="initiative-dice">
                {e.rolls.map((r) => (
                  <span key={r.player} className="initiative-entry">
                    <span className="swatch" style={{ background: names.playerColor(r.player) }} />
                    {names.player(r.player)}
                    {r.values.map((v, j) => (
                      <span key={j} className={`d20 ${j < r.values.length - 1 ? "d20-reroll" : ""}`} title={j < r.values.length - 1 ? "Tied: rolled again" : undefined}>
                        {v}
                      </span>
                    ))}
                  </span>
                ))}
              </div>
              <div className="roll-result">
                <strong>{names.player(e.order[0]!)}</strong> goes first
                {e.order.length > 2 ? `, then ${e.order.slice(1).map((p) => names.player(p)).join(", then ")}` : ""}.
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

export function EventLog({ events, names }: { events: readonly GameEvent[]; names: Names }) {
  const lines = useMemo(
    () => events.map((e) => describeEvent(e, names)).filter((l): l is string => l !== null).slice(-80),
    [events, names],
  );
  const end = useRef<HTMLLIElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [lines.length]);
  return (
    <section className="panel event-log" aria-label="Game log">
      <h2>Log</h2>
      <ol className="log-lines">
        {lines.map((l, i) => (
          <li key={i} ref={i === lines.length - 1 ? end : undefined}>
            {l}
          </li>
        ))}
      </ol>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Hot keys

/** The play screen's keys and mouse controls, as [what to press, what it does]. */
export function hotKeys(online: boolean): readonly (readonly [string, string])[] {
  return [
    ["Left drag", "Turn the camera"],
    ["Right drag", "Move the camera"],
    ["WASD", "Move the camera"],
    ["Wheel", "Zoom"],
    ["Middle click", "Terrain of a hex"],
    ["1 to 4", "Pick a squad figure"],
    ["R", "Turn a figure; while hovering a move, a big one's end facing"],
    ["E", "Eye view (arrows look)"],
    ["H", "Find the chosen figure"],
    ["Space", "End the turn"],
    ["C", "Show or hide the unit card"],
    ["T", "Models or tokens"],
    ["B", "Detailed or classic look"],
    ["Esc", "Stop aiming a blast"],
    ...(online ? ([["P", "Ping the spot under the pointer"]] as const) : []),
  ];
}

/** The hot keys as a short two-column list (the Keys tab of the play screen's drawer). */
export function HotKeys({ online }: { online: boolean }) {
  return (
    <dl className="keys-list" aria-label="Hot keys">
      {hotKeys(online).map(([key, does]) => (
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
  onClose,
}: {
  state: GameState;
  ctx: RulesContext;
  names: Names;
  onNewGame: () => void;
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
      <div className="panel game-over">
        <h2>{winners.length === 0 ? "Nobody wins" : `${winners.join(" and ")} ${winners.length > 1 ? "share the win" : "wins"}!`}</h2>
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
          <button type="button" className="primary" onClick={onNewGame}>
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
