import { useThree } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  OctahedronGeometry,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  Quaternion,
  SRGBColorSpace,
  Vector3,
} from "three";
import type { Board } from "@aoh/rules";
import { hexKey } from "@aoh/rules";
import { HEX_GAP } from "./scale";
import { tileDecals, type Decal } from "./tileDetail";

/** A tuft of grass: five thin blades leaning out from a point, a little over half a level tall. */
const TUFT_GEOMETRY = (() => {
  const positions: number[] = [];
  const normals: number[] = [];
  const blades = 5;
  for (let i = 0; i < blades; i++) {
    const a = (i / blades) * Math.PI * 2 + i * 0.7;
    const lean = 0.06 + (i % 2) * 0.035;
    const tall = 0.17 + (i % 3) * 0.04;
    const half = 0.022;
    const sx = Math.cos(a);
    const sz = Math.sin(a);
    // Across the blade, at right angles to its lean.
    const wx = -sz * half;
    const wz = sx * half;
    positions.push(-wx, 0, -wz, wx, 0, wz, sx * lean, tall, sz * lean);
    for (let k = 0; k < 3; k++) normals.push(sx * 0.4, 0.9, sz * 0.4);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(positions, 3));
  g.setAttribute("normal", new Float32BufferAttribute(normals, 3));
  return g;
})();

/** A pebble: a squashed, faceted stone (eight faces). */
const PEBBLE_GEOMETRY = (() => {
  const g = new OctahedronGeometry(0.045, 0);
  g.rotateY(Math.PI / 5);
  g.scale(1.2, 0.5, 0.9);
  g.translate(0, 0.008, 0);
  return g;
})();

/**
 * A worn band along one side of a tile's top: strongest at the edge and fading inward, with its
 * ends fading too, so it reads as a rubbed edge rather than a stripe. Side 0 runs from the corner
 * towards +z to the next corner clockwise; each decal turns it to its side.
 */
const WEAR_GEOMETRY = (() => {
  const rim = HEX_GAP;
  const radii = [0.82, 0.97].map((k) => k * rim);
  const alpha = [0, 0.6];
  const steps = 3;
  const positions: number[] = [];
  const colors: number[] = [];
  const normals: number[] = [];
  const corner = (i: number, r: number) => [Math.sin((i / 6) * Math.PI * 2) * r, Math.cos((i / 6) * Math.PI * 2) * r] as const;
  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    // Faded at both ends of the side.
    const ends = s === 0 || s === steps ? 0 : 1;
    radii.forEach((r, k) => {
      const [ax, az] = corner(0, r);
      const [bx, bz] = corner(1, r);
      positions.push(ax + (bx - ax) * t, 0.006, az + (bz - az) * t);
      colors.push(1, 1, 1, alpha[k]! * ends);
      normals.push(0, 1, 0);
    });
  }
  const index: number[] = [];
  for (let s = 0; s < steps; s++) {
    const a = s * 2;
    const b = (s + 1) * 2;
    index.push(a, a + 1, b, b, a + 1, b + 1);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(positions, 3));
  g.setAttribute("color", new Float32BufferAttribute(colors, 4));
  g.setAttribute("normal", new Float32BufferAttribute(normals, 3));
  g.setIndex(index);
  return g;
})();

const TUFT_MATERIAL = new MeshStandardMaterial({ roughness: 0.85, side: DoubleSide });
const PEBBLE_MATERIAL = new MeshStandardMaterial({ roughness: 0.75, flatShading: true });
const WEAR_MATERIAL = new MeshStandardMaterial({
  vertexColors: true,
  transparent: true,
  depthWrite: false,
  roughness: 0.9,
  polygonOffset: true,
  polygonOffsetFactor: -1,
  polygonOffsetUnits: -1,
});

const UP = new Vector3(0, 1, 0);

/** One kind of decoration as a single instanced mesh: one draw call for the whole board. */
function Instances({ decals, geometry, material }: { decals: readonly Decal[]; geometry: BufferGeometry; material: MeshStandardMaterial }) {
  const mesh = useRef<InstancedMesh>(null);
  const invalidate = useThree((s) => s.invalidate);
  useLayoutEffect(() => {
    const m = mesh.current;
    if (!m) return;
    const matrix = new Matrix4();
    const at = new Vector3();
    const turn = new Quaternion();
    const size = new Vector3();
    const color = new Color();
    decals.forEach((d, i) => {
      at.set(d.x, d.y, d.z);
      turn.setFromAxisAngle(UP, d.turn);
      size.set(d.scale, d.scale, d.scale);
      m.setMatrixAt(i, matrix.compose(at, turn, size));
      m.setColorAt(i, color.setRGB(d.color[0], d.color[1], d.color[2], SRGBColorSpace));
    });
    m.count = decals.length;
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
    invalidate();
  }, [decals, invalidate]);
  if (decals.length === 0) return null;
  return <instancedMesh ref={mesh} args={[geometry, material, decals.length]} raycast={() => null} />;
}

/**
 * The detailed look's decorations at High: grass tufts, pebbles and worn edges on the tiles'
 * tops (`tileDecals`), three draw calls and at most about 20,000 triangles in all. They take no clicks and cast no shadows.
 */
export function TileDecals({ board }: { board: Board }) {
  const decals = useMemo(() => {
    const blocked = new Set<string>();
    for (const spot of board.scenery()) for (const h of spot.cells) blocked.add(hexKey(h));
    return tileDecals(board.cells(), blocked);
  }, [board]);
  return (
    <>
      <Instances decals={decals.tufts} geometry={TUFT_GEOMETRY} material={TUFT_MATERIAL} />
      <Instances decals={decals.pebbles} geometry={PEBBLE_GEOMETRY} material={PEBBLE_MATERIAL} />
      <Instances decals={decals.wear} geometry={WEAR_GEOMETRY} material={WEAR_MATERIAL} />
    </>
  );
}
