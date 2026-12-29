import { OrbitControls } from "@react-three/drei";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import {
  HEX_SIZE,
  LEVEL_HEIGHT,
  hexKey,
  hexToWorld,
  worldToHex,
  type Board,
  type Cell,
  type Hex,
  type ScenerySpot,
  type Step,
  type TerrainTable,
  type Vec3,
} from "@aoh/rules";
import { useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from "react";
import {
  BufferGeometry,
  Color,
  CylinderGeometry,
  EdgesGeometry,
  Float32BufferAttribute,
  MOUSE,
  Matrix4,
  MeshStandardMaterial,
  Quaternion,
  Raycaster,
  Vector2,
  Vector3,
  type InstancedMesh,
  type Material,
  PerspectiveCamera,
} from "three";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { LineSegments2 } from "three/examples/jsm/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "three/examples/jsm/lines/LineSegmentsGeometry.js";
import { useReducedMotion } from "../motion";
import { useDisplay, useGraphics, type TileOutlines } from "../settings";
import { TEST_MODE } from "../testMode";
import { boulderGeometry, sceneryMaterial, worldUV, type SceneryFinish } from "./sceneryArt";
import { CastleMesh } from "./CastleMesh";
import { castleLayout, type CastleCellLook } from "./castleLayout";
import { FLOWING_TERRAIN, FLOW_TIME, detailedMaterials, tileGeometry } from "./tileMaterials";
import { HEX_GAP } from "./scale";
import { useBoardActivity } from "./activity";
import { useWake } from "./wake";
import { BoardLights } from "./lighting";
import { tileShade } from "./tileDetail";
import { TileDecals } from "./TileDecals";
import { PostEffects, usePostEffects } from "./PostEffects";

export interface Marker {
  readonly step: Step;
  readonly color: string;
  readonly opacity?: number;
  /** A marker that takes clicks: drawn as a see-through column this many levels tall, over any figure there. */
  readonly onClick?: () => void;
  /** The same for a right click (`RightClicks`), which attacks. */
  readonly onAttack?: () => void;
  readonly height?: number;
}

export interface GroundHandlers {
  /** Pointer over the empty table (or nothing) at this hex. */
  onHover: (hex: Hex | null) => void;
  onClick: (hex: Hex) => void;
}

interface Props {
  board: Board;
  terrain: TerrainTable;
  /** World point the camera orbits; defaults to the board's centre. */
  origin?: { x: number; z: number };
  markers?: readonly Marker[];
  onSurfaceClick?: (step: Step, cell: Cell) => void;
  /** A right click on a surface (`RightClicks`): aims an attack at it. */
  onSurfaceAttack?: (step: Step) => void;
  onSurfaceHover?: (step: Step | null, cell: Cell | null) => void;
  onSceneryClick?: (spot: ScenerySpot) => void;
  /** Castle gates broken open (in play): drawn without their doors. */
  openGates?: ReadonlySet<string>;
  /** Every pointer move over a cell, with the point under the pointer (board coordinates). */
  onCellPointer?: (cell: Cell, point: { x: number; z: number }) => void;
  /** Editor only: an invisible table top with a hex grid, for placing pieces on empty space. */
  ground?: GroundHandlers;
  /** "select": the left button is left free (for dragging out a box) and the right button turns the camera. */
  leftButton?: "camera" | "select";
  /** Move the camera to look at this point (board coordinates) whenever `key` changes. */
  focus?: CameraFocusRequest | null;
  /** Figure's-eye view: put the camera at `eye` looking at `look` (board coordinates). */
  eyeView?: EyeView | null;
  /** A backdrop only: no camera controls or keyboard panning; the caller moves the camera. */
  still?: boolean;
  /** The colour behind everything (the room a gaming table stands in). */
  backdrop?: string;
  /** A figure is being dragged: report the hex under the pointer although a button is held. */
  dragging?: boolean;
  /** A middle click (not a drag) on the board: the surface under the pointer, and where on screen the click was. */
  onInspect?: (hit: HexInspect) => void;
  /**
   * How far the side panels reach over the canvas, in pixels from its left and right edges. The
   * picture is centred in the open space between them (`ViewInset`), and the first view pulls
   * back if the board would not fit across that space.
   */
  inset?: ViewInsets;
  children?: ReactNode;
}

export interface ViewInsets {
  readonly left: number;
  readonly right: number;
  /** While an attack's dice are shown under the fight: the title over it, and the band the dice take below. */
  readonly top?: number;
  readonly bottom?: number;
}

/** A hex the player middle-clicked, for its terrain tooltip. */
export interface HexInspect {
  readonly step: Step;
  readonly cell: Cell;
  /** Where the click was, in page coordinates. */
  readonly x: number;
  readonly y: number;
}

/** Eye view look speed: radians per pixel dragged, and per second with the arrow keys. */
const LOOK_DRAG = 0.005;
const LOOK_KEYS = 1.6;
/** How far eye view can look up or down, short of straight up or down. */
const LOOK_PITCH_LIMIT = Math.PI / 2 - 0.05;
/**
 * Eye view's vertical field of view, in degrees. The map camera's 45 is a long lens:
 * from a figure's eyes it made the battlefield look squashed together.
 */
const EYE_FOV = 70;

/** Where eye view looks from and at; `facing` (radians, games with facing) keeps it to the figure's front cone. */
export interface EyeView {
  readonly eye: Vec3;
  readonly look: Vec3;
  readonly facing?: number;
}

/**
 * How far eye view may turn either way from a figure's facing, and look up or down, so the edges
 * of the view never pass the side of its front cone: nothing behind the figure is ever on screen.
 */
export function coneLimits(aspect: number): { yaw: number; pitch: number } {
  const half = (EYE_FOV * Math.PI) / 360;
  const wide = Math.atan(Math.tan(half) * aspect);
  return { yaw: Math.max(0, Math.PI / 2 - wide), pitch: Math.max(0, Math.PI / 2 - half) };
}

/**
 * Drives the camera from a figure's eye point, and puts it back afterwards.
 * It starts facing `look`; dragging or the arrow keys turn it all the way around, or with
 * facing, only as far as the front cone allows.
 */
function EyeCamera({ view, center }: { view: EyeView; center: { x: number; z: number } }) {
  const camera = useThree((s) => s.camera);
  const dom = useThree((s) => s.gl.domElement);
  const invalidate = useThree((s) => s.invalidate);
  const wake = useWake();
  const saved = useRef<{ position: Vector3; fov: number } | null>(null);
  const angles = useRef({ yaw: 0, pitch: 0 });
  const keys = useRef(new Set<string>());
  useEffect(() => {
    const lens = camera as PerspectiveCamera;
    saved.current = { position: camera.position.clone(), fov: lens.fov ?? 45 };
    if (lens.isPerspectiveCamera) {
      lens.fov = EYE_FOV;
      lens.updateProjectionMatrix();
    }
    return () => {
      if (!saved.current) return;
      camera.position.copy(saved.current.position);
      if (lens.isPerspectiveCamera) {
        lens.fov = saved.current.fov;
        lens.updateProjectionMatrix();
      }
    };
  }, [camera]);

  // Face the target whenever the eye or the target changes.
  const { eye, look } = view;
  useEffect(() => {
    const dx = look.x - eye.x;
    const dy = look.y - eye.y;
    const dz = look.z - eye.z;
    angles.current = { yaw: Math.atan2(dx, dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) };
    invalidate();
  }, [eye.x, eye.y, eye.z, look.x, look.y, look.z, invalidate]);

  // Drag anywhere on the board, or hold the arrow keys, to look around.
  useEffect(() => {
    let last: { x: number; y: number } | null = null;
    const turn = (dYaw: number, dPitch: number) => {
      const a = angles.current;
      a.yaw += dYaw;
      a.pitch = Math.max(-LOOK_PITCH_LIMIT, Math.min(LOOK_PITCH_LIMIT, a.pitch + dPitch));
      invalidate();
    };
    const down = (e: PointerEvent) => {
      last = { x: e.clientX, y: e.clientY };
    };
    const move = (e: PointerEvent) => {
      if (!last || e.buttons === 0) {
        last = null;
        return;
      }
      // Drag the scene: moving the pointer right turns the view left, like grabbing the world.
      turn((e.clientX - last.x) * LOOK_DRAG, (e.clientY - last.y) * LOOK_DRAG);
      last = { x: e.clientX, y: e.clientY };
    };
    const up = () => {
      last = null;
    };
    const ARROWS = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"];
    const keyDown = (e: KeyboardEvent) => {
      if (!ARROWS.includes(e.key) || e.target instanceof HTMLInputElement) return;
      e.preventDefault();
      keys.current.add(e.key);
      wake();
    };
    const keyUp = (e: KeyboardEvent) => keys.current.delete(e.key);
    const held = keys.current;
    dom.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("keydown", keyDown);
    window.addEventListener("keyup", keyUp);
    return () => {
      dom.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("keydown", keyDown);
      window.removeEventListener("keyup", keyUp);
      held.clear();
    };
  }, [dom, invalidate, wake]);

  const target = useMemo(() => new Vector3(), []);
  const drawn = useRef({ yaw: NaN, pitch: NaN });
  useFrame((_, delta) => {
    const k = keys.current;
    const a = angles.current;
    const step = LOOK_KEYS * Math.min(delta, 0.1);
    if (k.has("ArrowLeft")) a.yaw += step;
    if (k.has("ArrowRight")) a.yaw -= step;
    if (k.has("ArrowUp")) a.pitch = Math.min(LOOK_PITCH_LIMIT, a.pitch + step);
    if (k.has("ArrowDown")) a.pitch = Math.max(-LOOK_PITCH_LIMIT, a.pitch - step);
    if (view.facing !== undefined) {
      const limits = coneLimits((camera as PerspectiveCamera).aspect || 1);
      const off = Math.atan2(Math.sin(a.yaw - view.facing), Math.cos(a.yaw - view.facing));
      a.yaw = view.facing + Math.max(-limits.yaw, Math.min(limits.yaw, off));
      a.pitch = Math.max(-limits.pitch, Math.min(limits.pitch, a.pitch));
    }
    const x = eye.x - center.x;
    const z = eye.z - center.z;
    camera.position.set(x, eye.y, z);
    const flat = Math.cos(a.pitch);
    target.set(x + Math.sin(a.yaw) * flat, eye.y + Math.sin(a.pitch), z + Math.cos(a.yaw) * flat);
    camera.lookAt(target);
    // Keep turning while an arrow key is held, and draw once more after the view last turned,
    // so the name tags (placed in the same frame, perhaps before the camera moved) catch up.
    const turned = a.yaw !== drawn.current.yaw || a.pitch !== drawn.current.pitch;
    drawn.current = { yaw: a.yaw, pitch: a.pitch };
    if (k.size > 0 || turned) invalidate();
  });
  return null;
}

/** WASD pan speed, as a share of the camera's distance from its target per second. */
const PAN_SPEED = 0.9;
/**
 * The camera's near plane, as a share of its distance from the point it looks at, and never
 * nearer than NEAR_LEAST. A fixed near plane of 0.1 left the depth buffer too coarse far out:
 * layers of the gaming table a hundredth of a unit apart flickered through each other.
 */
const NEAR_SHARE = 0.02;
const NEAR_LEAST = 0.1;

/** Keeps the near plane in step with the zoom (close in eye view, where the camera stands among the figures). */
function DepthRange({ eye }: { eye: boolean }) {
  const controls = useThree((s) => s.controls) as unknown as { target: Vector3 } | null;
  useFrame(({ camera }) => {
    if (!(camera instanceof PerspectiveCamera)) return;
    const distance = !eye && controls ? camera.position.distanceTo(controls.target) : 0;
    const near = Math.max(NEAR_LEAST, distance * NEAR_SHARE);
    if (Math.abs(camera.near - near) <= near * 0.05) return;
    camera.near = near;
    camera.updateProjectionMatrix();
  });
  return null;
}

const PAN_KEYS: Record<string, [number, number]> = { w: [0, 1], s: [0, -1], a: [-1, 0], d: [1, 0] };

/** Pans the map camera with W, A, S and D, relative to where the camera faces. */
function KeyboardPan() {
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls) as unknown as { target: Vector3; update: () => void } | null;
  const invalidate = useThree((s) => s.invalidate);
  const wake = useWake();
  const held = useRef(new Set<string>());
  useEffect(() => {
    const typing = (e: KeyboardEvent) =>
      e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement;
    const down = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (!(k in PAN_KEYS) || typing(e) || e.ctrlKey || e.metaKey || e.altKey) return;
      held.current.add(k);
      wake();
    };
    const up = (e: KeyboardEvent) => held.current.delete(e.key.toLowerCase());
    const clear = () => held.current.clear();
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", clear);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", clear);
    };
  }, [wake]);
  const forward = useMemo(() => new Vector3(), []);
  const right = useMemo(() => new Vector3(), []);
  const move = useMemo(() => new Vector3(), []);
  useFrame((_, delta) => {
    if (!controls || held.current.size === 0) return;
    let ahead = 0;
    let side = 0;
    for (const k of held.current) {
      ahead += PAN_KEYS[k]![1];
      side += PAN_KEYS[k]![0];
    }
    if (ahead === 0 && side === 0) return;
    camera.getWorldDirection(forward);
    forward.y = 0;
    if (forward.lengthSq() < 1e-6) return;
    forward.normalize();
    right.set(-forward.z, 0, forward.x);
    const speed = camera.position.distanceTo(controls.target) * PAN_SPEED * Math.min(delta, 0.1);
    move.copy(forward).multiplyScalar(ahead).addScaledVector(right, side).normalize().multiplyScalar(speed);
    camera.position.add(move);
    controls.target.add(move);
    controls.update();
    // Keep panning while a key is held.
    invalidate();
  });
  return null;
}

