import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import {
  AdditiveBlending,
  BoxGeometry,
  BufferGeometry,
  CapsuleGeometry,
  CircleGeometry,
  Color,
  CylinderGeometry,
  Euler,
  Float32BufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  PointLight,
  Points,
  PointsMaterial,
  Quaternion,
  SphereGeometry,
  SpotLight,
  Sprite,
  SpriteMaterial,
  TorusGeometry,
  Vector3,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { furthestCamera } from "./BoardScene";
import { FLOOR, Parts, boards, dieGeometry, disposeAll, lathe, noise, painted, repeatUv, sharedArt } from "./roomKit";
import { FELT_DECOR, placeDecor, type DecorSpot, type TableLayout } from "./tableLayout";

/**
 * The felt gaming table at High graphics quality: a walnut gaming table whose green felt lies a step
 * below a lip with a brass inlay, inside a rail with padded leather armrests and a cup holder at
 * each corner, and a warm strip of light under the rail; the decorations the layout finds room for
 * (`placeDecor` with `FELT_DECOR`: the rulebook always, then a dice tower, a six-sided dice tray, a
 * mug, a bowl of glass tokens and a score pad); and a game room round it: floorboards and a hex
 * rug, slate walls over walnut panelling, cube shelves of game boxes, a lit cabinet of painted
 * miniatures, framed posters, a window on a city at night and a plant.
 *
 * One brass chandelier over the table lights the room. It hangs just under the ceiling, above the
 * furthest the camera may pull back (`furthestCamera`), so it never comes between the camera and
 * the board; the room is as big as that view. Nothing here moves, so a resting board still draws
 * nothing. Low quality, other table styles and browser tests (test mode) never draw it. The room's
 * parts are merged into a few meshes by material, the game boxes and the miniatures are one
 * instanced mesh each, and the room neither casts nor takes shadows.
 */

/** How the felt sits: the lip round it, the rail outside that, how far the felt is below the lip, and the rail's top. */
const LIP = 0.8;
const RAIL = 3.2;
const STEP = 0.45;
const RAIL_TOP = 0.75;
/** The chandelier: how much larger than its drawing it is, how far it hangs below the ceiling, and its light. */
const CHANDELIER_SCALE = 1.4;
const CHANDELIER_DROP = 7 * CHANDELIER_SCALE;
const CHANDELIER_LIGHT = 380;
/** How wide a chandelier bulb's halo is, in board units. */
const BULB_GLOW = 7 * CHANDELIER_SCALE;
/** A cubby of the game shelves, and the colours of the game boxes in them. */
const CUBBY = 13;
const BOX_COLOURS = ["#a8322b", "#2a7c8a", "#d9a32b", "#5a3f8c", "#d0682a", "#22406e", "#3d7a46", "#e6dcc4", "#8a1f4a", "#1c1c1c"] as const;
/** The miniatures' colours in the cabinet. */
const MINI_COLOURS = ["#c0392b", "#2e74c9", "#2f8a4a", "#c99a1e", "#7b4bb0", "#d06a1a"] as const;

// ---- Painted surfaces ----------------------------------------------------------------------

/** Baize: fine fibres lying every way, and a soft mottle where the nap was brushed. */
function baize(g: CanvasRenderingContext2D, s: number): void {
  const random = noise(23);
  g.fillStyle = "#1c5a3d";
  g.fillRect(0, 0, s, s);
  for (let k = 0; k < 26; k++) {
    const x = random() * s;
    const y = random() * s;
    const r = 40 + random() * 120;
    const m = g.createRadialGradient(x, y, 0, x, y, r);
    m.addColorStop(0, random() < 0.5 ? "rgba(140,220,170,.06)" : "rgba(0,20,10,.08)");
    m.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = m;
    g.fillRect(0, 0, s, s);
  }
  g.lineWidth = 0.7;
  for (let k = 0; k < 26000; k++) {
    const x = random() * s;
    const y = random() * s;
    const a = random() * Math.PI;
    const l = 1.5 + random() * 3.5;
    g.strokeStyle = random() < 0.5 ? `rgba(150,225,180,${0.05 + random() * 0.08})` : `rgba(0,25,12,${0.06 + random() * 0.1})`;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    g.stroke();
  }
}

/** Leather: dark with a fine pebble grain, and two rows of stitches along its length. */
function leather(g: CanvasRenderingContext2D, s: number): void {
  const random = noise(41);
  g.fillStyle = "#3a2116";
  g.fillRect(0, 0, s, s);
  for (let k = 0; k < 9000; k++) {
    g.fillStyle = `rgba(${random() < 0.5 ? "0,0,0" : "255,220,190"},${random() * 0.07})`;
    g.beginPath();
    g.arc(random() * s, random() * s, 0.8 + random() * 1.8, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = "rgba(225,195,150,.75)";
  for (let y = 4; y < s; y += 16) {
    g.fillRect(s * 0.25 - 1, y, 2, 9);
    g.fillRect(s * 0.75 - 1, y, 2, 9);
  }
}

/** The felt darkening a little towards its edge. */
function edgeShade(g: CanvasRenderingContext2D, s: number): void {
  g.lineWidth = 5;
  for (let i = 0; i < 40; i++) {
    g.strokeStyle = `rgba(0,0,0,${0.05 * (1 - i / 40)})`;
    g.strokeRect(i * 2.5, i * 2.5, s - i * 5, s - i * 5);
  }
}

/** A soft rectangle of light, for the glow the rail's strip throws on the floor. */
function lightPool(g: CanvasRenderingContext2D, s: number): void {
  g.fillStyle = "rgba(255,255,255,.04)";
  for (let i = 0; i < 40; i++) {
    const k = (i / 40) * 0.36;
    g.beginPath();
    g.roundRect((s * k) / 2, (s * k) / 2, s - s * k, s - s * k, 30);
    g.fill();
  }
}

/** The game room's rug: a honeycomb of fine lines inside a border. */
function hexRug(g: CanvasRenderingContext2D, s: number): void {
  const random = noise(31);
  g.fillStyle = "#23272d";
  g.fillRect(0, 0, s, s);
  g.strokeStyle = "#3d6f73";
  g.lineWidth = 3;
  const r = 34;
  const h = Math.sqrt(3) * r;
  for (let col = -1; col < s / (r * 1.5) + 1; col++) {
    for (let row = -1; row < s / h + 1; row++) {
      const cx = col * r * 1.5;
      const cy = row * h + (col % 2 ? h / 2 : 0);
      g.beginPath();
      for (let i = 0; i <= 6; i++) g.lineTo(cx + Math.cos((Math.PI / 3) * i) * (r - 3), cy + Math.sin((Math.PI / 3) * i) * (r - 3));
      g.stroke();
    }
  }
  g.fillStyle = "#23272d";
  g.fillRect(0, 0, s, 58);
  g.fillRect(0, s - 58, s, 58);
  g.fillRect(0, 0, 58, s);
  g.fillRect(s - 58, 0, 58, s);
  g.strokeStyle = "#b89a5a";
  g.lineWidth = 6;
  g.strokeRect(40, 40, s - 80, s - 80);
  g.strokeStyle = "#3d6f73";
  g.lineWidth = 3;
  g.strokeRect(56, 56, s - 112, s - 112);
  for (let k = 0; k < 24000; k++) {
    g.fillStyle = `rgba(0,0,0,${random() * 0.12})`;
    g.fillRect(random() * s, random() * s, 1, 3);
  }
}

/** Painted plaster: one colour, a faint trowel mottle. */
function plaster(base: string) {
  return (g: CanvasRenderingContext2D, s: number) => {
    const random = noise(53);
    g.fillStyle = base;
    g.fillRect(0, 0, s, s);
    for (let k = 0; k < 60; k++) {
      const x = random() * s;
      const y = random() * s;
      const r = 20 + random() * 70;
      const m = g.createRadialGradient(x, y, 0, x, y, r);
      m.addColorStop(0, `rgba(${random() < 0.5 ? "0,0,0" : "255,255,255"},.035)`);
      m.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = m;
      g.fillRect(0, 0, s, s);
    }
  };
}

/** Walnut panelling: upright boards with a moulded rail along the top and raised panels. */
function wainscot(g: CanvasRenderingContext2D, s: number): void {
  boards("#4a2e1b", "rgba(10,5,2,.8)", 6, 0.25, 61)(g, s);
  g.fillStyle = "rgba(0,0,0,.35)";
  g.fillRect(0, 0, s, 18);
  g.fillStyle = "rgba(255,220,170,.12)";
  g.fillRect(0, 18, s, 4);
  for (let i = 0; i < 3; i++) {
    const x = ((i + 0.5) * s) / 3;
    g.strokeStyle = "rgba(0,0,0,.4)";
    g.lineWidth = 5;
    g.strokeRect(x - s / 7, 60, (s / 7) * 2, s - 110);
    g.strokeStyle = "rgba(255,220,170,.1)";
    g.lineWidth = 2;
    g.strokeRect(x - s / 7 + 5, 65, (s / 7) * 2 - 10, s - 120);
  }
}

/** Spines of game boxes: pale with a band for the title, tinted by each box's colour. */
function spine(g: CanvasRenderingContext2D, s: number): void {
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, s, s);
  g.fillStyle = "#c9c9c9";
  g.fillRect(0, s * 0.35, s, s * 0.3);
  g.fillStyle = "#6c6c6c";
  for (let i = 0; i < 5; i++) g.fillRect(s * 0.12 + i * s * 0.16, s * 0.45, s * 0.1, s * 0.1);
  g.fillStyle = "#8d8d8d";
  g.fillRect(0, 0, s, s * 0.06);
  g.fillRect(0, s * 0.94, s, s * 0.06);
}

/** Three posters: a dragon over the mountains at dusk, a castle under the moon, an old map of hexes. */
function poster(kind: number) {
  return (g: CanvasRenderingContext2D, s: number) => {
    const random = noise(70 + kind);
    if (kind === 0) {
      const sky = g.createLinearGradient(0, 0, 0, s);
      sky.addColorStop(0, "#2b1d3a");
      sky.addColorStop(0.6, "#c4583a");
      sky.addColorStop(1, "#f0b45a");
      g.fillStyle = sky;
      g.fillRect(0, 0, s, s);
      g.fillStyle = "#1b1420";
      g.beginPath();
      g.moveTo(0, s);
      for (let x = 0; x <= s; x += s / 8) g.lineTo(x, s * (0.62 + random() * 0.2));
      g.lineTo(s, s);
      g.fill();
      g.beginPath();
      g.moveTo(s * 0.3, s * 0.32);
      g.quadraticCurveTo(s * 0.45, s * 0.12, s * 0.5, s * 0.3);
      g.quadraticCurveTo(s * 0.62, s * 0.1, s * 0.78, s * 0.26);
      g.quadraticCurveTo(s * 0.6, s * 0.28, s * 0.56, s * 0.36);
      g.quadraticCurveTo(s * 0.5, s * 0.42, s * 0.36, s * 0.4);
      g.fill();
    } else if (kind === 1) {
      g.fillStyle = "#16263a";
      g.fillRect(0, 0, s, s);
      g.fillStyle = "#e8e2c8";
      g.beginPath();
      g.arc(s * 0.72, s * 0.22, s * 0.08, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#0b1420";
      g.beginPath();
      g.ellipse(s / 2, s * 1.05, s * 0.7, s * 0.35, 0, 0, Math.PI * 2);
      g.fill();
      for (const [x, w, h] of [[0.3, 0.1, 0.3], [0.42, 0.18, 0.22], [0.62, 0.09, 0.34]] as const) {
        g.fillRect(s * x, s * (0.72 - h), s * w, s * h);
        for (let k = 0; k < 3; k++) g.fillRect(s * x + (k * s * w) / 3, s * (0.69 - h), (s * w) / 5, s * 0.04);
      }
      g.fillStyle = "#f2c66b";
      g.fillRect(s * 0.47, s * 0.58, s * 0.02, s * 0.04);
      g.fillRect(s * 0.65, s * 0.5, s * 0.02, s * 0.04);
    } else {
      g.fillStyle = "#e8d8b0";
      g.fillRect(0, 0, s, s);
      const r = s / 14;
      const h = Math.sqrt(3) * r;
      const fills = ["#9cbf74", "#6f9a56", "#7fa7c4", "#c9b48a"];
      for (let c = 0; c < 12; c++) {
        for (let q = 0; q < 9; q++) {
          const cx = s * 0.08 + c * r * 1.5;
          const cy = s * 0.1 + q * h + (c % 2 ? h / 2 : 0);
          g.fillStyle = fills[Math.floor(random() * 4)]!;
          g.beginPath();
          for (let i = 0; i < 6; i++) g.lineTo(cx + Math.cos((Math.PI / 3) * i) * r * 0.96, cy + Math.sin((Math.PI / 3) * i) * r * 0.96);
          g.fill();
        }
      }
      g.strokeStyle = "#6b4a24";
      g.lineWidth = 10;
      g.strokeRect(5, 5, s - 10, s - 10);
    }
  };
}

/** A city at night through the window: stars, towers and their lit windows. */
function city(g: CanvasRenderingContext2D, s: number): void {
  const random = noise(5);
  const sky = g.createLinearGradient(0, 0, 0, s);
  sky.addColorStop(0, "#0b1426");
  sky.addColorStop(1, "#33405e");
  g.fillStyle = sky;
  g.fillRect(0, 0, s, s);
  for (let i = 0; i < 60; i++) {
    g.fillStyle = `rgba(255,255,240,${random() * 0.8})`;
    g.fillRect(random() * s, random() * s * 0.35, 1.5, 1.5);
  }
  for (let x = 0; x < s; ) {
    const w = 30 + random() * 60;
    const h = s * (0.25 + random() * 0.45);
    g.fillStyle = `rgb(${12 + random() * 10},${16 + random() * 10},${26 + random() * 12})`;
    g.fillRect(x, s - h, w, h);
    for (let wy = s - h + 8; wy < s - 6; wy += 12) {
      for (let wx = x + 5; wx < x + w - 6; wx += 10) {
        if (random() < 0.35) {
          g.fillStyle = random() < 0.8 ? "rgba(255,210,140,.85)" : "rgba(170,210,255,.8)";
          g.fillRect(wx, wy, 5, 6);
        }
      }
    }
    x += w + 2;
  }
}

/** The game room's textures, painted once and kept. */
let painting: ReturnType<typeof paintAll> | null = null;
function paintAll() {
  return {
    ...sharedArt(),
    felt: painted(512, baize),
    walnut: painted(512, boards("#5a3720", "rgba(15,7,3,.6)", 3, 0.3, 17)),
    leather: painted(256, leather),
    shade: painted(512, edgeShade, false),
    pool: painted(256, lightPool, false),
    floor: painted(1024, boards("#3a2a1f", "rgba(6,3,2,.85)", 8, 0.25, 13)),
    rug: painted(1024, hexRug, false),
    plaster: painted(256, plaster("#2c3644")),
    ceiling: painted(256, plaster("#1b2028")),
    wainscot: painted(512, wainscot),
    spine: painted(128, spine, false),
    posters: [0, 1, 2].map((k) => painted(256, poster(k), false)),
    city: painted(512, city, false),
  };
}
const art = () => (painting ??= paintAll());

/** Gives every corner of a geometry one colour, so differently coloured parts can share a mesh. */
function tinted(g: BufferGeometry, colour: string): BufferGeometry {
  const c = new Color(colour);
  const count = g.getAttribute("position").count;
  const colours = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) c.toArray(colours, i * 3);
  g.setAttribute("color", new Float32BufferAttribute(colours, 3));
  return g;
}

/** The meshes of merged parts, each with its material; `shadows` lets them cast and take shadows. */
function Merged({ geometries, materials, shadows }: { geometries: Map<string, BufferGeometry>; materials: Record<string, MeshStandardMaterial | MeshBasicMaterial>; shadows: boolean }) {
  return (
    <>
      {[...geometries].map(([key, g]) => (
        <mesh key={key} geometry={g} material={materials[key]} raycast={() => null} userData={shadows ? undefined : { noShadow: true }} />
      ))}
    </>
  );
}

// ---- The table ------------------------------------------------------------------------------

function FeltTable({ layout }: { layout: TableLayout }) {
  const t = layout.table;
  const W = t.maxX - t.minX;
  const D = t.maxZ - t.minZ;
  const made = useMemo(() => {
    const a = art();
    const parts = new Parts();
    const glow = new Parts();
    // The felt, a step below the lip, darkening a little towards its edge.
    parts.add("felt", repeatUv(new PlaneGeometry(W, D), W / 9, D / 9), [0, -0.03, 0], [-Math.PI / 2, 0, 0]);
    glow.add("shade", new PlaneGeometry(W, D), [0, -0.025, 0], [-Math.PI / 2, 0, 0]);
    // The lip round the felt, with a brass inlay along its top.
    for (const [w, d, x, z] of [[W + LIP * 2, LIP, 0, D / 2 + LIP / 2], [W + LIP * 2, LIP, 0, -D / 2 - LIP / 2], [LIP, D, W / 2 + LIP / 2, 0], [LIP, D, -W / 2 - LIP / 2, 0]] as const) {
      parts.add("walnut", repeatUv(new BoxGeometry(w, STEP + 1.6, d), Math.max(w, d) / 14, 1), [x, (STEP - 1.6) / 2 - 0.02, z]);
      parts.add("brass", new BoxGeometry(w > d ? w : 0.14, 0.02, w > d ? 0.14 : d), [x, STEP - 0.01, z]);
    }
    // The rail: walnut with a padded leather armrest along each side.
    const outW = W / 2 + LIP;
    const outD = D / 2 + LIP;
    for (const [len, x, z, alongX] of [[W + LIP * 2, 0, outD + RAIL / 2, true], [W + LIP * 2, 0, -outD - RAIL / 2, true], [D + LIP * 2, outW + RAIL / 2, 0, false], [D + LIP * 2, -outW - RAIL / 2, 0, false]] as const) {
      parts.add("walnut", repeatUv(new BoxGeometry(alongX ? len : RAIL, 2.3, alongX ? RAIL : len), len / 14, 1), [x, RAIL_TOP - 1.55, z]);
      parts.add("leather", repeatUv(new CapsuleGeometry(1.05, len - 2.1, 6, 16), 1, len / 6), [x, RAIL_TOP - 0.2, z], alongX ? [0, 0, Math.PI / 2] : [Math.PI / 2, 0, 0], alongX ? [0.62, 1, 1.4] : [1.4, 1, 0.62]);
      // The warm strip under the rail's outer edge.
      glow.add("strip", new BoxGeometry(alongX ? len + RAIL * 2 : 0.25, 0.12, alongX ? 0.25 : len), alongX ? [0, -2, Math.sign(z) * (outD + RAIL - 0.4)] : [Math.sign(x) * (outW + RAIL - 0.4), -2, 0]);
    }
    // A corner block at each corner, with a steel-rimmed cup holder; one holds a can.
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const x = sx * (outW + RAIL / 2);
        const z = sz * (outD + RAIL / 2);
        parts.add("walnut", repeatUv(new BoxGeometry(RAIL, 2.5, RAIL), 0.3, 0.3), [x, RAIL_TOP - 1.25, z]);
        parts.add("steel", new TorusGeometry(1.0, 0.13, 8, 32), [x, RAIL_TOP + 0.02, z], [Math.PI / 2, 0, 0]);
        parts.add("hole", new CircleGeometry(1.0, 32), [x, RAIL_TOP + 0.01, z], [-Math.PI / 2, 0, 0]);
        if (sx === 1 && sz === -1) {
          parts.add("can", new CylinderGeometry(0.9, 0.9, 3.4, 24), [x, RAIL_TOP + 0.4, z]);
          parts.add("steel", new CylinderGeometry(0.8, 0.9, 0.2, 24), [x, RAIL_TOP + 2.2, z]);
        }
      }
    }
    // The apron, thick tapered legs on steel feet, and the strip's light on the floor.
    const apronW = W + LIP * 2 + RAIL * 2 - 2;
    const apronD = D + LIP * 2 + RAIL * 2 - 2;
    parts.add("walnut", repeatUv(new BoxGeometry(apronW, 3.2, apronD), apronW / 16, 1), [0, -3.4, 0]);
    const legHeight = -5 - FLOOR - 0.6;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const at = [sx * (apronW / 2 - 1.6), sz * (apronD / 2 - 1.6)] as const;
        parts.add("walnut", new CylinderGeometry(1.7, 1.15, legHeight, 4), [at[0], -5 - legHeight / 2, at[1]], [0, Math.PI / 4, 0]);
        parts.add("steel", new BoxGeometry(1.9, 0.6, 1.9), [at[0], FLOOR + 0.3, at[1]]);
      }
    }
    glow.add("pool", new PlaneGeometry(apronW + 22, apronD + 22), [0, FLOOR + 0.12, 0], [-Math.PI / 2, 0, 0]);
    const materials = {
      felt: new MeshStandardMaterial({ map: a.felt, roughness: 1 }),
      walnut: new MeshStandardMaterial({ map: a.walnut, color: "#b08a68", roughness: 0.42 }),
      brass: new MeshStandardMaterial({ color: "#c09a52", metalness: 0.85, roughness: 0.3 }),
      leather: new MeshStandardMaterial({ map: a.leather, color: "#c08a7a", roughness: 0.5 }),
      steel: new MeshStandardMaterial({ color: "#b9bec4", metalness: 0.9, roughness: 0.25 }),
      hole: new MeshStandardMaterial({ color: "#0e0b09", roughness: 1 }),
      can: new MeshStandardMaterial({ color: "#b8322a", metalness: 0.6, roughness: 0.3 }),
    };
    const glowMaterials = {
      shade: new MeshBasicMaterial({ map: a.shade, transparent: true, depthWrite: false }),
      strip: new MeshBasicMaterial({ color: "#ffd9a0" }),
      pool: new MeshBasicMaterial({ map: a.pool, color: "#ffc884", transparent: true, opacity: 0.55, blending: AdditiveBlending, depthWrite: false }),
    };
    return { geometries: parts.merged(), materials, glows: { geometries: glow.merged(), materials: glowMaterials } };
  }, [W, D]);
  useEffect(
    () => () => {
      disposeAll(made);
      disposeAll(made.glows);
    },
    [made],
  );
  return (
    <group position={[(t.minX + t.maxX) / 2, 0, (t.minZ + t.maxZ) / 2]}>
      <Merged geometries={made.geometries} materials={made.materials} shadows />
      <Merged geometries={made.glows.geometries} materials={made.glows.materials} shadows={false} />
    </group>
  );
}

