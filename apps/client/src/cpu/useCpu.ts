import { CPU_LOOK_MS, CPU_RESUME_MS, CPU_RETRIES, CPU_TURN_LIMIT, actingFigure, cpuPass, cpuPause, hopTime } from "@aoh/content";
import { applyCommand, findFigure, gateById, gateSpots, seedFromString, viewFor, waitingOn, type Command, type GameState, type PathStep, type Step } from "@aoh/rules";
import { useEffect, useRef, useState } from "react";
import { Names } from "../describe";
import { useOnline } from "../online";
import { dispatch, isCpu, type Session } from "../session";
import { CPU_PACES, useDisplay } from "../settings";
import { useTutorial } from "../tutorial/tutorial";
import { askCpu, restCpu } from "./brain";

/** What a CPU player is about to do, pointed out on the board while it waits to do it. */
export interface CpuIntent {
  readonly player: string;
  /** The turn it belongs to, and how many commands the game had: the path and targets show until it is done. */
  readonly turn: string;
  readonly at: number;
  /** The figure acting (its ring and arrow), or null while it thinks or ends its turn. */
  readonly figure: string | null;
  /** Where the figure is about to move: from its place, step by step, and the way it will then face. */
  readonly path: { readonly start: Step; readonly steps: readonly PathStep[]; readonly facing: number | null } | null;
  /** The figures it is about to attack, carry or swap places with. */
  readonly targets: readonly string[];
  /** The spots it is about to attack: a blast's hex, a gate. */
  readonly spots: readonly Step[];
  /** One line for the turn panel. */
  readonly text: string;
}

/** How often a waiting CPU looks whether an open dialog has closed or a pause has ended. */
const DIALOG_MS = 300;

/** A dialog, or the screen that hides one player's tokens from the next, is open: the CPU waits for it. */
const dialogOpen = () => document.querySelector(".page-overlay, .pass-screen") !== null;

const turnOf = (state: GameState) => (state.active ? `${state.round}:${state.active.token}:${state.active.player}` : state.phase);

/**
 * How far the game has come, to tell whether what a CPU pointed out has happened: its commands, or
 * online its events, which are all the server tells.
 */
export const progressOf = (session: Session): number => (session.kind === "online" ? session.events.length : session.commands.length);

/** The way a figure faces once it has moved, if the CPU's next command turns it. */
const facingNext = (command: Command, next: Command | undefined): number | null =>
  command.type === "move" && next?.type === "face" && next.figureId === command.figureId ? next.facing : null;

/** The same game at the same point always thinks alike, so a game loaded again goes on as it would have. `retry` asks again after an answer the rules refused. */
const seedOf = (session: Session, player: string, retry: number) => seedFromString(`${session.setup.seed}:cpu:${player}:${session.commands.length}:${retry}`);

/** What to point out for a command, and the way the figure will face after a move. */
function intentOf(command: Command, facing: number | null, session: Session): CpuIntent {
  const { state, ctx } = session;
  const names = new Names(state, ctx);
  const who = names.player(command.player);
  const none = { player: command.player, turn: turnOf(state), at: progressOf(session), figure: null, path: null, targets: [], spots: [] };
  switch (command.type) {
    case "move": {
      const start = findFigure(state, command.figureId)?.figure.position ?? null;
      const taken = command.carry?.figureId;
      const along = taken ? `, ${findFigure(state, taken)?.unit.owner === command.player ? "carrying" : "trying to carry off"} ${names.figure(taken)}` : "";
      return { ...none, figure: command.figureId, path: start && { start, steps: command.path, facing }, targets: taken ? [taken] : [], text: `${who} moves ${names.figure(command.figureId)}${along}.` };
    }
    case "face":
      return { ...none, figure: command.figureId, text: `${who} turns ${names.figure(command.figureId)}.` };
    case "attack":
      return {
        ...none,
        figure: command.figureId,
        targets: [command.targetId],
        text: command.ability
          ? `${names.figure(command.figureId)} uses ${names.ability(command.figureId, command.ability)} on ${names.figure(command.targetId)}.`
          : `${names.figure(command.figureId)} attacks ${names.figure(command.targetId)}.`,
      };
    case "blast":
      return { ...none, figure: command.figureId, spots: [command.at], text: `${names.figure(command.figureId)} uses ${names.ability(command.figureId, command.ability)}.` };
    case "attackGate": {
      const gate = gateById(ctx, command.gateId);
      return { ...none, figure: command.figureId, spots: gate ? gateSpots(gate) : [], text: `${names.figure(command.figureId)} attacks ${names.figure(command.gateId)}.` };
    }
    case "power":
      return {
        ...none,
        figure: command.figureId,
        targets: command.targetId ? [command.targetId] : [],
        spots: command.at ? [command.at] : [],
        text: `${names.figure(command.figureId)} uses ${names.ability(command.figureId, command.ability)}.`,
      };
    case "useGlyph":
      return { ...none, text: `${who} uses a glyph.` };
    case "endTurn":
      return { ...none, text: `${who} ends the turn.` };
    default:
      return { ...none, text: `${who} is thinking.` };
  }
}