/** How close the camera comes when it jumps to a point. */
const FOCUS_DISTANCE = 16;
/**
 * How fast it gets there: the share of the remaining way covered each second is
 * 1 - e^-FOCUS_RATE, so most of a glide takes about 0.3 seconds at any frame rate.
 * After FOCUS_MAX_SECONDS it snaps the last bit.
 */
const FOCUS_RATE = 10;
const FOCUS_MAX_SECONDS = 0.8;
/** The longest the camera waits for hops to land (a long hop takes 2.4 seconds), in case one is never reported. */
const FOCUS_WAIT_SECONDS = 3;

/** A request to move the camera; a new `key` starts a move. */
export interface CameraFocusRequest {
  readonly point: Vec3;
  readonly key: number;
  /**
   * Also set the view: look from this direction (it need not be unit length) at this distance.
   * With `either`, look from this side or the opposite one, whichever is nearer the current view.
   */
  readonly frame?: { readonly from: Vec3; readonly distance: number; readonly either?: boolean };
  /**
   * Which parts of a framed move to make (all by default): move to the point,
   * turn to the frame's direction, and come to the frame's distance. What is
   * left out stays as the player set it.
   */
  readonly parts?: { readonly pan: boolean; readonly rotate: boolean; readonly zoom: boolean };
}

