import { HEX_SIZE, LEVEL_HEIGHT, hexToWorld, type Step } from "@aoh/rules";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, type RefObject } from "react";
import { Vector3 } from "three";

/** Room between a hex and its tag, and between the tag and the window's edges, in pixels. */
const GAP = 14;
const EDGE = 8;

/**
 * Keeps a tag (plain DOM over the canvas) just below a hex as the camera moves. Render it inside the
 * <Canvas> with the ref of the tag's element. It moves the tag only on drawn frames, and asks for one
 * when the hex or the words change.
 */
export function SpotTag({ at, tag, center, words }: { at: Step; tag: RefObject<HTMLElement | null>; center: { readonly x: number; readonly z: number }; words: string }) {
  const { camera, gl, invalidate } = useThree();
  useEffect(() => invalidate(), [at, words, invalidate]);
  useFrame(() => {
    const el = tag.current;
    if (!el) return;
    const { x, z } = hexToWorld(at.hex, HEX_SIZE);
    const rect = gl.domElement.getBoundingClientRect();
    const middle = new Vector3(x - center.x, at.elevation * LEVEL_HEIGHT, z - center.z);
    // How far down the page the near edge of the hex lies from its middle.
    const side = new Vector3().setFromMatrixColumn(camera.matrixWorld, 0).multiplyScalar(HEX_SIZE).add(middle).project(camera);
    middle.project(camera);
    if (middle.z > 1) {
      el.style.visibility = "hidden";
      return;
    }
    const left = rect.left + ((middle.x + 1) / 2) * rect.width;
    const top = rect.top + ((1 - middle.y) / 2) * rect.height + (Math.abs(side.x - middle.x) / 2) * rect.width + GAP;
    const clamp = (v: number, size: number, room: number) => Math.max(EDGE, Math.min(v, room - size - EDGE));
    el.style.transform = `translate(${Math.round(clamp(left - el.offsetWidth / 2, el.offsetWidth, window.innerWidth))}px, ${Math.round(clamp(top, el.offsetHeight, window.innerHeight))}px)`;
    el.style.visibility = "visible";
  });
  return null;
}
