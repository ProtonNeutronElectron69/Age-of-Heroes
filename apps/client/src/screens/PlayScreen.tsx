import { rollsShown, specialIn } from "@aoh/content";
import {
  HIT_BAND_FROM,
  LEVEL_HEIGHT,
  carryFoes,
  carryFriends,
  carrySpots,
  callUnits,
  baseFacing,
  endFacing,
  engagedEnemies,
  eyePoint,
  figureReach,
  figureSpots,
  findFigure,
  gateById,
  gateSpots,
  hexDistance,
  hexKey,
  hexToWorld,
  raiseUnits,
  sameStep,
  stepKey,
  brokenGates,
  type MoveOption,
  type Step,
  type Vec3,
  unitCard,
} from "@aoh/rules";
import { Canvas } from "@react-three/fiber";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Names, type LogLook } from "../describe";
import { BoardScene, boardCenter, type Marker } from "../scene/BoardScene";
import { MoveLines, ReachLines } from "../scene/MoveLines";
import { RightClicks } from "../scene/RightClicks";
import { SpotTag } from "../scene/SpotTag";
import { FigureLabels, Figures, SHAKE_SECONDS, type FigureJump, type FigurePreview } from "../scene/Figures";
import { Particles } from "../scene/Particles";
import { REACTION_SECONDS } from "../scene/reactions";
import { FightIntro, WoundNumbers, anchorOf, type FigureAnchor } from "../scene/FightFx";
import { ATTACK_RED, FRIENDLY_GOLD } from "../scene/fightIcons";
import { GamingTable, TableCards, tableRoom } from "../scene/Table";
import { tableFor, tableKey, tableUnits } from "../scene/tableData";
import { TestHook } from "../scene/TestHook";
import { closeOnline, useOnline } from "../online";
import { PingInput, Pings, useOnlinePings } from "../scene/Pings";
import { clearError, dispatch, endSession, isCpu, onlyViewer, type Session } from "../session";
import { TutorialBoard, boardSpots } from "../tutorial/TutorialBoard";
import { hexOf } from "../tutorial/maps";
import { drawnPath } from "../movePath";
import { pointLevel } from "../tutorial/scenes";
import { hintFor, publishScreen, sceneOf, useTutorial } from "../tutorial/tutorial";
import { DisplayMenu } from "../ui/DisplayMenu";
import { cycleNameTags, toggleFigures, toggleTiles, useDisplay, useGraphics } from "../settings";
import { GameMenu } from "../ui/GameMenu";
import { HelpButton } from "../ui/RulesGuide";
import { HexTip, useHexTip, zoneOwners } from "../ui/HexTip";
import { OnlineBar } from "../ui/OnlineBar";
import { BattleSummary } from "../ui/BattleSummary";
import { DiceOverlay, EventLog, GameOver, HotKeys, PassScreen, RoundBar, TokenPanel, TurnClock } from "../ui/panels";
import { Drawer, FactionSeal, Hint, Pills, Ribbon } from "../ui/Ledger";
import { AttackShow, FIGHT_TITLE_ROOM, InitiativeShow, diceRoom } from "../ui/RollShow";
import { UnitCardView } from "../ui/UnitCardView";
import { GlyphPanel } from "../ui/GlyphPanel";
import { GlyphPickups, GlyphTiles } from "../scene/Glyphs";
import { useClickThrough } from "../cpu/useClickThrough";
import { progressOf, useCpu } from "../cpu/useCpu";
import { useCpuPause } from "../cpu/usePause";
import { boardFigures, placedFigure } from "./play/boardFigures";
import { CARD_KEY, readFlag, writeFlag } from "./play/prefs";
import { turnedRotation } from "./play/placing";
import type { Follow } from "./play/types";
import { useAttackShow } from "./play/useAttackShow";
import { useBeat } from "./play/useBeat";
import { useCameraFocus } from "./play/useCameraFocus";
import { useChosenFigure } from "./play/useChosenFigure";
import { useDelayedHover } from "./play/useDelayedHover";
import { useDeployment } from "./play/useDeployment";
import { useEndTurn } from "./play/useEndTurn";
import { useFightEffects } from "./play/useFightEffects";
import { useFightScene } from "./play/useFightScene";
import { useGlyphPickups } from "./play/useGlyphPickups";
import { useMoves } from "./play/useMoves";
import { useMoveWarnings } from "./play/useMoveWarnings";
import { useMoving, type Drag } from "./play/useMoving";
import { useResurrection, type Resurrect } from "./play/useResurrection";
import { useTokens } from "./play/useTokens";
import { useTurn, useTurnSelection } from "./play/useTurn";
import { useTurnSheet } from "./play/useTurnSheet";
import { useViewInset } from "./play/useViewInset";
import { useWounds } from "./play/useWounds";

/** The colour that marks the hex a tutorial tip points at. */
const GUIDE_GOLD = "#ffd54a";

/**
 * The play screen: the board, the table and the panels round them. Each section of its work is a
 * hook in `screens/play/`, called here in the order the sections have always run (their effects
 * run in that order too): the attack being shown (`useBeat`), deployment, token placement, glyphs
 * picked up, turns and a resurrection being placed, effects at High, wounds, the attack show, and
 * what the chosen figure may do; then, here, the keys, pings, eye view, the board's figures
 * (`boardFigures`), the turn sheet, markers and clicks, moving figures (`useMoving`), the table,
 * the unit cards, the camera (`useCameraFocus`) and the fight scene (`useFightScene`).
 */