const ALL_PARTS = { pan: true, rotate: true, zoom: true } as const;

/**
 * Glides the map camera to look at a point. Without a frame it keeps its angle
 * and comes no further away than FOCUS_DISTANCE; with one it ends at the
 * frame's distance and direction, or makes only the parts asked for. It waits
 * while any figure is still hopping along a move, so the camera never leaves a
 * figure mid-move. Turning or zooming the camera by hand stops it, and none starts while the
 * player holds the camera.
 */
function CameraFocus({ focus, center }: { focus: CameraFocusRequest; center: { x: number; z: number } }) {
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls) as unknown as {
    target: Vector3;
    update: () => void;
    addEventListener?: (type: string, fn: () => void) => void;
    removeEventListener?: (type: string, fn: () => void) => void;
  } | null;
  const invalidate = useThree((s) => s.invalidate);
  const wake = useWake();
  const activity = useBoardActivity();
  const goal = useRef<{
    target: Vector3;
    view: { direction: Vector3; distance: number; parts: NonNullable<CameraFocusRequest["parts"]> } | null;
    age: number;
    waited: number;
  } | null>(null);
  const { point, key, frame, parts } = focus;
  /** The player is dragging the camera. */
  const held = useRef(false);
  const setGoal = (g: typeof goal.current) => {
    goal.current = g;
    activity.gliding = g !== null;
  };
  useEffect(() => {
    if (held.current) return;
    const target = new Vector3(point.x - center.x, point.y, point.z - center.z);
    const view = frame
      ? { direction: new Vector3(frame.from.x, frame.from.y, frame.from.z).normalize(), distance: frame.distance, parts: parts ?? ALL_PARTS }
      : null;
    if (view && frame?.either && controls) {
      const now = camera.position.clone().sub(controls.target);
      if (now.x * view.direction.x + now.z * view.direction.z < 0) view.direction.set(-view.direction.x, view.direction.y, -view.direction.z);
    }
    setGoal({ target, view, age: 0, waited: 0 });
    wake();
    // Only a new key starts a move; the point is read when it does.
  }, [key]);
  useEffect(() => {
    if (!controls?.addEventListener) return;
    const stop = () => {
      held.current = true;
      setGoal(null);
    };
    const letGo = () => void (held.current = false);
    controls.addEventListener("start", stop);
    controls.addEventListener("end", letGo);
    return () => {
      controls.removeEventListener?.("start", stop);
      controls.removeEventListener?.("end", letGo);
      held.current = false;
    };
  }, [controls]);
  useEffect(() => () => void (activity.gliding = false), [activity]);
  const offset = useMemo(() => new Vector3(), []);
  useFrame((_, delta) => {
    const g = goal.current;
    if (!g || !controls) return;
    // Wait for every hop to land; the hopping figures draw those frames anyway.
    if (activity.hopping.size > 0 && g.waited < FOCUS_WAIT_SECONDS) {
      g.waited += delta;
      invalidate();
      return;
    }
    g.age += delta;
    const last = g.age >= FOCUS_MAX_SECONDS;
    const ease = last ? 1 : 1 - Math.exp(-FOCUS_RATE * Math.min(delta, 0.25));
    if (g.view) {
      const { direction, distance: wantedDistance, parts: p } = g.view;
      offset.copy(camera.position).sub(controls.target);
      let distance = offset.length();
      offset.normalize();
      if (p.pan) controls.target.lerp(g.target, ease);
      if (p.rotate) offset.lerp(direction, ease).normalize();
      if (p.zoom) distance += (wantedDistance - distance) * ease;
      camera.position.copy(controls.target).addScaledVector(offset, distance);
      controls.update();
      const there =
        (!p.pan || controls.target.distanceTo(g.target) < 0.02) &&
        (!p.rotate || offset.distanceTo(direction) < 0.002) &&
        (!p.zoom || Math.abs(distance - wantedDistance) < 0.02);
      if (last || there) setGoal(null);
      else invalidate();
      return;
    }
    offset.copy(camera.position).sub(controls.target);
    const distance = offset.length();
    const wanted = Math.min(distance, FOCUS_DISTANCE);
    controls.target.lerp(g.target, ease);
    offset.setLength(distance + (wanted - distance) * ease);
    camera.position.copy(controls.target).add(offset);
    controls.update();
    if (last || (controls.target.distanceTo(g.target) < 0.02 && Math.abs(distance - wanted) < 0.02)) setGoal(null);
    else invalidate();
  });
  return null;
}

/** The open space between the side panels keeps at least this share of the canvas's width; wider panels shift the picture less. */
const INSET_LEAST_GAP = 0.4;
/** How quickly the picture slides when a panel opens or folds (the share of the way per second, as with the camera's glides). */
const INSET_RATE = 10;

/**
 * Centres the picture in the open space between the side panels rather than in the whole canvas:
 * the camera's projection is shifted sideways (`setViewOffset`), so what it looks at sits in the
 * middle of that space; and up, while an attack's dice cover the bottom of the screen. Clicks, labels and `project` all go through the same projection. When a
 * panel opens or folds the picture slides across. On the first view it also pulls the camera back,
 * if needed and within the zoom limit, so the whole board fits across the open space.
 */
