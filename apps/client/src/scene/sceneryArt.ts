import {
  BufferGeometry,
  CanvasTexture,
  Color,
  IcosahedronGeometry,
  MeshPhysicalMaterial,
  RepeatWrapping,
  SRGBColorSpace,
  Vector3,
  type Material,
} from "three";
import { fbm, noise2 } from "./tileArt";
import { sceneryPaint, type SceneryFinish } from "./sceneryPaint";

/**
 * The detailed look of the scenery: stone blocks, fieldstones, bark, needles, weathered rock and
 * forest-floor soil, painted in code like the tiles (`tileArt.ts`) and finished as plastic.
 * Each texture is painted the first time a detailed board needs it, and kept.
 */

/** Darkened a little, as the tiles are, for the board's brighter lights. */
const TINT = new Color(0.86, 0.86, 0.86);
const made = new Map<SceneryFinish, Material>();

/** The plastic material for one of the scenery's surfaces. Its textures repeat; see `worldUV`. */
export function sceneryMaterial(finish: SceneryFinish): Material {
  const done = made.get(finish);
  if (done) return done;
  const { surface: s, bump, roughness } = sceneryPaint(finish);
  const texture = (canvas: HTMLCanvasElement, color: boolean) => {
    const t = new CanvasTexture(canvas);
    if (color) t.colorSpace = SRGBColorSpace;
    t.wrapS = t.wrapT = RepeatWrapping;
    t.anisotropy = 8;
    return t;
  };
  const m = new MeshPhysicalMaterial({
    color: TINT,
    map: texture(s.color, true),
    bumpMap: texture(s.height, false),
    bumpScale: bump,
    roughness,
    metalness: 0,
    clearcoat: 0.3,
    clearcoatRoughness: 0.4,
  });
  made.set(finish, m);
  return m;
}

/**
 * Texture coordinates taken from each point's position (on the face's own plane), so stone and
 * bark keep one size on faces of any size. `scale` is how many world units one texture covers.
 */
export function worldUV(geometry: BufferGeometry, scale: number): void {
  const pos = geometry.getAttribute("position"), nor = geometry.getAttribute("normal"), uv = geometry.getAttribute("uv");
  if (!pos || !nor || !uv) return;
  for (let i = 0; i < pos.count; i++) {
    const ax = Math.abs(nor.getX(i)), ay = Math.abs(nor.getY(i)), az = Math.abs(nor.getZ(i));
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    if (ax >= ay && ax >= az) uv.setXY(i, z / scale, y / scale);
    else if (ay >= az) uv.setXY(i, x / scale, z / scale);
    else uv.setXY(i, x / scale, y / scale);
  }
  uv.needsUpdate = true;
}

const lumps = new Map<number, BufferGeometry>();

/** A lumpy rock of about this radius: a round shape pushed in and out by noise, the same each time. */
export function boulderGeometry(radius: number): BufferGeometry {
  const done = lumps.get(radius);
  if (done) return done;
  const geo = new IcosahedronGeometry(radius, 2);
  const pos = geo.getAttribute("position");
  const n = noise2(391);
  const v = new Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    v.multiplyScalar(0.82 + fbm(n, v.x * 2.2 + 9, v.z * 2.2 + v.y * 1.7 + 9) * 0.38);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  lumps.set(radius, geo);
  return geo;
}