// ---- Decorations ----------------------------------------------------------------------------

/** One decoration's parts, built in its own frame (x across, z deep, on the table top), then scaled, turned and stood at its spot. */
function decorParts(spot: DecorSpot, parts: Parts): void {
  const frame = new Matrix4().compose(new Vector3(spot.x, 0, spot.z), new Quaternion().setFromEuler(new Euler(0, spot.turned ? Math.PI / 2 : 0, 0)), new Vector3(spot.scale, spot.scale, spot.scale));
  const add = (key: string, g: BufferGeometry, at: readonly [number, number, number], turn: readonly [number, number, number] = [0, 0, 0], size: readonly [number, number, number] = [1, 1, 1]) => {
    g.applyMatrix4(new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(...turn)), new Vector3(...size)));
    g.applyMatrix4(frame);
    parts.add(key, g, [0, 0, 0]);
  };
  switch (spot.id) {
    case "rulebook":
      add("bookPages", new BoxGeometry(5.2, 0.7, 7), [0, 0.35, 0]);
      add("bookCover", new PlaneGeometry(5.2, 7), [0, 0.71, 0], [-Math.PI / 2, 0, 0]);
      break;
    case "diceTower":
      // A dice tower built like a castle keep, with a little walled tray in front.
      add("wood", new BoxGeometry(4.2, 0.3, 4.2), [0, 0.15, 0]);
      add("lining", new BoxGeometry(3.8, 0.06, 2.0), [0, 0.33, 0.9]);
      for (const [w, d, x, z] of [[4.2, 0.3, 0, 1.95], [0.3, 2.3, 1.95, 0.95], [0.3, 2.3, -1.95, 0.95]] as const) add("wood", new BoxGeometry(w, 0.9, d), [x, 0.6, z]);
      add("wood", new BoxGeometry(3.4, 6.2, 2.2), [0, 3.4, -0.95]);
      add("hole", new BoxGeometry(1.6, 1.4, 0.1), [0, 1.0, 0.16]);
      for (const [x, z] of [[-1.4, -1.75], [0, -1.75], [1.4, -1.75], [-1.4, -0.2], [1.4, -0.2]] as const) add("wood", new BoxGeometry(0.6, 0.7, 0.4), [x, 6.85, z]);
      add("dice", dieGeometry(0.85), [0.6, 0.8, 1.0], [0, 0.5, 0]);
      break;
    case "hexTray":
      // A six-sided tray, felt inside a walnut wall.
      add("wood", new CylinderGeometry(3.0, 3.0, 0.25, 6), [0, 0.13, 0]);
      add("lining", new CylinderGeometry(2.7, 2.7, 0.06, 6), [0, 0.29, 0]);
      add("wood", lathe([[2.7, 0], [3.0, 0], [3.0, 1.0], [2.7, 1.0], [2.7, 0]], 6), [0, 0, 0]);
      for (const [x, z, r] of [[-1.0, -0.6, 0.4], [0.6, 0.7, 1.1], [1.0, -0.9, 2.3]] as const) add("dice", dieGeometry(0.85), [x, 0.75, z], [0, r, 0]);
      break;
    case "mug":
      add("glaze", lathe([[0, 0], [1.25, 0], [1.35, 0.3], [1.4, 3.2], [1.3, 3.2], [1.25, 0.5], [0, 0.5]], 28), [-0.4, 0, 0]);
      add("glaze", new TorusGeometry(0.75, 0.2, 8, 18, Math.PI), [0.95, 1.75, 0], [0, 0, -Math.PI / 2]);
      add("coffee", new CircleGeometry(1.25, 28), [-0.4, 2.8, 0], [-Math.PI / 2, 0, 0]);
      break;
    case "tokens": {
      // A glass bowl of coloured glass tokens.
      add("glass", lathe([[0, 0], [0.9, 0], [1.4, 0.4], [1.65, 1.1], [1.55, 1.1], [1.3, 0.45], [0, 0.12]], 28), [0, 0, 0]);
      const random = noise(77);
      for (let i = 0; i < 14; i++) {
        const a = random() * Math.PI * 2;
        const r = random() * 1.0;
        add("beads", tinted(new SphereGeometry(0.32, 10, 6), MINI_COLOURS[i % MINI_COLOURS.length]!), [Math.cos(a) * r, 0.35 + (i > 8 ? 0.25 : 0), Math.sin(a) * r], [0, 0, 0], [1, 0.45, 1]);
      }
      break;
    }
    case "scorePad":
      add("pad", new BoxGeometry(4.2, 0.25, 6), [-0.2, 0.12, 0]);
      add("pencil", new CylinderGeometry(0.15, 0.15, 5.6, 6), [2.0, 0.2, 0], [Math.PI / 2, 0, 0]);
      break;
  }
}

