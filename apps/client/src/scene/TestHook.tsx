import { useFrame, useThree } from "@react-three/fiber";
import { HEX_SIZE, LEVEL_HEIGHT, hexToWorld } from "@aoh/rules";
import { useEffect, useRef } from "react";
import { Vector3 } from "three";
import { useBoardActivity } from "./activity";

interface UiStep {
  hex: { q: number; r: number };
  elevation: number;
}

declare global {
  interface Window {
    /** Lets browser tests find where a hex is drawn on screen. */
    __aoh?: {
      project: (q: number, r: number, elevation: number) => { x: number; y: number };
      /** What the last frame drew, and how many frames have been drawn, for performance checks. */
      stats: () => { calls: number; triangles: number; lines: number; frames: number };
      /** The camera has a glide to make (perhaps waiting for a hop to land first), or is making one. */
      cameraBusy: () => boolean;
      /**
       * The play screen has changed and the board has not caught up: the 3D board takes in a change a
       * moment after the page around it, and until then a click on it plays by what it showed before.
       * Or a tutorial tip has just come, and the camera may be about to move to the hex it points at.
       */
      boardBehind: () => boolean;
      /**
       * What the board draws with, for the graphics test: whether shadows are on, how many meshes
       * cast one, how many particle bursts and figure reactions it has played, whether water
       * and lava are moving, how many figures have an edge light, how many are hopping now, and
       * how bright the board's sun lights are together (Table light under Display scales them).
       */
      graphics: () => { shadows: boolean; casters: number; bursts: number; reactions: number; flowing: boolean; edgeLit: number; hopping: number; sun: number };
      /** How many wound numbers have floated up from figures on this board. */
      woundsShown: () => number;
      /**
       * The canvas this hook belongs to. A closing screen's canvas can shut down after the next
       * one's has started, so tests wait for `canvas.isConnected` to know the hook is the new screen's.
       */
      canvas: HTMLCanvasElement;
    };
    /** Online: how many pings from other players this page has heard (set by `online.ts`). */
    __aohPingsHeard?: number;
    /** Read-only summary of the current turn, for browser tests. */
    __aohUi?: {
      selected: string | null;
      /** The figure under the arrow: this player's own choice, or on another's turn the one they (or a CPU) have chosen. */
      marked: string | null;
      /** Where the chosen figure stands. */
      selectedAt: UiStep | null;
      /** The figure the pointer is dragging, and the move it would make if let go. */
      dragging: { id: string; over: UiStep | null } | null;
      /** Where it may move; `asks` marks a risky move, which takes a second click. */
      moves: (UiStep & { asks?: true })[];
      /** The risky move waiting for its second click. */
      asked: UiStep | null;
      targets: (UiStep & { id: string; height: number })[];
      enemies: UiStep[];
      /** A blast waiting for the player to pick which of a big figure's hexes to aim at. */
      aiming: { id: string; spots: UiStep[] } | null;
      /** Carry Off: the enemy to take along and the hexes it may be set down on, once the flight is chosen. */
      dropping: { id: string | null; spots: UiStep[] } | null;
      /** Empty hexes the chosen blast may be aimed at. */
      blastHexes: UiStep[];
      /** Where a big figure may turn without taking a step (R with the pointer on it). */
      turnsInPlace: UiStep[];
      /** The figure R turns (games with facing), and its facing in degrees. */
      turning: { id: string; facing: number } | null;
      /** The hovered move: where the chosen figure would end, its facing then (degrees) and the path. */
      preview: { to: UiStep & { rotation?: number }; facing: number; path: (UiStep & { rotation?: number })[] } | null;
      /** The enemy whose reach is shown, and how many spots are in it. */
      reach: { id: string; moves: number; strikes: number } | null;
      /** How many attack intros a click has skipped so far. */
      introsSkipped: () => number;
      /** The figure the camera last went to. */
      followed: string | null;
      /** The attack being shown: its part, whether the camera came to it, whether a person here is in it, and whether the board still shows the fight. */
      fight: { part: "intro" | "dice"; framed: boolean; wide: boolean; shown: boolean } | null;
      /** Which way a figure faces now, in degrees (null in games without facing). */
      facingOf: (id: string) => number | null;
      /** Where a figure stands now (null off the board). */
      placeOf: (id: string) => UiStep | null;
      /** A CPU's turn: the figure acting and what it is about to do (null once done, until the next). */
      cpu: { player: string; figure: string | null; next: { path: readonly UiStep[] | null; targets: readonly string[] } | null; text: string } | null;
    };
  }
}

/** Exposes a projection helper for automated browser tests. `page` counts the drawings of the screen around the board (this one, and the latest) and says whether the camera has yet to be checked for a tip. */
export function TestHook({ offset, page }: { offset: { x: number; z: number }; page?: { readonly drawing: number; readonly latest: { readonly current: number }; readonly looking: boolean } }) {
  const { camera, gl, scene } = useThree();
  const activity = useBoardActivity();
  // Frames drawn, counted here: with post-processing the renderer's own frame number goes up once a pass.
  const drawn = useRef(0);
  useFrame(() => {
    drawn.current++;
  });
  const caughtUp = useRef(page);
  useEffect(() => {
    caughtUp.current = page;
  });
  useEffect(() => {
    const hook: NonNullable<Window["__aoh"]> = {
      project(q, r, elevation) {
        // A test clicks where this says. What the page has just added is not in place for clicks until a frame is
        // drawn, which can take a while in software, so put it there now.
        scene.updateMatrixWorld();
        const { x, z } = hexToWorld({ q, r }, HEX_SIZE);
        const v = new Vector3(x - offset.x, elevation * LEVEL_HEIGHT, z - offset.z).project(camera);
        const rect = gl.domElement.getBoundingClientRect();
        return { x: rect.left + ((v.x + 1) / 2) * rect.width, y: rect.top + ((1 - v.y) / 2) * rect.height };
      },
      stats() {
        const r = gl.info.render;
        return { calls: r.calls, triangles: r.triangles, lines: r.lines, frames: drawn.current };
      },
      cameraBusy: () => activity.gliding,
      boardBehind: () => caughtUp.current?.drawing !== caughtUp.current?.latest.current || !!caughtUp.current?.looking,
      graphics() {
        let casters = 0;
        let edgeLit = 0;
        let sun = 0;
        scene.traverse((o) => {
          const mesh = o as { isMesh?: boolean; material?: { userData?: { edgeLight?: boolean } } };
          if (mesh.isMesh && o.castShadow) casters++;
          if (mesh.isMesh && mesh.material?.userData?.edgeLight) edgeLit++;
          const light = o as { isDirectionalLight?: boolean; intensity?: number };
          if (light.isDirectionalLight) sun += light.intensity ?? 0;
        });
        return { shadows: gl.shadowMap.enabled, casters, bursts: activity.bursts, reactions: activity.reactions, flowing: activity.flowing, edgeLit, hopping: activity.hopping.size, sun };
      },
      woundsShown: () => activity.woundsShown,
      canvas: gl.domElement,
    };
    window.__aoh = hook;
    // A canvas can shut down after the next screen's has started (the menu's backdrop does),
    // so only remove the hook if it is still this one.
    return () => {
      if (window.__aoh === hook) delete window.__aoh;
    };
  }, [camera, gl, offset, activity]);
  return null;
}
