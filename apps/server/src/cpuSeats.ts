import { CPU_LOOK_MS, CPU_RESUME_MS, CPU_RETRIES, CPU_TURN_LIMIT, actingFigure, cpuPass, cpuPause, hopTime, isCpuSeat, opensShow, showLimit } from "@aoh/content";
import type { ServerMessage } from "@aoh/protocol";
import { applyCommand, seedFromString, turnKey, viewFor, waitingOn, type Command, type CommandResult, type GameEvent, type GameState, type PlayerId, type RulesContext } from "@aoh/rules";
import type { Connection } from "./rooms";

/** A browser asked to think has this long before another is asked (or the same one again). */
const THINK_LIMIT_MS = 45_000;
/** After an attack's show, its wounds float up on every screen. */
const WOUNDS_MS = 1800;
/** The initiative dice tumble, and their result stays up a moment. */
const INITIATIVE_MS = 7000;
/** How long an action is pointed out until a browser has said what its player's setting is. */
const PACE_MS = 2000;

/** What a game's CPU players need of their room. */
export interface CpuTable {
  readonly ctx: RulesContext;
  /** The game's seed: with the number of commands so far it seeds each decision. */
  readonly seed: number;
  state(): GameState;
  /** How many commands and events the game has had. */
  counts(): { commands: number; events: number };
  /** The browsers that may be asked to think, best first. */
  thinkers(): readonly Connection[];
  /** A player has paused the CPUs. */
  paused(): boolean;
  /** People are still watching the last attack. */
  watching(): boolean;
  /** Make a command the rules have already accepted (`result`), and tell everyone. */
  play(command: Command, result: CommandResult & { ok: true }): void;
  tellAll(message: ServerMessage): void;
}

/** The next command of a CPU, accepted by the rules for the game as it was in `from`. */
interface Ready {
  readonly player: PlayerId;
  readonly command: Command;
  readonly from: GameState;
  readonly result: CommandResult & { ok: true };
  readonly rest: readonly Command[];
  /** When it is made; null until it has been pointed out. */
  at: number | null;
}

/**
 * Plays a room's CPU seats. The server decides when they act and checks everything they do, but asks
 * a player's browser what to do (`think`), since working out a turn is too much for a small server.
 * The browser gets only what the CPU's own seat may see. `step` is called several times a second.
 */
export class CpuSeats {
  private asked: { readonly id: number; readonly player: PlayerId; readonly conn: Connection; readonly at: number } | null = null;
  private ready: Ready | null = null;
  /** The rest of a plan, good only while the game is where the plan left it. */
  private kept: { readonly player: PlayerId; readonly commands: readonly Command[]; readonly after: number } | null = null;
  private questions = 0;
  /** Answers missing or refused since a CPU last acted. */
  private failures = 0;
  /** Browsers that did not answer in time: asked last. */
  private readonly slow = new WeakSet<Connection>();
  private turn = { key: "", commands: 0 };
  private pace = PACE_MS;
  /** The thinking browser's camera follows the CPU's figures: each one's first action waits a little longer. */
  private follow = true;
  /** The last figure pointed out, and the turn it acted in. */
  private lookedAt = "";
  /** Nothing is pointed out before this: figures are still landing, dice still rolling. */
  private calmAt = 0;
  private watchedSince: number | null = null;
  /** How long people have to watch the last show. */
  private watchFor = 0;

  constructor(private readonly table: CpuTable) {}

  /** Any command has been made: how long the screens need to show it. */
  happened(events: readonly GameEvent[], now: number): void {
    // A fall rolls dice too, but opens no show.
    const attack = opensShow(events) || events.some((e) => e.type === "attackRolled");
    const initiative = events.some((e) => e.type === "initiativeRolled");
    this.calmAt = now + Math.max(hopTime(events), attack ? WOUNDS_MS : 0, initiative ? INITIATIVE_MS : 0);
    this.watchedSince = attack ? now : null;
    this.watchFor = showLimit(events);
  }

  /** Take the CPUs' game one step on, if it is time. */
  step(now: number): void {
    const state = this.table.state();
    const player = this.toAct(state);
    if (!player) {
      this.asked = this.ready = this.kept = null;
      return;
    }
    // Nothing to work out: a roll is a roll.
    if (state.phase === "initiative") {
      const roll = this.check(player, [{ type: "rollInitiative", player }]);
      if (roll) this.make(roll);
      return;
    }
    if (this.ready && this.ready.from !== state) {
      // Others have acted meanwhile (drafting, placing tokens): is it still allowed?
      const { command, rest, at } = this.ready;
      const again = this.ready.player === player ? this.check(player, [command, ...rest]) : null;
      this.ready = again && { ...again, at };
    }
    if (!this.ready && this.kept) {
      const { commands, after } = this.kept;
      if (this.kept.player === player && after === this.table.counts().commands) this.ready = this.check(player, commands);
      this.kept = null;
    }
    if (!this.ready) return this.decide(state, player, now);
    // Paused: nothing new is pointed out, and what has been waits, then shows a moment longer once they go on.
    if (this.table.paused()) {
      if (this.ready.at !== null) this.ready.at = Math.max(this.ready.at, now + CPU_RESUME_MS);
      return;
    }
    if (this.ready.at === null) {
      if (!this.calm(now)) return;
      this.ready.at = now + cpuPause(this.ready.command, state) * this.pace + this.lookTime(this.ready.command, state);
      this.pointOut(this.ready);
    }
    if (now >= this.ready.at) this.make(this.ready);
  }