/**
 * Plays the CPU's seats in a game on this device. When the game waits on one, it thinks (in a
 * worker), points out what it is about to do (the returned intent), waits for as long as the CPU
 * pace says and does it, one command at a time. `ready` is false while the screen still shows the
 * last command (an attack, dice, wounds floating up): the CPU waits for it. While `paused` it
 * points out and does nothing new; what it had pointed out stays up, and shows a moment longer
 * once the pause ends.
 *
 * Online the server plays them, at its own pace, and says what comes next: that is only pointed out here.
 */
export function useCpu(session: Session, ready: boolean, paused = false): CpuIntent | null {
  const { state, ctx } = session;
  const { cpuPace, cpuFollow } = useDisplay();
  const pace = CPU_PACES.find((p) => p.id === cpuPace)!.seconds * 1000;
  // A change of pace counts from the next command.
  const paceNow = useRef(pace);
  paceNow.current = pace;
  const pausedNow = useRef(paused);
  pausedNow.current = paused;
  /** The last figure pointed out, and the turn it acted in: a new one gets a moment more while the camera goes to it. */
  const lookedAt = useRef("");
  const [intent, setIntent] = useState<CpuIntent | null>(null);
  /** The rest of its plan, good only while the game is where the plan left it. */
  const plan = useRef<{ at: number; commands: readonly Command[] } | null>(null);
  const count = useRef({ turn: "", commands: 0 });
  const at = session.commands.length;
  const player = session.kind === "local" ? (waitingOn(state).find((p) => isCpu(state, p)) ?? null) : null;
  const turn = turnOf(state);
  // In a tutorial lesson the CPU waits for the player's steps, then does what the lesson says.
  useTutorial();
  const waits = session.practice?.cpu() === "wait";
  useEffect(() => {
    if (!player || !ready || waits) return;
    let live = true;
    let timer = 0;
    const wait = (ms: number) => new Promise<void>((done) => void (timer = window.setTimeout(done, ms)));
    const legal = (c: Command | undefined) => c !== undefined && applyCommand(state, c, ctx).ok;
    const decide = async (): Promise<readonly Command[]> => {
      if (count.current.turn !== turn) count.current = { turn, commands: 0 };
      const told = session.practice?.cpu();
      if (Array.isArray(told)) return told;
      if (state.phase === "turns" && count.current.commands >= CPU_TURN_LIMIT) return [{ type: "endTurn", player }];
      const kept = plan.current?.at === at ? plan.current.commands : [];
      if (legal(kept[0])) return kept;
      for (let i = 0; i <= CPU_RETRIES; i++) {
        const fresh = await askCpu(session.map, viewFor(state, player), player, seedOf(session, player, i)).catch((e: unknown) => {
          console.error("The CPU could not think of a move", e);
          return [];
        });
        if (!live || legal(fresh[0])) return fresh;
      }
      const giveUp = cpuPass(state, player);
      return giveUp ? [giveUp] : [];
    };
    void (async () => {
      await wait(hopTime(session.lastEvents));
      if (!live) return;
      const commands = await decide();
      const command = commands[0];
      if (!live || !command) return;
      while (live && pausedNow.current) await wait(DIALOG_MS);
      if (!live) return;
      setIntent(intentOf(command, facingNext(command, commands[1]), session));
      const figure = actingFigure(command);
      const isNew = state.phase === "turns" && figure !== null && lookedAt.current !== `${turn}:${figure}`;
      if (isNew) lookedAt.current = `${turn}:${figure}`;
      await wait(cpuPause(command, state) * paceNow.current + (isNew && cpuFollow ? CPU_LOOK_MS : 0));
      while (live && (dialogOpen() || pausedNow.current)) {
        const waited = pausedNow.current;
        await wait(DIALOG_MS);
        if (live && waited && !pausedNow.current) await wait(CPU_RESUME_MS);
      }
      if (!live) return;
      plan.current = { at: at + 1, commands: commands.slice(1) };
      count.current.commands++;
      dispatch(command);
    })();
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [at, player, ready, waits]);
  // Online, this browser may be thinking for the server, whichever screen is up (`online.ts`).
  const online = session.kind === "online";
  useEffect(() => (online ? undefined : restCpu), [online]);
  const { cpuNext } = useOnline();
  useEffect(() => {
    // It comes right after the game it belongs to; one that comes late has nothing left to point out.
    if (online && cpuNext?.at === progressOf(session)) setIntent(intentOf(cpuNext.command, cpuNext.facing, session));
  }, [cpuNext]);
  // Another player's turn has begun: nothing of the last one is pointed out any more.
  const acting = online ? state.active?.player : player;
  return acting && intent?.turn === turn && intent.player === acting ? intent : null;
}