function FeltDecor({ layout }: { layout: TableLayout }) {
  const made = useMemo(() => {
    const a = art();
    const parts = new Parts();
    for (const spot of placeDecor(layout, FELT_DECOR)) decorParts(spot, parts);
    const materials = {
      bookPages: new MeshStandardMaterial({ color: "#e8dcc0", roughness: 0.9 }),
      bookCover: new MeshStandardMaterial({ map: a.cover, roughness: 0.6 }),
      wood: new MeshStandardMaterial({ color: "#6a4228", roughness: 0.5 }),
      lining: new MeshStandardMaterial({ color: "#7a1f2b", roughness: 1 }),
      hole: new MeshStandardMaterial({ color: "#1a0f08", roughness: 1 }),
      dice: new MeshStandardMaterial({ map: a.dice, roughness: 0.35 }),
      glaze: new MeshStandardMaterial({ color: "#2f6f78", roughness: 0.3 }),
      coffee: new MeshStandardMaterial({ color: "#3a2212", roughness: 0.15 }),
      glass: new MeshStandardMaterial({ color: "#d8eef0", roughness: 0.05, transparent: true, opacity: 0.45 }),
      beads: new MeshStandardMaterial({ vertexColors: true, roughness: 0.1 }),
      pad: new MeshStandardMaterial({ map: a.pad, roughness: 0.9 }),
      pencil: new MeshStandardMaterial({ color: "#d9a520", roughness: 0.6 }),
    };
    return { geometries: parts.merged(), materials };
  }, [layout]);
  useEffect(() => () => disposeAll(made), [made]);
  return <Merged geometries={made.geometries} materials={made.materials} shadows />;
}

