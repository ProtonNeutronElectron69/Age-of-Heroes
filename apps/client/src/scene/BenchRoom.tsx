import { useEffect, useMemo } from "react";
import {
  AdditiveBlending,
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Euler,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  PointLight,
  Quaternion,
  SRGBColorSpace,
  Shape,
  ShapeGeometry,
  SpotLight,
  Sprite,
  SpriteMaterial,
  TorusGeometry,
  Vector3,
} from "three";
import { furthestCamera } from "./BoardScene";
import { FLOOR, Parts, boards, disposeAll, lathe, noise, painted, repeatUv, sharedArt, tinted } from "./roomKit";
import { Merged } from "./RoomMeshes";
import { BENCH_DECOR, placeDecor, type Bounds, type DecorSpot, type TableLayout } from "./tableLayout";

/**
 * The play mat on a workbench at High graphics quality: a stitched cloth play mat under the board,
 * on a butcher-block maple workbench with a dark steel frame and a lower shelf (a figure case, a
 * toolbox and paint boxes on it); the decorations the layout finds room for (`placeDecor` with
 * `BENCH_DECOR`: the rulebook always, then a cutting mat with a rule and a knife, a rack of paints,
 * a jar of brushes, a camp mug and a parts box); and a hobby workshop round it: a concrete floor
 * with a rubber mat, painted block walls, a pegboard of tools, steel shelving of storage bins, a
 * second bench with a vise, a window on the night and a stool.
 *
 * Two LED shop lights over the bench light the room. They hang just under the ceiling, above the
 * furthest the camera may pull back (`furthestCamera`), so they never come between the camera and
 * the board; the room is as big as that view. Nothing here moves, so a resting board still draws
 * nothing. Low quality, other table styles and browser tests (test mode) never draw it. The room's
 * parts are merged into a few meshes by material, the storage bins are one instanced mesh, and the
 * room neither casts nor takes shadows.
 */

/** The workbench: how thick its butcher-block top is, and the height of its lower shelf. */
const TOP = 1.8;
const SHELF = FLOOR + 5;
/** The shop lights: how far below the ceiling they hang, and each one's light. */
const SHOP_DROP = 8;
const SHOP_LIGHT = 50;
/** The colours of the storage bins, the paints and the bits in the parts box. */
const BIN_COLOURS = ["#d9a32b", "#2e74c9", "#b8322a", "#3d7a46", "#2a2f36", "#e6dcc4"] as const;
const PAINT_COLOURS = ["#a8322b", "#2a7c8a", "#d9a32b", "#5a3f8c", "#d0682a", "#22406e", "#3d7a46", "#e6dcc4", "#8a1f4a", "#1c1c1c", "#c9c2b0", "#7a5230"] as const;
const BIT_COLOURS = ["#c0392b", "#2e74c9", "#2f8a4a", "#c99a1e", "#7b4bb0", "#d06a1a"] as const;

// ---- Painted surfaces ----------------------------------------------------------------------

/** Butcher block: narrow maple strips glued side by side, each its own shade, with grain and a few marks of use. */
function butcher(g: CanvasRenderingContext2D, s: number): void {
  const random = noise(11);
  const strips = 16;
  const h = s / strips;
  for (let i = 0; i < strips; i++) {
    const v = random();
    g.fillStyle = `rgb(${200 + v * 30},${168 + v * 28},${118 + v * 26})`;
    g.fillRect(0, i * h, s, h);
    for (let k = 0; k < 10; k++) {
      const y = i * h + random() * h;
      const bend = (random() - 0.5) * 4;
      g.strokeStyle = `rgba(110,70,30,${0.05 + random() * 0.1})`;
      g.lineWidth = 0.6 + random();
      g.beginPath();
      g.moveTo(0, y);
      g.bezierCurveTo(s / 3, y + bend, (2 * s) / 3, y - bend, s, y);
      g.stroke();
    }
    g.fillStyle = "rgba(90,55,20,.35)";
    g.fillRect(0, i * h, s, 1);
    g.fillRect(random() * s, i * h, 1.5, h);
  }
  // Paint spots and knife nicks from years of use.
  const spots = ["#7a1d17", "#2e5d9a", "#d9a32b", "#3d7a46", "#e8e2d0"];
  for (let k = 0; k < 22; k++) {
    g.fillStyle = spots[k % spots.length]!;
    g.globalAlpha = 0.5 + random() * 0.4;
    g.beginPath();
    g.arc(random() * s, random() * s, 1 + random() * 3, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
  g.strokeStyle = "rgba(80,50,20,.25)";
  g.lineWidth = 0.8;
  for (let k = 0; k < 40; k++) {
    const x = random() * s;
    const y = random() * s;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + (random() - 0.5) * 30, y + (random() - 0.5) * 6);
    g.stroke();
  }
}

/** Polished concrete: grey with a cloudy mottle, specks and saw-cut joints. */
function concrete(g: CanvasRenderingContext2D, s: number): void {
  const random = noise(13);
  g.fillStyle = "#55585c";
  g.fillRect(0, 0, s, s);
  for (let k = 0; k < 50; k++) {
    const x = random() * s;
    const y = random() * s;
    const r = 30 + random() * 120;
    const m = g.createRadialGradient(x, y, 0, x, y, r);
    m.addColorStop(0, `rgba(${random() < 0.5 ? "0,0,0" : "255,255,255"},.06)`);
    m.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = m;
    g.fillRect(0, 0, s, s);
  }
  for (let k = 0; k < 12000; k++) {
    g.fillStyle = `rgba(${random() < 0.5 ? "20,20,20" : "220,220,220"},${random() * 0.12})`;
    g.fillRect(random() * s, random() * s, 1.5, 1.5);
  }
  g.fillStyle = "rgba(20,20,22,.6)";
  g.fillRect(0, 0, s, 2);
  g.fillRect(0, 0, 2, s);
}

/** Painted concrete block: courses of blocks with mortar lines. */
function blocks(g: CanvasRenderingContext2D, s: number): void {
  const random = noise(17);
  g.fillStyle = "#6a7076";
  g.fillRect(0, 0, s, s);
  const rows = 4;
  const h = s / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = -1; c < 2; c++) {
      const x = c * (s / 2) + (r % 2) * (s / 4);
      const v = (random() - 0.5) * 14;
      g.fillStyle = `rgb(${118 + v},${124 + v},${132 + v})`;
      g.fillRect(x + 2, r * h + 2, s / 2 - 4, h - 4);
    }
  }
  for (let k = 0; k < 9000; k++) {
    g.fillStyle = `rgba(${random() < 0.5 ? "0,0,0" : "255,255,255"},${random() * 0.06})`;
    g.beginPath();
    g.arc(random() * s, random() * s, 0.6 + random() * 1.6, 0, Math.PI * 2);
    g.fill();
  }
}