function ViewInset({ inset, span }: { inset: ViewInsets; span: number }) {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const controls = useThree((s) => s.controls) as unknown as { target: Vector3; update: () => void } | null;
  const invalidate = useThree((s) => s.invalidate);
  const reduced = useReducedMotion();
  const shift = useRef<{ x: number; y: number } | null>(null);
  const fitted = useRef(false);
  // A change of panels (or of the window) draws a frame, which starts the slide.
  useEffect(() => invalidate(), [inset.left, inset.right, inset.top, inset.bottom, invalidate]);
  useEffect(
    () => () => {
      camera.clearViewOffset();
      camera.updateProjectionMatrix();
    },
    [camera],
  );
  useFrame(({ size }, delta) => {
    const width = size.width;
    if (width <= 0 || size.height <= 0) return;
    let left = Math.max(0, inset.left);
    let right = Math.max(0, inset.right);
    const covered = left + right;
    const most = width * (1 - INSET_LEAST_GAP);
    if (covered > most) {
      left *= most / covered;
      right *= most / covered;
    }
    // How far the gap's middle lies right of the canvas's middle.
    const wanted = { x: (left - right) / 2, y: ((inset.top ?? 0) - (inset.bottom ?? 0)) / 2 };
    if (!fitted.current && controls) {
      fitted.current = true;
      const gap = width - left - right;
      const halfAcross = Math.tan(((camera.fov ?? 45) * Math.PI) / 360) * (gap / size.height);
      const offset = camera.position.clone().sub(controls.target);
      const fit = Math.min((span * 0.55) / halfAcross, furthestCamera(span));
      if (fit > offset.length()) {
        camera.position.copy(controls.target).addScaledVector(offset.normalize(), fit);
        controls.update();
      }
    }
    const now = shift.current;
    const slide = (from: number | undefined, to: number) =>
      from === undefined || reduced || Math.abs(to - from) < 0.5 ? to : from + (to - from) * (1 - Math.exp(-INSET_RATE * Math.min(delta, 0.1)));
    const next = { x: slide(now?.x, wanted.x), y: slide(now?.y, wanted.y) };
    shift.current = next;
    const view = camera.view;
    const centred = Math.abs(next.x) < 0.01 && Math.abs(next.y) < 0.01;
    const same = centred
      ? !view?.enabled
      : !!view?.enabled &&
        view.fullWidth === width &&
        view.fullHeight === size.height &&
        Math.abs(view.offsetX + next.x) < 0.01 &&
        Math.abs(view.offsetY + next.y) < 0.01;
    if (!same) {
      if (centred) camera.clearViewOffset();
      else camera.setViewOffset(width, size.height, -next.x, -next.y, width, size.height);
      camera.updateProjectionMatrix();
    }
    if (next.x !== wanted.x || next.y !== wanted.y) invalidate();
  });
  return null;
}

/** Camera smoothing: the share of the remaining movement applied each frame (1 means none). */
const CAMERA_DAMPING = 0.25;
const CAMERA_ZOOM_SPEED = 1.4;
/**
 * How near the camera may come to the point it looks at, and how far it may pull back: so many
 * board widths, or this far on a small board. Players can come close enough to look a figure in
 * the face and pull back far enough to see the whole table in its room. Browser tests (TEST_MODE)
 * keep the older, narrower limits.
 */
const CAMERA_NEAREST = TEST_MODE ? 6 : 2.5;
const CAMERA_FURTHEST_SPANS = TEST_MODE ? 2 : 4;
const CAMERA_FURTHEST_LEAST = TEST_MODE ? 60 : 140;

/** Pointer travel (pixels) beyond which a click is treated as a camera drag. */
const DRAG_PIXELS = 5;

/**
 * Middle click: finds the terrain under the pointer by casting a ray through
 * everything else (figures, markers, the table), so the hex under a figure can
 * be read too. A middle drag still zooms the camera; only a click inspects.
 */
function MiddleClickInspect({ board, onInspect }: { board: Board; onInspect: (hit: HexInspect) => void }) {
  const gl = useThree((s) => s.gl);
  const camera = useThree((s) => s.camera);
  const scene = useThree((s) => s.scene);
  const report = useRef(onInspect);
  report.current = onInspect;
  useEffect(() => {
    const el = gl.domElement;
    const ray = new Raycaster();
    const ndc = new Vector2();
    let down: { x: number; y: number } | null = null;
    const onDown = (e: PointerEvent) => {
      if (e.button !== 1) return;
      down = { x: e.clientX, y: e.clientY };
      // No autoscroll cursor.
      e.preventDefault();
    };
    const onUp = (e: PointerEvent) => {
      if (e.button !== 1 || !down) return;
      const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
      down = null;
      if (moved > DRAG_PIXELS) return;
      const rect = el.getBoundingClientRect();
      ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      for (const hit of ray.intersectObjects(scene.children, true)) {
        const cells = hit.object.userData.aohCells as readonly Cell[] | undefined;
        const cell = cells && hit.instanceId !== undefined ? cells[hit.instanceId] : undefined;
        if (!cell) continue;
        const step = surfaceForCell(board, cell);
        if (step) report.current({ step, cell, x: e.clientX, y: e.clientY });
        return;
      }
    };
    const noAutoscroll = (e: MouseEvent) => {
      if (e.button === 1) e.preventDefault();
    };
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("mousedown", noAutoscroll);
    return () => {
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("mousedown", noAutoscroll);
    };
  }, [gl, camera, scene, board]);
  return null;
}

/** The standing surface a click on a cell refers to: the top of the solid stack containing it. */
function surfaceForCell(board: Board, cell: Cell): Step | null {
  const s = board.surfaces(cell.hex).find((x) => x.elevation > cell.layer);
  return s ? { hex: cell.hex, elevation: s.elevation } : null;
}

/** How far the camera may pull back from a board of this span (the tavern's room is built round it). */
export function furthestCamera(span: number): number {
  return Math.max(span * CAMERA_FURTHEST_SPANS, CAMERA_FURTHEST_LEAST);
}

export function boardCenter(board: Board): { x: number; z: number; span: number } {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const h of board.hexes()) {
    const { x, z } = hexToWorld(h, HEX_SIZE);
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minZ = Math.min(minZ, z);
    maxZ = Math.max(maxZ, z);
  }
  if (!Number.isFinite(minX)) return { x: 0, z: 0, span: 30 };
  return { x: (minX + maxX) / 2, z: (minZ + maxZ) / 2, span: Math.max(maxX - minX, maxZ - minZ, 12) };
}

/** A material for scenery; a ghost (the editor's preview) is see-through. */
function SceneryMaterial({ color, ghost }: { color: string; ghost?: boolean }) {
  return <meshStandardMaterial color={color} flatShading transparent={ghost} opacity={ghost ? 0.55 : 1} depthWrite={!ghost} />;
}

/** The grey stone base under the smaller walls. */
const STONE_BASE = "#83878c";

/** A number from 0 to 1 that stays the same for one piece of scenery, so a ruin keeps its shape. */
function steady(seed: string, i: number): number {
  let h = 2166136261 ^ i;
  for (let k = 0; k < seed.length; k++) h = Math.imul(h ^ seed.charCodeAt(k), 16777619);
  return ((h >>> 0) % 1000) / 1000;
}

const lighter = (hex: string, by: number) => {
  const c = new Color(hex);
  c.offsetHSL(0, 0, by);
  return `#${c.getHexString()}`;
};

type SceneryProps = {
  spot: ScenerySpot;
  onClick?: (spot: ScenerySpot) => void;
  ghost?: boolean;
  /** Castle pieces: how each castle hex looks (`castleLayout`), whether a gate is broken, and how high a ladder reaches. */
  castle?: { looks?: ReadonlyMap<string, CastleCellLook>; open?: boolean; ladderTop?: number };
};

