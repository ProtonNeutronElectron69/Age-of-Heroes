import { CPU_LOOK_MS } from "@aoh/content";
import { think } from "@aoh/cpu";
import { stateFromView, type RoomCpu, type ServerMessage } from "@aoh/protocol";
import { waitingOn, type Command, type GameState } from "@aoh/rules";
import { describe, expect, it } from "vitest";
import { RoomManager, type Connection } from "../src/rooms";
import { connection, ctx, map } from "./helpers";

type Of<T extends ServerMessage["t"]> = Extract<ServerMessage, { t: T }>;
type Player = ReturnType<typeof connection>;

const SETTINGS = { roundLimit: 2, budget: 200, map };
const CPU: RoomCpu = { army: "balanced", style: "balanced" };
/** How often the server steps its CPU players, as `server.ts` has it. */
const STEP = 100;

/** Rooms on a clock of the test's own, with every browser answering the server as the client does. */
function table() {
  let now = 1_000_000;
  /** Whether the browsers' cameras follow the CPUs' figures. */
  const choices = { follow: true };
  const rooms = new RoomManager({ now: () => now, build: "dev" });
  const answered = new WeakMap<Connection, number>();
  const send = (conn: Player, message: object) => rooms.handle(conn, JSON.stringify(message));
  const of = <T extends ServerMessage["t"]>(conn: Player, t: T) => conn.messages.filter((m): m is Of<T> => m.t === t);
  const last = <T extends ServerMessage["t"]>(conn: Player, t: T) => of(conn, t).at(-1)!;
  const stateOf = (conn: Player): GameState => stateFromView(last(conn, "game").view);
  /** Think for the server, and say every show has been watched. */
  const answer = (conn: Player) => {
    for (const m of conn.messages.slice(answered.get(conn) ?? 0)) {
      if (m.t === "think") send(conn, { t: "thought", id: m.id, commands: think(stateFromView(m.view), m.player, ctx, m.seed), pace: 2000, follow: choices.follow });
      if (m.t === "watching" && m.waiting.length > 0) send(conn, { t: "watched", show: m.show });
    }
    answered.set(conn, conn.messages.length);
  };
  const step = (ms = STEP) => {
    now += ms;
    rooms.stepCpus();
  };
  return { choices, rooms, send, of, last, stateOf, answer, step, now: () => now };
}

/** A person hosts a room, others join it, and the host adds CPU players. */
function lobby(people: number, cpus: readonly RoomCpu[], settings: object = SETTINGS) {
  const t = table();
  const players = Array.from({ length: people }, () => connection());
  t.send(players[0]!, { t: "create", name: "Ana", settings });
  const { code } = t.last(players[0]!, "welcome");
  players.slice(1).forEach((c, i) => t.send(c, { t: "join", code, name: `Guest ${i + 1}` }));
  t.send(players[0]!, { t: "cpus", seats: cpus, difficulty: "hard" });
  return { ...t, players, host: players[0]!, code };
}
type Lobby = ReturnType<typeof lobby>;

/** What a person does when the game waits on them: the CPU's own thinking plays for them too. */
function actFor(t: Lobby, conn: Player): void {
  const me = t.last(conn, "welcome").playerId!;
  const state = t.stateOf(conn);
  if (!waitingOn(state).includes(me)) return;
  const [command] = think(state, me, ctx, 7);
  if (command) t.send(conn, { t: "command", command });
}

/** Play on, people and CPUs, until `stop` says so. */
function playUntil(t: Lobby, stop: (s: GameState) => boolean): GameState {
  for (let i = 0; i < 20_000; i++) {
    const state = t.stateOf(t.host);
    if (stop(state)) return state;
    for (const p of t.players) t.answer(p);
    for (const p of t.players) actFor(t, p);
    t.step();
  }
  throw new Error("The game never got there");
}

const cpuTurn = (s: GameState) => s.phase === "turns" && s.players.some((p) => p.cpu && p.id === s.active?.player);

