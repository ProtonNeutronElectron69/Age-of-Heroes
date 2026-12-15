import { BoxGeometry, BufferGeometry, CanvasTexture, Color, Euler, Float32BufferAttribute, LatheGeometry, Matrix4, Quaternion, RepeatWrapping, SRGBColorSpace, Vector2, Vector3 } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * What the rooms round the gaming table share (the tavern, `Tavern.tsx`, and the game room,
 * `FeltRoom.tsx`): textures painted in code, parts merged into one mesh for each material, and the
 * pictures their decorations share (a die's faces, the rulebook's cover, the score pad, a soft glow).
 */

/** How far the floor is below the table top (as `TABLE_HEIGHT` in Table.tsx). */
export const FLOOR = -20;

export function noise(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function painted(size: number, paint: (g: CanvasRenderingContext2D, size: number) => void, wrap = true): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  paint(canvas.getContext("2d")!, size);
  const t = new CanvasTexture(canvas);
  t.colorSpace = SRGBColorSpace;
  if (wrap) t.wrapS = t.wrapT = RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

/** Boards running up the picture, with grain, seams, joints and the odd knot. */
export function boards(base: string, seam: string, count: number, grain: number, seed: number) {
  return (g: CanvasRenderingContext2D, s: number) => {
    const random = noise(seed);
    g.fillStyle = base;
    g.fillRect(0, 0, s, s);
    const w = s / count;
    for (let b = 0; b < count; b++) {
      g.fillStyle = `rgba(0,0,0,${random() * 0.12})`;
      g.fillRect(b * w, 0, w, s);
      for (let k = 0; k < 40; k++) {
        const x = b * w + random() * w;
        const phase = random() * 6;
        const f = 0.01 + random() * 0.02;
        g.strokeStyle = `rgba(30,15,5,${grain * random()})`;
        g.lineWidth = 0.6 + random() * 1.4;
        g.beginPath();
        for (let y = 0; y <= s; y += 8) g.lineTo(x + Math.sin(y * f + phase) * 3, y);
        g.stroke();
      }
      g.fillStyle = seam;
      g.fillRect(b * w, 0, 2, s);
      g.fillRect(b * w, random() * s, w, 1.5);
      if (random() < 0.6) {
        const x = b * w + w * (0.3 + random() * 0.4);
        const y = random() * s;
        const knot = g.createRadialGradient(x, y, 0, x, y, 9);
        knot.addColorStop(0, "rgba(40,20,5,.6)");
        knot.addColorStop(1, "rgba(40,20,5,0)");
        g.fillStyle = knot;
        g.beginPath();
        g.ellipse(x, y, 6, 12, 0, 0, Math.PI * 2);
        g.fill();
      }
    }
  };
}

/** The six faces of a die side by side, three across and two down, for one material. */
function diceFaces(g: CanvasRenderingContext2D, s: number): void {
  const pips: Record<number, [number, number][]> = {
    1: [[0.5, 0.5]],
    2: [[0.25, 0.25], [0.75, 0.75]],
    3: [[0.25, 0.25], [0.5, 0.5], [0.75, 0.75]],
    4: [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]],
    5: [[0.25, 0.25], [0.75, 0.25], [0.5, 0.5], [0.25, 0.75], [0.75, 0.75]],
    6: [[0.25, 0.25], [0.75, 0.25], [0.25, 0.5], [0.75, 0.5], [0.25, 0.75], [0.75, 0.75]],
  };
  const cell = s / 3;
  DIE_FACES.forEach((n, f) => {
    const x0 = (f % 3) * cell;
    const y0 = Math.floor(f / 3) * cell;
    g.fillStyle = "#f2ead7";
    g.fillRect(x0, y0, cell, cell);
    g.fillStyle = "#7a1d17";
    for (const [px, py] of pips[n]!) {
      g.beginPath();
      g.arc(x0 + px * cell, y0 + py * cell, cell * 0.09, 0, Math.PI * 2);
      g.fill();
    }
  });
}
/** The number on each face of a box, in three's face order (+x, -x, +y, -y, +z, -z): opposite faces add up to 7. */
const DIE_FACES = [1, 6, 2, 5, 3, 4] as const;

