import { SEAT_COLORS, contextFor, cpuSeat, isCpuSeat, mostArmies, opensShow } from "@aoh/content";
import {
  GAME_BUILD,
  HOST_HANDOVER_MS,
  ONLINE_TURN_TIMER,
  PING_INTERVAL_MS,
  PROTOCOL_VERSION,
  clientMessageSchema,
  type ClientMessage,
  type ErrorReason,
  type Replay,
  type RoomCpu,
  type RoomInfo,
  type RoomSettings,
  type ServerMessage,
} from "@aoh/protocol";
import {
  NEW_GAME_RULES,
  applyCommand,
  createGame,
  eventsFor,
  replayGame,
  turnKey,
  viewFor,
  type Command,
  type CommandResult,
  type CpuDifficulty,
  type GameEvent,
  type GameSetup,
  type GameState,
  type RulesContext,
} from "@aoh/rules";
import { createHash, randomBytes, randomInt } from "node:crypto";
import { CpuSeats } from "./cpuSeats";

/** One connected browser. The transport (WebSocket) sits behind this. */
export interface Connection {
  send(message: ServerMessage): void;
  close(): void;
}

interface Member {
  readonly playerId: string;
  name: string;
  /** Secret that lets this player reconnect. */
  readonly token: string;
  conn: Connection | null;
  /** When this player's connection went (while `conn` is null). */
  leftAt?: number;
  /** When this player last pinged, to hold them to one ping a second. */
  lastPing?: number;
}

/** A room made from a saved game: players claim their armies, then the host carries on. */
interface Resume {
  readonly record: Replay;
  /** The game as it was when saved, rebuilt from the record. */
  readonly state: GameState;
  readonly events: GameEvent[];
  /**
   * Brought back after the server lost it (the old code, asked for by the host's browser): each
   * player's seat by the hash of their old token, so they come back in without choosing, and the
   * game carries on by itself once every army still in it has its player.
   */
  readonly recovered: boolean;
}

interface Room {
  readonly code: string;
  readonly settings: RoomSettings;
  readonly ctx: RulesContext;
  readonly playerCounts: number[];
  /** The people in the game. The CPU's seats are never members. */
  members: Member[];
  /** Before the game starts: the CPU players the host has added, seated after the people. */
  cpus: readonly RoomCpu[];
  cpuDifficulty: CpuDifficulty;
  /** The player who has paused the CPU players, if one has. */
  cpusPausedBy: string | null;
  /** Plays the CPU's seats, once a game that has any is under way. */
  cpuSeats: CpuSeats | null;
  hostId: string;
  spectators: Set<Connection>;
  nextPlayer: number;
  setup: GameSetup | null;
  state: GameState | null;
  commands: Command[];
  /** Everything that has happened, so a player who comes back sees the whole log. */
  events: GameEvent[];
  /** Set while a resumed game waits for its players; cleared once it continues. */
  resume: Resume | null;
  lastActive: number;
  /**
   * The attack show every screen is playing, and the players still watching it. Their screens
   * hold the next move until everyone has finished or skipped it. Not part of the game.
   */
  show: { readonly key: number; readonly waiting: Set<string> } | null;
  /**
   * Games with a turn timer: the turn being played (`turnKey`) and when its time runs out. When
   * it does, `tick` ends the turn for its player. Not part of the game: a resumed game starts
   * the turn's time again.
   */
  clock: { readonly key: string; readonly endsAt: number } | null;
  /** The figure the acting player has chosen, and the turn (`turnKey`) it was chosen in. Not part of the game. */
  chosen: { readonly turn: string; readonly figure: string | null } | null;
  /** The last automatic save sent to the host: the turn (or phase) it was made in, and how many commands it held. */
  autosaved: { readonly mark: string; readonly commands: number } | null;
}

interface Seat {
  readonly room: Room;
  /** null for spectators. */
  readonly playerId: string | null;
}

export interface RoomManagerOptions {
  /** Most rooms at once (default 500). */
  readonly maxRooms?: number;
  /** Rooms with nobody connected are removed after this long (default 2 hours). */
  readonly idleMs?: number;
  readonly now?: () => number;
  /** The rules this server plays by (GAME_BUILD); clients built from others are refused. "dev" accepts any. */
  readonly build?: string;
}

/** A refusal a client acts on (see ErrorReason). */
class RoomError extends Error {
  constructor(
    message: string,
    readonly reason: ErrorReason,
  ) {
    super(message);
  }
}

