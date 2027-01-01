import { applyCommand, budgetOf, currentDrafter, drafters, isOpenDraft, lockedFaction, pickProblem, playerZone, pointsSpent, undoableDraft, type Command, type UnitCard } from "@aoh/rules";
import { useEffect, useState, type CSSProperties } from "react";
import { onPing } from "../online";
import { useCpu } from "../cpu/useCpu";
import { canControl, dispatch, isCpu, type Session } from "../session";
import { Names } from "../describe";
import { CardSizeControl, useCardSize } from "../ui/CardSize";
import { confirmChoice } from "../ui/ConfirmDialog";
import { GameMenu } from "../ui/GameMenu";
import { HexCard } from "../ui/HexCard";
import { FactionSeal } from "../ui/Ledger";
import { OnlineBar } from "../ui/OnlineBar";
import { UnitCardView } from "../ui/UnitCardView";
import { ALL_FILTERS, UnitFilterControls, filterCards, isFiltered, type Filters, type SortKey } from "../ui/UnitFilters";
import { DraftMap } from "./DraftMap";
import "./draft.css";

/** How long the map button says who pinged, while this player is on the cards. */
const PINGED_NOTICE_MS = 3000;

/** A short button label for why a card cannot be drafted. */
function shortReason(reason: string): string {
  if (/already been drafted/.test(reason)) return "Already drafted";
  if (/room/.test(reason)) return "No room in start zone";
  if (/points/.test(reason)) return "Not enough points";
  if (/only/.test(reason)) return reason.replace(/^Your army is /, "").replace(/ only$/, " only");
  return reason;
}

/**
 * The draft: players pick units for their armies. The screen is a war room: a wooden board with the
 * cards laid out on it, a parchment strip of filters over them, the card under the pointer (or the
 * one clicked) read large at the side (a click enlarges it), and each army's units and points below it. A card's Draft
 * button or a double click drafts it; Random pick drafts one of the cards shown at random.
 */
