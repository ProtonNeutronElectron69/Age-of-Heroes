import { HEX_SIZE } from "@aoh/rules";
import { useFrame, useThree } from "@react-three/fiber";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Raycaster, Vector2, Vector3 } from "three";
import { useReducedMotion } from "../motion";
import { onPing, sendPing } from "../online";
import { useGraphics } from "../settings";
import { playSound } from "../sfx";
import { PingPool } from "./pingDrawing";
import { PING_SECONDS, pingAt } from "./pingMotion";
import { useGlow } from "./PostEffects";
import { useWake } from "./wake";

/**
 * Pings (online games): a player presses P and a crystal in their colour drops
 * onto the spot under their pointer and sends ripples over the ground, on every
 * screen in the game. `pingMotion.ts` says how it moves and `pingDrawing.ts` draws
 * it. A ping is not part of the game: it is never saved or replayed.
 */

/** The fewest milliseconds between two of this player's pings (the server holds them to it too). */
export const PING_COOLDOWN_MS = 1000;

/**
 * A ping grows with the camera's distance (from SCALE_DISTANCE on, up to MAX_SCALE times), so it is
 * as easy to see zoomed out.
 */
const SCALE_DISTANCE = 14;
const MAX_SCALE = 6;
/** A ping is let go this long after it should be over, in seconds: a slow computer may start it late. */
const PING_SPARE_SECONDS = 1;

export interface PingView {
  readonly id: number;
  readonly color: string;
  /** Board coordinates. */
  readonly at: { readonly x: number; readonly y: number; readonly z: number };
}

/**
 * The P key: ping the spot under the pointer, at most once a second. The spot is
 * whatever the pointer is over on the board (terrain, a figure, the table); nothing
 * happens if the pointer is off the board or over a panel. Must sit inside the Canvas.
 */
export function PingInput({
  enabled,
  center,
  onPing,
}: {
  enabled: boolean;
  /** Where the board's centre sits in the scene: the scene is moved by minus this. */
  center: { x: number; z: number };
  onPing: (at: { x: number; y: number; z: number }) => void;
}) {
  const gl = useThree((s) => s.gl);
  const camera = useThree((s) => s.camera);
  const scene = useThree((s) => s.scene);
  const report = useRef(onPing);
  report.current = onPing;
  useEffect(() => {
    if (!enabled) return;
    const canvas = gl.domElement;
    const ray = new Raycaster();
    const ndc = new Vector2();
    let pointer: { x: number; y: number } | null = null;
    let last = -Infinity;
    const move = (e: PointerEvent) => (pointer = { x: e.clientX, y: e.clientY });
    const key = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "p" || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target;
      if (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement) return;
      // Only over the board itself, not a panel or a dialog in front of it.
      if (!pointer || document.elementFromPoint(pointer.x, pointer.y) !== canvas) return;
      const now = performance.now();
      if (now - last < PING_COOLDOWN_MS) return;
      const rect = canvas.getBoundingClientRect();
      ndc.set(((pointer.x - rect.left) / rect.width) * 2 - 1, -((pointer.y - rect.top) / rect.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      const hit = ray.intersectObjects(scene.children, true).find((h) => !h.object.userData.aohPing);
      if (!hit) return;
      last = now;
      report.current({ x: hit.point.x + center.x, y: hit.point.y, z: hit.point.z + center.z });
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("keydown", key);
    };
  }, [enabled, gl, camera, scene, center]);
  return null;
}

/** One ping, drawn by a `PingDrawing` borrowed from the pool while it lasts. */
function PingMarker({ ping, center, pool }: { ping: PingView; center: { x: number; z: number }; pool: PingPool }) {
  const camera = useThree((s) => s.camera);
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);
  const wake = useWake();
  const reduced = useReducedMotion();
  const glow = useGlow();
  const high = useGraphics() === "high";
  const drawing = useMemo(() => pool.take(), [pool]);
  const scale = useMemo(() => {
    // The board group is moved by minus the board's centre, so find the camera in board coordinates.
    const eye = camera.position.clone().add(new Vector3(center.x, 0, center.z));
    return Math.min(MAX_SCALE, Math.max(1, eye.distanceTo(new Vector3(ping.at.x, ping.at.y, ping.at.z)) / SCALE_DISTANCE));
    // Its size is fixed when the ping appears.
  }, []);
  useLayoutEffect(() => {
    pool.hold(drawing);
    drawing.group.position.set(ping.at.x, ping.at.y, ping.at.z);
    drawing.group.scale.setScalar(scale * HEX_SIZE);
    drawing.group.visible = false;
    return () => pool.giveBack(drawing);
  }, [drawing, pool, ping, scale]);
  useLayoutEffect(() => drawing.paint(ping.color, glow, high), [drawing, ping.color, glow, high]);
  useEffect(() => wake(), [wake]);
  /** When the ping's time starts: once its first frame is drawn, so setting up its first drawing skips none of it. */
  const born = useRef<number | null>(null);
  const drawn = useRef(false);
  useFrame(() => {
    const now = performance.now();
    if (!drawn.current) {
      drawn.current = true;
      drawing.group.visible = true;
      drawing.warm(gl.domElement.height);
      return invalidate();
    }
    born.current ??= now;
    const t = (now - born.current) / 1000;
    drawing.group.visible = t < PING_SECONDS;
    // Keep drawing until the ping is over; the frame that finds it over draws it hidden.
    if (!drawing.group.visible) return;
    drawing.show(pingAt(t, reduced), gl.domElement.height);
    invalidate();
  });
  return <primitive object={drawing.group} />;
}

/**
 * The pings on this screen: other players' as the server passes them on, and this
 * player's own at once, when `ping` sends it. Each one plays for PING_SECONDS.
 * Used by every online screen with a board (play and the draft map).
 */
export function useOnlinePings(me: string | null, colorOf: (player: string) => string) {
  const [pings, setPings] = useState<PingView[]>([]);
  const color = useRef(colorOf);
  color.current = colorOf;
  const mine = useRef(me);
  mine.current = me;
  const next = useRef(0);
  const timers = useRef(new Set<number>());
  const show = useCallback((player: string, at: PingView["at"]) => {
    const id = ++next.current;
    setPings((list) => [...list, { id, color: color.current(player), at }]);
    const timer = window.setTimeout(() => {
      timers.current.delete(timer);
      setPings((list) => list.filter((p) => p.id !== id));
    }, (PING_SECONDS + PING_SPARE_SECONDS) * 1000);
    timers.current.add(timer);
  }, []);
  useEffect(() => {
    const stop = onPing((p) => {
      show(p.player, p.at);
      // Another player's ping is heard, so it is not missed when it lands off screen.
      if (p.player !== mine.current) playSound("ping");
    });
    const pending = timers.current;
    return () => {
      stop();
      for (const t of pending) window.clearTimeout(t);
    };
  }, [show]);
  /** Send this player's ping, and show it here straight away. */
  const ping = useCallback(
    (at: PingView["at"]) => {
      if (me && sendPing(at)) show(me, at);
    },
    [me, show],
  );
  return { pings, ping };
}

/** Every ping on screen. Place inside `BoardScene`, whose group is already in board coordinates. */
export function Pings({ pings, center }: { pings: readonly PingView[]; center: { x: number; z: number } }) {
  const pool = useMemo(() => new PingPool(), []);
  useEffect(() => () => pool.dispose(), [pool]);
  return (
    <>
      {pings.map((p) => (
        <PingMarker key={p.id} ping={p} center={center} pool={pool} />
      ))}
    </>
  );
}