  /** A browser's answer. Late answers, and ones nobody asked it for, are ignored. */
  answer(conn: Connection, id: number, commands: readonly Command[], pace: number, follow: boolean): void {
    const { asked } = this;
    if (!asked || asked.id !== id || asked.conn !== conn) return;
    this.asked = null;
    this.pace = pace;
    this.follow = follow;
    // The game went on without it (an army conceded): whoever acts now is asked afresh.
    if (this.toAct(this.table.state()) !== asked.player) return;
    // Whoever's browser it is may only do what the CPU itself could.
    const fair = commands.every((c) => c.player === asked.player && c.type !== "concede" && !(c.type === "endTurn" && c.timedOut));
    this.failures++; // until it is made
    this.ready = fair ? this.check(asked.player, commands) : null;
  }

  /** The CPU to act now, if any. */
  private toAct(state: GameState): PlayerId | null {
    const cpus = waitingOn(state).filter((p) => isCpuSeat(state, p));
    if (state.phase !== "draft" || state.config.draft !== "open") return cpus[0] ?? null;
    // Everyone drafts at once: a CPU keeps to the pace of the people still drafting, or it would have the best of the cards at once.
    const picks = (id: PlayerId) => state.draft?.picks.filter((p) => p.player === id).length ?? 0;
    const people = waitingOn(state).filter((p) => !isCpuSeat(state, p));
    const most = people.length > 0 ? Math.max(...people.map(picks)) : Infinity;
    return cpus.filter((p) => picks(p) < most).sort((a, b) => picks(a) - picks(b))[0] ?? null;
  }

  private decide(state: GameState, player: PlayerId, now: number): void {
    const thinkers = this.table.thinkers();
    if (this.asked) {
      const here = thinkers.includes(this.asked.conn);
      if (here && this.asked.player === player && now - this.asked.at < THINK_LIMIT_MS) return;
      if (here && this.asked.player === player) {
        this.slow.add(this.asked.conn);
        this.failures++;
      }
      this.asked = null;
    }
    const key = turnKey(state) ?? state.phase;
    if (this.turn.key !== key) this.turn = { key, commands: 0 };
    if (this.failures > CPU_RETRIES || (state.phase === "turns" && this.turn.commands >= CPU_TURN_LIMIT)) {
      const pass = cpuPass(state, player);
      if (pass) {
        this.ready = this.check(player, [pass]);
        return;
      }
    }
    // Nobody is here to think, or to watch: the game waits for someone to come back.
    const conn = thinkers.find((c) => !this.slow.has(c)) ?? thinkers[0];
    if (!conn) return;
    const id = ++this.questions;
    this.asked = { id, player, conn, at: now };
    const seed = seedFromString(`${this.table.seed}:cpu:${player}:${this.table.counts().commands}:${this.failures}`);
    conn.send({ t: "think", id, player, view: viewFor(state, player), seed });
  }

  /** The first of these commands, if the rules allow it now. */
  private check(player: PlayerId, commands: readonly Command[]): Ready | null {
    const [command, ...rest] = commands;
    if (!command) return null;
    const from = this.table.state();
    const result = applyCommand(from, command, this.table.ctx);
    return result.ok ? { player, command, from, result, rest, at: null } : null;
  }

  /** The screens have shown everything there is to show. */
  private calm(now: number): boolean {
    if (this.watchedSince !== null) {
      if (this.table.watching() && now - this.watchedSince < this.watchFor) return false;
      this.watchedSince = null;
      this.calmAt = Math.max(this.calmAt, now + WOUNDS_MS);
    }
    return now >= this.calmAt;
  }

  /** The time to find a figure that has not acted yet this turn, as the camera glides to it. */
  private lookTime(command: Command, state: GameState): number {
    const figure = actingFigure(command);
    const key = `${turnKey(state)}:${figure}`;
    if (state.phase !== "turns" || figure === null || key === this.lookedAt) return 0;
    this.lookedAt = key;
    return this.follow ? CPU_LOOK_MS : 0;
  }

  /** Show every screen what is about to happen, but for what the others may not know (its tokens). */
  private pointOut({ command, rest }: Ready): void {
    if (this.table.state().phase !== "turns") return;
    const next = rest[0];
    const facing = command.type === "move" && next?.type === "face" && next.figureId === command.figureId ? next.facing : null;
    this.table.tellAll({ t: "cpuNext", at: this.table.counts().events, command, facing });
  }

  private make({ player, command, result, rest }: Ready): void {
    this.ready = null;
    this.failures = 0;
    this.turn.commands++;
    this.table.play(command, result);
    this.kept = rest.length > 0 ? { player, commands: rest, after: this.table.counts().commands } : null;
  }
}
