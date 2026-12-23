import { useThree } from "@react-three/fiber";
import { useEffect } from "react";

/** How far the pointer may slip between press and release and still click; further moves the camera. */
const SLIP_PIXELS = 5;

/**
 * Makes a right click on the board the same everywhere: `onContextMenu` on anything in the scene runs
 * as the button is let go, and only if the pointer stayed put, since a right drag moves the camera.
 * Left to itself the browser sends it as the button goes down on a Mac or Linux and after it comes up
 * on Windows, and would open its own menu in eye view. A Mac's Control-click counts as a right click.
 */
export function RightClicks() {
  const canvas = useThree((s) => s.gl.domElement);
  useEffect(() => {
    let press: { x: number; y: number; right: boolean } | null = null;
    /** The click sent on from here, which the board is to see. */
    let sent: MouseEvent | null = null;
    const down = (e: PointerEvent) => {
      press = e.target === canvas ? { x: e.clientX, y: e.clientY, right: e.button === 2 } : null;
    };
    const menu = (e: MouseEvent) => {
      if (e === sent || e.target !== canvas) return;
      e.preventDefault();
      e.stopPropagation();
      if (press) press.right = true;
    };
    const up = (e: PointerEvent) => {
      const p = press;
      press = null;
      if (!p?.right || Math.hypot(e.clientX - p.x, e.clientY - p.y) > SLIP_PIXELS) return;
      sent = new MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2, clientX: e.clientX, clientY: e.clientY });
      canvas.dispatchEvent(sent);
      sent = null;
    };
    const cancel = () => {
      press = null;
    };
    // Seen first, before the board and the camera's controls.
    window.addEventListener("pointerdown", down, true);
    window.addEventListener("contextmenu", menu, true);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    return () => {
      window.removeEventListener("pointerdown", down, true);
      window.removeEventListener("contextmenu", menu, true);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
    };
  }, [canvas]);
  return null;
}