/** Pegboard: hardboard with a grid of holes. */
function pegboard(g: CanvasRenderingContext2D, s: number): void {
  g.fillStyle = "#b08a5e";
  g.fillRect(0, 0, s, s);
  g.fillStyle = "#3a2a1a";
  for (let y = 8; y < s; y += 16) {
    for (let x = 8; x < s; x += 16) {
      g.beginPath();
      g.arc(x, y, 2.4, 0, Math.PI * 2);
      g.fill();
    }
  }
}

/** A self-healing cutting mat: green, a fine grid, heavier lines every five, and a diagonal. */
function cuttingMat(g: CanvasRenderingContext2D, s: number): void {
  g.fillStyle = "#1f6b4a";
  g.fillRect(0, 0, s, s);
  for (let i = 0; i <= 40; i++) {
    const p = 12 + (i * (s - 24)) / 40;
    g.strokeStyle = i % 5 ? "rgba(220,240,230,.25)" : "rgba(240,250,245,.6)";
    g.lineWidth = i % 5 ? 1 : 1.6;
    g.beginPath();
    g.moveTo(p, 12);
    g.lineTo(p, s - 12);
    g.stroke();
    g.beginPath();
    g.moveTo(12, p);
    g.lineTo(s - 12, p);
    g.stroke();
  }
  g.strokeStyle = "rgba(240,250,245,.5)";
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(12, 12);
  g.lineTo(s - 12, s - 12);
  g.stroke();
}

/** The night through the window: stars, rooftops and a streetlamp's glow beyond the yard. */
function nightWindow(g: CanvasRenderingContext2D, s: number): void {
  const random = noise(5);
  const sky = g.createLinearGradient(0, 0, 0, s);
  sky.addColorStop(0, "#0b1426");
  sky.addColorStop(1, "#2a3550");
  g.fillStyle = sky;
  g.fillRect(0, 0, s, s);
  for (let i = 0; i < 50; i++) {
    g.fillStyle = `rgba(255,255,240,${random() * 0.8})`;
    g.fillRect(random() * s, random() * s * 0.5, 1.5, 1.5);
  }
  g.fillStyle = "#0a0f18";
  g.beginPath();
  g.moveTo(0, s);
  for (let x = 0; x <= s; x += s / 6) g.lineTo(x, s * (0.62 + random() * 0.15));
  g.lineTo(s, s);
  g.fill();
  const lamp = g.createRadialGradient(s * 0.3, s * 0.7, 0, s * 0.3, s * 0.7, s * 0.2);
  lamp.addColorStop(0, "rgba(255,200,120,.6)");
  lamp.addColorStop(1, "rgba(255,200,120,0)");
  g.fillStyle = lamp;
  g.fillRect(0, 0, s, s);
}

