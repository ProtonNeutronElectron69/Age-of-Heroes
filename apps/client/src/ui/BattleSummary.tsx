import { battleTally, type GameEvent, type GameState, type PlayerId, type RulesContext } from "@aoh/rules";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Names } from "../describe";
import { battleSummary, oneIn, type Award, type BattleSummary as Summary, type Roll, type UnitRecord } from "../summary";
import "./summary.css";

/**
 * The after-game summary, opened from the game over panel: the result, award cards, the score
 * through the game, dice luck, a few facts and every unit's record. Worked out by `summary.ts`.
 */
export function BattleSummary({
  state,
  events,
  ctx,
  names,
  onBack,
  onNewGame,
}: {
  state: GameState;
  events: readonly GameEvent[];
  ctx: RulesContext;
  names: Names;
  onBack: () => void;
  onNewGame: () => void;
}) {
  const summary = useMemo(() => battleSummary(state, events, ctx), [state, events, ctx]);
  const result = state.result!;
  const winners = result.winners;
  const ribbon = winners.length === 1 ? names.playerColor(winners[0]!) : "#6a4122";
  const title = winners.length === 0 ? "Nobody wins" : `${winners.map((w) => names.player(w)).join(" and ")} ${winners.length > 1 ? "share the win" : "wins"}!`;
  const points = useMemo(() => (summary.battle ? battleTally(state, ctx) : null), [summary.battle, state, ctx]);
  const back = useRef<HTMLButtonElement>(null);
  useEffect(() => back.current?.focus(), []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      onBack();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onBack]);
  const unitById = useMemo(() => new Map(summary.units.map((u) => [u.id, u])), [summary]);

  return (
    <div className="overlay summary-overlay" role="dialog" aria-modal="true" aria-label="Battle summary">
      <div className="summary-sheet">
        <header className="summary-ribbon" style={{ ["--win" as string]: `color-mix(in srgb, ${ribbon} 78%, #1a0e05)` }}>
          <div>
            <h2>{title}</h2>
            <p>{whyItEnded(state, summary)}</p>
          </div>
          <div className="summary-buttons">
            <button type="button" ref={back} onClick={onBack}>
              Back
            </button>
            <button type="button" className="primary" onClick={onNewGame}>
              New game
            </button>
          </div>
        </header>

        <div className="summary-scores">
          {state.players.map((p) => {
            const t = points?.[p.id];
            const lost = t ? Math.round(t.lost) : 0;
            return (
              <div key={p.id} className={`summary-chip${winners.includes(p.id) ? " winner" : ""}`}>
                <Swatch color={p.color} />
                <b>{p.name}</b>
                <span className="big">{result.scores[p.id]}</span>
                <small>{t ? `score, won ${Math.round(t.won)}, lost ${lost}` : "points left"}</small>
              </div>
            );
          })}
        </div>

        {summary.awards.length > 0 && (
          <section aria-label="Highlights">
            <h3>Highlights</h3>
            <div className="summary-awards">
              {summary.awards.map((a) => (
                <AwardCard key={a.kind} award={a} unit={unitById.get(a.unitId)!} target={a.kind === "deadly" ? unitById.get(a.targetId) : undefined} battle={summary.battle} names={names} />
              ))}
            </div>
          </section>
        )}

        <section className="summary-row">
          <div className="summary-card">
            <h3 id="summary-chart-title">{summary.battle ? "Score through the game" : "Points left through the game"}</h3>
            <div className="summary-legend">
              {state.players.map((p) => (
                <span key={p.id}>
                  <Swatch color={p.color} />
                  {p.name}
                </span>
              ))}
              <span className="muted">Dots along the top: a figure lost</span>
            </div>
            <ScoreChart summary={summary} state={state} names={names} unitById={unitById} />
          </div>
          <div className="summary-card">
            <h3>Dice luck</h3>
            {summary.luck.map((l) => (
              <div key={l.player} className="summary-luck">
                <div className="who">
                  <Swatch color={names.playerColor(l.player)} />
                  {names.player(l.player)}
                </div>
                <LuckMeter label="Skulls" {...l.skulls} />
                <LuckMeter label="Shields" {...l.shields} />
              </div>
            ))}
            <h3>Game facts</h3>
            <dl className="summary-facts">
              <dt>Rounds played</dt>
              <dd>{summary.facts.rounds}</dd>
              <dt>Turns</dt>
              <dd>{summary.facts.turns}</dd>
              <dt>Attacks</dt>
              <dd>{summary.facts.passingStrikes > 0 ? `${summary.facts.attacks} (${plural(summary.facts.passingStrikes, "passing strike")})` : summary.facts.attacks}</dd>
              <PerPlayer label="Figures lost" state={state} values={summary.facts.figuresLost} />
              {state.config.glyphs !== undefined && state.config.glyphs > 0 && <PerPlayer label="Glyphs taken" state={state} values={summary.facts.glyphsTaken} />}
              {(state.config.undos ?? 0) > 0 && <PerPlayer label="Undos used" state={state} values={summary.facts.undos} />}
            </dl>
          </div>
        </section>

        <UnitTable summary={summary} state={state} />
      </div>
    </div>
  );
}