// ---- The room -------------------------------------------------------------------------------

/** Turns local x and z of a thing standing against a wall into the room's, from where it stands and which way it faces. */
const placer = (x: number, z: number, ry: number) => (lx: number, ly: number, lz: number): [number, number, number] => [x + Math.cos(ry) * lx + Math.sin(ry) * lz, ly, z - Math.sin(ry) * lx + Math.cos(ry) * lz];

/** A cube shelf of game boxes, `cols` by `rows` cubbies, standing on the floor against a wall. */
function shelfUnit(parts: Parts, boxes: { matrix: Matrix4; colour: string }[], x: number, z: number, ry: number, cols: number, rows: number, seed: number): void {
  const at = placer(x, z, ry);
  const t = 1.2;
  const depth = 11;
  const W = cols * CUBBY + t;
  const H = rows * CUBBY + t;
  for (let r = 0; r <= rows; r++) parts.add("shelf", new BoxGeometry(W, t, depth), at(0, FLOOR + r * CUBBY + t / 2, depth / 2), [0, ry, 0]);
  for (let c = 0; c <= cols; c++) parts.add("shelf", new BoxGeometry(t, H, depth), at(-W / 2 + c * CUBBY + t / 2, FLOOR + H / 2, depth / 2), [0, ry, 0]);
  parts.add("shelfBack", new BoxGeometry(W, H, 0.4), at(0, FLOOR + H / 2, 0.2), [0, ry, 0]);
  // The games: some stand with their spines out, some lie in stacks.
  const random = noise(seed);
  const turn = new Quaternion().setFromEuler(new Euler(0, ry, 0));
  const box = (bx: number, by: number, w: number, h: number, d: number) =>
    boxes.push({ matrix: new Matrix4().compose(new Vector3(...at(bx, FLOOR + by, 0.4 + d / 2)), turn, new Vector3(w, h, d)), colour: BOX_COLOURS[Math.floor(random() * BOX_COLOURS.length)]! });
  const inner = CUBBY - t;
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      const left = -W / 2 + c * CUBBY + t;
      const bottom = r * CUBBY + t;
      if (random() < 0.12) continue;
      if (random() < 0.55) {
        let along = left + 0.3;
        for (;;) {
          const thick = 1.4 + random() * 1.6;
          const h = inner * (0.7 + random() * 0.25);
          if (along + thick > left + inner - 0.3) break;
          box(along + thick / 2, bottom + h / 2, thick, h, depth * (0.7 + random() * 0.2));
          along += thick + 0.05;
        }
      } else {
        let y = bottom;
        const n = 1 + Math.floor(random() * 4);
        for (let i = 0; i < n; i++) {
          const h = 1.6 + random() * 1.6;
          box(left + inner / 2 + (random() - 0.5), y + h / 2, inner * (0.75 + random() * 0.2), h, depth * (0.7 + random() * 0.2));
          y += h + 0.02;
        }
      }
    }
  }
}