describe("CPU players in the lobby", () => {
  it("are added by the host alone, and seated after the people", () => {
    const t = lobby(2, [CPU, { army: "ranged", style: "surprise" }]);
    expect(t.last(t.host, "room").room).toMatchObject({ cpus: [CPU, { army: "ranged", style: "surprise" }], cpuDifficulty: "hard" });
    t.send(t.players[1]!, { t: "cpus", seats: [], difficulty: "easy" });
    expect(t.last(t.players[1]!, "error").message).toMatch(/Only the host/);

    t.send(t.host, { t: "start" });
    const { players } = t.stateOf(t.host);
    expect(players.map((p) => p.cpu?.army)).toEqual([undefined, undefined, "balanced", "ranged"]);
    expect(players[2]).toMatchObject({ name: "Yellow CPU", armyBonus: 15, cpu: { difficulty: "hard" } });
    // A surprise is settled as the game starts.
    expect(players[3]!.cpu!.style).not.toBe("surprise");
    expect(t.last(t.host, "error")).toBeUndefined();
  });

  it("make a game of four armies at most, and leave no room for more people", () => {
    const t = lobby(2, [CPU, CPU, CPU]);
    expect(t.last(t.host, "error").message).toMatch(/room for 4/);
    expect(t.last(t.host, "room").room.cpus).toEqual([]);
    t.send(t.host, { t: "cpus", seats: [CPU, CPU], difficulty: "normal" });
    const late = connection();
    t.send(late, { t: "join", code: t.code, name: "Late" });
    expect(t.last(late, "error").message).toMatch(/full/);
    // One taken out makes room.
    t.send(t.host, { t: "cpus", seats: [CPU], difficulty: "normal" });
    t.send(late, { t: "join", code: t.code, name: "Late" });
    expect(t.last(late, "welcome").playerId).not.toBeNull();
  });

  it("let one person start alone", () => {
    const t = lobby(1, []);
    t.send(t.host, { t: "start" });
    expect(t.last(t.host, "error").message).toMatch(/This map is for/);
    t.send(t.host, { t: "cpus", seats: [CPU], difficulty: "easy" });
    t.send(t.host, { t: "start" });
    expect(t.stateOf(t.host).phase).toBe("draft");
  });
});