/**
 * One piece of scenery. One-hex pieces stand on their hex; bigger ones (a large tree, the walls)
 * on all their hexes, each on a base. It follows the board's look: textured in the detailed look
 * (`sceneryArt.ts`), flat colours in the classic one and in the editor's see-through preview.
 */
export function SceneryMesh(props: SceneryProps) {
  const detailed = useDisplay().tiles === "detailed" && !props.ghost;
  // A new look builds the piece again, so its texture coordinates are set from the start.
  return <SceneryModel key={detailed ? "detailed" : "classic"} {...props} detailed={detailed} />;
}

function SceneryModel({ spot, onClick, ghost, detailed, castle }: SceneryProps & { detailed: boolean }) {
  const { placement, rules } = spot;
  const base = placement.elevation * LEVEL_HEIGHT;
  const h = rules.height * LEVEL_HEIGHT;
  const handlers = onClick
    ? {
        onClick: (e: ThreeEvent<MouseEvent>) => {
          if (e.delta > DRAG_PIXELS) return;
          e.stopPropagation();
          onClick(spot);
        },
      }
    : { raycast: () => null };
  // The flat colour, or in the detailed look the textured finish.
  const m = (color: string, finish: SceneryFinish) =>
    detailed ? <primitive object={sceneryMaterial(finish)} attach="material" /> : <SceneryMaterial color={color} ghost={ghost} />;
  // Detailed stone keeps one size whatever the face's size: its texture coordinates come from position.
  const uv = (scale: number) => (detailed ? { onUpdate: (g: BufferGeometry) => worldUV(g, scale) } : {});

  if (rules.castle || rules.ladder) {
    return (
      <CastleMesh
        spot={spot}
        looks={castle?.looks}
        open={castle?.open}
        ladderTop={castle?.ladderTop}
        detailed={detailed}
        stone={(color) => m(color, "greystone")}
        flat={(color) => <SceneryMaterial color={color} ghost={ghost} />}
        handlers={handlers}
      />
    );
  }

  // Bigger pieces stand centred on their hexes, turned along them, on a base for each hex.
  const cells = spot.cells.length > 0 ? spot.cells : [placement.hex];
  const points = cells.map((c) => hexToWorld(c, HEX_SIZE));
  const cx = points.reduce((t, p) => t + p.x, 0) / points.length;
  const cz = points.reduce((t, p) => t + p.z, 0) / points.length;
  const first = points[0]!;
  const last = points[points.length - 1]!;
  const yaw = -Math.atan2(last.z - first.z, last.x - first.x);
  // Trees and bigger pieces stand on a base filling each of their hexes.
  const plates = (cells.length > 1 || rules.id === "tree") && (
    <>
      {points.map((p, i) => (
        <mesh key={`b${i}`} position={[p.x - cx, 0.04, p.z - cz]} {...handlers}>
          <cylinderGeometry args={[HEX_SIZE * 0.9, HEX_SIZE * 0.9, 0.08, 6]} {...uv(0.9)} />
          {rules.id === "large-tree" || rules.id === "tree"
            ? m("#7a5a36", "soil")
            : rules.id === "large-wall"
              ? m(lighter(rules.color, -0.12), "sandstone")
              : m(STONE_BASE, "capstone")}
        </mesh>
      ))}
    </>
  );

  if (rules.id === "large-tree") {
    // A tall conifer of stacked tiers, widest at the bottom, where its leaves (`canopy`) fill the
    // block across its narrow width. Its trunk widens with it.
    const tiers = 6;
    const width = (rules.canopy?.leavesRadius ?? 1.45) * HEX_SIZE;
    const trunk = (rules.canopy?.trunkRadius ?? 0.3) * HEX_SIZE;
    return (
      <group position={[cx, base, cz]}>
        {plates}
        <mesh position={[0, h * 0.06, 0]} {...handlers}>
          <cylinderGeometry args={[trunk * 0.73, trunk, h * 0.12, detailed ? 10 : 8]} />
          {m("#6d4c2f", "bark")}
        </mesh>
        {Array.from({ length: tiers }, (_, i) => {
          const f = i / tiers;
          const tall = (h * 0.95) / tiers + h * 0.08;
          return (
            <mesh key={i} position={[0, h * 0.06 + f * h * 0.82 + tall / 2, 0]} {...handlers}>
              <coneGeometry args={[width * (1 - f * 0.78), tall, detailed ? 14 : 9]} />
              {m(lighter(rules.color, (i % 2 ? 0.03 : -0.02) + f * 0.05), i % 2 ? "needlesLight" : "needles")}
            </mesh>
          );
        })}
      </group>
    );
  }

  // The length of a line of hexes, end to end, for walls drawn along it.
  const span = Math.hypot(last.x - first.x, last.z - first.z) + Math.sqrt(3) * HEX_SIZE * 0.9;

  if (rules.id === "low-wall") {
    // A low stone wall with a row of capstones along its top.
    const body = h * 0.82;
    const stones = Math.round(span / 0.5);
    const w = (span * 0.94) / stones;
    return (
      <group position={[cx, base, cz]}>
        {plates}
        <group rotation={[0, yaw, 0]}>
          <mesh position={[0, body / 2, 0]} {...handlers}>
            <boxGeometry args={[span * 0.94, body, 0.34 * HEX_SIZE]} {...uv(1.2)} />
            {m(rules.color, "fieldstone")}
          </mesh>
          {Array.from({ length: stones }, (_, i) => (
            <mesh key={i} position={[-span * 0.47 + w * (i + 0.5), body + h * 0.08, 0]} {...handlers}>
              <boxGeometry args={[w * 0.92, h * 0.16, 0.44 * HEX_SIZE]} {...uv(0.6 + i * 0.07)} />
              {m(lighter(rules.color, i % 2 ? 0.06 : 0.1), "capstone")}
            </mesh>
          ))}
        </group>
      </group>
    );
  }

  if (rules.id === "small-ruin") {
    // A broken wall: stretches of uneven height between thicker pillars, never far below its Height.
    const parts = 5;
    const w = (span * 0.92) / parts;
    return (
      <group position={[cx, base, cz]}>
        {plates}
        <group rotation={[0, yaw, 0]}>
          {Array.from({ length: parts }, (_, i) => {
            const tall = h * (0.74 + 0.2 * steady(placement.id, i));
            return (
              <mesh key={i} position={[-span * 0.46 + w * (i + 0.5), tall / 2, 0]} {...handlers}>
                <boxGeometry args={[w * 1.01, tall, 0.36 * HEX_SIZE]} {...uv(1.1)} />
                {m(i % 2 ? rules.color : lighter(rules.color, -0.04), "greystone")}
              </mesh>
            );
          })}
          {[-0.46, 0, 0.46].map((at, i) => {
            const tall = h * (0.94 + 0.06 * steady(placement.id, 10 + i));
            return (
              <mesh key={`p${i}`} position={[at * span, tall / 2, 0]} rotation={[0, 0, (steady(placement.id, 20 + i) - 0.5) * 0.08]} {...handlers}>
                <boxGeometry args={[0.28 * HEX_SIZE, tall, 0.44 * HEX_SIZE]} {...uv(0.9)} />
                {m(lighter(rules.color, 0.05), "greystone")}
              </mesh>
            );
          })}
        </group>
      </group>
    );
  }

  if (rules.id === "large-wall") {
    // A ruined castle wall: a battlemented wall braced by tall broken pillars.
    const length = span;
    const body = h * 0.66;
    const thick = 0.5 * HEX_SIZE;
    return (
      <group position={[cx, base, cz]}>
        {plates}
        <group rotation={[0, yaw, 0]}>
          <mesh position={[0, body / 2, 0]} {...handlers}>
            <boxGeometry args={[length * 0.94, body, thick]} {...uv(1.4)} />
            {m(rules.color, "sandstone")}
          </mesh>
          {Array.from({ length: 9 }, (_, i) => (
            <mesh key={`c${i}`} position={[-length * 0.42 + (length * 0.84 * i) / 8, body + h * 0.05, 0]} {...handlers}>
              <boxGeometry args={[length * 0.05, h * 0.1, thick]} {...uv(1.4)} />
              {m(lighter(rules.color, -0.03), "sandstone")}
            </mesh>
          ))}
          {[-0.47, -0.16, 0.16, 0.47].map((at, i) => {
            const tall = h * (0.82 + 0.18 * steady(placement.id, i));
            return (
              <group key={`p${i}`} position={[at * length, 0, 0]}>
                <mesh position={[0, tall / 2, 0]} {...handlers}>
                  <boxGeometry args={[0.36 * HEX_SIZE, tall, thick * 1.5]} {...uv(1.3)} />
                  {m(lighter(rules.color, 0.04), "sandstone")}
                </mesh>
                <mesh position={[0, tall, 0]} rotation={[0.5 * (steady(placement.id, 5 + i) - 0.5), 0.6, 0.4]} {...handlers}>
                  <boxGeometry args={[0.32 * HEX_SIZE, 0.32 * HEX_SIZE, 0.32 * HEX_SIZE]} {...uv(1.3)} />
                  {m(lighter(rules.color, 0.02), "sandstone")}
                </mesh>
              </group>
            );
          })}
        </group>
      </group>
    );
  }

  // A tree's leaves are as wide as its `canopy` says (reaching over its neighbours' hexes), its
  // trunk too; line of sight sees the same trunk and cone (games with `treeShapes`).
  const r = (rules.canopy?.leavesRadius ?? rules.radius ?? 0.6) * HEX_SIZE;
  const trunk = (rules.canopy?.trunkRadius ?? 0.16) * HEX_SIZE;
  return (
    <group position={[cx, base, cz]}>
      {plates}
      {rules.id === "tree" ? (
        <>
          <mesh position={[0, h * 0.15, 0]} {...handlers}>
            <cylinderGeometry args={[trunk * 0.75, trunk, h * 0.3, detailed ? 10 : 8]} />
            {m("#6d4c2f", "bark")}
          </mesh>
          {detailed ? (
            // Three needled tiers, inside the plain cone's outline.
            [0, 1, 2].map((i) => (
              <mesh key={i} position={[0, h * 0.24 + (i / 3) * h * 0.42 + h * 0.17, 0]} {...handlers}>
                <coneGeometry args={[r * (1 - (i / 3) * 0.55), h * 0.34, 12]} />
                {m(rules.color, i % 2 ? "needlesLight" : "needles")}
              </mesh>
            ))
          ) : (
            <mesh position={[0, h * 0.62, 0]} {...handlers}>
              <coneGeometry args={[r, h * 0.76, 8]} />
              {m(rules.color, "needles")}
            </mesh>
          )}
        </>
      ) : rules.shape === "prism" ? (
        points.map((p, i) => (
          <mesh key={i} position={[p.x - cx, h / 2, p.z - cz]} {...handlers}>
            <cylinderGeometry args={[HEX_SIZE * 0.86, HEX_SIZE * 0.86, h, 6]} {...uv(1.1)} />
            {m(rules.color, "greystone")}
          </mesh>
        ))
      ) : detailed ? (
        // A lumpy weathered rock.
        <mesh position={[0, h / 2, 0]} scale={[1, h / (2 * r), 1]} geometry={boulderGeometry(r)} {...handlers}>
          {m(rules.color, "rock")}
        </mesh>
      ) : (
        <mesh position={[0, h / 2, 0]} scale={[1, h / (2 * r), 1]} {...handlers}>
          <dodecahedronGeometry args={[r, 0]} />
          {m(rules.color, "rock")}
        </mesh>
      )}
    </group>
  );
}