export function DraftScreen({ session }: { session: Session }) {
  const { state, ctx } = session;
  const names = new Names(state, ctx);
  // A snake draft has one drafter at a time. In an open draft (online games) everyone picks at once:
  // each device drafts for its own player; a hot-seat screen picks whose army a click adds to.
  const open = isOpenDraft(state);
  // New games draft each unit once; an older save's snake draft lets a common unit be drafted again.
  const once = state.config.draftPool === "once";
  const stillDrafting = drafters(state);
  const [chosen, setChosen] = useState<string | null>(null);
  // Sorting and filtering the cards, as in the unit gallery, and hiding the ones that cannot be drafted.
  const [filters, setFilters] = useState<Filters>(ALL_FILTERS);
  const [sort, setSort] = useState<{ key: SortKey; descending: boolean }>({ key: "faction", descending: false });
  const [draftableOnly, setDraftableOnly] = useState(false);
  /** How large the cards are laid out, remembered from draft to draft. */
  const [size, setSize] = useCardSize("aoh.draft.size");
  /** The card read large at the side: the one under the pointer, else the one clicked last. */
  const [hovered, setHovered] = useState<string | null>(null);
  const [pinned, setPinned] = useState<string | null>(null);
  const drafter = !open
    ? currentDrafter(state)
    : session.kind === "online"
      ? session.me && stillDrafting.includes(session.me)
        ? session.me
        : null
      : chosen && stillDrafting.includes(chosen)
        ? chosen
        : (stillDrafting[0] ?? null);
  const finished = open && session.kind === "online" && session.me !== null && !stillDrafting.includes(session.me);
  const budget = state.config.budget;
  const limit = drafter ? budgetOf(state, drafter) : null;
  const left = drafter && limit !== null ? limit - pointsSpent(state, drafter, ctx) : null;
  // A CPU on Hard drafts with more points than everyone else.
  const richer = state.players.find((p) => p.armyBonus);
  const faction = drafter ? lockedFaction(state, drafter, ctx) : null;
  const myPick = canControl(session, drafter);
  // The draft opens on the battlefield, before anyone has picked, so players can plan their armies.
  const [view, setView] = useState<"map" | "units">(() => (state.units.length === 0 ? "map" : "units"));
  const onMap = view === "map";
  // Online, a ping made while this player is on the cards: the map button says who, for a few seconds.
  const [pingedBy, setPingedBy] = useState<string | null>(null);
  useEffect(() => {
    if (session.kind !== "online") return;
    let timer = 0;
    const stop = onPing((p) => {
      setPingedBy(p.player);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setPingedBy(null), PINGED_NOTICE_MS);
    });
    return () => {
      stop();
      window.clearTimeout(timer);
    };
  }, [session.kind]);

  /** Why a card cannot be drafted now, or null if it can. */
  const problemOf = (card: UnitCard): string | null =>
    drafter ? pickProblem(state, ctx, card.id, drafter) : open ? (pickProblem(state, ctx, card.id) ?? "Not drafting") : "The draft is over";
  const mayPick = !!drafter && myPick && !session.pending;
  // CPU players make their picks by themselves, one at a time.
  useCpu(session, true);
  /** Send a pick or "Done drafting". The one that ends the draft cannot be taken back, so it asks first. */
  const send = async (command: Command) => {
    const after = applyCommand(state, command, ctx);
    if (after.ok && after.state.phase !== "draft") {
      const sure = await confirmChoice({
        title: "Finish the draft?",
        message: `${command.type === "draftPick" ? `${names.cardName(command.cardId)} is the last pick` : "Nobody else is drafting"}, so the armies are placed next. Picks cannot be undone after that.`,
        confirm: "Finish the draft",
      });
      if (!sure) return;
    }
    dispatch(command);
  };
  const pick = (card: UnitCard) => {
    if (!drafter || !mayPick || problemOf(card) !== null) return;
    setPinned(null);
    void send({ type: "draftPick", player: drafter, cardId: card.id });
  };
  // The pick (or "Done drafting") that can be taken back from this device: online this player's own; on one device
  // the latest a person made. The CPUs' picks since go back too, and they choose again.
  const actions = state.draft?.actions ?? [];
  const latest = session.kind === "online" || open ? undefined : actions.findLast((a) => !isCpu(state, a.player));
  const since = latest ? actions.slice(actions.indexOf(latest) + 1).map((a) => a.player) : [];
  const undoer = session.kind === "online" ? session.me : open ? drafter : (latest?.player ?? null);
  const undoable = state.phase === "draft" && latest ? { unitId: latest.unitId } : undoer ? undoableDraft(state, undoer) : null;
  const undo = () => {
    if (!undoer) return;
    for (const player of [...since].reverse()) dispatch({ type: "draftUndo", player });
    dispatch({ type: "draftUndo", player: undoer });
  };
  const undoButton = undoer && undoable && (
    <button
      type="button"
      disabled={session.pending}
      title={
        undoable.unitId === null
          ? `${names.player(undoer)} goes on drafting`
          : `Take back ${names.unit(undoable.unitId)}, ${names.player(undoer)}'s latest pick`
      }
      onClick={undo}
    >
      {undoable.unitId === null ? "Undo done" : "Undo pick"}
    </button>
  );
  const shown = onMap ? [] : filterCards([...ctx.cards.values()], filters, sort.key, sort.descending).filter((c) => !draftableOnly || problemOf(c) === null);
  // Random pick: one of the cards shown that can be drafted, so the filters can narrow the choice.
  const pickable = shown.filter((c) => problemOf(c) === null);
  const randomPick = () => {
    const card = pickable[Math.floor(Math.random() * pickable.length)];
    if (card) pick(card);
  };
  const previewId = hovered ?? pinned;
  const preview = previewId ? ctx.cards.get(previewId) : undefined;
  const previewProblem = preview ? problemOf(preview) : null;
  /** The label on a card's button: Draft, or why not. */
  const buttonLabel = (card: UnitCard, reason: string | null) => {
    if (reason === null) return "Draft";
    // Who took a card nobody else may now draft.
    const takenBy = /already been drafted/.test(reason) ? state.units.find((u) => u.cardId === card.id)?.owner : undefined;
    return takenBy ? `Drafted by ${names.player(takenBy)}` : shortReason(reason);
  };

  return (
    <div className={`screen draft${onMap ? " map-open" : ""}`}>
      <header className="draft-top">
        <div className="draft-title">
          <h1>Draft</h1>
          <p>
            {budget === null
              ? "There is no points limit. Pick until your start zone is full or choose to stop. "
              : `Each player has ${budget} points${richer ? ` (a CPU has ${budgetOf(state, richer.id)})` : ""}. Pick until you are out of points or choose to stop. `}
            {open
              ? "Everyone drafts at once, and each unit can be drafted by one player only: a unit someone takes is grayed out for everyone." + (state.players.some((p) => p.cpu) ? " CPU players pick no faster than the people do." : "")
              : `The order snakes: it reverses every round of picks.${once ? " Each unit can be drafted only once: a unit someone takes is grayed out for everyone." : ""}`}
          </p>
        </div>
        <div className="draft-actions">
          <button
            type="button"
            className={onMap ? "primary" : pingedBy ? "pinged" : ""}
            style={!onMap && pingedBy ? ({ "--pinged": names.playerColor(pingedBy) } as CSSProperties) : undefined}
            onClick={() => setView(onMap ? "units" : "map")}
          >
            {onMap ? "Go to the draft" : pingedBy ? `View map: ${names.player(pingedBy)} pinged it` : "View map"}
          </button>
          <GameMenu session={session} className="draft-menu" />
        </div>
      </header>
      <OnlineBar session={session} />

      {(drafter || (open && state.phase === "draft")) && (
        <div className="draft-turn" style={drafter ? ({ "--player": names.playerColor(drafter) } as CSSProperties) : undefined}>
          {open && session.kind === "local" && stillDrafting.length > 1 && (
            <div className="segmented draft-for" role="radiogroup" aria-label="Drafting for">
              {stillDrafting.map((id) => (
                <button key={id} type="button" role="radio" aria-checked={drafter === id} className={drafter === id ? "on" : ""} onClick={() => setChosen(id)}>
                  <span className="swatch" style={{ background: names.playerColor(id) }} /> {names.player(id)}
                </button>
              ))}
            </div>
          )}
          {drafter ? (
            <p className="draft-turn-text">
              <span className="swatch" style={{ background: names.playerColor(drafter) }} />
              <span>
                {myPick ? (
                  <>
                    <strong>{names.player(drafter)}</strong>, {open ? "choose your units." : "choose a unit."}
                  </>
                ) : (
                  <>
                    Waiting for <strong>{names.player(drafter)}</strong> to choose.
                  </>
                )}
                {left !== null && <span className="draft-left"> {left} points left.</span>}
                {faction && <span className="draft-left"> {faction} only.</span>}
              </span>
            </p>
          ) : (
            <p className="draft-turn-text">
              {finished ? "You have finished drafting. " : ""}
              Waiting for {stillDrafting.map((id) => names.player(id)).join(" and ")} to finish drafting.
            </p>
          )}
          {!(drafter && myPick) && undoButton && <div className="draft-turn-actions">{undoButton}</div>}
          {drafter && myPick && (
            <div className="draft-turn-actions">
              {undoButton}
              {!onMap && (
                <button
                  type="button"
                  disabled={!mayPick || pickable.length === 0}
                  title="Draft one of the cards shown, at random. Filter the cards first to narrow the choice."
                  onClick={randomPick}
                >
                  Random pick
                </button>
              )}
              <button type="button" className="primary" disabled={session.pending} onClick={() => void send({ type: "draftPass", player: drafter })}>
                Done drafting
              </button>
            </div>
          )}
        </div>
      )}

      <div className={`draft-body${onMap ? " map-view" : ""}`}>
        {onMap ? (
          <DraftMap state={state} ctx={ctx} me={session.kind === "online" ? session.me : null} />
        ) : (
          <div className="draft-cards">
            <div className="unit-gallery-controls draft-filters" aria-label="Sort and filter units">
              <UnitFilterControls filters={filters} onFilters={setFilters} sort={sort.key} descending={sort.descending} onSort={(key, descending) => setSort({ key, descending })} />
              <CardSizeControl size={size} onSize={setSize} />
              <label className="check">
                <input type="checkbox" checked={draftableOnly} onChange={(e) => setDraftableOnly(e.target.checked)} /> Only units I can draft
              </label>
              {(isFiltered(filters) || draftableOnly) && (
                <button
                  type="button"
                  onClick={() => {
                    setFilters(ALL_FILTERS);
                    setDraftableOnly(false);
                  }}
                >
                  Clear filters
                </button>
              )}
              <span className="draft-count">{shown.length === 1 ? "1 unit" : `${shown.length} units`}</span>
            </div>
            <section className={`card-grid ${size}`} data-size={size} aria-label="Available units" onMouseLeave={() => setHovered(null)}>
              {shown.map((card) => {
                const reason = problemOf(card);
                const ok = reason === null;
                return (
                  <div
                    key={card.id}
                    className={`draft-card ${ok ? "available" : "unavailable"}${pinned === card.id ? " pinned" : ""}`}
                    data-points={card.points}
                    title={ok && mayPick ? "Click to read it at the side; double-click to draft it" : "Click to read it at the side"}
                    onMouseEnter={() => setHovered(card.id)}
                    onClick={() => setPinned(pinned === card.id ? null : card.id)}
                    onDoubleClick={() => pick(card)}
                  >
                    <HexCard card={card} />
                    <button
                      type="button"
                      className="primary"
                      aria-label={ok ? `Draft ${card.name}` : undefined}
                      disabled={!ok || !mayPick}
                      onClick={(e) => {
                        e.stopPropagation();
                        pick(card);
                      }}
                    >
                      {buttonLabel(card, reason)}
                    </button>
                  </div>
                );
              })}
              {shown.length === 0 && <p className="draft-empty">No units match these filters.</p>}
            </section>
          </div>
        )}

        <aside className="draft-side">
          {!onMap && (
            <section className="draft-preview" aria-label="Unit preview">
              {preview ? (
                <>
                  <UnitCardView card={preview} />
                  <button
                    type="button"
                    className="primary"
                    disabled={previewProblem !== null || !mayPick}
                    onClick={() => pick(preview)}
                  >
                    {previewProblem === null ? `Draft ${preview.name}` : buttonLabel(preview, previewProblem)}
                  </button>
                </>
              ) : (
                <p className="draft-preview-empty">Point at a card to read it here. Click a card to keep it here.</p>
              )}
            </section>
          )}
          <section className="armies" aria-label="Armies">
            <h2>Armies</h2>
            {state.players.map((p) => {
              const units = state.units.filter((u) => u.owner === p.id);
              const points = units.reduce((n, u) => n + (ctx.cards.get(u.cardId)?.points ?? 0), 0);
              const most = budgetOf(state, p.id);
              const done = open && state.draft?.passed.includes(p.id);
              return (
                <div key={p.id} className={`army${p.id === drafter ? " drafting" : ""}`} style={{ "--player": p.color } as CSSProperties}>
                  <h3>
                    <span className="swatch" style={{ background: p.color }} /> {p.name}
                    <span className="army-points">
                      {points}
                      {most !== null ? ` / ${most}` : ""} points{done ? ", done" : ""}
                    </span>
                  </h3>
                  {most !== null && (
                    <div className="army-bar" role="presentation">
                      <span style={{ width: `${Math.min(100, (points / most) * 100)}%` }} />
                    </div>
                  )}
                  {onMap && (
                    <p className="army-note">
                      Start zone: {playerZone(state, p.id, ctx).length} hexes, in {p.name}'s color.
                    </p>
                  )}
                  {units.length === 0 ? (
                    <p className="army-note">No units yet</p>
                  ) : (
                    <ul>
                      {units.map((u) => {
                        const card = ctx.cards.get(u.cardId);
                        return (
                          <li key={u.id} onMouseEnter={() => card && setHovered(card.id)} onMouseLeave={() => setHovered(null)}>
                            {card && <FactionSeal faction={card.faction} size={20} />}
                            <span className="army-unit">{names.unit(u.id)}</span>
                            <span className="army-unit-points">{card?.points}</span>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              );
            })}
          </section>
        </aside>
      </div>
    </div>
  );
}