/** The play mat, painted for its own size: soft dark cloth with a faint weave, a stitched rim and a small mark in a corner. */
function playMat(w: number, d: number): CanvasTexture {
  const px = 32;
  const cw = Math.max(64, Math.round(w * px));
  const ch = Math.max(64, Math.round(d * px));
  const canvas = document.createElement("canvas");
  canvas.width = cw;
  canvas.height = ch;
  const g = canvas.getContext("2d")!;
  const random = noise(41);
  g.fillStyle = "#26292e";
  g.fillRect(0, 0, cw, ch);
  for (let k = 0; k < cw * ch * 0.06; k++) {
    g.fillStyle = `rgba(${random() < 0.5 ? "0,0,0" : "200,210,220"},${random() * 0.07})`;
    g.fillRect(random() * cw, random() * ch, 1, 1);
  }
  const shade = g.createRadialGradient(cw / 2, ch / 2, Math.min(cw, ch) * 0.3, cw / 2, ch / 2, Math.max(cw, ch) * 0.7);
  shade.addColorStop(0, "rgba(255,255,255,.03)");
  shade.addColorStop(1, "rgba(0,0,0,.25)");
  g.fillStyle = shade;
  g.fillRect(0, 0, cw, ch);
  // The rim: a band of binding, and stitches along it.
  g.strokeStyle = "#3a3f47";
  g.lineWidth = 0.55 * px;
  g.strokeRect(0.27 * px, 0.27 * px, cw - 0.55 * px, ch - 0.55 * px);
  g.strokeStyle = "rgba(190,198,208,.8)";
  g.lineWidth = 2;
  g.setLineDash([7, 6]);
  g.strokeRect(0.27 * px, 0.27 * px, cw - 0.55 * px, ch - 0.55 * px);
  g.setLineDash([]);
  g.fillStyle = "rgba(190,198,208,.35)";
  g.font = `700 ${0.42 * px}px Cinzel, Georgia, serif`;
  g.textAlign = "right";
  g.fillText("AGE OF HEROES", cw - 0.8 * px, ch - 0.75 * px);
  const t = new CanvasTexture(canvas);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** The workshop's textures, painted once and kept. */
let painting: ReturnType<typeof paintAll> | null = null;
function paintAll() {
  return {
    ...sharedArt(),
    block: painted(512, butcher),
    concrete: painted(1024, concrete),
    wall: painted(256, blocks),
    peg: painted(256, pegboard),
    cut: painted(512, cuttingMat, false),
    night: painted(256, nightWindow, false),
    shelf: painted(256, boards("#b99d72", "rgba(90,60,30,.4)", 3, 0.15, 21)),
  };
}
const art = () => (painting ??= paintAll());

/** A flat rectangle with rounded corners, `w` by `d`, its texture across the whole of it. */
function roundedRect(w: number, d: number, radius: number): ShapeGeometry {
  const r = Math.min(radius, w / 2, d / 2);
  const s = new Shape();
  s.moveTo(-w / 2 + r, -d / 2);
  s.lineTo(w / 2 - r, -d / 2);
  s.absarc(w / 2 - r, -d / 2 + r, r, -Math.PI / 2, 0, false);
  s.lineTo(w / 2, d / 2 - r);
  s.absarc(w / 2 - r, d / 2 - r, r, 0, Math.PI / 2, false);
  s.lineTo(-w / 2 + r, d / 2);
  s.absarc(-w / 2 + r, d / 2 - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(-w / 2, -d / 2 + r);
  s.absarc(-w / 2 + r, -d / 2 + r, r, Math.PI, Math.PI * 1.5, false);
  const g = new ShapeGeometry(s, 8);
  const uv = g.getAttribute("uv");
  const pos = g.getAttribute("position");
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (pos.getX(i) + w / 2) / w, (pos.getY(i) + d / 2) / d);
  return g;
}

/** Turns local x and z of a thing standing against a wall into the room's, from where it stands and which way it faces. */
const placer = (x: number, z: number, ry: number) => (lx: number, ly: number, lz: number): [number, number, number] => [x + Math.cos(ry) * lx + Math.sin(ry) * lz, ly, z - Math.sin(ry) * lx + Math.cos(ry) * lz];

// ---- The table ------------------------------------------------------------------------------

function Workbench({ layout }: { layout: TableLayout }) {
  const t = layout.table;
  const W = t.maxX - t.minX;
  const D = t.maxZ - t.minZ;
  const made = useMemo(() => {
    const a = art();
    const parts = new Parts();
    // The butcher-block top: its face, and its edges.
    parts.add("block", repeatUv(new PlaneGeometry(W, D), W / 22, D / 22), [0, -0.03, 0], [-Math.PI / 2, 0, 0]);
    parts.add("blockEdge", repeatUv(new BoxGeometry(W, TOP, D), W / 22, 0.1), [0, -TOP / 2 - 0.04, 0]);
    // A steel frame: square legs, rails under the top and round the shelf, levelling feet.
    const lx = W / 2 - 2.2;
    const lz = D / 2 - 2.2;
    const legH = -TOP - FLOOR - 1;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        parts.add("steel", new BoxGeometry(1.6, legH, 1.6), [sx * lx, -TOP - legH / 2, sz * lz]);
        parts.add("zinc", new CylinderGeometry(0.9, 1.1, 0.5, 16), [sx * lx, FLOOR + 0.25, sz * lz]);
        parts.add("zinc", new CylinderGeometry(0.25, 0.25, 0.8, 8), [sx * lx, FLOOR + 0.8, sz * lz]);
      }
    }
    for (const y of [-TOP - 0.8, SHELF - 0.6]) {
      for (const sz of [-1, 1]) parts.add("steel", new BoxGeometry(lx * 2, 1.2, 1.2), [0, y, sz * lz]);
      for (const sx of [-1, 1]) parts.add("steel", new BoxGeometry(1.2, 1.2, lz * 2), [sx * lx, y, 0]);
    }
    // The lower shelf, with a figure case, a toolbox and paint boxes on it.
    parts.add("shelf", repeatUv(new BoxGeometry(lx * 2 - 1, 0.6, lz * 2 - 1), 3, 1), [0, SHELF, 0]);
    parts.add("case", new BoxGeometry(14, 7, 9), [-lx * 0.45, SHELF + 3.8, 0], [0, 0.08, 0]);
    parts.add("case", new BoxGeometry(5, 0.8, 1), [-lx * 0.45, SHELF + 7.6, 0]);
    parts.add("toolbox", new BoxGeometry(12, 5, 6), [lx * 0.35, SHELF + 2.8, -lz * 0.3]);
    parts.add("boxes", tinted(new BoxGeometry(8, 3, 6), "#c9b48a"), [lx * 0.4, SHELF + 1.8, lz * 0.4]);
    parts.add("boxes", tinted(new BoxGeometry(7, 2.4, 5), "#2e74c9"), [lx * 0.42, SHELF + 4.5, lz * 0.42]);
    const materials = {
      block: new MeshStandardMaterial({ map: a.block, roughness: 0.55 }),
      blockEdge: new MeshStandardMaterial({ map: a.block, color: "#c9a77a", roughness: 0.6 }),
      steel: new MeshStandardMaterial({ color: "#3a3f47", metalness: 0.7, roughness: 0.45 }),
      zinc: new MeshStandardMaterial({ color: "#a9aeb4", metalness: 0.9, roughness: 0.3 }),
      shelf: new MeshStandardMaterial({ map: a.shelf, roughness: 0.8 }),
      case: new MeshStandardMaterial({ color: "#1e2226", roughness: 0.6 }),
      toolbox: new MeshStandardMaterial({ color: "#b8322a", metalness: 0.4, roughness: 0.4 }),
      boxes: new MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }),
    };
    return { geometries: parts.merged(), materials };
  }, [W, D]);
  useEffect(() => () => disposeAll(made), [made]);
  return (
    <group position={[(t.minX + t.maxX) / 2, 0, (t.minZ + t.maxZ) / 2]}>
      <Merged geometries={made.geometries} materials={made.materials} shadows />
    </group>
  );
}