describe("CPU players in an online game", () => {
  // Every run plays another game (the server picks the seed), and a long one takes a while on a busy machine.
  it("play a whole game with two people, and the host's save of it goes on", () => {
    const t = lobby(2, [CPU]);
    t.send(t.host, { t: "start" });
    playUntil(t, (s) => s.round === 2 && cpuTurn(s));
    t.send(t.host, { t: "save" });
    // A copy, as a browser would have: the room goes on adding to its own.
    const { record } = structuredClone(t.of(t.host, "saved").filter((m) => !m.auto).at(-1)!);
    expect(Object.keys(record.seats!)).toEqual(["p1", "p2"]);
    const end = playUntil(t, (s) => s.phase === "gameOver");
    expect(end.result).toBeTruthy();
    for (const p of t.players) expect(t.of(p, "error")).toEqual([]);

    // Resumed, the CPU's army is nobody's to take, and it does not hold the game up.
    const again = table();
    const [ana, bo] = [connection(), connection()];
    again.send(ana, { t: "resume", record, playerId: "p3" });
    expect(again.last(ana, "error").message).toMatch(/Choose one of the armies/);
    again.send(ana, { t: "resume", record, playerId: "p1" });
    const { code, room } = again.last(ana, "welcome");
    expect(room.resume!.armies.map((a) => [a.cpu, a.taken])).toEqual([[false, true], [false, false], [true, true]]);
    again.send(bo, { t: "join", code, name: "Bo" });
    again.send(bo, { t: "claim", playerId: "p3" });
    expect(again.last(bo, "error").message).toMatch(/played by the CPU/);
    again.send(bo, { t: "claim", playerId: "p2" });
    again.send(ana, { t: "start" });
    again.step();
    expect(again.last(ana, "think").player).toBe("p3");
  }, 60_000);

  it("draft no faster than the people do", () => {
    const t = lobby(1, [CPU, CPU]);
    t.send(t.host, { t: "start" });
    const picks = () => t.stateOf(t.host).draft!.picks.filter((p) => p.player !== "p1").length;
    const wait = () => {
      for (let i = 0; i < 100; i++) {
        t.answer(t.host);
        t.step();
      }
    };
    wait();
    expect(picks()).toBe(0);
    actFor(t, t.host);
    wait();
    expect(picks()).toBe(2);
    t.send(t.host, { t: "command", command: { type: "draftPass", player: "p1" } });
    wait();
    expect(t.stateOf(t.host).phase).not.toBe("draft");
  });

  // With the host's camera following them, a figure's first action waits long enough to find it too.
  it.each([false, true])("show everyone what they are about to do for the host's pace, and keep their secrets (camera follows: %s)", (follow) => {
    const t = lobby(2, [CPU]);
    t.choices.follow = follow;
    const watcher = connection();
    t.send(watcher, { t: "spectate", code: t.code });
    t.send(t.host, { t: "start" });
    playUntil(t, cpuTurn);
    // The turn's time does not run for a CPU.
    expect(t.last(t.host, "game").turnEndsIn).toBeUndefined();
    const before = t.of(watcher, "cpuNext").length;
    while (t.of(watcher, "cpuNext").length === before) {
      t.answer(t.host);
      t.step();
    }
    const next = t.last(watcher, "cpuNext");
    expect(t.last(t.players[1]!, "cpuNext")).toEqual(next);
    const from = t.now();
    const games = t.of(watcher, "game").length;
    while (t.of(watcher, "game").length === games) t.step();
    const share = next.command.type === "endTurn" ? 0.5 : 1;
    const wait = 2000 * share + (follow && "figureId" in next.command ? CPU_LOOK_MS : 0);
    expect(t.now() - from).toBeGreaterThanOrEqual(wait);
    expect(t.now() - from).toBeLessThanOrEqual(wait + STEP);
    // Only the host was asked to think; nobody was ever told where the CPU's tokens went.
    expect(t.of(t.players[1]!, "think")).toEqual([]);
    expect(t.of(watcher, "cpuNext").every((m) => m.command.type !== "placeTokens" && m.command.type !== "deployUnit")).toBe(true);
    const asked = t.last(t.host, "think").view;
    expect(asked.viewer).toBe("p3");
    expect(asked.config.seed).toBe(0);
  });

  it("wait until everyone has watched an attack", () => {
    const t = lobby(1, [CPU], { ...SETTINGS, roundLimit: null });
    t.send(t.host, { t: "start" });
    // Stop as a CPU's attack begins to show, before the host has watched it.
    for (let i = 0; !(cpuTurn(t.stateOf(t.host)) && t.host.messages.at(-1)?.t === "watching"); i++) {
      if (i > 20_000) throw new Error("No CPU ever attacked");
      const attacking = t.last(t.host, "cpuNext")?.command.type === "attack" && cpuTurn(t.stateOf(t.host));
      if (!attacking) t.answer(t.host);
      actFor(t, t.host);
      t.step();
    }
    const { show } = t.last(t.host, "watching");
    const seen = t.of(t.host, "cpuNext").length;
    const think1 = t.last(t.host, "think");
    if (think1) t.send(t.host, { t: "thought", id: think1.id, commands: [{ type: "endTurn", player: think1.player }], pace: 2000, follow: true });
    for (let i = 0; i < 100; i++) t.step();
    expect(t.of(t.host, "cpuNext").length).toBe(seen);
    t.send(t.host, { t: "watched", show });
    for (let i = 0; i < 30; i++) t.step();
    expect(t.of(t.host, "cpuNext").length + t.of(t.host, "think").length).toBeGreaterThan(seen + 1);
  });

  it("are thought for by another player once the host is gone, and wait while nobody is there", () => {
    const t = lobby(2, [CPU]);
    const guest = t.players[1]!;
    t.send(t.host, { t: "start" });
    playUntil(t, cpuTurn);
    t.answer(t.host);
    // The host goes; whatever was asked of them is asked of the other player.
    t.rooms.disconnect(t.host);
    for (let i = 0; i < 300 && t.of(guest, "think").length === 0; i++) t.step();
    expect(t.of(guest, "think").length).toBe(1);
    t.rooms.disconnect(guest);
    const commands = t.of(guest, "game").length;
    for (let i = 0; i < 1000; i++) t.step();
    expect(t.of(guest, "game").length).toBe(commands);
    // Back again, and it goes on.
    const back = connection();
    t.send(back, { t: "rejoin", code: t.code, token: t.last(guest, "welcome").token });
    const at = t.of(back, "game").length;
    for (let i = 0; i < 300 && t.of(back, "game").length === at; i++) {
      t.answer(back);
      t.step();
    }
    expect(t.of(back, "game").length).toBeGreaterThan(at);
  });

  it("only take answers that were asked for, and only for their own seat", () => {
    const t = lobby(2, [CPU]);
    const guest = t.players[1]!;
    t.send(t.host, { t: "start" });
    playUntil(t, (s) => cpuTurn(s) && t.host.messages.at(-1)?.t !== "think");
    const events = () => t.of(t.host, "game").length;
    let asked = t.last(t.host, "think");
    for (let i = 0; i < 300 && t.last(t.host, "think") === asked; i++) t.step();
    asked = t.last(t.host, "think");
    const before = events();
    const concede: Command = { type: "concede", player: asked.player };
    t.send(guest, { t: "thought", id: asked.id, commands: [{ type: "endTurn", player: asked.player }], pace: 0, follow: true });
    t.send(t.host, { t: "thought", id: asked.id, commands: [concede], pace: 0, follow: true });
    t.step();
    expect(events()).toBe(before);
    // Asked again, with another seed.
    const retry = t.last(t.host, "think");
    expect(retry.id).toBeGreaterThan(asked.id);
    expect(retry.seed).not.toBe(asked.seed);
    // The game may have got here by an attack, whose show the CPU waits for: everyone has watched it.
    const show = t.of(t.host, "watching").at(-1)?.show;
    if (show !== undefined) for (const p of t.players) t.send(p, { t: "watched", show });
    // A browser that never has an answer does not stop the game: the CPU's turn ends. An initiative roll
    // with tie-breakers can come first, and the CPU waits for all of its dice.
    for (let i = 0; i < 300 && events() === before; i++) {
      const q = t.last(t.host, "think");
      t.send(t.host, { t: "thought", id: q.id, commands: [], pace: 0, follow: true });
      t.step();
    }
    expect(t.of(t.host, "game")[before]!.events.some((e) => e.type === "turnEnded")).toBe(true);
  });

  it("ask someone else when a browser takes too long", () => {
    const t = lobby(2, [CPU]);
    t.send(t.host, { t: "start" });
    playUntil(t, cpuTurn);
    for (let i = 0; i < 1500 && t.of(t.players[1]!, "think").length === 0; i++) t.step();
    expect(t.of(t.players[1]!, "think").length).toBe(1);
  });
});