/** A tall glass cabinet of painted miniatures, lit from inside. */
function cabinet(parts: Parts, minis: { matrix: Matrix4; colour: string }[], x: number, z: number): PointLight {
  const W = 30;
  const H = 64;
  const d = 10;
  parts.add("shelf", new BoxGeometry(W, 4, d), [x, FLOOR + 2, z + d / 2]);
  parts.add("shelf", new BoxGeometry(W, 2, d), [x, FLOOR + H - 1, z + d / 2]);
  for (const sx of [-1, 1]) parts.add("shelf", new BoxGeometry(1.2, H, d), [x + sx * (W / 2 - 0.6), FLOOR + H / 2, z + d / 2]);
  parts.add("cabinetBack", new BoxGeometry(W, H, 0.4), [x, FLOOR + H / 2, z + 0.2]);
  parts.add("glass", new PlaneGeometry(W - 2.4, H - 6), [x, FLOOR + H / 2 + 1, z + d]);
  const random = noise(88);
  for (let s = 0; s < 3; s++) {
    const y = FLOOR + 8 + s * 18;
    parts.add("glass", new BoxGeometry(W - 2.4, 0.3, d - 1), [x, y, z + d / 2]);
    parts.add("led", new BoxGeometry(W - 3, 0.15, 0.3), [x, y + 16.5, z + d - 1.2]);
    for (let k = 0; k < 9; k++) {
      const at = new Vector3(x - W / 2 + 3 + k * ((W - 6) / 8), y + 0.15, z + d / 2 + (k % 2 ? -1.2 : 1.2));
      minis.push({ matrix: new Matrix4().compose(at, new Quaternion(), new Vector3(1.2, 1.2, 1.2)), colour: MINI_COLOURS[Math.floor(random() * MINI_COLOURS.length)]! });
    }
  }
  const light = new PointLight("#dbe9ff", 160, 60, 1.4);
  light.position.set(x, FLOOR + H * 0.6, z + d + 4);
  return light;
}

