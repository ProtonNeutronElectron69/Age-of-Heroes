import { CARDS, CPU_ARMIES, CPU_DIFFICULTIES, CPU_STYLES, MAPS, MAP_COVERS, MAP_RELIEFS, MAP_SIZES, TUNING, buildBoard, contextFor, sizeFits, type MapCover, type MapRelief, type MapSize } from "@aoh/content";
import { MAX_NAME_LENGTH, ONLINE_TURN_TIMER, parseReplay, type Replay, type RoomSettings } from "@aoh/protocol";
import { GLYPH_KINDS, MAX_BUDGET, MAX_PLAYERS, MIN_PLAYERS, NEW_GAME_RULES, TURN_TIMER_CHOICES, replayGame, seedFromString, type CpuArmy, type CpuDifficulty, type MapDefinition } from "@aoh/rules";
import { useEffect, useMemo, useRef, useState } from "react";
import { customMaps, deleteCustomMap, findMap } from "../maps";
import {
  clearOnlineError,
  createRoom,
  defaultServerUrl,
  joinRoom,
  lastOnlineSave,
  normalizeServerUrl,
  rejoinSaved,
  resumeRoom,
  savedName,
  savedSeat,
  spectateRoom,
  useOnline,
} from "../online";
import { SEAT_COLORS, SEAT_COLOR_NAMES } from "../scene/scale";
import { deleteSave, describeSummary, downloadGameFile, formatSavedAt, listSaves, type SaveSlot } from "../saves";
import { loadGame, resumeSavedGame, savedGame, startGame } from "../session";
import { MapPicker, type MapChoice } from "./menu/MapPicker";
import { RANDOM_MAP_ID, freshSeed, randomMapFor, setRandomChoice, sizeFor, useRandomChoice } from "../randomMap";
import { confirmChoice } from "../ui/ConfirmDialog";
import { openRulesGuide } from "../ui/RulesGuide";
import { MenuFrame, type MenuCommand } from "./menu/MenuFrame";
import { startQuickBattle } from "../quickBattle";
import { FIRST_SEATS, MAX_CPU_PLAYERS, SURPRISE, cpuSeat, type SeatChoice } from "../cpuSeats";
import { pageInvite } from "../invite";
import { SERVER_STATE_TEXT, useServerStatus, type ServerState } from "../serverStatus";

const ROUND_LIMITS = [null, 5, 8, 12] as const;
/** Point goals offered, as percentages of the average army's points (tuning data); null for none. */
const POINT_GOALS: readonly (number | null)[] = [null, ...(TUNING.battleScore?.goals ?? [])];
const BUDGETS = [500, 750, 1000, 1500] as const;
/** A new game starts with 1000 points a side and no round limit. */
const DEFAULT_BUDGET = 1000;
const MIN_POINTS = 50;
/** How many players each premade map hosts, for its button. */
const PREMADE_COUNTS = new Map(MAPS.map((m) => [m.id, buildBoard(m).board.playerCounts()]));

interface ResumeChoice {
  readonly record: Replay;
  readonly label: string;
  readonly armies: readonly { readonly id: string; readonly name: string; readonly color: string; readonly out: boolean }[];
}

interface Props {
  /** Open the map editor, optionally starting from an existing map. */
  onOpenEditor: (map: MapDefinition | null) => void;
  /** Map to select when the screen opens (e.g. one just made in the editor). */
  initialMapId?: string;
  /** Browse every unit card and its figure model. */
  onOpenUnits: () => void;
  /**
   * Open the map gallery, at the map chosen now. `random` is the random battlefield and the most
   * players it was made for, so the gallery can make another like it.
   */
  onOpenMaps: (mapId: string, random?: { readonly map: MapDefinition; readonly players: number }) => void;
}

/** Hot seat, against the CPU, or online. */
type Where = "local" | "cpu" | "online";

/** The invite link this page was opened with is used by the first menu shown, then forgotten. */
let inviteUsed = false;