function whyItEnded(state: GameState, summary: Summary): string {
  const reason = state.result!.reason;
  const how =
    reason === "pointGoal"
      ? `A score reached the point goal of ${summary.goal ?? state.pointGoal} in round ${state.round}.`
      : reason === "roundLimit"
        ? `The round limit was reached after round ${state.round}.`
        : "Only one army is left.";
  return summary.battle ? `${how} The best score wins.` : reason === "roundLimit" ? `${how} The most points left wins.` : how;
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function Swatch({ color }: { color: string }) {
  return <span className="sw" style={{ background: color }} aria-hidden="true" />;
}

function PerPlayer({ label, state, values }: { label: string; state: GameState; values: Readonly<Record<PlayerId, number>> }) {
  return (
    <>
      <dt>{label}</dt>
      <dd>
        {state.players.map((p) => (
          <span key={p.id} className="per-player" title={p.name}>
            <Swatch color={p.color} />
            <span className="sr-only">{p.name}</span> {values[p.id] ?? 0}
          </span>
        ))}
      </dd>
    </>
  );
}

// ---------------------------------------------------------------------------
// Award cards

const AWARD_TITLES: Record<Award["kind"], string> = {
  mvp: "Most valuable unit",
  deadly: "Deadliest attack",
  tough: "Toughest",
  lucky: "Luckiest roll",
  unlucky: "Unluckiest roll",
};

const rollText = (r: Roll) => `${plural(r.rolled, r.face)} from ${plural(r.dice, "die", "dice")}, a 1 in ${oneIn(r.chance)} chance, round ${r.round}`;

function AwardCard({ award, unit, target, battle, names }: { award: Award; unit: UnitRecord; target: UnitRecord | undefined; battle: boolean; names: Names }) {
  const stat =
    award.kind === "mvp"
      ? battle
        ? `${Math.round(unit.won)} points won, ${plural(unit.dealt, "wound")}, ${plural(unit.kills, "figure")} destroyed`
        : `${plural(unit.dealt, "wound")} dealt, ${plural(unit.kills, "figure")} destroyed`
      : award.kind === "deadly"
        ? `${plural(award.wounds, "wound")} on ${target?.label ?? "a figure"} in round ${award.round}`
        : award.kind === "tough"
          ? `Survived ${plural(unit.survived, "attack")}, blocking ${plural(unit.blocked, "skull")}`
          : rollText(award.roll);
  return (
    <article className="summary-award" data-award={award.kind}>
      <Seal kind={award.kind} />
      <h4>{AWARD_TITLES[award.kind]}</h4>
      <div className="who">{unit.label}</div>
      <div className="player">
        <Swatch color={names.playerColor(unit.owner)} />
        {names.player(unit.owner)}
      </div>
      <div className="stat">{stat}</div>
    </article>
  );
}

const GLYPH: Record<Award["kind"], ReactNode> = {
  mvp: <path d="M26 13l3.6 7.4 8.1 1.2-5.9 5.7 1.4 8.1L26 31.6l-7.2 3.8 1.4-8.1-5.9-5.7 8.1-1.2z" fill="#3a2608" />,
  deadly: (
    <>
      <path d="M16 15l16 16M36 15L20 31" stroke="#3a2608" strokeWidth="3.4" strokeLinecap="round" />
      <path d="M14 33l4 4M38 33l-4 4" stroke="#3a2608" strokeWidth="3" strokeLinecap="round" />
    </>
  ),
  tough: (
    <>
      <path d="M26 12l11 4v8c0 7.5-4.8 12.5-11 15-6.2-2.5-11-7.5-11-15v-8z" fill="#3a2608" />
      <path d="M26 16v19" stroke="#c79a3c" strokeWidth="2" />
    </>
  ),
  lucky: (
    <>
      <rect x="15" y="15" width="22" height="22" rx="4" fill="#fff8e6" stroke="#3a2608" strokeWidth="2.2" />
      <g fill="#3a2608">
        <circle cx="20.5" cy="20.5" r="2.1" />
        <circle cx="31.5" cy="20.5" r="2.1" />
        <circle cx="26" cy="26" r="2.1" />
        <circle cx="20.5" cy="31.5" r="2.1" />
        <circle cx="31.5" cy="31.5" r="2.1" />
      </g>
    </>
  ),
  unlucky: (
    <>
      <rect x="15" y="15" width="22" height="22" rx="4" fill="#f1ece4" stroke="#3a3128" strokeWidth="2.2" />
      <path d="M27 15l-3 7 4 4-3 5 2 6" fill="none" stroke="#3a3128" strokeWidth="1.8" />
      <circle cx="20" cy="31" r="2" fill="#3a3128" />
    </>
  ),
};

/** A round brass seal (dull for the unluckiest roll) with the award's mark. */
function Seal({ kind }: { kind: Award["kind"] }) {
  const dull = kind === "unlucky";
  const id = `seal-${kind}`;
  return (
    <svg viewBox="0 0 52 52" aria-hidden="true">
      <defs>
        <radialGradient id={id} cx="35%" cy="30%" r="75%">
          <stop offset="0" stopColor={dull ? "#e6ddd0" : "#fbe7a6"} />
          <stop offset=".55" stopColor={dull ? "#9b8f80" : "#c79a3c"} />
          <stop offset="1" stopColor={dull ? "#5d5448" : "#7d5a1c"} />
        </radialGradient>
      </defs>
      <circle cx="26" cy="27" r="23" fill="rgba(60,35,10,.25)" />
      <circle cx="26" cy="25" r="23" fill={`url(#${id})`} />
      <circle cx="26" cy="25" r="19" fill="none" stroke="rgba(255,255,255,.35)" strokeWidth="1.2" />
      {GLYPH[kind]}
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Dice luck

function LuckMeter({ label, dice, rolled }: { label: string; dice: number; rolled: number }) {
  const expected = dice / 2;
  const pct = dice > 0 ? Math.round(((rolled - expected) / expected) * 100) : 0;
  const width = (Math.min(Math.abs(pct), 40) / 40) * 50;
  return (
    <div className="summary-meter">
      <span>{label}</span>
      <div className="track" role="img" aria-label={`${label}: ${pct > 0 ? "+" : ""}${pct}% against the average`}>
        <div className={`bar ${pct >= 0 ? "up" : "down"}`} style={pct >= 0 ? { left: "50%", width: `${width}%` } : { right: "50%", width: `${width}%` }} />
      </div>
      <span className="v">
        {pct > 0 ? "+" : ""}
        {pct}%
      </span>
      <span className="n">
        {rolled} from {plural(dice, "die", "dice")}, {expected} expected
      </span>
    </div>
  );
}

// ---------------------------------------------------------------------------
// The score chart

function useSize<T extends Element>(): [React.RefObject<T | null>, { width: number; height: number }] {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  // Measured before the first paint, so the chart draws as the summary opens; then on every resize.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setSize({ width: el.clientWidth, height: el.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, size];
}

function niceStep(range: number): number {
  for (const s of [5, 10, 20, 25, 50, 100, 200, 250, 500]) if (range / s <= 7) return s;
  return 1000;
}

function ScoreChart({ summary, state, names, unitById }: { summary: Summary; state: GameState; names: Names; unitById: Map<string, UnitRecord> }) {
  const [box, { width: W, height: H }] = useSize<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const tl = summary.timeline;
  const n = Math.max(1, tl.length - 1);
  const players = state.players.map((p) => p.id);
  const small = W < 520;
  const L = small ? 34 : 44;
  const R = 10;
  // Room above the plot for the dots of figures lost, up to three stacked in one turn.
  const stack = Math.min(3, Math.max(1, ...tl.map((t) => t.fell.length)));
  const top = 10 + stack * 7;
  const bottom = 26;
  const values = tl.flatMap((t) => players.map((p) => t.scores[p] ?? 0));
  if (summary.battle) values.push(0);
  if (summary.goal) values.push(summary.goal);
  const step = niceStep(Math.max(...values) - Math.min(...values) || 1);
  const lo = Math.floor(Math.min(...values) / step) * step;
  const hi = Math.max(lo + step, Math.ceil(Math.max(...values) / step) * step);
  const x = (i: number) => L + ((W - L - R) * i) / n;
  const y = (v: number) => top + ((H - top - bottom) * (hi - v)) / (hi - lo);

  // Shaded bands for every other round, and the round's number under it.
  const rounds: { round: number; from: number; to: number }[] = [];
  for (let i = 1; i < tl.length; i++) {
    const r = tl[i]!.round;
    const last = rounds[rounds.length - 1];
    if (last && last.round === r) last.to = i;
    else rounds.push({ round: r, from: i - 1, to: i });
  }
  const ticks: number[] = [];
  for (let v = lo; v <= hi; v += step) ticks.push(v);

  const pick = (clientX: number) => {
    const rect = box.current?.getBoundingClientRect();
    if (!rect) return;
    setHover(Math.max(0, Math.min(n, Math.round(((clientX - rect.left - L) / (W - L - R)) * n))));
  };
  const at = hover === null ? null : tl[hover];
  const tipLeft = hover === null ? 0 : x(hover) + 14 + 250 > W ? Math.max(0, x(hover) - 264) : x(hover) + 14;

  return (
    <div className="summary-fig" ref={box} onPointerMove={(e) => pick(e.clientX)} onPointerDown={(e) => pick(e.clientX)} onPointerLeave={() => setHover(null)}>
      {W > 0 && H > 0 && (
        <svg width={W} height={H} role="img" aria-labelledby="summary-chart-title">
          {rounds.map((r) =>
            r.round % 2 === 0 ? <rect key={`b${r.round}`} x={x(r.from)} y={top} width={x(r.to) - x(r.from)} height={H - top - bottom} fill="rgba(110,80,36,.08)" /> : null,
          )}
          {rounds.map((r) =>
            !small || r.round % 2 === 1 ? (
              <text key={`r${r.round}`} x={(x(r.from) + x(r.to)) / 2} y={H - 8} textAnchor="middle" className="axis">
                {small ? r.round : `R${r.round}`}
              </text>
            ) : null,
          )}
          {ticks.map((v) => (
            <g key={`t${v}`}>
              <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} className={v === 0 ? "zero" : "grid"} />
              <text x={L - 6} y={y(v) + 4} textAnchor="end" className="axis">
                {v}
              </text>
            </g>
          ))}
          {summary.goal !== null && (
            <g className="goal">
              <line x1={L} x2={W - R} y1={y(summary.goal)} y2={y(summary.goal)} />
              <text x={W - R - 4} y={y(summary.goal) - 6} textAnchor="end">
                Point goal {summary.goal}
              </text>
            </g>
          )}
          {tl.flatMap((t, i) =>
            t.fell.slice(0, stack).map((f, k) => (
              <circle key={`f${i}-${k}`} cx={x(i)} cy={top - 6 - k * 7} r={3.2} fill={names.playerColor(unitById.get(f.unitId)?.owner ?? "")} className="fell" />
            )),
          )}
          {players.map((p) => (
            <polyline
              key={p}
              className="score-line"
              points={tl.map((t, i) => `${x(i).toFixed(1)},${y(t.scores[p] ?? 0).toFixed(1)}`).join(" ")}
              stroke={names.playerColor(p)}
            />
          ))}
          {hover !== null && (
            <g>
              <line x1={x(hover)} x2={x(hover)} y1={top} y2={H - bottom} className="guide" />
              {players.map((p) => (
                <circle key={p} cx={x(hover)} cy={y(tl[hover]!.scores[p] ?? 0)} r={5} fill={names.playerColor(p)} className="dot" />
              ))}
            </g>
          )}
        </svg>
      )}
      {at && (
        <div className="summary-tip" style={{ left: tipLeft }} role="status">
          <b>{at.player ? `Round ${at.round}, turn ${at.turn}` : at.turn === 0 ? "Start of the battle" : "The end of the battle"}</b>
          {at.player && at.unitId && (
            <div>
              {names.player(at.player)}: {unitById.get(at.unitId)?.label ?? names.unit(at.unitId)}
            </div>
          )}
          {players.map((p) => (
            <div key={p} className="s">
              <span>
                <Swatch color={names.playerColor(p)} /> {names.player(p)}
              </span>
              <span>{at.scores[p] ?? 0}</span>
            </div>
          ))}
          {at.fell.map((f, k) => (
            <i key={k}>
              {unitById.get(f.unitId)?.label ?? names.unit(f.unitId)} lost a figure{f.cause === "lava" ? " to lava" : f.cause === "glyph" ? " to a glyph" : f.cause === "fall" ? " in a fall" : ""}
            </i>
          ))}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// The unit table

type SortKey = "label" | "dealt" | "kills" | "points" | "taken" | "survived" | "fate";

function fateOf(u: UnitRecord): string {
  if (u.alive > 0) {
    const kept = u.figures === 1 ? "Survived" : `Survived, ${u.alive} of ${u.figures}`;
    return u.lostToControl > 0 ? `${kept}, ${u.lostToControl} taken` : kept;
  }
  if (u.lostToControl > 0) return "Taken by mind control";
  return u.lostRound !== null ? `Lost in round ${u.lostRound}` : "Lost";
}

function UnitTable({ summary, state }: { summary: Summary; state: GameState }) {
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "points", dir: -1 });
  const [who, setWho] = useState<PlayerId | "all">("all");
  const points = (u: UnitRecord) => (summary.battle ? u.won : u.destroyed);
  const value = (u: UnitRecord, key: SortKey): number | string =>
    key === "label" ? u.label : key === "points" ? points(u) : key === "fate" ? (u.alive > 0 ? 100 + u.alive / u.figures : (u.lostRound ?? 0)) : u[key];
  const rows = summary.units
    .filter((u) => who === "all" || u.owner === who)
    .slice()
    .sort((a, b) => {
      const va = value(a, sort.key);
      const vb = value(b, sort.key);
      const c = typeof va === "string" ? va.localeCompare(vb as string) : va - (vb as number);
      return c * sort.dir || b.dealt - a.dealt;
    });
  const cols: [SortKey, string, boolean][] = [
    ["label", "Unit", false],
    ["dealt", "Wounds dealt", true],
    ["kills", "Figures destroyed", true],
    ["points", summary.battle ? "Points won" : "Points destroyed", true],
    ["taken", "Wounds taken", true],
    ["survived", "Attacks survived", true],
    ["fate", "Fate", false],
  ];
  const color = (p: PlayerId) => state.players.find((x) => x.id === p)?.color ?? "#999";
  return (
    <section aria-label="Units">
      <div className="summary-tools">
        <h3>Units</h3>
        <div className="segmented" role="radiogroup" aria-label="Show units of">
          {[["all", "All"] as const, ...state.players.map((p) => [p.id, p.name] as const)].map(([id, label]) => (
            <button key={id} type="button" role="radio" aria-checked={who === id} className={who === id ? "on" : ""} onClick={() => setWho(id)}>
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="summary-scroll">
        <table className="summary-units">
          <thead>
            <tr>
              {cols.map(([key, label, num]) => (
                <th key={key} scope="col" className={num ? "n" : ""} aria-sort={sort.key === key ? (sort.dir < 0 ? "descending" : "ascending") : undefined}>
                  <button
                    type="button"
                    onClick={() => setSort((s) => (s.key === key ? { key, dir: s.dir === 1 ? -1 : 1 } : { key, dir: key === "label" ? 1 : -1 }))}
                  >
                    {label}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((u) => (
              <tr key={u.id}>
                <td>
                  <div className="unit">
                    <Swatch color={color(u.owner)} />
                    <span>
                      {u.label}
                      <small>
                        {u.faction}, {u.figures === 1 ? "hero" : plural(u.figures, "figure")}
                      </small>
                    </span>
                  </div>
                </td>
                <td className="n">{u.dealt}</td>
                <td className="n">{u.kills}</td>
                <td className="n">{Math.round(points(u))}</td>
                <td className="n">{u.taken}</td>
                <td className="n">{u.survived}</td>
                <td className={`fate${u.alive > 0 ? "" : " lost"}`}>{fateOf(u)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