/** A framed poster with a small brass picture light over it, on the wall facing `ry`. */
function framed(parts: Parts, key: string, x: number, y: number, z: number, ry: number, w: number, h: number): void {
  const at = placer(x, z, ry);
  parts.add("frame", new BoxGeometry(w + 2, h + 2, 0.8), at(0, y, 0.4), [0, ry, 0]);
  parts.add(key, new PlaneGeometry(w, h), at(0, y, 0.85), [0, ry, 0]);
  parts.add("brass", new BoxGeometry(w * 0.5, 0.6, 1.2), at(0, y + h / 2 + 2, 1.4), [0, ry, 0]);
}

/**
 * The brass ring chandelier, hung from the ceiling at `ceil`: its parts, where its bulbs are, and its
 * light. It is drawn `CHANDELIER_SCALE` times its built size.
 */
function chandelier(parts: Parts, x: number, z: number, ceil: number): { bulbs: number[]; light: PointLight } {
  const k = CHANDELIER_SCALE;
  const p = (lx: number, ly: number, lz: number): [number, number, number] => [x + lx * k, ceil + ly * k, z + lz * k];
  const size: [number, number, number] = [k, k, k];
  parts.add("brass", new CylinderGeometry(2.2, 2.2, 0.6, 24), p(0, -0.3, 0), [0, 0, 0], size);
  parts.add("brass", new CylinderGeometry(0.3, 0.3, 4, 8), p(0, -2.6, 0), [0, 0, 0], size);
  parts.add("brass", new SphereGeometry(1.6, 20, 14), p(0, -5.4, 0), [0, 0, 0], size);
  parts.add("brass", new TorusGeometry(11, 0.45, 10, 64), p(0, -6.2, 0), [Math.PI / 2, 0, 0], size);
  parts.add("brass", new TorusGeometry(6, 0.3, 8, 48), p(0, -6.8, 0), [Math.PI / 2, 0, 0], size);
  const bulbs: number[] = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const cx = Math.cos(a) * 11;
    const cz = Math.sin(a) * 11;
    parts.add("brass", new CylinderGeometry(0.22, 0.22, 11, 6), p(cx / 2, -5.9, cz / 2), [0, -a, Math.PI / 2], size);
    parts.add("brass", new CylinderGeometry(0.7, 0.9, 1.2, 14), p(cx, -5.6, cz), [0, 0, 0], size);
    parts.add("wax", new CylinderGeometry(0.35, 0.35, 1.6, 10), p(cx, -4.2, cz), [0, 0, 0], size);
    parts.add("bulb", new SphereGeometry(0.55, 12, 10), p(cx, -2.9, cz), [0, 0, 0], [k, k * 1.35, k]);
    bulbs.push(...p(cx, -2.9, cz));
  }
  const light = new PointLight("#ffdcae", CHANDELIER_LIGHT, 0, 1);
  light.position.set(...p(0, -5, 0));
  return { bulbs, light };
}