export function PlayScreen({ session }: { session: Session }) {
  const { state, ctx } = session;
  const tutorial = useTutorial();
  const isOnline = session.kind === "online";
  /** Online: this device's player (null for a spectator); locally null. */
  const me = isOnline ? session.me : null;

  // ---- Attacks are shown before play goes on (`useBeat`; the show itself is `useAttackShow`) ----
  const beats = useBeat(session, me);
  const { beat, watching, othersWatching, busy } = beats;
  const names = useMemo(() => new Names(state, ctx), [state, ctx]);
  const board = ctx.board;
  /** Castle gates broken open: drawn without their doors. */
  const openGates = useMemo(() => brokenGates(state, ctx), [state, ctx]);
  const center = useMemo(() => boardCenter(board), [board]);

  const [hoveredFigure, hoverFigure] = useDelayedHover();
  /** The figure under the pointer now, for name tags shown on hover (the card waits for `hoveredFigure`). */
  const [pointedFigure, setPointedFigure] = useState<string | null>(null);
  const cpuTurn = isCpu(state, state.active?.player);
  const [follow, setFollowNow] = useState<Follow | null>(null);
  // In a guided lesson the camera stays put, with the whole small board in view, so what a tip points at is never out of sight.
  const guided = !!tutorial && !sceneOf(tutorial).free;
  const setFollow = (next: (f: Follow | null) => Follow | null) => {
    if (!guided) setFollowNow(next);
  };
  const followFigure = (id: string | null | undefined) => {
    if (id) setFollow((f) => ({ id, key: (f?.key ?? 0) + 1 }));
  };
  /** A line of the log was clicked: look at where it happened (a spot, or the first of its figures still on the board). */
  const lookAt = (look: LogLook) => {
    const id = look.figures?.find((f) => findFigure(state, f)?.figure.position) ?? "";
    setFollowNow((f) => ({ id, key: (f?.key ?? 0) + 1, look: true, ...(look.at ? { at: look.at } : {}) }));
  };
  /** A squad's next figure to follow once the attack scene closes: the scene shows the fight first. */
  const pendingFollow = useRef<string | null>(null);
  const [pinnedFigure, setPinnedFigure] = useState<string | null>(null);
  const [hoverStep, setHoverStep] = useState<Step | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  /** The way a big figure being placed should face, picked with R (its rotation), or null to look at the battlefield. */
  const [rotation, setRotation] = useState<number | null>(null);
  /** The way a big figure should face at the end of its move, picked with R (its rotation), or null for the natural one. */
  const [endRotation, setEndRotation] = useState<number | null>(null);
  /** A Glyph of Resurrection being used: the unit coming back and the spots chosen so far. */
  const [resurrect, setResurrect] = useState<Resurrect | null>(null);
  const [eyeView, setEyeView] = useState(false);
  /** Which action an attack uses: null for a normal attack, or a special action's id. */
  const [attackMode, setAttackMode] = useState<string | null>(null);
  /** A blast at a figure covering several hexes waits here while the player picks the hex to aim at. */
  const [aiming, setAiming] = useState<string | null>(null);
  /** Hurl: the enemy picked up, while the player picks where to throw it. */
  const [throwing, setThrowing] = useState<string | null>(null);
  /** Wings of Refuge and Carry Off: the friend or enemy the chosen flyer will take on its next flight, if any. */
  const [carryId, setCarryId] = useState<string | null>(null);
  /** Carry Off: the flight chosen, while the player picks the hex beside its end to set the enemy down on. */
  const [dropping, setDropping] = useState<MoveOption | null>(null);
  const [showResult, setShowResult] = useState(true);
  /** The after-game summary is open over the game over panel; Back returns to the panel. */
  const [showSummary, setShowSummary] = useState(false);
  const backFromSummary = useCallback(() => setShowSummary(false), []);
  /** The selected figure's unit card is open, or folded to a tab (a viewer preference, kept in the browser and across turns). */
  const [showCard, setShowCard] = useState(() => readFlag(CARD_KEY, true));
  const toggleCard = () =>
    setShowCard((v) => {
      writeFlag(CARD_KEY, !v);
      return !v;
    });
  const labelLayer = useRef<HTMLDivElement>(null);
  /** The side columns, measured so the board's picture centres between them. */
  const leftColumn = useRef<HTMLElement>(null);
  const rightColumn = useRef<HTMLElement>(null);
  const display = useDisplay();
  const graphics = useGraphics();
  /** The figure the pointer is dragging to a new hex; `dropped` once it has been let go there. */
  const [drag, setDrag] = useState<Drag | null>(null);
  /** The figures jumping on the spot so they can be found (the H key). */
  const [jump, setJump] = useState<FigureJump | null>(null);
  /** Where a figure stands on the board, for the fight effects: set below, once the board's figures are known. */
  const anchors = useRef<(id: string) => FigureAnchor | null>(() => null);

  // ---- Deployment (`useDeployment`) ----
  const deployment = useDeployment(session, state, ctx, rotation);
  const { nextDeployment, deploying, deployUnit, deployCard, deployBig, pending, setPending, deployOptions, deployAt, confirmDeploy, autoDeploy, placingRest, placeRest, unitsLeft } = deployment;

  // ---- Token placement (`useTokens`) ----
  const { tokenWaiting, tokenPlayer, tokenPanelOpen, alone: tokensAlone, setRevealedFor } = useTokens(session, state, busy);

  // ---- Glyphs picked up: the tile lifts off and shows its face (`useGlyphPickups`) ----
  const { glyphsShown, glyphsInPlay, glyphsHeld, pickups, setPickups } = useGlyphPickups(session, state, ctx, me);

  // ---- Turns (`useTurn`), a resurrection being placed (`useResurrection`), the chosen figure as turns go (`useTurnSelection`) ----
  const turn = useTurn({ session, state, ctx, busy, selected, setSelected, eyeView, setEyeView, resurrecting: resurrect !== null });
  const { active, activeUnit, activeCard, myTurn, turning, turner, canAct, turnKey, undosLeft, canUndo, undoMove } = turn;
  const resurrection = useResurrection(state, ctx, turn, rotation, resurrect, setResurrect);
  const { resurrectUnit, resurrecting, resurrectFigures, resurrectCard, resurrectBig, resurrectOptions, resurrectAt, setResurrectItems, autoResurrect, confirmResurrect } = resurrection;
  useTurnSelection(turn, { session, state, selected, setSelected, setEyeView, followFigure, pendingFollow });

  /** Online, another player's turn: the figure they have chosen, for the arrow. */
  const theirFigure = useChosenFigure(turn, { session, state, selected });

  /** The unit being placed is one of an army that places the rest by itself. */
  const placingNow = !!deploying && placingRest.includes(deploying.player);

  // ---- Ending the turn, with a reminder of figures that have not acted (`useEndTurn`) ----
  const { reminder, endTurn } = useEndTurn(turn, state, ctx, selected);
  // A figure clicked to read its card (and an enemy's reach) is let go as the next turn starts.
  useEffect(() => setPinnedFigure(null), [turnKey]);

  // ---- Effects at high graphics quality: particle bursts and the figures' reactions in a fight (`useFightEffects`) ----
  const effects = useFightEffects(display.battleEffects);
  const { fx, bursts, reactions } = effects;

  // ---- Wounds: numbers float up, then destroyed figures shake (or topple) and leave the board (`useWounds`) ----
  const wounds = useWounds(session, state, ctx, effects, anchors, followFigure);
  const { seen, fallen, ghosts, batches, shake, batchStarted, batchFloated, batchDone, destroyedIn, numbersOf } = wounds;

  // ---- The attack intro and the dice show, and the initiative d20s (`useAttackShow`) ----
  const { show, beatPlayed, skipBeat, introsSkipped, together, closeShow, initiativeEvent, initiativeOpen, held } = useAttackShow({
    session,
    state,
    ctx,
    me,
    dice: display.dice,
    beats,
    wounds,
    effects,
    anchors,
    pendingFollow,
    followFigure,
    setFollow,
    // A fight a person's figures are in is always shown; one between CPUs as the player chose under Display.
    mayFrame: (players) => !guided && (display.cpuFights || [...players].some((p) => !isCpu(state, p))),
  });
  // While the last command's show plays, what it did is kept back: the log, Life, scores, unit cards and
  // the game over panel show the game as it was before it (`shown`), so nothing gives the result away.
  const shown = held ? seen.current.before : state;
  // A special action that rolls no attack dice moves, takes or brings back figures: they stay as they were until
  // its show ends, and then slide to their places. (An attack's figures are drawn as it left them, its fallen as ghosts.)
  const onBoard = held && specialIn(session.lastEvents) ? shown : state;

  // ---- The CPU's turns: what it is about to do, pointed out before it does it (`useCpu`) ----
  const quiet = !busy && !held && !show && !initiativeOpen && batches.length === 0;
  // (Not in a guided lesson, whose enemy only acts when its step comes.)
  const cpuPause = useCpuPause(session);
  const pause = guided ? null : cpuPause;
  const cpu = useCpu(session, quiet, pause?.paused);
  /** The path and the targets show until it has moved or attacked; the acting figure stays marked. */
  const cpuNext = cpu?.at === progressOf(session) ? cpu : null;
  const cpuFigure = cpu?.figure ?? null;
  /** The figure under the arrow: this player's own, or the one a CPU or another player has chosen. */
  const marked = selected ?? cpuFigure ?? theirFigure;
  // The camera goes to each figure a CPU acts with, if the player has asked for that; it pulls the view back even from
  // where they moved it, so they never have to look for what is happening.
  useEffect(() => {
    if (display.cpuFollow) followFigure(cpuFigure);
  }, [cpuFigure, cpu?.turn]);
  // Its attacks leave the pointer to the board, so the player can go on moving the camera.
  useClickThrough(cpuTurn && beat !== null, skipBeat);
  /** The throws the dice show plays. Kept the same while it plays, or the dice would be thrown again. */
  const throws = useMemo(() => (beat ? rollsShown(beat.events) : []), [beat?.events]);
  /** The small dice board takes the bottom of the screen, so the fight moves up, clear of it. The full scene of a person's own fight fills the screen. */
  const diceBelow = beat?.framed && !(beat.wide && display.dice === "scene") && display.dice !== "none" && throws.length > 0 ? display.dice : null;
  const logEvents = held ? session.events.slice(0, session.events.length - session.lastEvents.length) : session.events;
  // A new choice of figure, a new turn or a new command clears what was being aimed, picked up or turned.
  // (Once it has attacked, a figure is back to normal attacks: some make one after pulling an enemy in with Grapple Line.)
  const hasAttacked = selected !== null && (active?.attacked.includes(selected) ?? false);
  useEffect(() => setAttackMode(null), [selected, turnKey, hasAttacked]);
  useEffect(() => setRotation(null), [selected, turnKey, nextDeployment?.unitId, resurrect?.unitId]);
  useEffect(() => setAiming(null), [selected, turnKey, attackMode, state]);
  useEffect(() => setThrowing(null), [selected, turnKey, attackMode, state]);
  useEffect(() => setCarryId(null), [selected, turnKey, session.events.length]);
  useEffect(() => setDropping(null), [selected, turnKey, carryId, state]);
  useEffect(() => setEndRotation(null), [selected, turnKey, session.events.length]);

  // ---- What the chosen figure may do: moves, targets, gates, throws, fire breath and blasts (`useMoves`) ----
  /** The pointer is on the chosen figure itself: R then turns a big one where it stands. */
  const pointingAtIt = !!selected && pointedFigure === selected && !hoverStep && !drag;
  const moves = useMoves({ state, ctx, turn, selected, resurrecting: !!resurrecting, attackMode, throwing, dropping: dropping !== null, aiming, endRotation, hoverStep, pointingAtIt });
  const { specials, orders, modeKind, blast, options, risky, targets, gatesInReach, throwSpots, breaths, moveBig, aimSpots, blastHexes, moverAt, facingAfter, optionsAt, optionAt, turns, turnOption, hoverOption, reach } = moves;

  /** Where a big figure being placed would stand if the hovered hex were clicked. */
  const landing = !hoverStep
    ? undefined
    : resurrecting
      ? resurrectBig && resurrecting.items.length < resurrectFigures.length
        ? resurrectAt(hoverStep)
        : undefined
      : deployUnit && deployBig && pending.length < deployUnit.figures.length
        ? deployAt(hoverStep)
        : undefined;

  // Keys: R turns a figure that has just moved (games with facing), a big figure where it stands (then a click on it) or one being placed, 1-4 pick a squad figure, E toggles eye view, C the unit card,
  // K pauses the CPU players, T models or tokens, N steps the name tags (all, on hover, off), H makes the chosen figure jump, Space ends the turn. WASD pans the map (in BoardScene).
  const keys = useRef<(e: KeyboardEvent) => void>(() => {});
  keys.current = (e: KeyboardEvent) => {
    const t = e.target;
    if (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (document.querySelector(".page-overlay, .pass-screen")) return; // a dialog is open
    // The initiative dice cover the board and the first turn waits behind them: no key may play it unseen.
    if (initiativeOpen) return;
    const key = e.key.toLowerCase();
    if (key === "escape" && asked) {
      cancelAsk();
    } else if (key === "escape" && aiming) {
      setAiming(null);
    } else if (key === "escape" && throwing) {
      setThrowing(null);
    } else if (key === "escape" && dropping) {
      setDropping(null);
    } else if (key === "escape" && resurrecting) {
      setResurrect(null);
    } else if (key === "escape" && pinnedFigure) {
      setPinnedFigure(null);
    } else if (key === "t") {
      toggleFigures();
    } else if (key === "b") {
      toggleTiles();
    } else if (key === "n") {
      cycleNameTags();
    } else if (key === "k" && !e.repeat) {
      pause?.toggle?.();
    } else if (key === "r" && active && turning()) {
      // Turn the chosen figure (or the last to move) an eighth (Shift+R the other way).
      if (busy) return;
      const id = turning()!;
      const facing = findFigure(state, id)?.figure.facing ?? 0;
      dispatch({ type: "face", player: active.player, figureId: id, facing: (facing + (e.shiftKey ? 315 : 45)) % 360 });
    } else if (key === "r" && active && myTurn && selected && moveBig && options.size > 0 && !deploying && !resurrecting) {
      // A big figure about to move: step through the ways it may face at the end of the hovered move.
      const here = optionsAt(hoverStep);
      if (here.length > 0) {
        const at = Math.max(0, here.indexOf(hoverOption!));
        setEndRotation(here[(at + (e.shiftKey ? here.length - 1 : 1)) % here.length]!.to.rotation ?? 0);
      } else if (pointingAtIt) {
        // Pointing at the figure itself: step through the ways it may turn where it stands, and back to how it stands. A click on it turns it.
        const now = moverAt?.rotation ?? 0;
        const ways = [...turns.keys(), now].sort((a, b) => a - b);
        const at = Math.max(0, ways.indexOf(endRotation !== null && turns.has(endRotation) ? endRotation : now));
        const next = ways[(at + (e.shiftKey ? ways.length - 1 : 1)) % ways.length]!;
        setEndRotation(next === now ? null : next);
      } else {
        const now = endRotation ?? moverAt?.rotation ?? 0;
        setEndRotation((now + (e.shiftKey ? 5 : 1)) % 6);
      }
    } else if (key === "r") {
      // A big figure being placed: step through the ways it may face on the hovered hex.
      setRotation(turnedRotation(resurrecting ? resurrectOptions : deployOptions, hoverStep, landing?.placement.rotation ?? rotation ?? 0, e.shiftKey ? -1 : 1));
    } else if (key === "c") {
      toggleCard();
    } else if (key === "h" && activeUnit && !eyeView) {
      // The chosen figure (the one under the arrow) jumps, so it is easy to find on a crowded board.
      // With none chosen (another player's turn), the whole acting unit jumps.
      const living = activeUnit.figures.filter((f) => !f.destroyed && f.position).map((f) => f.id);
      const ids = selected && living.includes(selected) ? [selected] : living;
      setJump((j) => ({ key: (j?.key ?? 0) + 1, ids }));
    } else if (key === "e" && active && myTurn && (selected || eyeView)) {
      setEyeView(!eyeView);
    } else if (/^[1-4]$/.test(key) && active && activeUnit && myTurn) {
      const figure = activeUnit.figures.filter((f) => !f.destroyed)[Number(key) - 1];
      if (figure && canAct(figure.id)) setSelected(figure.id);
    } else if (key === "u" && canUndo) {
      undoMove();
    } else if (key === " " && active && myTurn && !busy) {
      e.preventDefault();
      // Held down, Space presses again and again: only the first press counts.
      if (e.repeat) return;
      // A focused button would also take the Space press as a click.
      if (document.activeElement instanceof HTMLButtonElement) document.activeElement.blur();
      // Eye view has to close before a turn ends: the first press closes it.
      if (eyeView) setEyeView(false);
      else endTurn();
    }
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => keys.current(e);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // ---- Spots and engagement ---------------------------------------------
  const spotsOf = (unitId: string, figureId: string): Step[] => {
    const unit = state.units.find((u) => u.id === unitId);
    const f = unit?.figures.find((x) => x.id === figureId);
    if (!unit || !f) return [];
    const card = unitCard(unit, ctx)!;
    return figureSpots(f, card.footprint, card.height, ctx);
  };
  const spotsOfFigure = (figureId: string): Step[] => {
    const unit = state.units.find((u) => u.figures.some((f) => f.id === figureId));
    return unit ? spotsOf(unit.id, figureId) : [];
  };
  // ---- Risky moves: what they risk, and the second click they ask for (`useMoveWarnings`) ----
  const { asked, shownOption: pickedOption, warning, mayMove, cancelAsk } = useMoveWarnings({ state, ctx, names, moves, selected, stamp: `${turnKey}/${session.events.length}`, spotsOfFigure });
  /** The move whose path and end show: a flight waiting for its drop hex stays up. */
  const shownOption = dropping ?? pickedOption;
  const warningTag = useRef<HTMLDivElement>(null);
  const engagedCount = (figureId: string): number => {
    if (!activeUnit || !activeCard) return 0;
    return engagedEnemies(state, activeUnit.owner, spotsOf(activeUnit.id, figureId), activeCard.height, ctx).length;
  };

  // ---- Pings (online): P points at the spot under the pointer for everyone in the game ----
  const { pings, ping } = useOnlinePings(me, (player) => names.playerColor(player));
  // Online: who is connected, for the dots in the round bar.
  const online = useOnline();
  const presence =
    session.kind === "online"
      ? (id: string) => {
          const member = online.room?.members.find((m) => m.playerId === id);
          return member ? (member.connected ? "on" : "away") : undefined;
        }
      : undefined;
  // Players ping; spectators only watch. Not in eye view, where the pointer turns the view.
  const canPing = isOnline && me !== null && !eyeView && state.phase !== "gameOver";

  // An enemy clicked: where it could move on its next turn, and what it could then attack. Not while a show
  // keeps back what the last command did.
  const viewer = onlyViewer(session) ?? (isOnline ? null : cpuTurn ? null : (active?.player ?? deploying?.player ?? tokenPlayer));
  const enemyClicked = pinnedFigure ? findFigure(state, pinnedFigure) : undefined;
  const reachOf =
    enemyClicked && enemyClicked.unit.owner !== viewer && enemyClicked.figure.position && !eyeView && !held && state.phase !== "gameOver" ? enemyClicked.figure.id : null;
  const enemyReach = useMemo(() => (reachOf ? figureReach(state, reachOf, ctx) : null), [state, ctx, reachOf]);
  /** The hexes figures stand on, which the outline of a reach passes over. */
  const figuresOn = new Set(enemyReach ? state.units.flatMap((u) => u.figures.flatMap((f) => spotsOf(u.id, f.id).map((s) => hexKey(s.hex)))) : []);

  // Counts this screen's drawings, so a browser test can tell when the 3D board has caught up with it.
  // Counted once a drawing is on the page: React may work one out and drop it, which the board never hears of.
  const drawings = useRef(0);
  const drawing = drawings.current + 1;
  useLayoutEffect(() => {
    drawings.current = drawing;
  });
  // Publish a read-only summary of the turn for automated browser tests.
  useEffect(() => {
    const positioned = state.units.flatMap((u) =>
      u.figures.filter((f) => !f.destroyed && f.position).map((f) => ({ unit: u, f, pos: f.position! })),
    );
    window.__aohUi = {
      selected,
      marked,
      selectedAt: selected ? (findFigure(state, selected)?.figure.position ?? null) : null,
      dragging: drag && !drag.dropped ? { id: drag.id, over: hoverOption?.to ?? null } : null,
      moves: [...options.values()].map((o) => (risky.has(o) ? { ...o.to, asks: true as const } : o.to)),
      asked: asked?.to ?? null,
      targets: positioned
        .filter((x) => targets.has(x.f.id))
        .map((x) => ({ id: x.f.id, hex: x.pos.hex, elevation: x.pos.elevation, height: unitCard(x.unit, ctx)!.height })),
      enemies: positioned.filter((x) => active && x.unit.owner !== active.player).map((x) => x.pos),
      aiming: aiming ? { id: aiming, spots: aimSpots } : null,
      dropping: dropping ? { id: foeToCarry, spots: dropSpots } : null,
      blastHexes,
      turning: turner ? { id: turner, facing: findFigure(state, turner)?.figure.facing ?? 0 } : null,
      turnsInPlace: [...turns.values()].map((o) => o.to),
      preview: hoverOption ? { to: hoverOption.to, facing: facingAfter(hoverOption), path: hoverOption.path } : null,
      reach: enemyReach && reachOf ? { id: reachOf, moves: enemyReach.moves.length, strikes: enemyReach.strikes.length } : null,
      introsSkipped: () => introsSkipped.current,
      followed: follow?.id ?? null,
      fight: beat && { part: beat.part, framed: beat.framed, wide: beat.wide, shown: intro !== null },
      cpu: cpu && { player: cpu.player, figure: cpu.figure, next: cpuNext ? { path: cpuNext.path?.steps ?? null, targets: cpuNext.targets } : null, text: cpu.text },
      facingOf: (id: string) => findFigure(state, id)?.figure.facing ?? null,
      placeOf: (id: string) => findFigure(state, id)?.figure.position ?? null,
    };
  }, [state, ctx, selected, marked, options, risky, asked, targets, active, drag, hoverOption, aiming, aimSpots, blastHexes, turner, enemyReach, cpu, cpuNext, beat, follow]);

  // ---- Figure's-eye view -------------------------------------------------
  const eye = useMemo(() => {
    if (!eyeView || !selected || !activeUnit || !activeCard) return null;
    const mySpots = spotsOf(activeUnit.id, selected);
    if (mySpots.length === 0) return null;
    const from = eyePoint({ ...mySpots[0]!, height: activeCard.height });
    // Look at the clicked (pinned) enemy, else a target, else the nearest enemy. Not the hovered one:
    // turning toward it moves it out from under the pointer, and the camera swings back and forth.
    const enemies = state.units
      .filter((u) => u.owner !== activeUnit.owner)
      .flatMap((u) => u.figures.filter((f) => !f.destroyed && f.position).map((f) => ({ u, f })));
    const near = (id: string) => enemies.find((x) => x.f.id === id);
    const pick =
      (pinnedFigure ? near(pinnedFigure) : undefined) ??
      [...targets].map(near).find(Boolean) ??
      [...enemies].sort(
        (a, b) => hexDistance(a.f.position!.hex, mySpots[0]!.hex) - hexDistance(b.f.position!.hex, mySpots[0]!.hex),
      )[0];
    let look: Vec3;
    if (pick) {
      const card = unitCard(pick.u, ctx)!;
      const p = pick.f.position!;
      const { x, z } = hexToWorld(p.hex);
      look = { x, y: (p.elevation + card.height * (HIT_BAND_FROM + 0.2)) * LEVEL_HEIGHT, z };
    } else {
      look = { x: from.x + 1, y: from.y, z: from.z };
    }
    // With facing, the view keeps to the figure's front cone.
    const facing = findFigure(state, selected)?.figure.facing;
    return { eye: from, look, ...(state.config.facing && facing !== undefined ? { facing: (facing * Math.PI) / 180 } : {}) };
  }, [eyeView, selected, activeUnit, activeCard, pinnedFigure, targets, state, ctx]);

  // ---- Board contents (`boardFigures`) ----
  const figures = boardFigures({ state: onBoard, shown, arrow: onBoard === state, ctx, names, turn, selected: marked, targets: cpuNext ? new Set(cpuNext.targets) : targets, hidden: eye ? selected : null, ghosts, deployment, resurrection });
  const selectedView = figures.find((f) => f.id === selected);
  /** The figure a CPU is about to move, as the move will leave it. */
  const cpuPreview = (): FigurePreview | null => {
    const path = cpuNext?.path;
    const view = figures.find((f) => f.id === cpuNext?.figure);
    const found = cpuNext?.figure ? findFigure(state, cpuNext.figure) : undefined;
    const end = path?.steps.at(-1);
    if (!path || !view || !found || !end) return null;
    const to = { hex: end.hex, elevation: end.elevation, rotation: end.rotation ?? found.figure.position?.rotation ?? 0 };
    return {
      figure: view,
      spots: figureSpots({ ...found.figure, position: to }, view.footprint, view.height, ctx),
      facing: path.facing ?? endFacing(view.footprint, path.start.hex, path.steps) ?? view.facing ?? 0,
      cone: false,
    };
  };
  /** The big figure being placed, as a click on the hovered hex would put it down. */
  const placingPreview = (): FigurePreview | null => {
    const unit = resurrectUnit ?? deployUnit;
    const card = resurrectCard ?? deployCard;
    const figure = resurrecting ? resurrectFigures[resurrecting.items.length] : deployUnit?.figures[pending.length];
    if (!landing || !unit || !card || !figure) return null;
    const { hex, rotation: turn } = landing.placement;
    return { figure: placedFigure(names, unit, card, figure, landing.spots), spots: landing.spots, facing: baseFacing(card.footprint, hex, turn), cone: false };
  };
  /** The chosen figure as the hovered move would leave it, or a big one being placed: where it ends and which way it faces. */
  const preview: FigurePreview | null = cpuNext?.path
    ? cpuPreview()
    : shownOption && selectedView && !eyeView && !drag?.dropped
      ? { figure: selectedView, spots: shownOption.spots, facing: facingAfter(shownOption), cone: !!state.config.facing }
      : placingPreview();

  // ---- New powers' choices: squads to raise, friends to carry, squads to call to arms ----
  const raiseChoices = modeKind === "raise" && selected ? raiseUnits(state, selected, ctx) : [];
  const carryChoices = selected && active && !active.moved.includes(selected) ? [...carryFriends(state, selected, ctx), ...carryFoes(state, selected, ctx)] : [];
  /** Carry Off: the enemy to take along, whose drop hex the player picks. */
  const foeToCarry = carryId && carryChoices.includes(carryId) && findFigure(state, carryId)?.unit.owner !== active?.player ? carryId : null;
  const dropSpots = dropping && foeToCarry && selected ? carrySpots(state, selected, foeToCarry, dropping.to, ctx) : [];
  const callerId = orders && activeUnit ? (activeUnit.figures.find((f) => !f.destroyed && f.position)?.id ?? null) : null;
  const calledThisRound = !!active && (state.called ?? []).includes(active.unitId);
  const callChoices = callerId ? callUnits(state, callerId, ctx) : [];

  // ---- The turn sheet: each figure's state, the chosen figure's pills and one line of help (`useTurnSheet`) ----
  const { figureState, figurePills, turnHint } = useTurnSheet({ state, ctx, names, turn, moves, selected, eyeView, aiming, throwing, prey: foeToCarry, dropping: dropping !== null, hoveredFigure, asking: asked !== null && shownOption === asked, engagedCount });

  /** Is a spot on a terrain tile (not the battlements of a castle wall or a ladder's rung)? */
  const onTile = (at: Step) => !!board.surfaceAt(at.hex, at.elevation) && !board.castleCell(at.hex, at.elevation - 1);
  // An outline goes round where the chosen figure may move (`MoveLines`), orange inside each spot that is risky to move to.
  const movePath = useMemo(
    () => (cpuNext?.path ? drawnPath(cpuNext.path.start, cpuNext.path.steps) : shownOption && moverAt ? drawnPath(moverAt, shownOption.path) : null),
    [cpuNext, shownOption, moverAt],
  );
  const markers: Marker[] = [];
  if (resurrecting && resurrectUnit && resurrecting.items.length < resurrectFigures.length) {
    const seen = new Set<string>();
    for (const step of resurrectOptions.flatMap((o) => o.spots)) {
      const key = stepKey(step);
      if (seen.has(key)) continue;
      seen.add(key);
      markers.push({ step, color: names.playerColor(resurrectUnit.owner), opacity: 0.4 });
    }
    if (landing) for (const s of landing.spots) markers.push({ step: s, color: "#ffffff", opacity: 0.6 });
  }
  if (deploying) {
    const seen = new Set<string>();
    for (const step of deployOptions.flatMap((o) => o.spots)) {
      const key = stepKey(step);
      if (seen.has(key)) continue;
      seen.add(key);
      markers.push({ step, color: names.playerColor(deploying.player), opacity: 0.4 });
    }
    if (landing) for (const s of landing.spots) markers.push({ step: s, color: "#ffffff", opacity: 0.6 });
  }
  // Battlements and ladder rungs are not tiles: their markers take the click.
  for (const s of reach.spots) {
    if (!onTile(s)) markers.push({ step: s, color: "#4caf50", opacity: 0.12, onClick: () => onSurfaceClick(s) });
  }
  if (shownOption) {
    if (moveBig) for (const s of shownOption.spots) markers.push({ step: s, color: "#ffffff", opacity: 0.6 });
    else markers.push({ step: shownOption.to, color: "#ffeb3b", opacity: 0.35 });
  }
  // What makes the move risky: the tiles on its way, and the enemies that would strike.
  for (const s of warning?.spots ?? []) markers.push({ step: s, color: "#ff8c00", opacity: 0.55 });
  // Where a CPU is about to go, and the hex or gate it is about to attack.
  if (cpuNext?.path?.steps.length) markers.push({ step: cpuNext.path.steps.at(-1)!, color: "#ffeb3b", opacity: 0.35 });
  for (const s of cpuNext?.spots ?? []) markers.push({ step: s, color: "#e53935", opacity: 0.45 });
  // The hex or figure a tutorial tip points at glows; if the player's camera has left it out of sight, the camera brings it back.
  const hint = tutorial && !tutorial.acted && quiet ? hintFor(tutorial, { selected, eyeView, mode: attackMode }).point : undefined;
  const pointed: Step | undefined =
    hint && "hex" in hint ? { hex: hexOf(hint.hex), elevation: pointLevel(hint, ctx) } : hint && "figure" in hint ? spotsOfFigure(hint.figure)[0] : undefined;
  if (pointed) markers.push({ step: pointed, color: GUIDE_GOLD, opacity: 0.6 });
  const pointedKey = pointed && tutorial ? `${tutorial.step}:${stepKey(pointed)}` : null;
  /** The last of these the camera has been checked for. */
  const [lookedFor, setLookedFor] = useState<string | null>(null);
  useEffect(() => {
    if (!pointed) return;
    // Once the board has drawn a frame or two, on the lesson's first step. A slow computer takes longer to put
    // the board up; until it is there it cannot say what is in sight, and moving the camera would be a mistake.
    const timer = window.setInterval(() => {
      const spot = boardSpots();
      if (!spot) return;
      window.clearInterval(timer);
      setLookedFor(pointedKey);
      const at = spot(pointed.hex, pointed.elevation);
      const left = leftColumn.current?.getBoundingClientRect().right ?? 0;
      const right = (showCard && rightColumn.current?.getBoundingClientRect().left) || window.innerWidth;
      const seen = at && at.x > left + 10 && at.x < right - 10 && at.y > 90 && at.y < window.innerHeight - 40;
      if (!seen) setFollowNow((f) => ({ id: "", key: (f?.key ?? 0) + 1, look: true, at: pointed }));
    }, 400);
    return () => window.clearInterval(timer);
  }, [pointedKey]);
  const sendAttack = (targetId: string, aim?: Step) => {
    if (!active || !selected) return;
    setAiming(null);
    dispatch({
      type: "attack",
      player: active.player,
      figureId: selected,
      targetId,
      ...(attackMode ? { ability: attackMode } : {}),
      ...(aim ? { aim: aim.hex } : {}),
    });
  };
  if (aiming) {
    const unit = state.units.find((u) => u.figures.some((f) => f.id === aiming));
    const height = unit ? unitCard(unit, ctx)!.height : 1;
    for (const s of aimSpots) {
      markers.push({ step: s, color: "#e53935", opacity: 0.35, height, onAttack: () => !busy && sendAttack(aiming, s) });
    }
  }
  for (const s of blastHexes) markers.push({ step: s, color: "#e53935", opacity: 0.3 });
  // A castle gate in reach: its door takes a normal attack.
  for (const gateId of gatesInReach) {
    const gate = gateById(ctx, gateId)!;
    for (const s of gateSpots(gate)) {
      markers.push({
        step: s,
        color: "#e53935",
        opacity: 0.3,
        height: gate.rules.gate!.passage,
        onAttack: () => !busy && active && selected && dispatch({ type: "attackGate", player: active.player, figureId: selected, gateId }),
      });
    }
  }
  /** Use a power (the `power` command) with the chosen figure. */
  const sendPower = (ability: string, aim: { targetId?: string; unitId?: string; at?: Step }) => {
    if (!active || !selected) return;
    setThrowing(null);
    dispatch({
      type: "power",
      player: active.player,
      figureId: selected,
      ability,
      ...(aim.targetId ? { targetId: aim.targetId } : {}),
      ...(aim.unitId ? { unitId: aim.unitId } : {}),
      ...(aim.at ? { at: { hex: aim.at.hex, elevation: aim.at.elevation } } : {}),
    });
  };
  // Hurl: orange hexes the picked-up enemy may be thrown onto.
  if (throwing && attackMode) {
    for (const s of throwSpots) markers.push({ step: s, color: "#ff9800", opacity: 0.45, onAttack: () => !busy && sendPower(attackMode, { targetId: throwing, at: s }) });
  }
  // Fire Breath: a red hex next to the figure for each way it may breathe; hovering one shows the row it burns.
  if (attackMode && breaths.length > 0) {
    const shown = hoverStep ? breaths.find((b) => b.line.some((h) => h.q === hoverStep.hex.q && h.r === hoverStep.hex.r)) : undefined;
    for (const b of breaths) {
      markers.push({ step: b.first, color: "#e53935", opacity: shown === b ? 0.6 : 0.35, onAttack: () => !busy && sendPower(attackMode, { at: b.first }) });
    }
    for (const h of shown?.line.slice(1) ?? []) {
      const top = Math.max(...ctx.board.surfaces(h).map((s) => s.elevation));
      markers.push({ step: { hex: h, elevation: top }, color: "#ff7043", opacity: 0.4 });
    }
  }
  /** Wings of Refuge: where a carried friend is set down beside a landing spot: the free hex nearest where it stands now. */
  const carryFor = (landing: Step): { figureId: string; to: Step } | null => {
    if (!carryId || !selected) return null;
    const from = findFigure(state, carryId)?.figure.position;
    const spots = carrySpots(state, selected, carryId, landing, ctx);
    if (!from || spots.length === 0) return null;
    const best = [...spots].sort((a, b) => hexDistance(a.hex, from.hex) - hexDistance(b.hex, from.hex))[0]!;
    return { figureId: carryId, to: { hex: best.hex, elevation: best.elevation } };
  };
  /** The move command for a move option: a teleport or a leap says so, and a flyer may carry a figure (an enemy to the hex picked, `drop`). */
  const moveCommand = (figureId: string, option: MoveOption, drop?: Step) => {
    const carry = option.ability ? null : drop && carryId ? { figureId: carryId, to: { hex: drop.hex, elevation: drop.elevation } } : carryFor(option.to);
    return {
      type: "move" as const,
      player: active!.player,
      figureId,
      path: option.path,
      ...(option.ability ? { ability: option.ability } : {}),
      ...(carry ? { carry } : {}),
    };
  };

  /** Whether a move may be made now. With an enemy to carry off, the player first picks where to set it down; a risky move asks for a second click. */
  const mayGo = (figureId: string, option: MoveOption): boolean => {
    if (!foeToCarry) return mayMove(figureId, option);
    setDropping(option);
    return false;
  };
  /** Carry Off: fly off with the enemy and set it down here. */
  const dropAt = (step: Step) => {
    if (busy || !selected || !dropping || !dropSpots.some((s) => sameStep(s, step))) return;
    dispatch(moveCommand(selected, dropping, step));
  };
  for (const s of dropSpots) markers.push({ step: s, color: "#ff9800", opacity: 0.45, onClick: () => dropAt(s), onAttack: () => dropAt(s) });

  // ---- Interaction -------------------------------------------------------
  const onSurfaceClick = (step: Step) => {
    if (busy) return;
    if (deploying && deployUnit) {
      if (pending.length >= deployUnit.figures.length) return;
      const option = deployAt(step);
      if (option) setPending([...pending, option]);
      return;
    }
    if (resurrecting && resurrectUnit) {
      if (resurrecting.items.length >= resurrectFigures.length) return;
      const option = resurrectAt(step);
      if (option) setResurrectItems([...resurrecting.items, option]);
      return;
    }
    if (active && selected) {
      const option = optionAt(step);
      if (option && mayGo(selected, option)) dispatch(moveCommand(selected, option));
    }
  };

  const onFigureClick = (id: string) => {
    if (busy) return;
    if (deploying && deployUnit?.figures.some((f) => f.id === id)) {
      const i = deployUnit.figures.findIndex((f) => f.id === id);
      if (i >= 0 && i < pending.length) setPending(pending.filter((_, j) => j !== i));
      return;
    }
    if (resurrecting && resurrectFigures.some((f) => f.id === id)) {
      const i = resurrectFigures.findIndex((f) => f.id === id);
      if (i >= 0 && i < resurrecting.items.length) setResurrectItems(resurrecting.items.filter((_, j) => j !== i));
      return;
    }
    // Carry Off: the two figures leave their hexes, so the enemy may be set down on one of them.
    const vacated = dropping ? spotsOfFigure(id).find((s) => dropSpots.some((d) => sameStep(d, s))) : undefined;
    if (vacated) return dropAt(vacated);
    // A big figure turned in place with R: a click on it makes the turn.
    if (active && id === selected && turnOption) {
      if (mayGo(id, turnOption)) dispatch(moveCommand(id, turnOption));
      return;
    }
    if (active && activeUnit?.figures.some((f) => f.id === id) && canAct(id)) {
      setSelected(id);
      return;
    }
    setPinnedFigure(pinnedFigure === id ? null : id);
  };

  // A right click attacks (or aims, throws or swaps): the left button only chooses, moves and looks.
  const onFigureAttack = (id: string) => {
    if (busy || !active || !selected || !targets.has(id)) return;
    setPinnedFigure(null);
    // Hurl: pick the enemy up, then right-click where to throw it.
    if (modeKind === "throw") setThrowing(throwing === id ? null : id);
    // A blast at a figure on several hexes: the player picks which of its hexes to aim at.
    else if (blast && spotsOfFigure(id).length > 1) setAiming(aiming === id ? null : id);
    else sendAttack(id);
  };
  const onSurfaceAttack = (step: Step) => {
    if (busy || !active || !selected || !attackMode || !blastHexes.some((s) => sameStep(s, step))) return;
    setPinnedFigure(null);
    dispatch({ type: "blast", player: active.player, figureId: selected, ability: attackMode, at: { hex: step.hex, elevation: step.elevation } });
  };

  // ---- Moving figures: hops, and dragging a figure to its hex (`useMoving`) ----
  const canDrag = (id: string) => !busy && !eyeView && !deploying && !resurrecting && canAct(id);
  const { motions, land, onDragStart, onDragEnd, carry } = useMoving({
    session,
    waiting: onBoard !== state,
    state,
    ctx,
    effects,
    drag,
    setDrag,
    mayDrag: canDrag,
    setSelected,
    selected,
    acting: !!active,
    busy,
    hoverOption,
    mayMove: mayGo,
    moveCommand,
  });

  // ---- The table: every unit's card, with the figures that are off the board ----
  const tableShape = tableKey(onBoard);
  const table = useMemo(() => tableFor(onBoard, ctx), [tableShape, ctx]);
  // Figures being placed are on the board, not their card; so are destroyed figures still shaking.
  const placing = new Set([
    ...(deployUnit ? deployUnit.figures.slice(0, pending.length).map((f) => f.id) : []),
    ...(resurrecting && resurrectUnit ? resurrectFigures.slice(0, resurrecting.items.length).map((f) => f.id) : []),
    ...ghosts.map((g) => g.id),
  ]);
  // Tokens on the cards show their numbers to their own player only (until revealed): online this
  // device's player; alone against CPUs the person; on a shared device the player whose turn it is, or who is placing tokens.
  const tokenViewer = isOnline || onlyViewer(session) ? onlyViewer(session) : state.phase === "turns" ? (active && !cpuTurn ? active.player : null) : state.phase === "placeTokens" && tokenPanelOpen ? tokenPlayer : null;
  const cardsOnTable = tableUnits(onBoard, ctx, (p) => names.playerColor(p), placing, tokenViewer);
  /** The figure a card on the table stands for: the unit's first still on the board, else its first. */
  const firstFigure = (unitId: string | null) => {
    const figures = state.units.find((u) => u.id === unitId)?.figures;
    return (figures?.find((f) => !f.destroyed && f.position) ?? figures?.[0])?.id ?? null;
  };

  // ---- Unit cards: the acting unit's, and below it the one under the pointer or clicked ----
  const ownFigure =
    selected ??
    cpuFigure ??
    (deployUnit ? deployUnit.figures[0]?.id : null) ??
    activeUnit?.figures.find((f) => !f.destroyed && f.position)?.id ??
    null;
  const mainCard = showCard && ownFigure ? findFigure(state, ownFigure) : undefined;
  /** The card behind the tab while it is folded. */
  const ownUnit = !showCard && ownFigure ? findFigure(state, ownFigure)?.unit : undefined;
  const ownCard = ownUnit ? unitCard(ownUnit, ctx) : undefined;
  const otherId = hoveredFigure ?? pinnedFigure;
  const otherFound = otherId ? findFigure(state, otherId) : undefined;
  const actingUnitId = deployUnit?.id ?? activeUnit?.id;
  const otherCard = otherFound && otherFound.unit.id !== actingUnitId && otherFound.unit.id !== mainCard?.unit.id ? otherFound : undefined;
  const cardView = (now: NonNullable<typeof mainCard>) => {
    // Figures and wounds as they were before an attack whose show is still playing.
    const hit = findFigure(shown, now.figure.id) ?? now;
    return (
      <UnitCardView
        key={hit.unit.id}
        card={unitCard(hit.unit, ctx)!}
        color={names.playerColor(hit.unit.owner)}
        alive={hit.unit.figures.filter((f) => !f.destroyed).length}
        wounds={hit.figure.wounds}
      />
    );
  };

  // ---- Camera: glide to the figure being followed, read when the request is made (`useCameraFocus`), ----
  // ---- and centre the picture between the side columns (`useViewInset`) ----
  const focusRequest = useCameraFocus(follow, onBoard, ctx, fallen, display);
  const columns = useViewInset(leftColumn, rightColumn, showCard);
  const viewInset = useMemo(() => columns && (diceBelow ? { ...columns, top: FIGHT_TITLE_ROOM, bottom: diceRoom(diceBelow, window.innerHeight) } : columns), [columns, diceBelow]);
  const [hexTip, setHexTip] = useHexTip();

  // ---- What the fight effects need: where each figure stands ----
  const anchorFor = (id: string): FigureAnchor | null => {
    const view = figures.find((f) => f.id === id);
    if (view) return anchorOf(view);
    // A castle gate under attack: its door.
    const gate = gateById(ctx, id);
    return gate ? anchorOf({ spots: gateSpots(gate), height: gate.rules.gate!.passage }) : null;
  };
  anchors.current = anchorFor;
  // ---- The fight scene: the intro's pairs, its effect, the title and the skip line (`useFightScene`) ----
  const { fight, intro, introEffect, fightTitle, skipHint } = useFightScene({ ctx, names, me, beat, watching, seen, effects, anchorFor });

  // ---- A tutorial lesson hears what the screen shows, for the steps that wait for it (`tutorial/`) ----
  const inLesson = !!session.practice;
  const hexTipOpen = hexTip !== null;
  useEffect(() => {
    if (inLesson) publishScreen({ at: session.commands.length, quiet, selected, eyeView, reach: reachOf, mode: attackMode, hexTip: hexTipOpen });
  }, [inLesson, session.commands.length, quiet, selected, eyeView, reachOf, attackMode, hexTipOpen]);
  useEffect(() => (inLesson ? () => publishScreen(null) : undefined), [inLesson]);

  const zones = useMemo(() => zoneOwners(state, ctx), [state.players, state.zones, ctx]);

  return (
    <div className="screen play" data-pending={busy ? "true" : undefined}>
      <Canvas
        className="canvas"
        // Drawn only when something changes: a resting board costs nothing, which matters without a graphics card.
        frameloop="demand"
        camera={{ position: [-center.span * 0.1, center.span * 0.72, center.span * 0.8], fov: 45 }}
        dpr={[1, 2]}
        onPointerMissed={() => setPinnedFigure(null)}
      >
        <BoardScene
          board={board}
          terrain={ctx.terrain}
          markers={markers}
          openGates={openGates}
          onSurfaceClick={onSurfaceClick}
          onSurfaceAttack={onSurfaceAttack}
          onSurfaceHover={setHoverStep}
          eyeView={eye}
          focus={focusRequest}
          backdrop={tableRoom(display.table)}
          dragging={!!drag && !drag.dropped}
          onInspect={setHexTip}
          inset={viewInset}
        >
          {(reach.spots.length > 0 || movePath) && <MoveLines reach={reach.spots} danger={reach.danger} path={movePath} />}
          {enemyReach && (
            <ReachLines
              reach={enemyReach}
              taken={(h) => figuresOn.has(hexKey(h)) || !ctx.board.surfaces(h).some((s) => s.clearance >= 1 && !ctx.board.sceneryAt(h, s.elevation))}
              onBoard={(h) => ctx.board.has(h)}
            />
          )}
          {warning && !drag?.dropped && <SpotTag at={warning.to} tag={warningTag} center={center} words={warning.lines.join()} />}
          <Pings pings={pings} center={center} />
          {state.glyphs && <GlyphTiles glyphs={state.glyphs.onBoard} />}
          <GlyphPickups pickups={pickups} onDone={(key) => setPickups((list) => list.filter((p) => p.key !== key))} />
          {intro && <FightIntro key={beat!.stamp} still={beat!.part === "dice" && graphics === "low"} special={intro.special} friendly={intro.friendly} pairs={intro.pairs} attackers={intro.attackers} targets={intro.targets} center={center} effect={introEffect} />}
          {batches.map((b) => (
            <WoundNumbers
              key={b.stamp}
              numbers={numbersOf(b)}
              center={center}
              then={destroyedIn(b).length > 0 ? (fx ? REACTION_SECONDS.topple : SHAKE_SECONDS) : 0}
              onStart={() => batchStarted(b)}
              onFloated={() => batchFloated(b)}
              onDone={() => batchDone(b)}
            />
          ))}
          {fx && <Particles bursts={bursts} />}
          <GamingTable layout={table} style={display.table} />
          <TableCards
            layout={table}
            units={cardsOnTable}
            onHover={(unitId) => hoverFigure(firstFigure(unitId))}
            onClick={(unitId) => {
              const id = firstFigure(unitId);
              setPinnedFigure(pinnedFigure === id ? null : id);
            }}
          />
          <Figures
            figures={figures}
            onClick={onFigureClick}
            onAttack={onFigureAttack}
            onHover={(id) => {
              setPointedFigure(id);
              hoverFigure(id);
            }}
            labels={labelLayer}
            motions={motions}
            jump={jump}
            shake={shake}
            reactions={fx ? reactions : null}
            carry={carry}
            canDrag={canDrag}
            onDragStart={onDragStart}
            onDragEnd={onDragEnd}
            onLand={land}
            preview={preview}
          />
        </BoardScene>
        <RightClicks />
        <PingInput
          enabled={canPing}
          center={center}
          onPing={ping}
        />
        {inLesson && <TutorialBoard center={center} />}
        <TestHook offset={center} page={{ drawing, latest: drawings, looking: pointedKey !== null && pointedKey !== lookedFor }} />
      </Canvas>
      <FigureLabels figures={figures} layer={labelLayer} show={display.nameTags} pointed={pointedFigure} />
      {warning && !drag?.dropped && (
        <div ref={warningTag} className={`move-warning${asked === shownOption ? " asked" : ""}`} role="status" aria-label="Move warning">
          <ul>
            {warning.lines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <p>{asked === shownOption ? `Click the ${asked && asked === turnOption ? "figure" : "hex"} again to go. Esc cancels.` : "A risky move takes two clicks."}</p>
        </div>
      )}
      <HexTip tip={hexTip} board={board} terrain={ctx.terrain} zones={zones} glyphs={state.glyphs?.onBoard} gates={state.gates} config={state.config} onClose={() => setHexTip(null)} />

      {shown.phase !== "deploy" && shown.round > 0 && <RoundBar state={shown} ctx={ctx} names={names} presence={presence} pause={pause} />}
      <OnlineBar session={session} />

      <aside className="hud-left" ref={leftColumn}>
        {deploying && deployUnit && deployCard && (
          <section className="panel ledger-sheet" aria-label="Deployment" aria-busy={placingNow}>
            <Ribbon
              color={names.playerColor(deploying.player)}
              faction={deployCard.faction}
              eyebrow={`${names.player(deploying.player)} · Deployment`}
              title={`Place ${deployCard.name}`}
            />
            <Pills pills={[{ text: `${pending.length} of ${deployUnit.figures.length} placed`, tone: pending.length === deployUnit.figures.length ? "good" : undefined }]} />
            <Hint>
              Click highlighted hexes in your start zone; click a placed figure to pick it up again.
              {deployBig ? " R turns it." : ""}
            </Hint>
            <div className="actions">
              <button type="button" onClick={autoDeploy} disabled={placingNow || pending.length === deployUnit.figures.length}>
                Auto place
              </button>
              <button type="button" onClick={() => setPending([])} disabled={placingNow || pending.length === 0}>
                Clear
              </button>
              <button
                type="button"
                className="primary"
                disabled={placingNow || pending.length !== deployUnit.figures.length || busy}
                onClick={confirmDeploy}
              >
                Confirm
              </button>
              {unitsLeft(deploying.player) > 1 && (
                <button
                  type="button"
                  disabled={busy || placingNow}
                  title="Put this unit and each one after it on free hexes of your start zone, as its turn comes"
                  onClick={() => placeRest(deploying.player, true)}
                >
                  Place the rest of my army
                </button>
              )}
            </div>
          </section>
        )}

        {placingRest
          .filter((p) => p !== deploying?.player && unitsLeft(p) > 0)
          .map((p) => (
            <section key={p} className="panel ledger-sheet placing-rest" aria-label={`${names.player(p)}'s army`}>
              <Hint>The rest of {names.player(p)}'s army is placed as each unit's turn comes.</Hint>
              <div className="actions">
                <button type="button" onClick={() => placeRest(p, false)}>
                  Stop, I will place them
                </button>
              </div>
            </section>
          ))}

        {nextDeployment && !deploying && (
          <section className="panel ledger-sheet" aria-label="Deployment">
            <Ribbon
              color={names.playerColor(nextDeployment.player)}
              faction={ctx.cards.get(state.units.find((u) => u.id === nextDeployment.unitId)?.cardId ?? "")?.faction}
              eyebrow={`${names.player(nextDeployment.player)} · Deployment`}
              title={names.unit(nextDeployment.unitId)}
            />
            <Hint>Waiting for {names.player(nextDeployment.player)} to place this unit.</Hint>
          </section>
        )}

        {state.phase === "placeTokens" && !tokenPanelOpen && tokenWaiting.length > 0 && isOnline && (
          <section className="panel" aria-label="Activation tokens">
            <h2>Activation tokens</h2>
            <p className="muted small">
              Waiting for {tokenWaiting.map((p) => names.player(p.id)).join(", ")} to place their tokens in secret.
            </p>
          </section>
        )}

        {state.phase === "initiative" && !initiativeOpen && (
          <section className="panel" aria-label="Initiative">
            <h2>Initiative</h2>
            <p className="muted small">
              Waiting for{" "}
              {state.players
                .filter((p) => !p.eliminated && !(state.initiativeReady ?? []).includes(p.id))
                .map((p) => p.name)
                .join(", ")}{" "}
              to roll for initiative.
            </p>
          </section>
        )}

        {active && activeUnit && activeCard && !(held && initiativeOpen) && (
          <section className="panel ledger-sheet" aria-label="Current turn">
            <Ribbon
              color={names.playerColor(active.player)}
              faction={activeCard.faction}
              eyebrow={`${names.player(active.player)} · ${active.called ? "Called to arms" : `Turn ${active.token}`}`}
              title={names.unit(activeUnit.id)}
            />
            {session.turnEndsAt !== null && (
              <TurnClock
                key={session.clockKey ?? ""}
                endsAt={session.turnEndsAt}
                // Hot-seat, the screen ends the turn when its time runs out; online, the server does.
                onTimeUp={session.kind === "local" ? () => dispatch({ type: "endTurn", player: active.player, timedOut: true }) : undefined}
              />
            )}
            {activeUnit.figures.length > 1 && (
              <ul className="figure-list">
                {activeUnit.figures
                  .filter((f) => !f.destroyed)
                  .map((f) => {
                    const engaged = engagedCount(f.id);
                    return (
                      <li key={f.id}>
                        <button
                          type="button"
                          className={`figure-button ${selected === f.id ? "on" : ""}`}
                          disabled={!canAct(f.id)}
                          onClick={() => setSelected(f.id)}
                        >
                          {names.figure(f.id)}
                          <span className="figure-state">{figureState(f.id)}</span>
                          {engaged > 0 && <span className="tag">engaged</span>}
                          {state.pinned?.includes(f.id) && <span className="tag">pinned</span>}
                        </button>
                      </li>
                    );
                  })}
              </ul>
            )}
            {myTurn && selected && <Pills pills={figurePills(selected)} />}
            {specials.length > 0 && selected && !active.attacked.includes(selected) && (
              <div className="segmented action-modes" role="radiogroup" aria-label="Attack with">
                {[{ id: null as string | null, name: "Attack" }, ...specials].map((a) => (
                  <button
                    key={a.id ?? "attack"}
                    type="button"
                    data-guide={a.id ?? "attack"}
                    role="radio"
                    aria-checked={attackMode === a.id}
                    className={attackMode === a.id ? "on" : ""}
                    onClick={() => setAttackMode(a.id)}
                  >
                    {a.name}
                  </button>
                ))}
              </div>
            )}
            {myTurn && selected && attackMode && modeKind === "stomp" && !active.attacked.includes(selected) && (
              <div className="actions power-actions">
                <button type="button" className="primary" disabled={busy} onClick={() => sendPower(attackMode, {})}>
                  {specials.find((s) => s.id === attackMode)?.name}
                </button>
              </div>
            )}
            {myTurn && selected && attackMode && modeKind === "raise" && !active.attacked.includes(selected) && (
              <div className="power-choices" role="group" aria-label="Squads to call back">
                {raiseChoices.length === 0 ? (
                  <p className="muted small">No friendly Orc or Undead squad has a fallen figure to call back.</p>
                ) : (
                  raiseChoices.map((u) => (
                    <button key={u} type="button" disabled={busy} onClick={() => sendPower(attackMode, { unitId: u })}>
                      {names.unit(u)}
                    </button>
                  ))
                )}
              </div>
            )}
            {myTurn && selected && carryChoices.length > 0 && options.size > 0 && (
              <div className="segmented carry-choice" role="radiogroup" aria-label="Carry a figure">
                {[null, ...carryChoices].map((id) => {
                  const foe = id !== null && findFigure(state, id)?.unit.owner !== active.player;
                  return (
                    <button
                      key={id ?? "alone"}
                      type="button"
                      role="radio"
                      aria-checked={carryId === id}
                      className={carryId === id ? "on" : ""}
                      title={foe ? "Takes the place of this figure's attack this turn" : undefined}
                      onClick={() => setCarryId(id)}
                    >
                      {id ? `${foe ? "Carry off" : "Carry"} ${names.figure(id)}` : "Fly alone"}
                    </button>
                  );
                })}
              </div>
            )}
            {myTurn && orders && callerId && (
              <div className="power-choices" role="group" aria-label={orders.name}>
                <span className="power-label">{orders.name}</span>
                {calledThisRound ? (
                  <span className="muted small">used this round</span>
                ) : callChoices.length === 0 ? (
                  <span className="muted small">no Disciplined squad in reach</span>
                ) : (
                  callChoices.map((u) => (
                    <button
                      key={u}
                      type="button"
                      aria-pressed={active.callUnit === u}
                      className={active.callUnit === u ? "on" : ""}
                      disabled={busy}
                      onClick={() => {
                        if (!active || !callerId) return;
                        dispatch({ type: "power", player: active.player, figureId: callerId, ability: orders.id, unitId: u });
                      }}
                    >
                      {names.unit(u)}
                    </button>
                  ))
                )}
              </div>
            )}
            {othersWatching.length > 0 && !beat && (
              <p className="watching-note" role="status">
                Waiting for {othersWatching.map((p) => names.player(p)).join(", ")} to finish watching the attack.
              </p>
            )}
            <Hint>
              {reminder > 0
                ? `${reminder === 1 ? "1 figure has" : `${reminder} figures have`} not acted yet. Press again to end the turn anyway.`
                : pause?.paused && cpuTurn
                  ? `${cpu?.text ?? ""} Paused${pause.by ? ` by ${names.player(pause.by)}` : ""}: look around, and press Resume to go on.`.trim()
                  : (cpu?.text ?? turnHint())}
            </Hint>
            {myTurn && (
              <div className="actions">
                <button
                  type="button"
                  className="primary"
                  data-guide="end-turn"
                  disabled={busy || eyeView}
                  title={eyeView ? "Exit eye view before ending the turn" : "End the turn (Space)"}
                  onClick={endTurn}
                >
                  {reminder > 0 ? "End turn anyway" : "End turn"}
                </button>
                <button
                  type="button"
                  data-guide="eye-view"
                  aria-pressed={eyeView}
                  onClick={() => setEyeView(!eyeView)}
                  disabled={!selected && !eyeView}
                  title="See the battlefield from the selected figure's eyes (E)"
                >
                  {eyeView ? "Exit eye view" : "Eye view"}
                </button>
                {undosLeft !== null && (
                  <button
                    type="button"
                    data-guide="undo"
                    onClick={undoMove}
                    disabled={!canUndo}
                    title={
                      undosLeft === 0
                        ? "You have used all your undos this game"
                        : (active.undoable ?? 0) > 0
                          ? `Take back the last move (U). ${undosLeft} left this game.`
                          : "Nothing to take back: attacks and moves that rolled dice cannot be undone"
                    }
                  >
                    Undo ({undosLeft})
                  </button>
                )}
              </div>
            )}
          </section>
        )}

        {resurrecting && resurrectUnit && resurrectCard && (
          <section className="panel ledger-sheet" aria-label="Resurrection">
            <Ribbon
              color={names.playerColor(resurrectUnit.owner)}
              faction={resurrectCard.faction}
              eyebrow={`${names.player(resurrectUnit.owner)} · Resurrection`}
              title={`Place ${resurrectCard.name}`}
            />
            <Pills
              pills={[{ text: `${resurrecting.items.length} of ${resurrectFigures.length} placed`, tone: resurrecting.items.length === resurrectFigures.length ? "good" : undefined }]}
            />
            <Hint>
              Click highlighted hexes, each within {ctx.tuning?.glyphs?.summonRange ?? 3} hexes of one of your figures; click a placed figure to pick it
              up again.{resurrectBig ? " R turns it." : ""} Esc cancels.
            </Hint>
            <div className="actions">
              <button type="button" onClick={autoResurrect} disabled={resurrecting.items.length === resurrectFigures.length}>
                Auto place
              </button>
              <button type="button" onClick={() => setResurrectItems([])} disabled={resurrecting.items.length === 0}>
                Clear
              </button>
              <button type="button" onClick={() => setResurrect(null)}>
                Cancel
              </button>
              <button
                type="button"
                className="primary"
                disabled={resurrecting.items.length !== resurrectFigures.length || busy}
                onClick={confirmResurrect}
              >
                Confirm
              </button>
            </div>
          </section>
        )}

        {tokenPlayer && tokenPanelOpen && (
          <TokenPanel
            key={`${state.round}:${tokenPlayer}`}
            state={state}
            player={tokenPlayer}
            names={names}
            onSubmit={(tokens) => {
              setRevealedFor(null);
              dispatch({ type: "placeTokens", player: tokenPlayer, tokens });
            }}
          />
        )}

        <Drawer
          tabs={[
            { id: "log", label: "Log", content: <EventLog events={logEvents} names={names} state={state} onLook={lookAt} /> },
            ...(glyphsInPlay
              ? [
                  {
                    id: "glyphs",
                    label: "Glyphs",
                    badge: glyphsHeld,
                    fresh: pickups.length > 0,
                    content: (
              <GlyphPanel
                state={state}
                ctx={ctx}
                names={names}
                shown={glyphsShown}
                fresh={pickups.map((p) => p.glyphId)}
                user={active && myTurn && !busy && !eyeView ? active.player : null}
                onUse={(glyphId, unitId) => active && dispatch({ type: "useGlyph", player: active.player, glyphId, unitId })}
                onResurrect={(glyphId, unitId) => {
                  setAiming(null);
                  setEyeView(false);
                  setResurrect({ glyphId, unitId, items: [] });
                }}
                resurrecting={resurrecting?.glyphId ?? null}
              />
                    ),
                  },
                ]
              : []),
            { id: "keys", label: "Keys", content: <HotKeys online={isOnline} cpus={pause !== null} /> },
          ]}
        />
      </aside>

      <aside className={`hud-right${mainCard && otherCard ? " two-cards" : ""}`} ref={rightColumn}>
        {ownFigure && showCard && (
          <button type="button" className="card-toggle" aria-pressed onClick={toggleCard} title="Fold the unit card to a tab (C)">
            Fold card ▸
          </button>
        )}
        {ownCard && !showCard && (
          <button type="button" className="card-tab" onClick={toggleCard} aria-label={`Show unit card: ${ownCard.name}`} title="Show the unit card (C)">
            <span aria-hidden="true">◂</span>
            <FactionSeal faction={ownCard.faction} size={22} />
            <span className="card-tab-name">{ownCard.name}</span>
          </button>
        )}
        {mainCard && <div className="unit-card-main">{cardView(mainCard)}</div>}
        {otherCard && (
          <div className="unit-card-other" aria-label="Other unit">
            {cardView(otherCard)}
          </div>
        )}
        {enemyReach && reachOf && (
          <p className="reach-key" role="status">
            <span className="reach-move">Where {names.figure(reachOf)} could move next turn</span>
            <span className="reach-strike">What it could then attack</span>
          </p>
        )}
        <div className="hud-corner">
          <GameMenu session={session} round />
          <DisplayMenu />
          <HelpButton />
        </div>
      </aside>

      {session.error && (
        <div className="toast error" role="alert" onClick={clearError}>
          {session.error}
        </div>
      )}

      {/* While the attack or the dice show plays, the dice panel waits; it keeps the result afterwards. */}
      {!show && !beat && !held && <DiceOverlay events={session.lastEvents} names={names} stamp={session.events.length} />}
      {beat?.part === "intro" && (
        <div
          className={`fight-intro${cpuTurn ? " through" : ""}`}
          role="dialog"
          aria-label="Attack begins"
          data-kind={fight?.ability ? "special" : fight?.pairs[0]?.ranged ? "ranged" : "melee"}
          onClick={skipBeat}
        >
          <div className="fight-title" style={{ borderColor: fight?.friendly ? FRIENDLY_GOLD : ATTACK_RED }}>
            {fightTitle}
          </div>
          <div className="fight-hint">{skipHint}</div>
        </div>
      )}
      {beat?.part === "dice" && display.dice !== "none" && (
        <AttackShow
          key={beat.stamp}
          rolls={throws}
          mode={display.dice}
          below={!beat.wide}
          through={cpuTurn}
          // The cards and figures as they stood before the attack: its wounds are dealt once the dice have landed.
          state={shown}
          ctx={ctx}
          names={names}
          onClose={beatPlayed}
          onSkip={skipBeat}
          hint={skipHint}
        />
      )}
      {initiativeOpen && (
        <InitiativeShow
          key={together ? `round-${state.round}` : (show?.stamp ?? session.events.length)}
          event={initiativeEvent}
          players={state.players
            .filter((p) => !p.eliminated)
            .sort((a, b) => a.seat - b.seat)
            .map((p) => p.id)}
          ready={state.initiativeReady ?? []}
          onRoll={together ? (player) => dispatch({ type: "rollInitiative", player }) : undefined}
          busy={busy}
          names={names}
          // Online each player clicks to roll their own d20; on one device every die is thrown by itself.
          mayRoll={(p) => session.kind === "online" && p === session.me}
          onClose={closeShow}
        />
      )}

      {tokenPlayer && !tokenPanelOpen && !tokensAlone && (
        <PassScreen
          name={names.player(tokenPlayer)}
          color={names.playerColor(tokenPlayer)}
          onReady={() => setRevealedFor(tokenPlayer)}
        />
      )}

      {state.phase === "gameOver" && !held && showResult && !showSummary && (
        <GameOver
          state={state}
          ctx={ctx}
          names={names}
          onNewGame={isOnline ? closeOnline : endSession}
          onSummary={() => setShowSummary(true)}
          onClose={() => setShowResult(false)}
        />
      )}
      {state.phase === "gameOver" && !held && showResult && showSummary && (
        <BattleSummary
          state={state}
          events={session.events}
          ctx={ctx}
          names={names}
          onBack={backFromSummary}
          onNewGame={isOnline ? closeOnline : endSession}
        />
      )}
    </div>
  );
}