interface CellHandlers {
  onSurfaceClick?: Props["onSurfaceClick"];
  onSurfaceAttack?: Props["onSurfaceAttack"];
  onSurfaceHover?: Props["onSurfaceHover"];
  onCellPointer?: Props["onCellPointer"];
  dragging?: boolean;
}

/** How often moving water and lava are drawn again, in milliseconds: about 30 times a second is smooth enough for slow ripples. */
const FLOW_FRAME_MS = 33;

/**
 * Winds on the clock that moves water and lava (`FLOW_TIME`) while the board shows either at
 * high quality. The board is drawn only when something changes, so this asks for a frame about
 * 30 times a second while it runs: the one effect that keeps a board drawing, which is why players
 * may switch it off (**Moving water and lava** under Display) and it stops under reduced motion.
 */
function FlowClock({ active }: { active: boolean }) {
  const invalidate = useThree((s) => s.invalidate);
  const activity = useBoardActivity();
  useEffect(() => {
    if (!active) return;
    activity.flowing = true;
    const timer = window.setInterval(() => invalidate(), FLOW_FRAME_MS);
    return () => {
      window.clearInterval(timer);
      activity.flowing = false;
    };
  }, [active, invalidate, activity]);
  useFrame(() => {
    if (active) FLOW_TIME.value = performance.now() / 1000;
  });
  return null;
}

/** Hexes of a bridge span are drawn full width, so the span reads as one piece; its outlines stay. */
const SPAN_SCALE = new Vector3(1 / HEX_GAP, 1, 1 / HEX_GAP);
const NO_SCALE = new Vector3(1, 1, 1);
const UP = new Vector3(0, 1, 0);
/** Each tile is turned by a whole number of sixths, so neighbouring tiles' pictures never line up. */
const TURNS = Array.from({ length: 6 }, (_, k) => new Quaternion().setFromAxisAngle(UP, (k * Math.PI) / 3));
function turnOf(cell: Cell): Quaternion {
  const h = Math.imul(cell.hex.q, 73856093) ^ Math.imul(cell.hex.r, 19349663) ^ Math.imul(cell.layer, 83492791);
  return TURNS[(h >>> 0) % 6]!;
}

/**
 * Every cell of one terrain as a single instanced mesh: one draw call instead of
 * one per hex, and one React element instead of hundreds to reconcile.
 */