function GameRoom({ layout }: { layout: TableLayout }) {
  const t = layout.table;
  const cx = (t.minX + t.maxX) / 2;
  const cz = (t.minZ + t.maxZ) / 2;
  const tw = t.maxX - t.minX;
  const td = t.maxZ - t.minZ;
  // The board's span, from the mat round it, sets how far the camera may pull back: the room holds it.
  const span = Math.max(layout.mat.maxX - layout.mat.minX, layout.mat.maxZ - layout.mat.minZ) - 4;
  const reach = furthestCamera(span);
  const camera = useThree((s) => s.camera);
  const made = useMemo(() => {
    const a = art();
    const RX = Math.max(tw / 2 + 95, reach + 15);
    const RZ = Math.max(td / 2 + 75, reach + 15);
    // The ceiling is high enough for the chandelier to hang wholly above the camera's furthest view.
    const CEIL = Math.max(92, reach + CHANDELIER_DROP + 4);
    const H = CEIL - FLOOR;
    const parts = new Parts();
    parts.add("floor", repeatUv(new PlaneGeometry(RX * 2, RZ * 2), RX / 20, RZ / 20), [0, FLOOR, 0], [-Math.PI / 2, 0, 0]);
    parts.add("rug", new PlaneGeometry(tw + 40, td + 34), [0, FLOOR + 0.05, 0], [-Math.PI / 2, 0, 0]);
    const wall = (w: number, x: number, z: number, ry: number) => {
      parts.add("plaster", repeatUv(new PlaneGeometry(w, H), w / 50, H / 50), [x, (CEIL + FLOOR) / 2, z], [0, ry, 0]);
      parts.add("wainscot", repeatUv(new PlaneGeometry(w, 28), w / 40, 1), [x + Math.sin(ry) * 0.3, FLOOR + 14, z + Math.cos(ry) * 0.3], [0, ry, 0]);
    };
    wall(RX * 2, 0, -RZ, 0);
    wall(RX * 2, 0, RZ, Math.PI);
    wall(RZ * 2, -RX, 0, Math.PI / 2);
    wall(RZ * 2, RX, 0, -Math.PI / 2);
    parts.add("ceiling", repeatUv(new PlaneGeometry(RX * 2, RZ * 2), 6, 4), [0, CEIL, 0], [Math.PI / 2, 0, 0]);
    // The far wall: two shelves of games and the miniatures cabinet.
    const boxes: { matrix: Matrix4; colour: string }[] = [];
    const minis: { matrix: Matrix4; colour: string }[] = [];
    shelfUnit(parts, boxes, -RX * 0.55, -RZ, 0, 4, 4, 3);
    shelfUnit(parts, boxes, -RX * 0.1, -RZ, 0, 4, 4, 4);
    const cabinetLight = cabinet(parts, minis, RX * 0.4, -RZ);
    // The left wall: three framed posters.
    for (let k = 0; k < 3; k++) framed(parts, `poster${k}`, -RX + 0.2, FLOOR + 52, (k - 1) * 42, Math.PI / 2, 24, 32);
    // The right wall: a tall window on the city at night, and a plant in the corner.
    const win = placer(RX - 0.5, 10, -Math.PI / 2);
    parts.add("city", new PlaneGeometry(56, 44), win(0, FLOOR + 50, 0.1), [0, -Math.PI / 2, 0]);
    for (const [w, h, x, y] of [[58, 1.6, 0, 22], [58, 1.6, 0, -22], [1.6, 46, 28, 0], [1.6, 46, -28, 0], [1, 44, -9.3, 0], [1, 44, 9.3, 0]] as const) parts.add("metal", new BoxGeometry(w, h, 1.6), win(x, FLOOR + 50 + y, 0.8), [0, -Math.PI / 2, 0]);
    parts.add("shelf", new BoxGeometry(62, 1.2, 4), win(0, FLOOR + 26.5, 2), [0, -Math.PI / 2, 0]);
    const moon = new SpotLight("#8fa8d8", 700, 300, 0.5, 0.7, 1.2);
    moon.position.set(RX - 2, FLOOR + 55, 10);
    const moonTarget = new Object3D();
    moonTarget.position.set(RX - 120, FLOOR, 0);
    moon.target = moonTarget;
    parts.add("pot", lathe([[0, 0], [4.5, 0], [6, 12], [6.3, 12.6], [0, 12.6]], 24), [RX - 16, FLOOR, RZ - 16]);
    const random = noise(91);
    for (let k = 0; k < 14; k++) {
      const a = random() * Math.PI * 2;
      const r = random() * 4;
      parts.add("leaf", tinted(new SphereGeometry(4, 10, 8), k % 2 ? "#2f6b34" : "#3f8a46"), [RX - 16 + Math.cos(a) * r, FLOOR + 16 + random() * 14, RZ - 16 + Math.sin(a) * r], [random() - 0.5, a, random() - 0.5], [0.5, 1.4, 0.3]);
    }
    // The near wall, behind where the players usually sit: one more shelf.
    shelfUnit(parts, boxes, RX * 0.35, RZ, Math.PI, 3, 4, 5);
    // The chandelier over the table: the room's one light.
    const lamp = chandelier(parts, 0, 0, CEIL);
    const materials = {
      floor: new MeshStandardMaterial({ map: a.floor, roughness: 0.55 }),
      rug: new MeshStandardMaterial({ map: a.rug, roughness: 1 }),
      plaster: new MeshStandardMaterial({ map: a.plaster, roughness: 0.95 }),
      wainscot: new MeshStandardMaterial({ map: a.wainscot, roughness: 0.6 }),
      ceiling: new MeshStandardMaterial({ map: a.ceiling, roughness: 0.95 }),
      shelf: new MeshStandardMaterial({ color: "#3b2618", roughness: 0.6 }),
      shelfBack: new MeshStandardMaterial({ color: "#2a1b12", roughness: 0.8 }),
      cabinetBack: new MeshStandardMaterial({ color: "#1c232c", roughness: 0.8 }),
      glass: new MeshStandardMaterial({ color: "#cfe6ee", roughness: 0.05, transparent: true, opacity: 0.12, depthWrite: false }),
      led: new MeshBasicMaterial({ color: "#eaf4ff" }),
      frame: new MeshStandardMaterial({ color: "#1d1612", roughness: 0.4 }),
      poster0: new MeshStandardMaterial({ map: a.posters[0]!, roughness: 0.7 }),
      poster1: new MeshStandardMaterial({ map: a.posters[1]!, roughness: 0.7 }),
      poster2: new MeshStandardMaterial({ map: a.posters[2]!, roughness: 0.7 }),
      brass: new MeshStandardMaterial({ color: "#c09a52", metalness: 0.85, roughness: 0.3 }),
      city: new MeshBasicMaterial({ map: a.city }),
      metal: new MeshStandardMaterial({ color: "#15181c", metalness: 0.6, roughness: 0.5 }),
      pot: new MeshStandardMaterial({ color: "#b0603a", roughness: 0.8 }),
      leaf: new MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }),
      wax: new MeshStandardMaterial({ color: "#f1e8d6", roughness: 0.6 }),
      bulb: new MeshStandardMaterial({ color: "#fff4dc", emissive: "#ffd394", emissiveIntensity: 2.2 }),
    };
    // The game boxes and the miniatures: one instanced mesh each, every one in its own colour.
    const instanced = (geometry: BufferGeometry, material: MeshStandardMaterial, list: { matrix: Matrix4; colour: string }[]) => {
      const mesh = new InstancedMesh(geometry, material, list.length);
      const colour = new Color();
      list.forEach((b, i) => {
        mesh.setMatrixAt(i, b.matrix);
        mesh.setColorAt(i, colour.set(b.colour));
      });
      mesh.userData.noShadow = true;
      mesh.raycast = () => {};
      return mesh;
    };
    const figure = mergeGeometries([
      new CylinderGeometry(0.75, 0.8, 0.3, 14).translate(0, 0.15, 0),
      new CapsuleGeometry(0.42, 1.2, 4, 8).translate(0, 1.2, 0),
      new SphereGeometry(0.34, 10, 8).translate(0, 2.25, 0),
      new BoxGeometry(0.12, 2.6, 0.12).translate(0.55, 1.6, 0),
    ])!;
    const games = instanced(new BoxGeometry(1, 1, 1), new MeshStandardMaterial({ map: a.spine, roughness: 0.6 }), boxes);
    const miniatures = instanced(figure, new MeshStandardMaterial({ roughness: 0.5 }), minis);
    // The bulbs' halos, one point cloud, and a soft glow round the whole chandelier.
    const bulbGeometry = new BufferGeometry();
    bulbGeometry.setAttribute("position", new Float32BufferAttribute(lamp.bulbs, 3));
    const halos = new Points(bulbGeometry, new PointsMaterial({ map: a.glow, color: "#ffe2b8", size: BULB_GLOW, transparent: true, depthWrite: false, blending: AdditiveBlending, opacity: 0.6 }));
    const aura = new Sprite(new SpriteMaterial({ map: a.glow, color: "#ffe2b8", blending: AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.22 }));
    aura.scale.set(60 * CHANDELIER_SCALE, 60 * CHANDELIER_SCALE, 1);
    aura.position.copy(lamp.light.position);
    return { geometries: parts.merged(), materials, games, miniatures, halos, aura, lights: [lamp.light, cabinetLight, moon, moonTarget] };
  }, [tw, td, reach]);
  useEffect(
    () => () => {
      disposeAll(made);
      for (const mesh of [made.games, made.miniatures]) {
        mesh.geometry.dispose();
        (mesh.material as MeshStandardMaterial).dispose();
        mesh.dispose();
      }
      made.halos.geometry.dispose();
      (made.halos.material as PointsMaterial).dispose();
      made.aura.material.dispose();
    },
    [made],
  );
  // A point's size is measured against the view's height, not in world units: this keeps the bulbs'
  // halos BULB_GLOW wide whatever the camera's angle of view.
  useFrame(() => {
    const view = (camera as { fov?: number }).fov;
    if (view) (made.halos.material as PointsMaterial).size = BULB_GLOW / Math.tan((view * Math.PI) / 360);
  });
  return (
    <group position={[cx, 0, cz]}>
      <Merged geometries={made.geometries} materials={made.materials} shadows={false} />
      <primitive object={made.games} />
      <primitive object={made.miniatures} />
      <primitive object={made.halos} />
      <primitive object={made.aura} />
      {made.lights.map((l, i) => (
        <primitive key={i} object={l} />
      ))}
    </group>
  );
}

// ---- The whole room -------------------------------------------------------------------------

/** The felt gaming table in its game room: the table, the decorations and the room. */
export function FeltRoom({ layout }: { layout: TableLayout }) {
  return (
    <>
      <FeltTable layout={layout} />
      <FeltDecor layout={layout} />
      <GameRoom layout={layout} />
    </>
  );
}