describe("Pausing the CPU players", () => {
  it("holds them for everyone until any player lets them go on", () => {
    const t = lobby(2, [CPU]);
    const guest = t.players[1]!;
    t.send(guest, { t: "pauseCpus", on: true });
    expect(t.last(guest, "error").message).toMatch(/no CPU players/);
    t.send(t.host, { t: "start" });
    playUntil(t, cpuTurn);
    // Stop with an action pointed out and not yet made.
    const pointed = () => t.of(t.host, "cpuNext").length;
    const before = pointed();
    for (let i = 0; i < 300 && pointed() === before; i++) {
      t.players.forEach(t.answer);
      t.step();
    }
    const games = t.of(t.host, "game").length;
    const shown = pointed();
    t.send(guest, { t: "pauseCpus", on: true });
    expect(t.last(t.host, "room").room.cpusPausedBy).toBe(t.last(guest, "welcome").playerId);
    for (let i = 0; i < 300; i++) {
      t.players.forEach(t.answer);
      t.step();
    }
    expect(t.of(t.host, "game").length).toBe(games);
    expect(pointed()).toBe(shown);
    // Someone else may end the pause; what was pointed out shows a moment longer, then is made.
    t.send(t.host, { t: "pauseCpus", on: false });
    expect(t.last(guest, "room").room.cpusPausedBy).toBeNull();
    t.step();
    expect(t.of(t.host, "game").length).toBe(games);
    for (let i = 0; i < 15; i++) t.step();
    expect(t.of(t.host, "game").length).toBeGreaterThan(games);
    // Someone who only watches cannot.
    const watcher = connection();
    t.send(watcher, { t: "spectate", code: t.code });
    t.send(watcher, { t: "pauseCpus", on: true });
    expect(t.last(watcher, "error").message).toMatch(/Spectators/);
  });
});