function TerrainCells({
  board,
  cells,
  geometry,
  material,
  onSurfaceClick,
  onSurfaceAttack,
  onSurfaceHover,
  onCellPointer,
  dragging,
  center,
  shaded = false,
}: CellHandlers & {
  board: Board;
  cells: readonly Cell[];
  geometry: BufferGeometry;
  material: Material | Material[];
  center: { x: number; z: number };
  /** Each tile a little lighter or darker, warmer or cooler than the next (`tileShade`). */
  shaded?: boolean;
}) {
  const mesh = useRef<InstancedMesh>(null);
  const hovered = useRef<number | null>(null);
  useLayoutEffect(() => {
    const m = mesh.current;
    if (!m) return;
    const matrix = new Matrix4();
    const at = new Vector3();
    const shade = new Color();
    cells.forEach((cell, i) => {
      const { x, z } = hexToWorld(cell.hex, HEX_SIZE);
      at.set(x, cell.layer * LEVEL_HEIGHT + LEVEL_HEIGHT / 2, z);
      m.setMatrixAt(i, matrix.compose(at, turnOf(cell), board.isSpanPiece(cell.pieceId) ? SPAN_SCALE : NO_SCALE));
      if (shaded) m.setColorAt(i, shade.setRGB(...tileShade(cell)));
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
    m.computeBoundingBox();
  }, [cells, board, shaded]);
  const cellAt = (e: ThreeEvent<PointerEvent | MouseEvent>) => (e.instanceId === undefined ? undefined : cells[e.instanceId]);
  return (
    <instancedMesh
      ref={mesh}
      args={[geometry, material, cells.length]}
      // Read by the middle-click inspector.
      userData={{ aohCells: cells }}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        if (e.delta > DRAG_PIXELS) return;
        const cell = cellAt(e);
        if (!cell) return;
        e.stopPropagation();
        const s = surfaceForCell(board, cell);
        if (s) onSurfaceClick?.(s, cell);
      }}
      onContextMenu={(e: ThreeEvent<MouseEvent>) => {
        const cell = cellAt(e);
        if (!cell) return;
        e.stopPropagation();
        const s = surfaceForCell(board, cell);
        if (s) onSurfaceAttack?.(s);
      }}
      onPointerMove={(e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation();
        // While a button is held the camera is being dragged: skip hover work until it stops.
        if (e.buttons !== 0 && !dragging) return;
        if (onCellPointer) {
          const cell = cellAt(e);
          if (cell) onCellPointer(cell, { x: e.point.x + center.x, z: e.point.z + center.z });
        }
        if (e.instanceId === hovered.current) return;
        hovered.current = e.instanceId ?? null;
        const cell = cellAt(e);
        if (cell) onSurfaceHover?.(surfaceForCell(board, cell), cell);
      }}
      onPointerOut={() => {
        hovered.current = null;
        onSurfaceHover?.(null, null);
      }}
    />
  );
}

/** The detailed look's outlines: how wide, in world units (a hex is 2 across), and in what colour. */
const EDGE_STYLES = {
  bold: { width: 0.05, color: 0x0b0b0b, opacity: 1 },
  soft: { width: 0.032, color: 0x3b2a1a, opacity: 0.6 },
} as const;

/**
 * The outline of every cell, as one set of line segments. The detailed look draws them as wide
 * lines that scale with the board (`wide`): bold and black, so the levels of a stack are easy to
 * count, or soft and brown, the player's choice under Display.
 */
function CellEdges({ cells, geometry, wide: style }: { cells: readonly Cell[]; geometry: BufferGeometry; wide: TileOutlines | null }) {
  const lines = useMemo(() => {
    const edges = new EdgesGeometry(geometry, 20);
    const src = edges.getAttribute("position").array;
    const out = new Float32Array(src.length * cells.length);
    cells.forEach((cell, i) => {
      const { x, z } = hexToWorld(cell.hex, HEX_SIZE);
      const y = cell.layer * LEVEL_HEIGHT + LEVEL_HEIGHT / 2;
      const o = i * src.length;
      for (let k = 0; k < src.length; k += 3) {
        out[o + k] = src[k]! + x;
        out[o + k + 1] = src[k + 1]! + y;
        out[o + k + 2] = src[k + 2]! + z;
      }
    });
    edges.dispose();
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(out, 3));
    return g;
  }, [cells, geometry]);
  useEffect(() => () => lines.dispose(), [lines]);
  const wide = useMemo(() => {
    if (!style) return null;
    const look = EDGE_STYLES[style];
    const g = new LineSegmentsGeometry();
    g.setPositions(lines.getAttribute("position").array as Float32Array);
    const m = new LineMaterial({ color: look.color, linewidth: look.width, worldUnits: true, transparent: look.opacity < 1, opacity: look.opacity });
    const l = new LineSegments2(g, m);
    l.raycast = () => {};
    return l;
  }, [style, lines]);
  useEffect(
    () => () => {
      wide?.geometry.dispose();
      (wide?.material as LineMaterial | undefined)?.dispose();
    },
    [wide],
  );
  if (wide) return <primitive object={wide} />;
  return (
    <lineSegments geometry={lines} raycast={() => null}>
      <lineBasicMaterial color="#141414" />
    </lineSegments>
  );
}

/** Half the editor grid's size in hexes: about 200 x 200 world units, a square around the map. */
const GRID_COLUMNS = 57;
const GRID_ROWS = 66;

/** Hex outlines on the table around the map, so the editor shows where pieces can go. */
function HexGrid({ center }: { center: { x: number; z: number } }) {
  const geometry = useMemo(() => {
    const positions: number[] = [];
    const c = worldToHex(center.x, center.z, HEX_SIZE);
    const corners = Array.from({ length: 6 }, (_, k) => {
      const a = (Math.PI / 3) * k + Math.PI / 6;
      return [Math.cos(a) * HEX_SIZE * 0.98, Math.sin(a) * HEX_SIZE * 0.98] as const;
    });
    for (let dr = -GRID_ROWS; dr <= GRID_ROWS; dr++) {
      for (let dq = -GRID_COLUMNS - Math.ceil(dr / 2); dq <= GRID_COLUMNS - Math.floor(dr / 2); dq++) {
        const { x, z } = hexToWorld({ q: c.q + dq, r: c.r + dr }, HEX_SIZE);
        for (let k = 0; k < 6; k++) {
          const [ax, az] = corners[k]!;
          const [bx, bz] = corners[(k + 1) % 6]!;
          positions.push(x + ax, 0.002, z + az, x + bx, 0.002, z + bz);
        }
      }
    }
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(positions, 3));
    return g;
  }, [center.x, center.z]);
  return (
    <lineSegments geometry={geometry} raycast={() => null}>
      <lineBasicMaterial color="#3a4658" transparent opacity={0.6} />
    </lineSegments>
  );
}