/** The play mat under the board: a stitched cloth the mat's size, lying on the bench. */
function PlayMat({ mat }: { mat: Bounds }) {
  const w = mat.maxX - mat.minX;
  const d = mat.maxZ - mat.minZ;
  const made = useMemo(() => ({ geometry: roundedRect(w, d, 1.2), material: new MeshStandardMaterial({ map: playMat(w, d), roughness: 0.95 }) }), [w, d]);
  useEffect(
    () => () => {
      made.geometry.dispose();
      made.material.map?.dispose();
      made.material.dispose();
    },
    [made],
  );
  return <mesh geometry={made.geometry} material={made.material} position={[(mat.minX + mat.maxX) / 2, -0.01, (mat.minZ + mat.maxZ) / 2]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null} />;
}

// ---- Decorations ----------------------------------------------------------------------------

/** One decoration's parts, built in its own frame (x across, z deep, on the table top), then scaled, turned and stood at its spot. */
function decorParts(spot: DecorSpot, parts: Parts): void {
  const frame = new Matrix4().compose(new Vector3(spot.x, 0, spot.z), new Quaternion().setFromEuler(new Euler(0, spot.turned ? Math.PI / 2 : 0, 0)), new Vector3(spot.scale, spot.scale, spot.scale));
  const add = (key: string, g: BufferGeometry, at: readonly [number, number, number], turn: readonly [number, number, number] = [0, 0, 0], inner?: Matrix4) => {
    g.applyMatrix4(new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(...turn)), new Vector3(1, 1, 1)));
    if (inner) g.applyMatrix4(inner);
    g.applyMatrix4(frame);
    parts.add(key, g, [0, 0, 0]);
  };
  const pose = (at: readonly [number, number, number], turn: readonly [number, number, number]) => new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(...turn)), new Vector3(1, 1, 1));
  switch (spot.id) {
    case "rulebook":
      add("bookPages", new BoxGeometry(5.2, 0.7, 7), [0, 0.35, 0]);
      add("bookCover", new PlaneGeometry(5.2, 7), [0, 0.71, 0], [-Math.PI / 2, 0, 0]);
      break;
    case "cuttingMat": {
      // A cutting mat with a steel rule and a craft knife on it.
      add("cut", new BoxGeometry(7.5, 0.1, 5.5), [0, 0.05, 0]);
      add("steelBright", new BoxGeometry(6.4, 0.06, 0.6), [0, 0.13, -1.6], [0, 0.06, 0]);
      const knife = pose([0.4, 0.3, 1.0], [0, -0.5, 0]);
      add("knife", new CylinderGeometry(0.22, 0.22, 3.6, 10), [0, 0, 0], [0, 0, Math.PI / 2], knife);
      add("steelBright", new ConeGeometry(0.2, 0.8, 4), [2.2, 0, 0], [0, 0, -Math.PI / 2], knife);
      break;
    }
    case "paintRack": {
      // A stepped wooden rack of dropper bottles.
      for (let r = 0; r < 3; r++) add("rack", new BoxGeometry(6, 0.4 + r * 0.7, 1.1), [0, (0.4 + r * 0.7) / 2, -1.1 + r * 1.1]);
      const random = noise(61);
      for (let r = 0; r < 3; r++) {
        for (let k = 0; k < 7; k++) {
          const y = 0.4 + r * 0.7;
          const x = -2.55 + k * 0.85;
          const z = -1.1 + r * 1.1;
          add("paints", tinted(new CylinderGeometry(0.35, 0.38, 1.4, 12), PAINT_COLOURS[Math.floor(random() * PAINT_COLOURS.length)]!), [x, y + 0.7, z]);
          add("caps", new CylinderGeometry(0.16, 0.28, 0.7, 10), [x, y + 1.75, z]);
        }
      }
      break;
    }
    case "brushJar": {
      // A glass jar of brushes standing in murky water.
      add("glass", lathe([[0, 0], [1.1, 0], [1.15, 0.2], [1.15, 2.6], [1.0, 2.8], [1.05, 3.0], [0, 3.0]], 24), [0, 0, 0]);
      add("water", new CylinderGeometry(1.05, 1.05, 1.4, 20), [0, 0.75, 0]);
      const random = noise(66);
      for (let k = 0; k < 7; k++) {
        const a = random() * Math.PI * 2;
        const r = random() * 0.6;
        const tilt = 0.15 + random() * 0.15;
        const brush = pose([Math.cos(a) * r, 0.3, Math.sin(a) * r], [Math.sin(a) * tilt, 0, -Math.cos(a) * tilt]);
        add("handles", tinted(new CylinderGeometry(0.1, 0.13, 5.2, 8), ["#1c1c1c", "#b8322a", "#d9a520"][k % 3]!), [0, 2.6, 0], [0, 0, 0], brush);
        add("steelBright", new CylinderGeometry(0.13, 0.13, 0.6, 8), [0, 5.4, 0], [0, 0, 0], brush);
        add("bristles", new ConeGeometry(0.12, 0.5, 8), [0, 5.95, 0], [0, 0, 0], brush);
      }
      break;
    }
    case "mug":
      // An enamel camp mug with a blue rim.
      add("enamel", lathe([[0, 0], [1.25, 0], [1.3, 2.9], [1.2, 2.9], [1.15, 0.3], [0, 0.3]], 28), [-0.4, 0, 0]);
      add("rim", new TorusGeometry(1.27, 0.08, 6, 28), [-0.4, 2.9, 0], [Math.PI / 2, 0, 0]);
      add("enamel", new TorusGeometry(0.7, 0.16, 8, 18, Math.PI), [0.9, 1.5, 0], [0, 0, -Math.PI / 2]);
      add("coffee", new CircleGeometry(1.15, 28), [-0.4, 2.5, 0], [-Math.PI / 2, 0, 0]);
      break;
    case "partsBox": {
      // A clear parts box with compartments of bits.
      add("clear", new BoxGeometry(5, 1.2, 3.6), [0, 0.6, 0]);
      for (const x of [-1.25, 0, 1.25]) add("clear", new BoxGeometry(0.06, 1.1, 3.5), [x, 0.6, 0]);
      add("clear", new BoxGeometry(4.9, 1.1, 0.06), [0, 0.6, 0]);
      const random = noise(71);
      for (let c = 0; c < 4; c++) {
        for (let r = 0; r < 2; r++) {
          const colour = BIT_COLOURS[(c + r * 2) % BIT_COLOURS.length]!;
          for (let k = 0; k < 4; k++) add("bits", tinted(new BoxGeometry(0.3, 0.2, 0.3), colour), [-1.85 + c * 1.25 + (random() - 0.5) * 0.6, 0.2, -0.9 + r * 1.8 + (random() - 0.5) * 0.8]);
        }
      }
      break;
    }
  }
}

