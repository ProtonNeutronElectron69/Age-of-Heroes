import { HEX_SIZE, LEVEL_HEIGHT, hexToWorld, type Hex } from "@aoh/rules";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import { Vector3 } from "three";
import { useBoardActivity } from "../scene/activity";
import { publishCamera, useTutorial } from "./tutorial";

type Project = (hex: Hex, elevation: number) => { readonly x: number; readonly y: number } | null;

let board: { readonly canvas: HTMLCanvasElement; readonly project: Project } | null = null;

/**
 * Tells where a spot on the lesson's board is on the page (null while it is behind the camera). It
 * is null itself until the board has drawn, which takes a slow computer a while; the last scene's
 * board can take as long to close, off the page.
 */
export const boardSpots = (): Project | null => (board?.canvas.isConnected ? board.project : null);

/** How far the camera has to go for a step to count it: radians, world units, and a share of its distance. */
const TURNED = 0.3;
const MOVED = 1.5;
const ZOOMED = 0.12;

/** The lesson's part of the board's scene: tells the tips where a hex is on the page, and notices the player using the camera. */
export function TutorialBoard({ center }: { center: { x: number; z: number } }) {
  const { camera, gl } = useThree();
  const controls = useThree((s) => s.controls) as unknown as { target: Vector3; enabled: boolean } | null;
  const activity = useBoardActivity();
  const tutorial = useTutorial();
  const step = tutorial ? `${tutorial.scene}:${tutorial.step}` : "";

  const here = useRef<typeof board>(null);
  useEffect(() => {
    const project: Project = (hex, elevation) => {
      const { x, z } = hexToWorld(hex, HEX_SIZE);
      const v = new Vector3(x - center.x, elevation * LEVEL_HEIGHT, z - center.z).project(camera);
      if (v.z > 1) return null;
      const rect = gl.domElement.getBoundingClientRect();
      return { x: rect.left + ((v.x + 1) / 2) * rect.width, y: rect.top + ((1 - v.y) / 2) * rect.height };
    };
    here.current = { canvas: gl.domElement, project };
    return () => {
      if (board === here.current) board = null;
    };
  }, [camera, gl, center]);

  /** The view as the step began; taken again while the game itself moves the camera. */
  const began = useRef<{ step: string; way: Vector3; target: Vector3; distance: number } | null>(null);
  useFrame(() => {
    if (!controls) return;
    // The first drawing also pulls the camera back to fit the board, so nothing is in its place before it.
    board = here.current;
    const way = camera.position.clone().sub(controls.target);
    const distance = way.length();
    way.normalize();
    const from = began.current;
    if (!from || from.step !== step || activity.gliding || !controls.enabled) {
      began.current = { step, way, target: controls.target.clone(), distance };
      return;
    }
    if (from.way.angleTo(way) > TURNED) publishCamera({ turned: true });
    if (from.target.distanceTo(controls.target) > MOVED) publishCamera({ moved: true });
    if (Math.abs(distance / from.distance - 1) > ZOOMED) publishCamera({ zoomed: true });
  });
  return null;
}