export function BoardScene({
  board,
  terrain,
  origin,
  markers = [],
  onSurfaceClick,
  onSurfaceAttack,
  onSurfaceHover,
  onSceneryClick,
  onCellPointer,
  openGates,
  ground,
  leftButton = "camera",
  focus,
  eyeView,
  still = false,
  backdrop = "#18202c",
  dragging = false,
  onInspect,
  inset,
  children,
}: Props) {
  const cells = useMemo(() => board.cells(), [board]);
  const cellsByTerrain = useMemo(() => {
    const groups = new Map<string, Cell[]>();
    for (const cell of cells) {
      const list = groups.get(cell.terrain);
      if (list) list.push(cell);
      else groups.set(cell.terrain, [cell]);
    }
    return [...groups];
  }, [cells]);
  const scenery = useMemo(() => board.scenery(), [board]);
  const castleLooks = useMemo(() => castleLayout(board), [board]);
  const geometry = useMemo(() => tileGeometry(), []);
  // The detailed or the classic look of the tiles, as each player chooses under Display.
  const display = useDisplay();
  const detailed = display.tiles === "detailed";
  // At high quality the detailed tiles are sharper, their relief catches the light, and water and lava move.
  const high = useGraphics() === "high";
  const reduced = useReducedMotion();
  const flowing = high && detailed && display.flow && !reduced && cellsByTerrain.some(([id]) => FLOWING_TERRAIN.has(id));
  const post = usePostEffects();
  const anisotropy = useThree((s) => s.gl.capabilities.getMaxAnisotropy());
  const markerGeometry = useMemo(() => new CylinderGeometry(HEX_SIZE * 0.82, HEX_SIZE * 0.82, 0.03, 6), []);
  const materials = useMemo(() => {
    const m = new Map<string, MeshStandardMaterial>();
    for (const t of terrain.values()) {
      m.set(t.id, new MeshStandardMaterial({ color: t.color, flatShading: true, roughness: 0.9 }));
    }
    return m;
  }, [terrain]);
  const fallback = useMemo(() => new MeshStandardMaterial({ color: "#ff00ff" }), []);
  const fitted = useMemo(() => boardCenter(board), [board]);
  const center = origin ?? fitted;

  return (
    <>
      <color attach="background" args={[backdrop]} />
      <BoardLights span={fitted.span} />
      <FlowClock active={flowing} />
      <group position={[-center.x, 0, -center.z]}>
        {ground && (
          <>
            <HexGrid center={center} />
            <mesh
              rotation={[-Math.PI / 2, 0, 0]}
              position={[center.x, 0, center.z]}
              onPointerMove={(e: ThreeEvent<PointerEvent>) => {
                e.stopPropagation();
                ground.onHover(worldToHex(e.point.x + center.x, e.point.z + center.z, HEX_SIZE));
              }}
              onPointerOut={() => ground.onHover(null)}
              onClick={(e: ThreeEvent<MouseEvent>) => {
                if (e.delta > DRAG_PIXELS) return;
                e.stopPropagation();
                ground.onClick(worldToHex(e.point.x + center.x, e.point.z + center.z, HEX_SIZE));
              }}
            >
              <planeGeometry args={[600, 600]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
          </>
        )}
        {cellsByTerrain.map(([terrainId, list]) => (
          <TerrainCells
            // A new key when the count or the look changes: an instanced mesh cannot grow, and a
            // new material rebuilds it, so its tiles must be placed again.
            key={`${terrainId}:${list.length}:${detailed ? "detailed" : "classic"}:${high ? "high" : "low"}`}
            board={board}
            cells={list}
            geometry={geometry}
            material={(detailed && detailedMaterials(terrainId, Math.min(8, anisotropy), high)) || (materials.get(terrainId) ?? fallback)}
            onSurfaceClick={onSurfaceClick}
            onSurfaceAttack={onSurfaceAttack}
            onSurfaceHover={onSurfaceHover}
            onCellPointer={onCellPointer}
            dragging={dragging}
            center={center}
            shaded={high && detailed}
          />
        ))}
        {high && detailed && <TileDecals board={board} />}
        <CellEdges cells={cells} geometry={geometry} wide={detailed ? display.outlines : null} />
        {scenery.map((spot) => (
          <SceneryMesh
            key={spot.placement.id}
            spot={spot}
            onClick={onSceneryClick}
            castle={
              spot.rules.castle || spot.rules.ladder
                ? { looks: castleLooks, open: openGates?.has(spot.placement.id), ladderTop: board.ladderIn(spot.placement.hex)?.top }
                : undefined
            }
          />
        ))}
        {markers.map((m, i) => {
          const { x, z } = hexToWorld(m.step.hex, HEX_SIZE);
          if (m.onClick || m.onAttack) {
            const tall = (m.height ?? 1) * LEVEL_HEIGHT + 0.3;
            return (
              <mesh
                key={`${i}:${hexKey(m.step.hex)}@${m.step.elevation}`}
                geometry={markerGeometry}
                scale={[1.12, tall / 0.03, 1.12]}
                position={[x, m.step.elevation * LEVEL_HEIGHT + tall / 2, z]}
                // Each only where it is used, so the other click goes on to what is under the marker.
                {...(m.onClick && {
                  onClick: (e: ThreeEvent<MouseEvent>) => {
                    e.stopPropagation();
                    m.onClick!();
                  },
                })}
                {...(m.onAttack && {
                  onContextMenu: (e: ThreeEvent<MouseEvent>) => {
                    e.stopPropagation();
                    m.onAttack!();
                  },
                })}
              >
                <meshBasicMaterial color={m.color} transparent opacity={m.opacity ?? 0.35} depthWrite={false} />
              </mesh>
            );
          }
          return (
            <mesh
              key={`${i}:${hexKey(m.step.hex)}@${m.step.elevation}`}
              geometry={markerGeometry}
              position={[x, m.step.elevation * LEVEL_HEIGHT + 0.02, z]}
              raycast={() => null}
            >
              <meshBasicMaterial color={m.color} transparent opacity={m.opacity ?? 0.55} depthWrite={false} />
            </mesh>
          );
        })}
        {children}
      </group>
      {still ? null : eyeView ? <EyeCamera view={eyeView} center={center} /> : <KeyboardPan />}
      {!still && <DepthRange eye={!!eyeView} />}
      {focus && !eyeView && !still && <CameraFocus focus={focus} center={center} />}
      {inset && !still && <ViewInset inset={inset} span={fitted.span} />}
      {post && !still && <PostEffects />}
      {onInspect && !still && <MiddleClickInspect board={board} onInspect={onInspect} />}
      {!still && <OrbitControls
        makeDefault
        enabled={!eyeView}
        // The default damping (0.05) lets the camera trail the pointer and drift after release.
        dampingFactor={CAMERA_DAMPING}
        zoomSpeed={CAMERA_ZOOM_SPEED}
        target={origin ? [0, 0, 0] : [-fitted.span * 0.1, 0, 0]}
        maxPolarAngle={Math.PI / 2.15}
        minDistance={CAMERA_NEAREST}
        // The editor can pull back far enough to see its whole grid.
        maxDistance={ground ? 260 : furthestCamera(fitted.span)}
        mouseButtons={
          leftButton === "select"
            ? { LEFT: -1 as MOUSE, MIDDLE: MOUSE.DOLLY, RIGHT: MOUSE.ROTATE }
            : { LEFT: MOUSE.ROTATE, MIDDLE: MOUSE.DOLLY, RIGHT: MOUSE.PAN }
        }
      />}
    </>
  );
}