function BenchDecor({ layout }: { layout: TableLayout }) {
  const made = useMemo(() => {
    const a = art();
    const parts = new Parts();
    for (const spot of placeDecor(layout, BENCH_DECOR)) decorParts(spot, parts);
    const materials = {
      bookPages: new MeshStandardMaterial({ color: "#e8dcc0", roughness: 0.9 }),
      bookCover: new MeshStandardMaterial({ map: a.cover, roughness: 0.6 }),
      cut: new MeshStandardMaterial({ map: a.cut, roughness: 0.9 }),
      steelBright: new MeshStandardMaterial({ color: "#c9ced4", metalness: 0.9, roughness: 0.3 }),
      knife: new MeshStandardMaterial({ color: "#d9a520", roughness: 0.5 }),
      rack: new MeshStandardMaterial({ color: "#b98a5a", roughness: 0.7 }),
      paints: new MeshStandardMaterial({ vertexColors: true, roughness: 0.4 }),
      caps: new MeshStandardMaterial({ color: "#f2f2f0", roughness: 0.5 }),
      glass: new MeshStandardMaterial({ color: "#cfe6ee", roughness: 0.05, transparent: true, opacity: 0.35 }),
      water: new MeshStandardMaterial({ color: "#7d8a6a", roughness: 0.2, transparent: true, opacity: 0.6 }),
      handles: new MeshStandardMaterial({ vertexColors: true, roughness: 0.4 }),
      bristles: new MeshStandardMaterial({ color: "#3a2a1a", roughness: 0.9 }),
      enamel: new MeshStandardMaterial({ color: "#f1eee6", roughness: 0.3 }),
      rim: new MeshStandardMaterial({ color: "#2a4e8c", roughness: 0.3 }),
      coffee: new MeshStandardMaterial({ color: "#3a2212", roughness: 0.15 }),
      clear: new MeshStandardMaterial({ color: "#dfe8ee", roughness: 0.1, transparent: true, opacity: 0.4 }),
      bits: new MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }),
    };
    return { geometries: parts.merged(), materials };
  }, [layout]);
  useEffect(() => () => disposeAll(made), [made]);
  return <Merged geometries={made.geometries} materials={made.materials} shadows />;
}

