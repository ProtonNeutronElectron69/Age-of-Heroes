import { applyCommand, findFigure, gateById, gateSpots, waitingOn, type Command, type GameState, type PathStep, type Step } from "@aoh/rules";
import { useEffect, useRef, useState } from "react";
import { Names } from "../describe";
import { dispatch, isCpu, type Session } from "../session";
import { CPU_PACES, useDisplay } from "../settings";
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
  /** The figures it is about to attack. */
  readonly targets: readonly string[];
  /** The spots it is about to attack: a blast's hex, a gate. */
  readonly spots: readonly Step[];
  /** One line for the turn panel. */
  readonly text: string;
}

/** A hop takes this long a hex, and all of them together no longer than the most (as `scene/Figures.tsx` plays them). */
const HOP_MS = 220;
const HOP_MOST_MS = 2400;
/** How often a waiting CPU looks whether an open dialog has closed. */
const DIALOG_MS = 300;
/** More commands than this in one turn is a CPU going round in circles: its turn ends. */
const TURN_LIMIT = 60;
/** How many times it thinks again when the rules refuse its plan. */
const RETRIES = 3;

/**
 * The share of the chosen pace each command waits. Moves and attacks get all of it, so a person can
 * follow them; choices off the board get less, and turning to face comes straight after a move.
 */
function share(command: Command, state: GameState): number {
  switch (command.type) {
    case "draftPick":
    case "draftPass":
      // Once every person has finished drafting there is nobody to wait for.
      return state.players.every((p) => p.cpu || state.draft?.passed.includes(p.id)) ? 0.15 : 0.5;
    case "deployUnit":
      return 0.35;
    case "placeTokens":
    case "rollInitiative":
    case "face":
      return 0;
    case "endTurn":
      return 0.5;
    default:
      return 1;
  }
}

/** A dialog, or the screen that hides one player's tokens from the next, is open: the CPU waits for it. */
const dialogOpen = () => document.querySelector(".page-overlay, .pass-screen") !== null;

const turnOf = (state: GameState) => (state.active ? `${state.round}:${state.active.token}:${state.active.player}` : state.phase);

/** How long the figures moved by the last command take to land. */
function settling(session: Session): number {
  let hexes = 0;
  for (const e of session.lastEvents) if (e.type === "figureMoved") hexes = Math.max(hexes, e.path.length);
  return hexes === 0 ? 0 : Math.min(HOP_MS * hexes, HOP_MOST_MS) + 150;
}

/** What to point out for a command; `next` is the one after it (a move is often followed by turning). */
function intentOf(command: Command, next: Command | undefined, session: Session): CpuIntent {
  const { state, ctx } = session;
  const names = new Names(state, ctx);
  const who = names.player(command.player);
  const none = { player: command.player, turn: turnOf(state), at: session.commands.length, figure: null, path: null, targets: [], spots: [] };
  switch (command.type) {
    case "move": {
      const start = findFigure(state, command.figureId)?.figure.position ?? null;
      const facing = next?.type === "face" && next.figureId === command.figureId ? next.facing : null;
      return { ...none, figure: command.figureId, path: start && { start, steps: command.path, facing }, text: `${who} moves ${names.figure(command.figureId)}.` };
    }
    case "face":
      return { ...none, figure: command.figureId, text: `${who} turns ${names.figure(command.figureId)}.` };
    case "attack":
      return { ...none, figure: command.figureId, targets: [command.targetId], text: `${names.figure(command.figureId)} attacks ${names.figure(command.targetId)}.` };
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

/** What a CPU does when it cannot make up its mind, so a game never stops: it passes. */
function pass(state: GameState, player: string): Command | null {
  if (state.phase === "turns") return { type: "endTurn", player };
  if (state.phase === "draft") return { type: "draftPass", player };
  return null;
}

/**
 * Plays the CPU's seats in a game on this device. When the game waits on one, it thinks (in a
 * worker), points out what it is about to do (the returned intent), waits for as long as the CPU
 * pace says and does it, one command at a time. `ready` is false while the screen still shows the
 * last command (an attack, dice, wounds floating up): the CPU waits for it.
 */
export function useCpu(session: Session, ready: boolean): CpuIntent | null {
  const { state, ctx } = session;
  const { cpuPace } = useDisplay();
  const pace = CPU_PACES.find((p) => p.id === cpuPace)!.seconds * 1000;
  // A change of pace counts from the next command.
  const paceNow = useRef(pace);
  paceNow.current = pace;
  const [intent, setIntent] = useState<CpuIntent | null>(null);
  /** The rest of its plan, good only while the game is where the plan left it. */
  const plan = useRef<{ at: number; commands: readonly Command[] } | null>(null);
  const count = useRef({ turn: "", commands: 0 });
  const at = session.commands.length;
  const player = session.kind === "local" ? (waitingOn(state).find((p) => isCpu(state, p)) ?? null) : null;
  const turn = turnOf(state);
  useEffect(() => {
    if (!player || !ready) return;
    let live = true;
    let timer = 0;
    const wait = (ms: number) => new Promise<void>((done) => void (timer = window.setTimeout(done, ms)));
    const legal = (c: Command | undefined) => c !== undefined && applyCommand(state, c, ctx).ok;
    const decide = async (): Promise<readonly Command[]> => {
      if (count.current.turn !== turn) count.current = { turn, commands: 0 };
      if (state.phase === "turns" && count.current.commands >= TURN_LIMIT) return [{ type: "endTurn", player }];
      const kept = plan.current?.at === at ? plan.current.commands : [];
      if (legal(kept[0])) return kept;
      for (let i = 0; i <= RETRIES; i++) {
        const fresh = await askCpu(session, player, i).catch((e: unknown) => {
          console.error("The CPU could not think of a move", e);
          return [];
        });
        if (!live || legal(fresh[0])) return fresh;
      }
      const giveUp = pass(state, player);
      return giveUp ? [giveUp] : [];
    };
    void (async () => {
      await wait(settling(session));
      if (!live) return;
      const commands = await decide();
      const command = commands[0];
      if (!live || !command) return;
      setIntent(intentOf(command, commands[1], session));
      await wait(share(command, state) * paceNow.current);
      while (live && dialogOpen()) await wait(DIALOG_MS);
      if (!live) return;
      plan.current = { at: at + 1, commands: commands.slice(1) };
      count.current.commands++;
      dispatch(command);
    })();
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [at, player, ready]);
  useEffect(() => restCpu, []);
  // Another player's turn has begun: nothing of the last one is pointed out any more.
  return player && intent?.turn === turn && intent.player === player ? intent : null;
}