function cover(g: CanvasRenderingContext2D, s: number): void {
  g.fillStyle = "#3a1d12";
  g.fillRect(0, 0, s, s);
  g.strokeStyle = "#c99a4a";
  g.lineWidth = 6;
  g.strokeRect(14, 14, s - 28, s - 28);
  g.fillStyle = "#e8c77a";
  g.font = "700 30px Cinzel, Georgia, serif";
  g.textAlign = "center";
  g.fillText("AGE OF", s / 2, s / 2 - 8);
  g.fillText("HEROES", s / 2, s / 2 + 30);
  g.font = "16px Cinzel, Georgia, serif";
  g.fillText("Rules of Play", s / 2, s - 40);
}

function scorePad(g: CanvasRenderingContext2D, s: number): void {
  g.fillStyle = "#f4ecd8";
  g.fillRect(0, 0, s, s);
  g.strokeStyle = "rgba(60,90,140,.35)";
  for (let y = 30; y < s; y += 16) {
    g.beginPath();
    g.moveTo(10, y);
    g.lineTo(s - 10, y);
    g.stroke();
  }
  g.fillStyle = "#3a2c1c";
  g.font = "italic 18px Georgia, serif";
  g.fillText("Round 3", 20, 58);
  g.fillText("Red  43", 20, 90);
  g.fillText("Blue 28", 20, 122);
}

function glowArt(g: CanvasRenderingContext2D, s: number): void {
  const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  r.addColorStop(0, "rgba(255,190,110,.9)");
  r.addColorStop(1, "rgba(255,120,40,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, s, s);
}

/** The pictures the rooms' decorations share, painted once and kept. */
let shared: ReturnType<typeof paintShared> | null = null;
function paintShared() {
  return {
    dice: painted(384, diceFaces, false),
    cover: painted(256, cover, false),
    pad: painted(256, scorePad, false),
    glow: painted(128, glowArt, false),
  };
}
export const sharedArt = () => (shared ??= paintShared());

// ---- Building merged meshes ---------------------------------------------------------------

export const lathe = (profile: readonly (readonly [number, number])[], segments: number) => new LatheGeometry(profile.map(([r, y]) => new Vector2(r, y)), segments);

/** Scale a geometry's texture coordinates, so a shared texture repeats at the same size on every part. */
export function repeatUv(g: BufferGeometry, u: number, v: number): BufferGeometry {
  const uv = g.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * u, uv.getY(i) * v);
  return g;
}

/** Parts collected by material, then merged: one mesh (one draw call) for each material. */
export class Parts {
  private readonly byKey = new Map<string, BufferGeometry[]>();
  add(key: string, g: BufferGeometry, at: readonly [number, number, number], turn: readonly [number, number, number] = [0, 0, 0], scale: readonly [number, number, number] = [1, 1, 1]): void {
    const m = new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(...turn)), new Vector3(...scale));
    g.applyMatrix4(m);
    const list = this.byKey.get(key) ?? [];
    list.push(g);
    this.byKey.set(key, list);
  }
  merged(): Map<string, BufferGeometry> {
    const out = new Map<string, BufferGeometry>();
    for (const [key, list] of this.byKey) {
      out.set(key, mergeGeometries(list)!);
      for (const g of list) g.dispose();
    }
    return out;
  }
}

/** A box whose six faces show the six faces of a die from the `dice` picture. */
export function dieGeometry(size: number): BufferGeometry {
  const g = new BoxGeometry(size, size, size);
  const uv = g.getAttribute("uv");
  for (let face = 0; face < 6; face++) {
    const col = face % 3;
    const row = Math.floor(face / 3);
    for (let k = 0; k < 4; k++) {
      const i = face * 4 + k;
      uv.setXY(i, (col + uv.getX(i)) / 3, 1 - (row + 1 - uv.getY(i)) / 3);
    }
  }
  return g;
}

export function disposeAll(made: { geometries: Map<string, BufferGeometry>; materials: Record<string, { dispose(): void }> }): void {
  for (const g of made.geometries.values()) g.dispose();
  for (const m of Object.values(made.materials)) m.dispose();
}

/** Gives every corner of a geometry one colour, so differently coloured parts can share a mesh. */
export function tinted(g: BufferGeometry, colour: string): BufferGeometry {
  const c = new Color(colour);
  const count = g.getAttribute("position").count;
  const colours = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) c.toArray(colours, i * 3);
  g.setAttribute("color", new Float32BufferAttribute(colours, 3));
  return g;
}