// ---- The room -------------------------------------------------------------------------------

/** Steel shelving against a wall: uprights, shelves and coloured storage bins. */
function shelving(parts: Parts, bins: { matrix: Matrix4; colour: string }[], x: number, z: number, ry: number, width: number, seed: number): void {
  const at = placer(x, z, ry);
  const turn = new Quaternion().setFromEuler(new Euler(0, ry, 0));
  const H = 60;
  const d = 12;
  for (const sx of [-1, 1]) for (const sz of [0.6, d - 0.6]) parts.add("steelDark", new BoxGeometry(1, H, 1), at(sx * (width / 2 - 0.5), FLOOR + H / 2, sz), [0, ry, 0]);
  const random = noise(seed);
  for (let k = 0; k < 5; k++) {
    const y = FLOOR + 3 + k * 13.5;
    parts.add("steelDark", new BoxGeometry(width, 0.6, d), at(0, y, d / 2), [0, ry, 0]);
    if (k === 4) continue;
    for (let along = -width / 2 + 1.5; along < width / 2 - 9; ) {
      const w = 8 + random() * 4;
      const h = 6 + random() * 4;
      if (random() < 0.8) bins.push({ matrix: new Matrix4().compose(new Vector3(...at(along + w / 2, y + 0.3 + h / 2, d / 2)), turn, new Vector3(w, h, d - 2)), colour: BIN_COLOURS[Math.floor(random() * BIN_COLOURS.length)]! });
      along += w + 1;
    }
  }
}

/** A pegboard of tools on the wall facing `ry`: a hammer, a saw, spanners, screwdrivers, pliers and a tape measure. */
function pegWall(parts: Parts, x: number, z: number, ry: number, w: number, h: number): void {
  const at = placer(x, z, ry);
  const base = FLOOR + 30;
  const turn = (extra: readonly [number, number, number] = [0, 0, 0]): [number, number, number] => [extra[0], ry + extra[1], extra[2]];
  parts.add("peg", repeatUv(new BoxGeometry(w, h, 0.5), w / 16, h / 16), at(0, base + h / 2, 0.25), turn());
  parts.add("toolWood", new BoxGeometry(0.8, 10, 0.6), at(-w * 0.35, base + h * 0.6, 1), turn());
  parts.add("toolSteel", new BoxGeometry(4, 1.4, 1.2), at(-w * 0.35, base + h * 0.6 + 5, 1), turn());
  parts.add("toolSteel", new BoxGeometry(5, 16, 0.1), at(-w * 0.12, base + h * 0.55, 0.8), turn([0, 0, 0.15]));
  parts.add("toolWood", new BoxGeometry(5.5, 4, 0.8), at(-w * 0.12 - 1.3, base + h * 0.55 + 8.9, 0.8), turn([0, 0, 0.15]));
  for (let k = 0; k < 5; k++) parts.add("toolSteel", new BoxGeometry(0.7, 5 + k * 1.5, 0.3), at(w * 0.08 + k * 2, base + h * 0.65, 0.8), turn());
  for (let k = 0; k < 4; k++) {
    parts.add("toolGrip", tinted(new CylinderGeometry(0.5, 0.5, 3.5, 10), ["#b8322a", "#b98a5a", "#c9ced4", "#b8322a"][k]!), at(w * 0.25 + k * 2.2, base + h * 0.3, 1), turn());
    parts.add("toolSteel", new CylinderGeometry(0.15, 0.15, 4, 6), at(w * 0.25 + k * 2.2, base + h * 0.3 - 3.7, 1), turn());
  }
  parts.add("tape", new CylinderGeometry(1.8, 1.8, 1.4, 20), at(w * 0.38, base + h * 0.72, 1.2), turn([Math.PI / 2, 0, 0]));
  for (const s of [-1, 1]) parts.add("toolGrip", tinted(new BoxGeometry(0.6, 7, 0.4), "#b8322a"), at(-w * 0.32 + s * 0.7, base + h * 0.22, 0.8), turn([0, 0, s * 0.12]));
}