export function SetupScreen({ onOpenEditor, initialMapId, onOpenUnits, onOpenMaps }: Props) {
  const online = useOnline();
  const [invite] = useState(() => (inviteUsed ? null : pageInvite));
  useEffect(() => {
    inviteUsed = true;
  }, []);
  const [where, setWhere] = useState<Where>(() => (invite || online.error || savedSeat() ? "online" : "local"));
  const [view, setView] = useState<"play" | "saves">("play");
  const [serverUrl, setServerUrl] = useState(() => (invite?.server ? normalizeServerUrl(invite.server) : defaultServerUrl()));
  /** The server address field shows when it is empty, or once Advanced is clicked. */
  const [advanced, setAdvanced] = useState(false);
  const serverState = useServerStatus(serverUrl, where === "online");
  const [myName, setMyName] = useState(() => savedName());
  const [code, setCode] = useState(() => invite?.code ?? "");
  const [menuError, setMenuError] = useState<string | null>(null);
  const saveInput = useRef<HTMLInputElement>(null);
  const [saves, setSaves] = useState(() => listSaves());
  const [loadError, setLoadError] = useState<string | null>(null);
  const resumeInput = useRef<HTMLInputElement>(null);
  const [resumeChoice, setResumeChoice] = useState<ResumeChoice | null>(null);
  const [resumeError, setResumeError] = useState<string | null>(null);
  const [chosenCount, setCount] = useState(2);
  const count = where === "cpu" ? Math.min(chosenCount, MAX_CPU_PLAYERS) : chosenCount;
  /** Against the CPU: who plays each seat, and how hard its CPUs are to beat. */
  const [seats, setSeats] = useState<readonly SeatChoice[]>(FIRST_SEATS);
  const [difficulty, setDifficulty] = useState<CpuDifficulty>("normal");
  const [names, setNames] = useState<string[]>(SEAT_COLOR_NAMES.map((c) => `${c} Player`));
  const [budget, setBudget] = useState(DEFAULT_BUDGET);
  const [budgetText, setBudgetText] = useState(String(DEFAULT_BUDGET));
  const [noLimit, setNoLimit] = useState(false);
  const [factionPure, setFactionPure] = useState(false);
  const [roundLimit, setRoundLimit] = useState<number | null>(null);
  /** With no round limit and no point goal, the game goes on until one army is left. */
  const [pointGoal, setPointGoal] = useState<number | null>(null);
  /** Glyphs scattered on the battlefield when deployment ends: 0 (none) to one of each kind. */
  const [glyphs, setGlyphs] = useState(4);
  /** Each turn's time limit in minutes; 0 for none. */
  const [turnTimer, setTurnTimer] = useState(0);
  /** Online games always have a turn timer (ONLINE_TURN_TIMER unless the host picks another), so a player who has gone does not stall everyone. */
  const [onlineTimer, setOnlineTimer] = useState(ONLINE_TURN_TIMER);
  const [mine, setMine] = useState(() => customMaps());
  const [mapId, setMapId] = useState(() => (initialMapId && (initialMapId === RANDOM_MAP_ID || findMap(initialMapId)) ? initialMapId : MAPS[0]!.id));
  // A random battlefield is made for the players chosen here; online, for as many as its size hosts.
  const random = useRandomChoice();
  const isRandom = mapId === RANDOM_MAP_ID;
  const randomPlayers = where === "online" ? MAP_SIZES[random.size].maxPlayers : count;
  const map = isRandom ? randomMapFor(random, randomPlayers) : (MAPS.find((m) => m.id === mapId) ?? mine.find((m) => m.id === mapId) ?? MAPS[0]!);
  const mapCounts = useMemo(() => buildBoard(map).board.playerCounts(), [map]);
  // Any number of players can have a random battlefield: a bigger one is made if the size chosen is too small.
  const counts = (isRandom && where !== "online" ? [2, 3, 4, 5, 6] : mapCounts).filter((n) => where !== "cpu" || n <= MAX_CPU_PLAYERS);
  const players = counts.includes(count) ? count : (counts[0] ?? MIN_PLAYERS);
  const saved = savedGame();
  const seat = savedSeat();
  /** The online game this browser last hosted, kept from the server's automatic saves until it is left or finished. */
  const lastSave = useMemo(() => lastOnlineSave(), [online.status, online.error]);
  const isCustom = mine.some((m) => m.id === map.id);
  const mapChoices = useMemo<MapChoice[]>(
    () => [
      { id: RANDOM_MAP_ID, name: "Random battlefield", description: "A new battlefield made from your choices of size, ground and cover.", counts: [2, 3, 4, 5, 6], mine: false },
      ...MAPS.map((m) => ({ id: m.id, name: m.name, description: m.description, counts: PREMADE_COUNTS.get(m.id) ?? [], mine: false })),
      ...mine.map((m) => ({ id: m.id, name: m.name, description: m.description, counts: buildBoard(m).board.playerCounts(), mine: true })),
    ],
    [mine],
  );
  const nameOk = myName.trim().length > 0;
  const codeOk = /^[A-Za-z]{4,8}$/.test(code.trim());
  const budgetOk = noLimit || (budget >= MIN_POINTS && budget <= MAX_BUDGET);
  const pickBudget = (n: number) => {
    setBudget(n);
    setBudgetText(String(n));
  };
  const serverOk = serverUrl.trim().length > 0;

  const create = () => {
    const settings: RoomSettings = {
      roundLimit,
      pointGoal,
      budget: noLimit ? null : budget,
      factionPure,
      glyphs,
      turnTimer: onlineTimer,
      map,
    };
    createRoom(serverUrl, myName.trim(), settings);
  };

  const readGameFile = async (file: File): Promise<Replay> => {
    try {
      return parseReplay(JSON.parse(await file.text()));
    } catch (e) {
      throw new Error(e instanceof SyntaxError ? "That file is not an Age of Heroes game file." : (e as Error).message);
    }
  };

  /** Loading or starting a game replaces the unfinished one kept from last time (one with something played in it), so check first. */
  const mayReplaceCurrent = async (how: "load" | "start" = "load") =>
    !saved ||
    saved.commands.length === 0 ||
    saved.summary?.progress === "Game over" ||
    confirmChoice({
      title: "Replace your unfinished game?",
      message: `${how === "load" ? "Loading" : "A new game"} replaces your unfinished game${saved.summary ? ` (${describeSummary(saved.summary)})` : ""}. To keep it, choose Continue and save it first.`,
      confirm: how === "load" ? "Load anyway" : "Start anyway",
    });

  const openSave = async (file: File) => {
    setLoadError(null);
    try {
      const record = await readGameFile(file);
      if (!(await mayReplaceCurrent())) return;
      const problem = loadGame(record);
      if (problem) setLoadError(problem);
    } catch (e) {
      setLoadError((e as Error).message);
    }
  };

  /** Check a saved game can be continued, then ask which army is the host's. */
  const chooseResume = (record: Replay, label: string) => {
    setResumeError(null);
    setResumeChoice(null);
    try {
      const { state } = replayGame(record.setup, record.commands, contextFor(record.map).ctx);
      if (state.phase === "gameOver") throw new Error("That game is already over.");
      if (record.setup.players.some((p) => p.cpu)) throw new Error("Games with CPU players can only be played on one device, so this one cannot be hosted online.");
      setResumeChoice({
        record,
        label,
        armies: record.setup.players.map((p) => ({
          ...p,
          out: state.players.find((x) => x.id === p.id)?.eliminated ?? false,
        })),
      });
    } catch (e) {
      setResumeError((e as Error).message);
    }
  };

  const openResumeFile = async (file: File) => {
    try {
      const record = await readGameFile(file);
      chooseResume(record, record.name ?? file.name.replace(/\.json$/i, ""));
    } catch (e) {
      setResumeError((e as Error).message);
    }
  };

  const loadSlot = async (slot: SaveSlot) => {
    setLoadError(null);
    if (!(await mayReplaceCurrent())) return;
    const problem = loadGame(slot.record);
    if (problem) setLoadError(problem);
  };

  /** The choices of a game on this device, but for its map. */
  const localSetup = (playing: number, points: number | null) => ({
    seed: seedFromString(`${Date.now()}:${Math.random()}`),
    roundLimit,
    pointGoal,
    budget: points,
    factionPure,
    ...NEW_GAME_RULES,
    glyphs,
    ...(turnTimer > 0 ? { turnTimer } : {}),
    players: Array.from({ length: playing }, (_, i) => ({
      id: `p${i + 1}`,
      name: names[i]!.trim() || `Player ${i + 1}`,
      color: SEAT_COLORS[i]!,
      // Against the CPU: seats it plays have a name, a kind of army and a behavior of their own.
      ...(where === "cpu" && seats[i]?.cpu ? cpuSeat(i, seats[i], difficulty) : {}),
    })),
  });

  const start = async () => {
    if (await mayReplaceCurrent("start")) startGame({ ...localSetup(players, noLimit ? null : budget), mapId: map.id }, map);
  };

  // A quick battle takes the players, points and rules chosen for a game on this device; its map and armies are random.
  const quickBudget = !noLimit && budgetOk ? budget : DEFAULT_BUDGET;
  const quick = async () => {
    setMenuError(null);
    if (!(await mayReplaceCurrent("start"))) return;
    const problem = startQuickBattle(localSetup(count, quickBudget));
    if (problem) setMenuError(`The quick battle could not start: ${problem}`);
  };

  // ---- Settings shared by both ways to play --------------------------------
  const playersSection =
    where === "online" ? (
      <section className="mp-sec mp-players">
        <h3 className="mp-label">Players</h3>
        <p className="mp-hint">
          {counts.length === 0
            ? "This map has no start zone layouts."
            : `This map hosts ${counts.join(", ")} players. Seats and colours follow the order people join.`}
        </p>
      </section>
    ) : (
      <section className="mp-sec mp-players">
        <h3 className="mp-label">Players</h3>
        <div className="mp-seg" role="radiogroup" aria-label="Number of players">
          {Array.from({ length: (where === "cpu" ? MAX_CPU_PLAYERS : MAX_PLAYERS) - MIN_PLAYERS + 1 }, (_, i) => i + MIN_PLAYERS).map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={players === n}
              className={players === n ? "on" : ""}
              disabled={!counts.includes(n)}
              title={counts.includes(n) ? undefined : "This map does not have enough start zones"}
              onClick={() => setCount(n)}
            >
              {n}
            </button>
          ))}
        </div>
        {where === "cpu" && (
          <ol className="mp-seats" aria-label="Who plays each army">
            {seats.slice(0, players).map((seat, i) => {
              const who = `${SEAT_COLOR_NAMES[i]}`;
              const change = (next: Partial<SeatChoice>) => setSeats(seats.map((x, j) => (j === i ? { ...x, ...next } : x)));
              return (
                <li key={i}>
                  <span className="swatch" style={{ background: SEAT_COLORS[i] }} />
                  {i === 0 ? (
                    <span className="mp-you">You</span>
                  ) : (
                    <select className="mp-input" aria-label={`${who} is played by`} value={seat.cpu ? "cpu" : "person"} onChange={(e) => change({ cpu: e.target.value === "cpu" })}>
                      <option value="cpu">CPU</option>
                      <option value="person">Person</option>
                    </select>
                  )}
                  {seat.cpu ? (
                    <>
                      <select
                        className="mp-input"
                        aria-label={`${who} CPU army`}
                        title={CPU_ARMIES.find((a) => a.id === seat.army)?.text}
                        value={seat.army}
                        onChange={(e) => change({ army: e.target.value as CpuArmy })}
                      >
                        {CPU_ARMIES.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.name}
                          </option>
                        ))}
                      </select>
                      <select
                        className="mp-input"
                        aria-label={`${who} CPU behavior`}
                        title={CPU_STYLES.find((b) => b.id === seat.style)?.text ?? SURPRISE.text}
                        value={seat.style}
                        onChange={(e) => change({ style: e.target.value as SeatChoice["style"] })}
                      >
                        {[SURPRISE, ...CPU_STYLES].map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.name}
                          </option>
                        ))}
                      </select>
                    </>
                  ) : (
                    <input
                      className="mp-input"
                      aria-label={`Player ${i + 1} name`}
                      value={names[i]}
                      maxLength={24}
                      onChange={(e) => setNames(names.map((n, j) => (j === i ? e.target.value : n)))}
                    />
                  )}
                </li>
              );
            })}
          </ol>
        )}
        {where === "local" && (
        <ol className="mp-names" aria-label="Player names, in turn order">
          {Array.from({ length: players }, (_, i) => (
            <li key={i}>
              <span className="swatch" style={{ background: SEAT_COLORS[i] }} />
              <input
                className="mp-input"
                aria-label={`Player ${i + 1} name`}
                value={names[i]}
                maxLength={24}
                onChange={(e) => setNames(names.map((n, j) => (j === i ? e.target.value : n)))}
              />
            </li>
          ))}
        </ol>
        )}
      </section>
    );

  const army = (
    <section className="mp-sec mp-army">
      <h3 className="mp-label">Army points</h3>
      <div className="mp-seg" role="radiogroup" aria-label="Points budget">
        {BUDGETS.map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-label={`${n} points`}
            aria-checked={!noLimit && budget === n}
            className={!noLimit && budget === n ? "on" : ""}
            disabled={noLimit}
            onClick={() => pickBudget(n)}
          >
            {n}
          </button>
        ))}
      </div>
      <div className="mp-row">
        <label className="mp-inline">
          Other
          <input
            className="mp-input mp-number"
            type="number"
            inputMode="numeric"
            aria-label="Points per player"
            min={MIN_POINTS}
            max={MAX_BUDGET}
            step={25}
            value={budgetText}
            disabled={noLimit}
            onChange={(e) => {
              setBudgetText(e.target.value);
              const n = Number(e.target.value);
              setBudget(Number.isInteger(n) ? n : NaN);
            }}
            onBlur={() => {
              if (Number.isInteger(budget)) pickBudget(Math.min(MAX_BUDGET, Math.max(MIN_POINTS, budget)));
              else pickBudget(DEFAULT_BUDGET);
            }}
          />
        </label>
        <label className="mp-check">
          <input type="checkbox" checked={noLimit} onChange={(e) => setNoLimit(e.target.checked)} />
          No limit
        </label>
        <label className="mp-check">
          <input type="checkbox" checked={factionPure} onChange={(e) => setFactionPure(e.target.checked)} />
          One faction per army
        </label>
      </div>
      {(noLimit || !budgetOk) && (
        <p className={`mp-hint${budgetOk ? "" : " bad"}`}>
          {noLimit ? (where === "cpu" ? "Draft all you like: the CPU keeps up." : "Players draft until they stop or their start zone is full.") : `Any whole number from ${MIN_POINTS} to ${MAX_BUDGET}.`}
        </p>
      )}
      {where === "cpu" && (
        <div className="mp-difficulty">
          <h3 className="mp-label">CPU difficulty</h3>
          <div className="mp-seg" role="radiogroup" aria-label="CPU difficulty">
            {CPU_DIFFICULTIES.map((d) => (
              <button key={d.id} type="button" role="radio" aria-checked={difficulty === d.id} className={difficulty === d.id ? "on" : ""} title={d.text} onClick={() => setDifficulty(d.id)}>
                {d.name}
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );

  /** A row of buttons for one of the random battlefield's choices. */
  const randomRow = <T extends string>(label: string, values: readonly T[], names: Readonly<Record<T, { readonly name: string }>>, now: T, pick: (v: T) => void, off?: (v: T) => string | null) => (
    <div className="mp-rand-row">
      <span className="mp-label">{label}</span>
      <div className="mp-seg" role="radiogroup" aria-label={`Random battlefield ${label.toLowerCase()}`}>
        {values.map((v) => {
          const why = off?.(v) ?? null;
          return (
            <button key={v} type="button" role="radio" aria-checked={now === v} className={now === v ? "on" : ""} disabled={why !== null} title={why ?? undefined} onClick={() => pick(v)}>
              {names[v].name}
            </button>
          );
        })}
      </div>
    </div>
  );
  const shownSize = where === "online" ? random.size : sizeFor(random.size, count);
  const randomOptions = (
    <div className="mp-rand">
      {randomRow<MapSize>("Size", ["small", "medium", "large"], MAP_SIZES, shownSize, (size) => setRandomChoice({ size }), (v) =>
        where !== "online" && !sizeFits(v, count) ? `A ${v} battlefield is for up to ${MAP_SIZES[v].maxPlayers} players` : null,
      )}
      {randomRow<MapRelief>("Ground", ["flat", "moderate", "mountainous"], MAP_RELIEFS, random.relief, (relief) => setRandomChoice({ relief }))}
      {randomRow<MapCover>("Cover", ["low", "medium", "high"], MAP_COVERS, random.cover, (cover) => setRandomChoice({ cover }))}
    </div>
  );

  const battlefield = (
    <section className="mp-sec mp-map">
      <h3 className="mp-label">Battlefield</h3>
      <MapPicker choices={mapChoices} value={isRandom ? RANDOM_MAP_ID : map.id} onChange={setMapId} players={where === "online" ? null : count} />
      {isRandom && randomOptions}
      <div className="mp-row">
        <button type="button" className="mp-btn" onClick={() => onOpenMaps(isRandom ? RANDOM_MAP_ID : map.id, isRandom ? { map, players: randomPlayers } : undefined)}>
          {isRandom ? "Preview" : "Preview maps"}
        </button>
        <button type="button" className="mp-btn" onClick={() => onOpenEditor(map)} title={isRandom ? "Change this battlefield in the map editor and save it as your own" : undefined}>
          {isCustom || isRandom ? "Edit" : "Copy and edit"}
        </button>
        {isRandom && (
          <button type="button" className="mp-btn" onClick={() => setRandomChoice({ seed: freshSeed() })} title="Make another battlefield with the same choices">
            New map
          </button>
        )}
        {isCustom && (
          <button
            type="button"
            className="mp-btn"
            onClick={async () => {
              if (!(await confirmChoice({ title: `Delete "${map.name}"?`, message: "The map is removed from this browser.", confirm: "Delete", danger: true }))) return;
              deleteCustomMap(map.id);
              setMine(customMaps());
              setMapId(MAPS[0]!.id);
            }}
          >
            Delete
          </button>
        )}
      </div>
      {/* Two lines at most, so the panel fits the menu's stage; the whole text shows on hover. A random one has its choices instead. */}
      {!isRandom && (
        <p className="mp-hint mp-desc" title={map.description}>
          {map.description}
        </p>
      )}
    </section>
  );

  const rounds = (
    <section className="mp-sec mp-rounds">
      {/* Each option's label and control go together, so a style can set the options side by side. */}
      <div className="mp-opt">
        <h3 className="mp-label">Round limit</h3>
        <div className="mp-seg" role="radiogroup" aria-label="Round limit">
          {ROUND_LIMITS.map((n) => (
            <button
              key={String(n)}
              type="button"
              role="radio"
              aria-label={n === null ? "No round limit" : `${n} rounds`}
              aria-checked={roundLimit === n}
              className={roundLimit === n ? "on" : ""}
              onClick={() => setRoundLimit(n)}
            >
              {n === null ? "None" : n}
            </button>
          ))}
        </div>
      </div>
      <div className="mp-opt">
        <h3 className="mp-label" title="Ends the game when a turn ends with a score this share of the average army's points">
          Point goal
        </h3>
        <div className="mp-seg" role="radiogroup" aria-label="Point goal">
          {POINT_GOALS.map((n) => (
            <button
              key={String(n)}
              type="button"
              role="radio"
              aria-label={n === null ? "No point goal" : `Point goal ${n}%`}
              aria-checked={pointGoal === n}
              className={pointGoal === n ? "on" : ""}
              onClick={() => setPointGoal(n)}
            >
              {n === null ? "None" : `${n}%`}
            </button>
          ))}
        </div>
      </div>
      <div className="mp-opt">
        <h3 className="mp-label">Glyphs</h3>
        <div className="mp-seg mp-stepper" role="group" aria-label="Glyphs">
          <button type="button" aria-label="Fewer glyphs" disabled={glyphs <= 0} onClick={() => setGlyphs(Math.max(0, glyphs - 1))}>
            −
          </button>
          <output aria-label="Glyphs on the battlefield">{glyphs === 0 ? "None" : glyphs === GLYPH_KINDS.length ? `All ${glyphs}` : glyphs}</output>
          <button
            type="button"
            aria-label="More glyphs"
            disabled={glyphs >= GLYPH_KINDS.length}
            onClick={() => setGlyphs(Math.min(GLYPH_KINDS.length, glyphs + 1))}
          >
            +
          </button>
        </div>
      </div>
      <div className="mp-opt">
        <h3 className="mp-label" title="When a player's turn time runs out, their turn ends">
          Turn timer
        </h3>
        <div className="mp-seg" role="radiogroup" aria-label="Turn timer">
          {(where === "online" ? TURN_TIMER_CHOICES : [0, ...TURN_TIMER_CHOICES]).map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-label={n === 0 ? "No turn timer" : `${n} minutes a turn`}
              aria-checked={(where === "online" ? onlineTimer : turnTimer) === n}
              className={(where === "online" ? onlineTimer : turnTimer) === n ? "on" : ""}
              onClick={() => (where === "online" ? setOnlineTimer(n) : setTurnTimer(n))}
            >
              {n === 0 ? "Off" : `${n} min`}
            </button>
          ))}
        </div>
      </div>
    </section>
  );

  const connection = (
    <section className="mp-sec mp-conn">
      {invite && (
        <p className="mp-hint">
          You are invited to room <strong>{invite.code}</strong>. Enter your name and press Join.
        </p>
      )}
      <div className="mp-row mp-fields">
        {advanced || !serverUrl.trim() ? (
          <label className="mp-field">
            <span className="mp-label">
              Game server <ServerStatusChip state={serverState} />
            </span>
            <input
              className="mp-input"
              aria-label="Game server address"
              value={serverUrl}
              placeholder="wss://your-server.example/ws"
              spellCheck={false}
              onChange={(e) => setServerUrl(e.target.value)}
            />
          </label>
        ) : (
          <div className="mp-field">
            <span className="mp-label">Game server</span>
            <span className="mp-server-line" title={serverUrl}>
              <ServerStatusChip state={serverState} />
              <button type="button" className="mp-link" onClick={() => setAdvanced(true)}>
                Advanced
              </button>
            </span>
          </div>
        )}
        <label className="mp-field">
          <span className="mp-label">Your name</span>
          <input className="mp-input" aria-label="Your name" value={myName} maxLength={MAX_NAME_LENGTH} autoFocus={invite !== null} onChange={(e) => setMyName(e.target.value)} />
        </label>
      </div>
      {online.error && (
        <p className="mp-issue" role="alert" onClick={clearOnlineError}>
          {online.error}
          {online.outdated && (
            <>
              {" "}
              <button type="button" className="mp-btn mp-strong" onClick={() => location.reload()}>
                Reload
              </button>
            </>
          )}
        </p>
      )}
      <div className="mp-row">
        <input
          className="mp-input mp-code"
          aria-label="Room code"
          value={code}
          placeholder="ROOM CODE"
          maxLength={8}
          spellCheck={false}
          autoCapitalize="characters"
          onChange={(e) => setCode(e.target.value.toUpperCase())}
        />
        <button type="button" className="mp-btn" disabled={!codeOk || !nameOk || !serverOk} onClick={() => joinRoom(serverUrl, code.trim(), myName.trim())}>
          Join
        </button>
        <button type="button" className="mp-btn" disabled={!codeOk || !serverOk} onClick={() => spectateRoom(serverUrl, code.trim())}>
          Watch
        </button>
        {seat && (
          <button type="button" className="mp-btn mp-strong" onClick={() => rejoinSaved()}>
            Rejoin room {seat.code}
          </button>
        )}
        {!seat && lastSave && (
          <button type="button" className="mp-btn" onClick={() => chooseResume(lastSave, "your last online game")} title="The game you hosted, as it stood at its last turn">
            Resume last online game
          </button>
        )}
        <button type="button" className="mp-btn" onClick={() => resumeInput.current?.click()}>
          Resume from a save file
        </button>
      </div>
      {resumeError && (
        <p className="mp-issue" role="alert">
          {resumeError}
        </p>
      )}
      {resumeChoice && (
        <div className="mp-resume" role="group" aria-label="Resume a saved game">
          <p className="mp-hint">
            Resume <strong>{resumeChoice.label}</strong> in a new room. Which army is yours?
          </p>
          <div className="mp-row">
            {resumeChoice.armies.map((a) => (
              <button
                key={a.id}
                type="button"
                className="mp-btn"
                disabled={!serverOk}
                title={!serverOk ? "Enter the game server address first" : undefined}
                onClick={() => resumeRoom(serverUrl, resumeChoice.record, a.id)}
              >
                <span className="swatch" style={{ background: a.color }} /> {a.name}
                {a.out ? " (out)" : ""}
              </button>
            ))}
            <button type="button" className="mp-btn mp-quiet" onClick={() => setResumeChoice(null)}>
              Cancel
            </button>
          </div>
        </div>
      )}
    </section>
  );

  const playPanel = (
    <div className={`mp mp-play mp-${where}`}>
      {where === "online" && connection}
      <div className="mp-cols">
        <div className="mp-col mp-col1">
          {playersSection}
          {rounds}
        </div>
        <div className="mp-col mp-col2">
          {army}
          {battlefield}
        </div>
      </div>
      <div className="mp-foot">
        <p className="mp-hint">
          {where !== "online"
            ? where === "cpu"
              ? CPU_DIFFICULTIES.find((d) => d.id === difficulty)!.text
              : `${players} players on ${map.name}. Turns pass in the order above.`
            : "Create a room with these settings and share its code, or join a friend's room above."}
        </p>
        {where !== "online" ? (
          <button type="button" className="mp-go" onClick={start} disabled={counts.length === 0 || !budgetOk}>
            Start draft
          </button>
        ) : (
          <button
            type="button"
            className="mp-go"
            onClick={create}
            disabled={counts.length === 0 || !nameOk || !serverOk || !budgetOk}
            title={!nameOk ? "Enter your name first" : !serverOk ? "Enter the game server address first" : undefined}
          >
            Create room
          </button>
        )}
      </div>
    </div>
  );

  const savesPanel = (
    <div className="mp mp-saves">
      {saved && (
        <div className="mp-save current">
          <div className="mp-save-info">
            <strong>Last game</strong>
            <span>{saved.summary ? describeSummary(saved.summary) : "Kept automatically"}</span>
          </div>
          <div className="mp-row">
            {where !== "online" ? (
              <button type="button" className="mp-btn mp-strong" onClick={() => resumeSavedGame()}>
                Resume
              </button>
            ) : (
              <button
                type="button"
                className="mp-btn"
                onClick={() => chooseResume({ formatVersion: 1, setup: saved.setup, map: saved.map, commands: saved.commands }, "Last game")}
              >
                Host online
              </button>
            )}
          </div>
        </div>
      )}
      {saves.length > 0 ? (
        <ul className="mp-savelist" aria-label="Saved games">
          {saves.map((slot) => (
            <li key={slot.id} className="mp-save">
              <div className="mp-save-info">
                <strong>{slot.name}</strong>
                <span>
                  {describeSummary(slot.summary)}
                  {formatSavedAt(slot.savedAt) ? `, saved ${formatSavedAt(slot.savedAt)}` : ""}
                </span>
              </div>
              <div className="mp-row">
                {where !== "online" ? (
                  <button type="button" className="mp-btn" onClick={() => loadSlot(slot)} aria-label={`Load ${slot.name}`}>
                    Load
                  </button>
                ) : (
                  <button type="button" className="mp-btn" onClick={() => chooseResume(slot.record, slot.name)} aria-label={`Host ${slot.name} online`}>
                    Host online
                  </button>
                )}
                <button type="button" className="mp-btn" onClick={() => downloadGameFile(slot.record, slot.name)} aria-label={`Download ${slot.name}`} title="Download as a file">
                  File
                </button>
                <button
                  type="button"
                  className="mp-btn"
                  aria-label={`Delete ${slot.name}`}
                  onClick={async () => {
                    if (!(await confirmChoice({ title: `Delete "${slot.name}"?`, message: "The save is removed from this browser.", confirm: "Delete", danger: true }))) return;
                    deleteSave(slot.id);
                    setSaves(listSaves());
                  }}
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        !saved && <p className="mp-hint">No saved games yet. Save a game from its menu while you play, and it appears here.</p>
      )}
      {where === "online" && resumeChoice && connection}
      {loadError && (
        <p className="mp-issue" role="alert">
          {loadError}
        </p>
      )}
      <div className="mp-foot">
        <p className="mp-hint">{where !== "online" ? "A save file holds a whole game; load one from your device." : "Pick a save above to host it in a new room."}</p>
        <button type="button" className="mp-go" onClick={() => saveInput.current?.click()}>
          Load a save file
        </button>
      </div>
    </div>
  );

  const commands: MenuCommand[] = [
    {
      id: "local",
      label: "Hot seat",
      sub: "Take turns on this device",
      icon: "swords",
      on: view === "play" && where === "local",
      onClick: () => {
        setWhere("local");
        setView("play");
      },
    },
    {
      id: "cpu",
      label: "Play against CPU",
      sub: "Up to 4 players",
      icon: "helm",
      on: view === "play" && where === "cpu",
      onClick: () => {
        setWhere("cpu");
        setView("play");
      },
    },
    {
      id: "online",
      label: "Play online",
      sub: "Create or join a room",
      icon: "globe",
      on: view === "play" && where === "online",
      onClick: () => {
        setWhere("online");
        setView("play");
      },
    },
    {
      id: "continue",
      label: "Continue",
      sub: saved ? (saved.summary ? describeSummary(saved.summary) : "Your last game") : "No unfinished game",
      icon: "hourglass",
      disabled: !saved,
      onClick: () => resumeSavedGame(),
    },
    {
      id: "saves",
      label: "Saved games",
      sub: saves.length === 0 ? "Load a save file" : `${saves.length} saved in this browser`,
      icon: "scroll",
      on: view === "saves",
      onClick: () => setView(view === "saves" ? "play" : "saves"),
    },
    { id: "editor", label: "Map editor", sub: "Build and share battlefields", icon: "map", onClick: () => onOpenEditor(null) },
    { id: "gallery", label: "Unit gallery", sub: `All ${CARDS.length} units and their figures`, icon: "cards", onClick: onOpenUnits },
    { id: "rules", label: "How to play", sub: "Cards, turns and combat", icon: "book", onClick: () => openRulesGuide() },
    {
      id: "quick",
      label: "Quick battle",
      sub: where === "cpu" ? `Random map, ${count === 2 ? "against a CPU" : `${count} armies`}` : `Random armies and map, ${count} players`,
      icon: "bolt",
      onClick: quick,
    },
  ];

  const heading = view === "saves" ? "Saved games" : where === "local" ? "Hot seat" : where === "cpu" ? "Play against CPU" : "Play online";
  const sub =
    view === "saves"
      ? where !== "online"
        ? "Load a game saved in this browser, or a save file."
        : "Host a saved game in a new online room."
      : where === "local"
        ? "For 2 to 6 players taking turns on this device."
        : where === "cpu"
          ? "For 1 to 3 people on this device, with CPU players for the rest."
          : "Each player on their own device, connected through a game server.";

  return (
    <MenuFrame
      commands={commands}
      heading={heading}
      sub={sub}
      extras={
        <>
          <input
            ref={saveInput}
            type="file"
            accept=".json,application/json"
            hidden
            aria-label="Save file"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) void openSave(file);
            }}
          />
          <input
            ref={resumeInput}
            type="file"
            accept=".json,application/json"
            hidden
            aria-label="Resume file"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) void openResumeFile(file);
            }}
          />
          {menuError && (
            <p className="menu-toast" role="alert" onClick={() => setMenuError(null)}>
              {menuError}
            </p>
          )}
        </>
      }
    >
      {view === "saves" ? savesPanel : playPanel}
    </MenuFrame>
  );
}

/**
 * Whether the game server is up: awake, waking from sleep (a free server takes up to a minute), or
 * unreachable. Asking also wakes it (`useServerStatus`).
 */
function ServerStatusChip({ state }: { state: ServerState }) {
  if (state === "none") return null;
  return (
    <span className={`mp-status mp-status-${state}`} role="status" aria-live="polite" aria-label={`Game server: ${SERVER_STATE_TEXT[state]}`}>
      <span className="mp-status-dot" aria-hidden="true" />
      {SERVER_STATE_TEXT[state]}
    </span>
  );
}