/** The hash of a seat's token, as saves keep it (Replay.seats). */
function seatHash(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** Commands between two automatic saves to the host, when the turn has not changed. */
const AUTOSAVE_EVERY = 8;

/** How much sooner than PING_INTERVAL_MS a ping may arrive and still count: messages do not arrive evenly spaced. */
const PING_SLACK_MS = 100;

// Letters only, without ones that are easy to confuse (I, O).
const CODE_LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ";

/**
 * All game rooms. Owns every game's true state and command log; players only
 * ever receive their own view. Transport-independent so it can be tested
 * without a network.
 */
export class RoomManager {
  private readonly rooms = new Map<string, Room>();
  private readonly seats = new Map<Connection, Seat>();
  private readonly maxRooms: number;
  private readonly idleMs: number;
  private readonly now: () => number;
  private readonly build: string;

  constructor(options: RoomManagerOptions = {}) {
    this.build = options.build ?? GAME_BUILD;
    this.maxRooms = options.maxRooms ?? 500;
    this.idleMs = options.idleMs ?? 2 * 60 * 60 * 1000;
    this.now = options.now ?? Date.now;
  }

  get roomCount(): number {
    return this.rooms.size;
  }

  /** Handle one raw message from a connection. Never throws. */
  handle(conn: Connection, raw: string): void {
    let data: unknown;
    try {
      data = JSON.parse(raw);
    } catch {
      return this.error(conn, "Messages must be JSON");
    }
    const parsed = clientMessageSchema.safeParse(data);
    if (!parsed.success) return this.error(conn, "That request was not understood");
    try {
      this.dispatch(conn, parsed.data);
    } catch (err) {
      this.error(conn, err instanceof Error ? err.message : "Something went wrong", err instanceof RoomError ? err.reason : undefined);
    }
  }

  /**
   * The server is shutting down: send each host the game as it stands (their browser keeps it, to
   * bring the room back once the server is up), and tell everyone.
   */
  shutdown(): void {
    for (const room of this.rooms.values()) {
      if (room.state) this.autosave(room, true);
      for (const { conn } of this.recipients(room)) conn.send({ t: "closing" });
    }
  }

  /** The connection went away. Players keep their seat and can rejoin. */
  disconnect(conn: Connection): void {
    const seat = this.seats.get(conn);
    if (!seat) return;
    this.seats.delete(conn);
    const room = seat.room;
    room.spectators.delete(conn);
    const member = room.members.find((m) => m.conn === conn);
    if (member) {
      member.conn = null;
      member.leftAt = this.now();
    }
    room.lastActive = this.now();
    this.broadcastRoom(room);
    if (member) this.stopWatching(room, member.playerId);
  }

  /** Remove rooms nobody has been connected to for a while. */
  sweep(): void {
    const now = this.now();
    for (const [code, room] of this.rooms) {
      const anyone = room.members.some((m) => m.conn) || room.spectators.size > 0;
      if (!anyone && now - room.lastActive > this.idleMs) this.rooms.delete(code);
    }
  }

  // -------------------------------------------------------------------------

  private dispatch(conn: Connection, msg: ClientMessage): void {
    // Every way into a room says which build the client is.
    if (msg.t === "create" || msg.t === "join" || msg.t === "rejoin" || msg.t === "spectate" || msg.t === "resume") this.checkBuild(msg.build);
    switch (msg.t) {
      case "beat":
        return conn.send({ t: "beat" });
      case "create":
        return this.create(conn, msg.name, msg.settings);
      case "join":
        return this.join(conn, msg.code, msg.name);
      case "rejoin":
        return this.rejoin(conn, msg.code, msg.token);
      case "spectate":
        return this.spectate(conn, msg.code);
      case "start":
        return this.start(conn);
      case "cpus":
        return this.setCpus(conn, msg.seats, msg.difficulty);
      case "thought":
        return this.seatOf(conn).room.cpuSeats?.answer(conn, msg.id, msg.commands, msg.pace, msg.follow);
      case "pauseCpus":
        return this.pauseCpus(conn, msg.on);
      case "command":
        return this.command(conn, msg.command as Command);
      case "leave":
        return this.leave(conn);
      case "resume":
        return this.resume(conn, msg.record, msg.playerId, msg.code);
      case "claim":
        return this.claim(conn, msg.playerId);
      case "save":
        return this.save(conn);
      case "ping":
        return this.ping(conn, msg.at);
      case "chosen":
        return this.choose(conn, msg.figure);
      case "watched":
        return this.watched(conn, msg.show);
    }
  }

  private create(conn: Connection, name: string, requested: RoomSettings): void {
    this.mustBeFree(conn);
    // Online games always have a turn timer, so a player who has gone does not stall everyone.
    const settings: RoomSettings = { ...requested, turnTimer: requested.turnTimer || ONLINE_TURN_TIMER };
    if (this.rooms.size >= this.maxRooms) throw new Error("The server is full; try again later");
    const { ctx, issues } = contextFor(settings.map);
    if (issues.some((i) => i.severity === "error")) throw new Error("That map has problems and cannot be played");
    const playerCounts = ctx.board.playerCounts();
    if (playerCounts.length === 0) throw new Error("That map has no start zones for 2 or more players");
    const room: Room = {
      code: this.newCode(),
      settings,
      ctx,
      playerCounts,
      members: [],
      cpus: [],
      cpuDifficulty: "normal",
      cpusPausedBy: null,
      cpuSeats: null,
      hostId: "",
      spectators: new Set(),
      nextPlayer: 1,
      setup: null,
      state: null,
      commands: [],
      events: [],
      resume: null,
      lastActive: this.now(),
      show: null,
      clock: null,
      chosen: null,
      autosaved: null,
    };
    this.rooms.set(room.code, room);
    const member = this.addMember(room, conn, name);
    room.hostId = member.playerId;
    this.welcome(conn, room, member);
  }

  /**
   * Open a room for a saved game. The person resuming it hosts, playing the army they choose. With
   * `code` (a game the server lost), the room takes its old code back if it is free.
   */
  private resume(conn: Connection, record: Replay, playerId: string, code?: string): void {
    this.mustBeFree(conn);
    if (this.rooms.size >= this.maxRooms) throw new Error("The server is full; try again later");
    const { ctx, issues } = contextFor(record.map);
    // Saves from before liquid had to be held in may have a raised pool; they play on as they were.
    if (issues.some((i) => i.severity === "error" && i.code !== "spill")) throw new Error("The map in that save has problems");
    let replayed: { state: GameState; events: GameEvent[] };
    try {
      replayed = replayGame(record.setup, record.commands, ctx);
    } catch (err) {
      throw new Error(`That save could not be loaded. It may come from an older version of the rules. (${(err as Error).message})`);
    }
    if (replayed.state.phase === "gameOver") throw new Error("That game is already over; watch it as a replay instead");
    const army = record.setup.players.find((p) => p.id === playerId && !p.cpu);
    if (!army) throw new Error("Choose one of the armies in the save");
    const s = record.setup;
    const recovered = code !== undefined && !this.rooms.has(code);
    const room: Room = {
      code: recovered ? code : this.newCode(),
      settings: {
        roundLimit: s.roundLimit ?? null,
        pointGoal: s.pointGoal ?? null,
        budget: s.budget ?? null,
        factionPure: s.factionPure ?? false,
        glyphs: s.glyphs ?? 0,
        turnTimer: s.turnTimer ?? 0,
        map: record.map,
      },
      ctx,
      playerCounts: [s.players.length],
      members: [],
      cpus: [],
      cpuDifficulty: "normal",
      cpusPausedBy: null,
      cpuSeats: null,
      hostId: playerId,
      spectators: new Set(),
      nextPlayer: 1,
      setup: null,
      state: null,
      commands: [],
      events: [],
      resume: { record, state: replayed.state, events: replayed.events, recovered },
      lastActive: this.now(),
      show: null,
      clock: null,
      chosen: null,
      autosaved: null,
    };
    this.rooms.set(room.code, room);
    const member = this.seatArmy(room, conn, army.id, army.name);
    this.welcome(conn, room, member);
    this.carryOn(room);
  }

  /** A recovered room carries on by itself once every army still in it has its player back. */
  private carryOn(room: Room): void {
    if (!room.resume?.recovered || room.state) return;
    if (this.missing(room.resume, room).length === 0) this.continueResumed(room);
  }

  /** The armies still in a saved game that wait for their player to come back. The CPU's never do. */
  private missing({ record, state }: Resume, room: Room): GameSetup["players"] {
    return record.setup.players.filter((p) => !p.cpu && !room.members.some((m) => m.playerId === p.id) && !state.players.find((x) => x.id === p.id)?.eliminated);
  }

  /** In a resumed room, take one of the saved armies. */
  private claim(conn: Connection, playerId: string): void {
    const { room, playerId: current } = this.seatOf(conn);
    if (!room.resume) throw new Error("Only a resumed game has armies to choose");
    if (current) throw new Error("You already have an army");
    const army = room.resume.record.setup.players.find((p) => p.id === playerId);
    if (!army) throw new Error("There is no such army in this game");
    if (army.cpu) throw new Error(`${army.name} is played by the CPU`);
    if (room.members.some((m) => m.playerId === playerId)) throw new Error(`${army.name} has already been taken`);
    room.spectators.delete(conn);
    const member = this.seatArmy(room, conn, army.id, army.name);
    this.welcome(conn, room, member);
    this.broadcastRoom(room);
    this.carryOn(room);
  }

  /** The host's copy of the whole game, to download and resume later. */
  private save(conn: Connection): void {
    const { room, playerId } = this.seatOf(conn);
    if (playerId !== room.hostId) throw new Error("Only the host can save the game");
    if (!room.state) throw new Error("The game has not started yet");
    conn.send({ t: "saved", record: { ...this.record(room), savedAt: new Date(this.now()).toISOString() } });
  }

  private join(conn: Connection, code: string, name: string): void {
    this.mustBeFree(conn);
    const room = this.room(code);
    if (room.state) throw new Error("That game has already started; you can watch it instead");
    if (room.resume) {
      // A saved game: come in and choose which army is yours.
      if (room.members.length >= room.resume.record.setup.players.filter((p) => !p.cpu).length) throw new Error("Every army in that game is taken");
      room.spectators.add(conn);
      this.seats.set(conn, { room, playerId: null });
      this.welcome(conn, room, null);
      this.broadcastRoom(room);
      return;
    }
    if (room.members.length + room.cpus.length >= mostArmies(room.playerCounts, room.cpus.length)) {
      throw new Error(room.cpus.length > 0 ? "That room is full. Its host can take out a CPU player to make room" : "That room is full");
    }
    const member = this.addMember(room, conn, name);
    this.welcome(conn, room, member);
    this.broadcastRoom(room);
  }

  private rejoin(conn: Connection, code: string, token: string): void {
    this.mustBeFree(conn);
    const room = this.room(code);
    const member = room.members.find((m) => m.token === token);
    if (!member) return this.rejoinRecovered(conn, room, token);
    if (member.conn) {
      // An older tab or a dropped connection still holds the seat: replace it.
      const old = member.conn;
      this.seats.delete(old);
      old.close();
    }
    member.conn = conn;
    delete member.leftAt;
    this.seats.set(conn, { room, playerId: member.playerId });
    room.lastActive = this.now();
    this.welcome(conn, room, member);
    this.broadcastRoom(room);
  }

  /** A room brought back after a restart: a player's old token gives them their army again. */
  private rejoinRecovered(conn: Connection, room: Room, token: string): void {
    const seats = room.resume?.recovered ? room.resume.record.seats : undefined;
    const hash = seatHash(token);
    const playerId = seats ? Object.keys(seats).find((id) => seats[id] === hash) : undefined;
    const army = playerId ? room.resume!.record.setup.players.find((p) => p.id === playerId) : undefined;
    if (!army || room.members.some((m) => m.playerId === army.id)) throw new Error("That seat is not yours");
    const member = this.seatArmy(room, conn, army.id, army.name);
    this.welcome(conn, room, member);
    this.broadcastRoom(room);
    this.carryOn(room);
  }

  private spectate(conn: Connection, code: string): void {
    this.mustBeFree(conn);
    const room = this.room(code);
    room.spectators.add(conn);
    this.seats.set(conn, { room, playerId: null });
    this.welcome(conn, room, null);
    this.broadcastRoom(room);
  }

  /** The host chooses the CPU players, before the game starts. */
  private setCpus(conn: Connection, seats: readonly RoomCpu[], difficulty: CpuDifficulty): void {
    const { room, playerId } = this.seatOf(conn);
    if (playerId !== room.hostId) throw new Error("Only the host can add CPU players");
    if (room.state || room.resume) throw new Error("CPU players can only join before a new game starts");
    const most = mostArmies(room.playerCounts, seats.length);
    if (seats.length > room.cpus.length && room.members.length + seats.length > most) throw new Error(`There is room for ${most} players in all`);
    room.cpus = seats;
    room.cpuDifficulty = difficulty;
    room.lastActive = this.now();
    this.broadcastRoom(room);
  }

  /** Any player may pause the CPU players, and any player may let them go on, so nobody who leaves can stall the game. */
  private pauseCpus(conn: Connection, on: boolean): void {
    const { room, playerId } = this.seatOf(conn);
    if (!playerId) throw new Error("Spectators cannot pause the CPU players");
    if (!room.cpuSeats) throw new Error("There are no CPU players to pause");
    if (on === (room.cpusPausedBy !== null)) return;
    room.cpusPausedBy = on ? playerId : null;
    room.lastActive = this.now();
    this.broadcastRoom(room);
  }

  private start(conn: Connection): void {
    const { room, playerId } = this.seatOf(conn);
    if (playerId !== room.hostId) throw new Error("Only the host can start the game");
    if (room.state) throw new Error("The game has already started");
    if (room.resume) return this.continueResumed(room);
    const n = room.members.length + room.cpus.length;
    if (!room.playerCounts.includes(n)) {
      throw new Error(`This map is for ${room.playerCounts.join(", ")} players; there are ${n}`);
    }
    const s = room.settings;
    const setup: GameSetup = {
      seed: randomInt(0, 2 ** 31),
      mapId: s.map.id,
      roundLimit: s.roundLimit,
      pointGoal: s.pointGoal ?? null,
      players: [
        ...room.members.map((m, i) => ({ id: m.playerId, name: m.name, color: SEAT_COLORS[i]! })),
        ...room.cpus.map((wish, i) => {
          const seat = room.members.length + i;
          return { id: `p${room.nextPlayer++}`, color: SEAT_COLORS[seat]!, ...cpuSeat(seat, wish, room.cpuDifficulty, () => randomInt(0, 2 ** 31) / 2 ** 31) };
        }),
      ],
      budget: s.budget ?? null,
      factionPure: s.factionPure ?? false,
      ...NEW_GAME_RULES,
      // Online, everyone drafts at once, and nobody's initiative roll is made until every player has rolled.
      draft: "open",
      initiative: "players",
      glyphs: s.glyphs ?? 0,
      ...(s.turnTimer ? { turnTimer: s.turnTimer } : {}),
    };
    const { state, events } = createGame(setup, room.ctx);
    room.setup = setup;
    room.state = state;
    room.cpus = [];
    this.seatCpus(room);
    room.events = [...events];
    room.lastActive = this.now();
    this.windClock(room);
    this.broadcastRoom(room);
    this.broadcastGame(room, events, true);
    this.autosave(room);
  }

  /** Every army still in the game has its player back: carry on exactly where the save left off. */
  private continueResumed(room: Room): void {
    const { record, state, events } = room.resume!;
    const missing = this.missing(room.resume!, room);
    if (missing.length > 0) throw new Error(`Waiting for ${missing.map((p) => p.name).join(", ")} to join`);
    room.setup = record.setup;
    room.state = state;
    room.commands = [...record.commands];
    room.events = [...events];
    room.resume = null;
    this.seatCpus(room);
    room.lastActive = this.now();
    this.windClock(room);
    this.broadcastRoom(room);
    this.broadcastGame(room, room.events, true);
    this.autosave(room);
  }

  /** A game with CPU players begins (or goes on): have their seats played. */
  private seatCpus(room: Room): void {
    if (!room.setup!.players.some((p) => p.cpu)) return;
    room.cpuSeats = new CpuSeats({
      ctx: room.ctx,
      seed: room.setup!.seed,
      state: () => room.state!,
      counts: () => ({ commands: room.commands.length, events: room.events.length }),
      // The host's browser first: it holds the whole game anyway (the automatic saves), so a CPU's secrets go no further.
      thinkers: () => {
        const here = room.members.filter((m) => m.conn);
        return [...here.filter((m) => m.playerId === room.hostId), ...here.filter((m) => m.playerId !== room.hostId)].map((m) => m.conn!);
      },
      paused: () => room.cpusPausedBy !== null,
      watching: () => (room.show?.waiting.size ?? 0) > 0,
      play: (command, result) => this.made(room, command, result),
      tellAll: (message) => {
        for (const { conn } of this.recipients(room)) conn.send(message);
      },
    });
  }

  /** Take every CPU player's game a step on. The server calls this several times a second. */
  stepCpus(): void {
    const now = this.now();
    for (const room of this.rooms.values()) {
      try {
        room.cpuSeats?.step(now);
      } catch (err) {
        // One room's trouble must not stop the others.
        console.error(`Room ${room.code}: a CPU player failed`, err);
      }
    }
  }

  private command(conn: Connection, command: Command): void {
    const { room, playerId } = this.seatOf(conn);
    if (!playerId) throw new Error("Spectators cannot play");
    if (!room.state) throw new Error("The game has not started");
    if (command.player !== playerId) throw new Error("You can only act for yourself");
    // Only the server ends a turn for running out of time.
    if (command.type === "endTurn" && command.timedOut) throw new Error("Only the server can end a turn for its time");
    this.play(room, command);
  }

  /** Apply a command to the game and tell everyone. Throws if the rules refuse it. */
  private play(room: Room, command: Command): void {
    const result = applyCommand(room.state!, command, room.ctx);
    if (!result.ok) throw new Error(result.error);
    this.made(room, command, result);
  }

  /** The rules accepted a command: the game goes on from there, and everyone is told. */
  private made(room: Room, command: Command, result: CommandResult & { ok: true }): void {
    room.state = result.state;
    room.commands.push(command);
    room.events.push(...result.events);
    room.lastActive = this.now();
    room.cpuSeats?.happened(result.events, room.lastActive);
    this.windClock(room);
    this.broadcastGame(room, result.events, false);
    this.openShow(room, result.events);
    this.autosave(room);
  }

  /**
   * Send the host the game as it stands, kept by their browser to bring the room back if the
   * server loses it: when a new turn (or phase) begins, every AUTOSAVE_EVERY commands within one,
   * and with `force` (the host coming back, the server shutting down).
   */
  private autosave(room: Room, force = false): void {
    const state = room.state;
    const host = room.members.find((m) => m.playerId === room.hostId);
    if (!state || !host?.conn) return;
    const mark = turnKey(state) ?? `${state.phase}:${state.round}`;
    const last = room.autosaved;
    if (!force && last && last.mark === mark && room.commands.length - last.commands < AUTOSAVE_EVERY) return;
    room.autosaved = { mark, commands: room.commands.length };
    host.conn.send({ t: "saved", record: { ...this.record(room), savedAt: new Date(this.now()).toISOString() }, auto: true });
  }

  /**
   * End every turn whose time has run out (games with a turn timer). The server calls this
   * about once a second; the ended turn is a command like any other, so it is saved and replayed.
   */
  tick(): void {
    const now = this.now();
    for (const room of this.rooms.values()) this.handOver(room, now);
    for (const room of this.rooms.values()) {
      const active = room.state?.active;
      if (!room.clock || !active || now < room.clock.endsAt) continue;
      try {
        this.play(room, { type: "endTurn", player: active.player, timedOut: true });
      } catch {
        room.clock = null; // the rules refused (cannot happen); stop the clock rather than retry each second
      }
    }
  }

  /**
   * Before the game starts, a host away from the lobby for HOST_HANDOVER_MS hands the host's role
   * to the first player still there, so the room is not stuck waiting for them.
   */
  private handOver(room: Room, now: number): void {
    if (room.state) return;
    const host = room.members.find((m) => m.playerId === room.hostId);
    if (!host || host.conn || now - (host.leftAt ?? now) < HOST_HANDOVER_MS) return;
    const next = room.members.find((m) => m.conn);
    if (!next) return;
    room.hostId = next.playerId;
    this.broadcastRoom(room);
  }

  /** Start the turn's time when a new turn begins, and stop it when no turn is running. */
  private windClock(room: Room): void {
    const minutes = room.state?.config.turnTimer;
    // The CPU has no clock: its turns are slowed down for people to follow.
    const key = minutes && !isCpuSeat(room.state!, room.state!.active?.player) ? turnKey(room.state!) : null;
    if (!key) {
      room.clock = null;
      return;
    }
    if (room.clock?.key !== key) room.clock = { key, endsAt: this.now() + minutes! * 60_000 };
  }

  /** How long the turn being played has left, for the screens' countdowns. */
  private turnEndsIn(room: Room): { turnEndsIn?: number } {
    return room.clock ? { turnEndsIn: Math.max(0, room.clock.endsAt - this.now()) } : {};
  }

  /**
   * An attack (a roll by a figure) or a special action starts a show on every screen: the intro, then an attack's dice.
   * Everyone sees it to the end unless every connected player skips it, so the server keeps
   * track of who is still watching. Any other move ends the last show.
   */
  private openShow(room: Room, events: GameEvent[]): void {
    if (!opensShow(events)) {
      room.show = null;
      return;
    }
    const waiting = new Set(room.members.filter((m) => m.conn).map((m) => m.playerId));
    room.show = { key: room.events.length, waiting };
    this.broadcastShow(room);
  }

  /** A player finished watching the show, or skipped it. Old or unknown shows are ignored. */
  private watched(conn: Connection, key: number): void {
    const { room, playerId } = this.seatOf(conn);
    if (!playerId || !room.show || room.show.key !== key) return;
    if (room.show.waiting.delete(playerId)) this.broadcastShow(room);
  }

  /** A player who is not connected is not watching. */
  private stopWatching(room: Room, playerId: string): void {
    if (room.show?.waiting.delete(playerId)) this.broadcastShow(room);
  }

  private broadcastShow(room: Room): void {
    const show = room.show;
    if (!show) return;
    const message: ServerMessage = { t: "watching", show: show.key, waiting: [...show.waiting] };
    for (const { conn } of this.recipients(room)) conn.send(message);
  }

  /**
   * Pass a player's ping to everyone else in the room. Pings are not part of the game, so
   * they are not logged, saved or replayed. One a second per player; quicker ones are dropped
   * without an error (a little slack allows for the network). Spectators cannot ping.
   */
  private ping(conn: Connection, at: { x: number; y: number; z: number }): void {
    const { room, playerId } = this.seatOf(conn);
    if (!playerId || !room.state) return;
    const member = room.members.find((m) => m.playerId === playerId);
    if (!member) return;
    const now = this.now();
    if (member.lastPing !== undefined && now - member.lastPing < PING_INTERVAL_MS - PING_SLACK_MS) return;
    member.lastPing = now;
    const message: ServerMessage = { t: "ping", player: playerId, at: { x: at.x, y: at.y, z: at.z } };
    for (const { conn: other } of this.recipients(room)) if (other !== conn) other.send(message);
  }

  /**
   * The acting player chose a figure: tell everyone else, so their screens mark the same one. Like
   * pings, this is not part of the game. One that is not theirs to choose (the turn has just passed)
   * is dropped without an error, and so is one from a player who is not (yet) in a room.
   */
  private choose(conn: Connection, figure: string | null): void {
    const seat = this.seats.get(conn);
    if (!seat) return;
    const { room, playerId } = seat;
    const active = room.state?.active;
    const turn = room.state ? turnKey(room.state) : null;
    if (!playerId || !active || !turn || active.player !== playerId) return;
    const unit = room.state!.units.find((u) => u.id === active.unitId);
    if (figure !== null && !unit?.figures.some((f) => f.id === figure && !f.destroyed)) return;
    if (room.chosen?.turn === turn && room.chosen.figure === figure) return;
    room.chosen = { turn, figure };
    for (const { conn: other } of this.recipients(room)) if (other !== conn) other.send({ t: "chosen", turn, figure });
  }

  private leave(conn: Connection): void {
    const { room, playerId } = this.seatOf(conn);
    this.seats.delete(conn);
    room.spectators.delete(conn);
    if (playerId) {
      if (!room.state) {
        // Before the game: give up the seat.
        room.members = room.members.filter((m) => m.playerId !== playerId);
        if (room.members.length === 0) {
          this.rooms.delete(room.code);
          return;
        }
        if (room.hostId === playerId) room.hostId = room.members[0]!.playerId;
      } else {
        // During the game: leaving concedes.
        const member = room.members.find((m) => m.playerId === playerId)!;
        member.conn = null;
        member.leftAt = this.now();
        this.stopWatching(room, playerId);
        const p = room.state.players.find((x) => x.id === playerId);
        if (p && !p.eliminated && room.state.phase !== "gameOver") {
          const result = applyCommand(room.state, { type: "concede", player: playerId }, room.ctx);
          if (result.ok) {
            room.state = result.state;
            room.commands.push({ type: "concede", player: playerId });
            room.events.push(...result.events);
            this.windClock(room);
            this.broadcastGame(room, result.events, false);
          }
        }
      }
    }
    this.broadcastRoom(room);
  }

  // -------------------------------------------------------------------------

  private addMember(room: Room, conn: Connection, name: string): Member {
    const taken = new Set(room.members.map((m) => m.name));
    let unique = name;
    for (let n = 2; taken.has(unique); n++) unique = `${name} ${n}`;
    const member: Member = {
      playerId: `p${room.nextPlayer++}`,
      name: unique,
      token: randomBytes(18).toString("base64url"),
      conn,
    };
    room.members.push(member);
    this.seats.set(conn, { room, playerId: member.playerId });
    room.lastActive = this.now();
    return member;
  }

  /** Seat someone as a given saved army (resumed games keep their original player ids). */
  private seatArmy(room: Room, conn: Connection, playerId: string, name: string): Member {
    const member: Member = { playerId, name, token: randomBytes(18).toString("base64url"), conn };
    const order = room.resume!.record.setup.players.map((p) => p.id);
    room.members = [...room.members, member].sort((a, b) => order.indexOf(a.playerId) - order.indexOf(b.playerId));
    this.seats.set(conn, { room, playerId });
    room.lastActive = this.now();
    return member;
  }

  private newCode(): string {
    for (;;) {
      let code = "";
      for (let i = 0; i < 5; i++) code += CODE_LETTERS[randomInt(0, CODE_LETTERS.length)];
      if (!this.rooms.has(code)) return code;
    }
  }

  private room(code: string): Room {
    const room = this.rooms.get(code);
    if (!room) throw new RoomError(`There is no room ${code}`, "noRoom");
    return room;
  }

  private seatOf(conn: Connection): Seat {
    const seat = this.seats.get(conn);
    if (!seat) throw new Error("Join a room first");
    return seat;
  }

  private mustBeFree(conn: Connection): void {
    if (this.seats.has(conn)) throw new Error("Leave your current room first");
  }

  private info(room: Room): RoomInfo {
    const s = room.settings;
    return {
      code: room.code,
      mapName: s.map.name,
      roundLimit: s.roundLimit,
      pointGoal: s.pointGoal ?? null,
      budget: s.budget ?? null,
      factionPure: s.factionPure ?? false,
      glyphs: s.glyphs ?? 0,
      turnTimer: s.turnTimer ?? 0,
      members: room.members.map((m, i) => {
        const setupPlayers = (room.setup ?? room.resume?.record.setup)?.players;
        const seat = setupPlayers ? setupPlayers.findIndex((p) => p.id === m.playerId) : i;
        return {
          playerId: m.playerId,
          name: m.name,
          seat,
          color: setupPlayers?.[seat]?.color ?? SEAT_COLORS[i]!,
          connected: m.conn !== null,
          ...(m.conn === null ? { awayFor: Math.max(0, this.now() - (m.leftAt ?? this.now())) } : {}),
          host: m.playerId === room.hostId,
        };
      }),
      cpus: room.cpus,
      cpuDifficulty: room.cpuDifficulty,
      cpusPausedBy: room.cpusPausedBy,
      spectators: room.spectators.size,
      started: room.state !== null,
      playerCounts: room.playerCounts,
      resume: room.resume
        ? {
            name: room.resume.record.name ?? null,
            phase: room.resume.state.phase,
            round: room.resume.state.round,
            armies: room.resume.record.setup.players.map((p) => ({
              playerId: p.id,
              name: p.name,
              color: p.color,
              taken: p.cpu !== undefined || room.members.some((m) => m.playerId === p.id),
              cpu: p.cpu !== undefined,
              out: room.resume!.state.players.find((x) => x.id === p.id)?.eliminated ?? false,
            })),
          }
        : null,
    };
  }

  private welcome(conn: Connection, room: Room, member: Member | null): void {
    conn.send({
      t: "welcome",
      protocol: PROTOCOL_VERSION,
      build: this.build,
      code: room.code,
      playerId: member?.playerId ?? null,
      token: member?.token ?? null,
      room: this.info(room),
      map: room.settings.map,
    });
    if (room.state) {
      // A catch-up: the game as this person may see it, and the log so far.
      const viewer = member?.playerId ?? null;
      conn.send({ t: "game", view: viewFor(room.state, viewer), events: eventsFor(room.events, viewer), snapshot: true, ...this.turnEndsIn(room) });
      if (room.chosen && room.chosen.turn === turnKey(room.state)) conn.send({ t: "chosen", ...room.chosen });
      // The host coming back gets a fresh copy of the game to keep.
      if (viewer !== null && viewer === room.hostId) this.autosave(room, true);
    }
  }

  private recipients(room: Room): { conn: Connection; viewer: string | null }[] {
    const list: { conn: Connection; viewer: string | null }[] = [];
    for (const m of room.members) if (m.conn) list.push({ conn: m.conn, viewer: m.playerId });
    for (const c of room.spectators) list.push({ conn: c, viewer: null });
    return list;
  }

  private broadcastRoom(room: Room): void {
    const info = this.info(room);
    for (const { conn } of this.recipients(room)) conn.send({ t: "room", room: info });
  }

  /** Everyone gets the game as they may see it: their own tokens, nobody else's, and no dice secrets. */
  private broadcastGame(room: Room, events: GameEvent[], snapshot: boolean): void {
    const clock = this.turnEndsIn(room);
    for (const { conn, viewer } of this.recipients(room)) {
      conn.send({ t: "game", view: viewFor(room.state!, viewer), events: eventsFor(events, viewer), snapshot, ...clock });
    }
  }

  /** The full record of the game, for the host's save. */
  private record(room: Room): Replay {
    const seats = Object.fromEntries(room.members.map((m) => [m.playerId, seatHash(m.token)]));
    return { formatVersion: 1, setup: room.setup!, map: room.settings.map, commands: room.commands, seats };
  }

  /** Refuse a client built from other rules than this server's (a cached old page, or a server not yet updated). */
  private checkBuild(build: string | undefined): void {
    if (this.build === "dev" || build === this.build) return;
    throw new RoomError(
      "This copy of the game and the game server are different versions. Reload the page to get the latest one; if that does not help, the server is still updating, so try again in a few minutes.",
      "outdated",
    );
  }

  private error(conn: Connection, message: string, reason?: ErrorReason): void {
    conn.send(reason ? { t: "error", message, reason } : { t: "error", message });
  }
}