/** Two long LED shop lights over the bench, hung on chains: their parts, and their lights. */
function shopLights(parts: Parts, ceil: number, length: number, gap: number): PointLight[] {
  const lights: PointLight[] = [];
  for (const s of [-1, 1]) {
    const z = s * gap;
    const y = ceil - SHOP_DROP + 2;
    parts.add("housing", new BoxGeometry(length, 1.2, 4), [0, y + 0.6, z]);
    parts.add("diffuser", new BoxGeometry(length - 1, 0.3, 3.2), [0, y - 0.1, z]);
    for (const e of [-1, 1]) parts.add("chain", new CylinderGeometry(0.12, 0.12, SHOP_DROP - 2.6, 6), [e * (length / 2 - 3), (y + 1.2 + ceil) / 2, z]);
    const light = new PointLight("#f2f5ff", SHOP_LIGHT, 0, 1);
    light.position.set(0, y - 2, z);
    lights.push(light);
  }
  return lights;
}

function Workshop({ layout }: { layout: TableLayout }) {
  const t = layout.table;
  const cx = (t.minX + t.maxX) / 2;
  const cz = (t.minZ + t.maxZ) / 2;
  const tw = t.maxX - t.minX;
  const td = t.maxZ - t.minZ;
  // The board's span, from the mat round it, sets how far the camera may pull back: the room holds it.
  const span = Math.max(layout.mat.maxX - layout.mat.minX, layout.mat.maxZ - layout.mat.minZ) - 4;
  const reach = furthestCamera(span);
  const made = useMemo(() => {
    const a = art();
    const RX = Math.max(tw / 2 + 95, reach + 15);
    const RZ = Math.max(td / 2 + 75, reach + 15);
    // The ceiling is high enough for the shop lights to hang wholly above the camera's furthest view.
    const CEIL = Math.max(92, reach + SHOP_DROP + 4);
    const H = CEIL - FLOOR;
    const parts = new Parts();
    const bins: { matrix: Matrix4; colour: string }[] = [];
    parts.add("concrete", repeatUv(new PlaneGeometry(RX * 2, RZ * 2), RX / 50, RZ / 50), [0, FLOOR, 0], [-Math.PI / 2, 0, 0]);
    parts.add("rubber", new PlaneGeometry(tw + 30, td + 24), [0, FLOOR + 0.05, 0], [-Math.PI / 2, 0, 0]);
    const wall = (w: number, x: number, z: number, ry: number) => parts.add("wall", repeatUv(new PlaneGeometry(w, H), w / 40, H / 20), [x, (CEIL + FLOOR) / 2, z], [0, ry, 0]);
    wall(RX * 2, 0, -RZ, 0);
    wall(RX * 2, 0, RZ, Math.PI);
    wall(RZ * 2, -RX, 0, Math.PI / 2);
    wall(RZ * 2, RX, 0, -Math.PI / 2);
    parts.add("ceiling", new PlaneGeometry(RX * 2, RZ * 2), [0, CEIL, 0], [Math.PI / 2, 0, 0]);
    // The far wall: a pegboard of tools between two runs of steel shelving.
    pegWall(parts, -RX * 0.1, -RZ + 0.3, 0, 60, 34);
    shelving(parts, bins, -RX * 0.62, -RZ, 0, 50, 3);
    shelving(parts, bins, RX * 0.45, -RZ, 0, 50, 4);
    // The left wall: a second bench with a vise and parts on it, and more shelving.
    const side = placer(-RX + 9, 0, Math.PI / 2);
    const sideTurn: [number, number, number] = [0, Math.PI / 2, 0];
    parts.add("block", repeatUv(new BoxGeometry(70, 2, 16), 3, 1), side(0, FLOOR + 30, 0), sideTurn);
    for (const sx of [-1, 1]) parts.add("steel", new BoxGeometry(1.4, 29, 14), side(sx * 33, FLOOR + 14.5, 0), sideTurn);
    parts.add("vise", new BoxGeometry(6, 4, 5), side(22, FLOOR + 33, 4), sideTurn);
    parts.add("vise", new BoxGeometry(6, 3, 2), side(22, FLOOR + 33.5, 8), sideTurn);
    parts.add("steelBright", new CylinderGeometry(0.3, 0.3, 8, 8), side(22, FLOOR + 33, 10), [0, Math.PI / 2, Math.PI / 2]);
    const random = noise(81);
    for (let k = 0; k < 6; k++) {
      const size: [number, number, number] = [3 + random() * 3, 2 + random() * 4, 3 + random() * 3];
      parts.add("odds", tinted(new BoxGeometry(...size), ["#b8322a", "#d9a32b", "#2a2f36", "#c9b48a"][k % 4]!), side(-25 + k * 7, FLOOR + 31 + size[1] / 2, -2 + random() * 3), sideTurn);
    }
    shelving(parts, bins, -RX, RZ * 0.55, Math.PI / 2, 44, 5);
    // The right wall: a big steel-framed window on the night, with a cool spill of light through it.
    const win = placer(RX - 0.5, 0, -Math.PI / 2);
    const winTurn: [number, number, number] = [0, -Math.PI / 2, 0];
    parts.add("night", new PlaneGeometry(64, 36), win(0, FLOOR + 50, 0.1), winTurn);
    for (const x of [-32, -16, 0, 16, 32]) parts.add("steelDark", new BoxGeometry(1.2, 37, 1.4), win(x, FLOOR + 50, 0.7), winTurn);
    for (const y of [-18, -6, 6, 18]) parts.add("steelDark", new BoxGeometry(65, 1.2, 1.4), win(0, FLOOR + 50 + y, 0.7), winTurn);
    const moon = new SpotLight("#8fa8d8", 600, 300, 0.55, 0.7, 1.2);
    moon.position.set(RX - 2, FLOOR + 55, 0);
    const moonTarget = new Object3D();
    moonTarget.position.set(RX - 120, FLOOR, 0);
    moon.target = moonTarget;
    // The near wall: more shelving, and a stool pushed back against it.
    shelving(parts, bins, RX * 0.3, RZ, Math.PI, 50, 5);
    parts.add("rubber", new CylinderGeometry(5, 5, 1.6, 24), [-RX * 0.4, FLOOR + 24, RZ - 14]);
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + 0.4;
      parts.add("steel", new CylinderGeometry(0.35, 0.35, 24.5, 8), [-RX * 0.4 + Math.cos(a) * 3.4, FLOOR + 12, RZ - 14 + Math.sin(a) * 3.4], [Math.sin(a) * 0.12, 0, -Math.cos(a) * 0.12]);
    }
    // Two shop lights over the bench: the room's light.
    const lights = shopLights(parts, CEIL, Math.min(70, Math.max(40, tw * 0.8)), Math.max(10, td * 0.22));
    const materials = {
      concrete: new MeshStandardMaterial({ map: a.concrete, roughness: 0.35, metalness: 0.05 }),
      rubber: new MeshStandardMaterial({ color: "#1c1e21", roughness: 1 }),
      wall: new MeshStandardMaterial({ map: a.wall, roughness: 0.9 }),
      ceiling: new MeshStandardMaterial({ color: "#3a3e44", roughness: 0.9 }),
      peg: new MeshStandardMaterial({ map: a.peg, roughness: 0.8 }),
      toolWood: new MeshStandardMaterial({ color: "#b98a5a", roughness: 0.7 }),
      toolSteel: new MeshStandardMaterial({ color: "#c9ced4", metalness: 0.9, roughness: 0.3 }),
      toolGrip: new MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }),
      tape: new MeshStandardMaterial({ color: "#d9a32b", roughness: 0.5 }),
      steelDark: new MeshStandardMaterial({ color: "#4a5058", metalness: 0.6, roughness: 0.5 }),
      steel: new MeshStandardMaterial({ color: "#3a3f47", metalness: 0.7, roughness: 0.45 }),
      steelBright: new MeshStandardMaterial({ color: "#c9ced4", metalness: 0.9, roughness: 0.3 }),
      block: new MeshStandardMaterial({ map: a.block, roughness: 0.55 }),
      vise: new MeshStandardMaterial({ color: "#2e5d9a", metalness: 0.5, roughness: 0.4 }),
      odds: new MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }),
      night: new MeshBasicMaterial({ map: a.night }),
      housing: new MeshStandardMaterial({ color: "#e6e8ea", metalness: 0.4, roughness: 0.4 }),
      diffuser: new MeshStandardMaterial({ color: "#ffffff", emissive: "#f2f6ff", emissiveIntensity: 2.4 }),
      chain: new MeshStandardMaterial({ color: "#7a7f86", metalness: 0.8, roughness: 0.4 }),
    };
    // The storage bins: one instanced mesh, every bin in its own colour.
    const binMesh = new InstancedMesh(new BoxGeometry(1, 1, 1), new MeshStandardMaterial({ roughness: 0.6 }), bins.length);
    const colour = new Color();
    bins.forEach((b, i) => {
      binMesh.setMatrixAt(i, b.matrix);
      binMesh.setColorAt(i, colour.set(b.colour));
    });
    binMesh.userData.noShadow = true;
    binMesh.raycast = () => {};
    // A soft glow under each shop light, long and low along it.
    const length = Math.min(70, Math.max(40, tw * 0.8));
    const glows = lights.map((l) => {
      const glow = new Sprite(new SpriteMaterial({ map: a.glow, color: "#eef3ff", blending: AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.28 }));
      glow.position.set(l.position.x, l.position.y + 1, l.position.z);
      glow.scale.set(length * 1.15, 16, 1);
      return glow;
    });
    return { geometries: parts.merged(), materials, binMesh, glows, lights: [...lights, moon, moonTarget] };
  }, [tw, td, reach]);
  useEffect(
    () => () => {
      disposeAll(made);
      made.binMesh.geometry.dispose();
      (made.binMesh.material as MeshStandardMaterial).dispose();
      made.binMesh.dispose();
      for (const g of made.glows) g.material.dispose();
    },
    [made],
  );
  return (
    <group position={[cx, 0, cz]}>
      <Merged geometries={made.geometries} materials={made.materials} shadows={false} />
      <primitive object={made.binMesh} />
      {made.glows.map((g, i) => (
        <primitive key={i} object={g} />
      ))}
      {made.lights.map((l, i) => (
        <primitive key={i} object={l} />
      ))}
    </group>
  );
}

// ---- The whole room -------------------------------------------------------------------------

/** The play mat on a workbench in the workshop: the bench, the mat, the decorations and the room. */
export function BenchRoom({ layout }: { layout: TableLayout }) {
  return (
    <>
      <Workbench layout={layout} />
      <PlayMat mat={layout.mat} />
      <BenchDecor layout={layout} />
      <Workshop layout={layout} />
    </>
  );
}
