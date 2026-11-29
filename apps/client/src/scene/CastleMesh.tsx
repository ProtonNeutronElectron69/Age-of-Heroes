import { DIRECTIONS, HEX_SIZE, LEVEL_HEIGHT, hexToWorld, type ScenerySpot } from "@aoh/rules";
import { useEffect, useMemo, type ReactNode } from "react";
import { BoxGeometry, CylinderGeometry, type BufferGeometry } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { cellLook, type CastleCellLook } from "./castleLayout";
import { worldUV } from "./sceneryArt";

/**
 * Castle walls, gates and ladders. Each hex of a wall or gate is one merged mesh (its body and
 * the merlons along the edges that face out), so a long wall stays cheap to draw. Posts are
 * squat towers: a plinth, a corbelled crown and taller merlons. The look follows the board:
 * textured stone in the detailed look, flat colours in the classic one and the editor's preview.
 * Line of sight never reads these shapes: the rules see each wall hex as a solid prism.
 */

/** The world offset from a hex's centre to its neighbour in direction `i`. */
const NEIGHBOUR = DIRECTIONS.map((d) => hexToWorld(d, HEX_SIZE));
/** A castle hex fills its hex, so neighbouring hexes join into one wall and one walkway. */
const BODY = HEX_SIZE * 0.995;
const WOOD = "#7a4f2c";
/** The classic look's stone: a gate's arch matches the walls (its own colour is its door's), posts are a shade darker. */
const WALL_STONE = "#b9b6ad";
const POST_STONE = "#a9a59c";
const IRON = "#3c3f44";

/** A box of the given size, turned by `yaw` about the vertical and moved to (x, y, z). */
function box(w: number, h: number, d: number, x: number, y: number, z: number, yaw = 0): BufferGeometry {
  const g = new BoxGeometry(w, h, d);
  if (yaw) g.rotateY(yaw);
  g.translate(x, y, z);
  return g;
}

/** A hex prism (pointy-top, like the tiles) from y0 to y1, of radius r. */
function prism(r: number, y0: number, y1: number): BufferGeometry {
  const g = new CylinderGeometry(r, r, y1 - y0, 6);
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
}

/** Merlons along the open edges of a hex at height `y`: `per` to an edge, `tall` high. */
function merlons(look: CastleCellLook, y: number, tall: number, per: number, inset: number): BufferGeometry[] {
  const parts: BufferGeometry[] = [];
  look.open.forEach((open, i) => {
    if (!open) return;
    const v = NEIGHBOUR[i]!;
    const length = Math.hypot(v.x, v.z);
    const mx = (v.x / 2) * inset;
    const mz = (v.z / 2) * inset;
    // Along the edge: perpendicular to the way out.
    const tx = -v.z / length;
    const tz = v.x / length;
    const yaw = -Math.atan2(tz, tx);
    const width = (HEX_SIZE * 0.84) / (per * 2 - 1);
    for (let k = 0; k < per; k++) {
      const along = (k - (per - 1) / 2) * width * 2;
      parts.push(box(width, tall, HEX_SIZE * 0.16, mx + tx * along, y + tall / 2, mz + tz * along, yaw));
    }
  });
  return parts;
}

function merged(parts: BufferGeometry[], detailed: boolean): BufferGeometry {
  const g = mergeGeometries(parts)!;
  for (const p of parts) p.dispose();
  if (detailed) worldUV(g, 1.1);
  return g;
}

/** Owns a geometry made in render: freed when it is replaced or the piece goes. */
function useGeometry(make: () => BufferGeometry, deps: readonly unknown[]): BufferGeometry {
  const g = useMemo(make, deps);
  useEffect(() => () => g.dispose(), [g]);
  return g;
}

export interface CastleProps {
  readonly spot: ScenerySpot;
  /** How each castle hex looks (`castleLayout`); missing in the editor's preview. */
  readonly looks?: ReadonlyMap<string, CastleCellLook>;
  /** A broken gate: drawn without its door. */
  readonly open?: boolean;
  /** For a ladder: the elevation it reaches. */
  readonly ladderTop?: number;
  readonly detailed: boolean;
  /** The flat colour or textured finish, as the rest of the scenery picks it. */
  readonly stone: (color: string) => ReactNode;
  readonly flat: (color: string) => ReactNode;
  readonly handlers: object;
}

export function CastleMesh(props: CastleProps) {
  const { rules } = props.spot;
  if (rules.ladder) return <LadderMesh {...props} />;
  return (
    <>
      {props.spot.cells.map((hex) => (
        <CastleCell key={`${hex.q},${hex.r}`} {...props} look={cellLook(props.looks, hex, props.spot.placement.elevation)} at={hexToWorld(hex, HEX_SIZE)} />
      ))}
      {rules.gate && !props.open && <GateDoor {...props} />}
    </>
  );
}

/** One hex of a wall or a gate's arch, at its place on the board. */
function CastleCell({ spot, look, at, detailed, stone, handlers }: CastleProps & { look: CastleCellLook; at: { x: number; z: number } }) {
  const { placement, rules } = spot;
  const h = rules.height * LEVEL_HEIGHT;
  const from = (rules.gate?.passage ?? 0) * LEVEL_HEIGHT;
  const key = `${look.open.join()}:${look.post}:${from}:${h}:${detailed}`;
  const geometry = useGeometry(() => {
    const parts: BufferGeometry[] = [];
    const axis = look.open.findIndex((open, i) => !open && !look.open[(i + 3) % 6]);
    if (look.post || rules.gate || axis < 0) parts.push(prism(BODY, from, h));
    else {
      // A curtain wall between posts: flat faces as wide as the hexes' shared sides, under a
      // walkway that fills the hex and overhangs it a little.
      const v = NEIGHBOUR[axis]!;
      const walk = h - LEVEL_HEIGHT * 0.7;
      parts.push(box(Math.hypot(v.x, v.z), walk - from, HEX_SIZE, 0, (from + walk) / 2, 0, -Math.atan2(v.z, v.x)));
      parts.push(prism(BODY, walk, h));
    }
    if (look.post) {
      // A squat tower: a plinth, a corbelled crown, and taller merlons all round its open edges.
      parts.push(prism(BODY * 1.06, from, from + LEVEL_HEIGHT * 0.8));
      parts.push(prism(BODY * 1.08, h - LEVEL_HEIGHT * 0.5, h));
      parts.push(...merlons(look, h, LEVEL_HEIGHT * 1.5, 3, 1.04));
    } else {
      parts.push(...merlons(look, h, LEVEL_HEIGHT * 1.1, 2, 0.9));
    }
    if (rules.gate) {
      // The arch's lintel: a band under the battlements, over the passage.
      parts.push(prism(BODY * 1.02, from, from + LEVEL_HEIGHT * 0.3));
    }
    return merged(parts, detailed);
  }, [key]);
  return (
    <group position={[at.x, placement.elevation * LEVEL_HEIGHT, at.z]}>
      <mesh geometry={geometry} {...handlers}>
        {stone(look.post ? POST_STONE : rules.gate ? WALL_STONE : rules.color)}
      </mesh>
    </group>
  );
}

/**
 * A gate's door: two heavy wooden leaves across its passage, between stone jambs at each end,
 * with iron bands and a cross brace on the side that faces out.
 */
function GateDoor({ spot, detailed, stone, flat, handlers }: CastleProps) {
  const { placement, rules } = spot;
  const passage = rules.gate!.passage * LEVEL_HEIGHT;
  const [a, b] = spot.cells.map((c) => hexToWorld(c, HEX_SIZE)) as [{ x: number; z: number }, { x: number; z: number }];
  const cx = (a.x + b.x) / 2;
  const cz = (a.z + b.z) / 2;
  const yaw = -Math.atan2(b.z - a.z, b.x - a.x);
  const span = Math.hypot(b.x - a.x, b.z - a.z) * 2;
  // The out side: towards the neighbour in direction rotation + 1 (see `gateSide`).
  const out = NEIGHBOUR[((placement.rotation ?? 0) + 1) % 6]!;
  const line = { x: (b.x - a.x) / (span / 2), z: (b.z - a.z) / (span / 2) };
  const side = Math.sign(-line.z * out.x + line.x * out.z) || 1;
  const thick = HEX_SIZE * 0.14;
  const jambs = useGeometry(() => {
    const parts = [-1, 1].map((s) => box(HEX_SIZE * 0.3, passage, HEX_SIZE * 0.5, (s * span) / 2, passage / 2, 0));
    return merged(parts, detailed);
  }, [span, passage, detailed]);
  const iron = useGeometry(() => {
    const face = side * (thick / 2 + 0.01);
    const parts = [0.2, 0.5, 0.8].map((f) => box(span * 0.94, LEVEL_HEIGHT * 0.25, 0.02, 0, passage * f, face));
    const diagonal = Math.hypot(span * 0.45, passage * 0.9);
    const tilt = Math.atan2(passage * 0.9, span * 0.45);
    for (const s of [-1, 1]) {
      for (const t of [1, -1]) {
        const g = new BoxGeometry(diagonal, LEVEL_HEIGHT * 0.3, 0.02);
        g.rotateZ(t * tilt);
        g.translate((s * span) / 4, passage / 2, face);
        parts.push(g);
      }
    }
    return mergeGeometries(parts)!;
  }, [span, passage, side, thick]);
  return (
    <group position={[cx, placement.elevation * LEVEL_HEIGHT, cz]} rotation={[0, yaw, 0]}>
      <mesh geometry={jambs} {...handlers}>
        {stone("#a19d93")}
      </mesh>
      <mesh position={[0, passage / 2, 0]} {...handlers}>
        <boxGeometry args={[span * 0.94, passage, thick]} />
        {flat(WOOD)}
      </mesh>
      <mesh geometry={iron} {...handlers}>
        {flat(IRON)}
      </mesh>
    </group>
  );
}

/** A wooden ladder leaning on the face its rotation points to, from its foot up to `ladderTop`. */
function LadderMesh({ spot, ladderTop, flat, handlers }: CastleProps) {
  const { placement } = spot;
  const foot = placement.elevation;
  const top = ladderTop ?? foot + 4;
  const at = hexToWorld(placement.hex, HEX_SIZE);
  const dir = NEIGHBOUR[(placement.rotation ?? 0) % 6]!;
  const len = Math.hypot(dir.x, dir.z);
  const ux = dir.x / len;
  const uz = dir.z / len;
  const edge = len / 2;
  const rise = (top - foot) * LEVEL_HEIGHT;
  // Its foot stands out from the face; its top rests on the edge of the face.
  const lean = Math.min(HEX_SIZE * 0.5, rise * 0.18);
  const run = lean;
  const length = Math.hypot(run, rise);
  const tilt = Math.atan2(run, rise);
  const geometry = useGeometry(() => {
    const parts: BufferGeometry[] = [];
    for (const s of [-1, 1]) parts.push(box(HEX_SIZE * 0.06, length, HEX_SIZE * 0.06, s * HEX_SIZE * 0.22, length / 2, 0));
    const rungs = Math.max(1, Math.round(rise / LEVEL_HEIGHT));
    for (let i = 1; i <= rungs; i++) parts.push(box(HEX_SIZE * 0.44, HEX_SIZE * 0.04, HEX_SIZE * 0.05, 0, (length * i) / (rungs + 0.5), 0));
    return mergeGeometries(parts)!;
  }, [length, rise]);
  // In the ladder's frame: x along the face, y up the rails, leaning towards the face.
  const yaw = -Math.atan2(uz, ux) + Math.PI / 2;
  return (
    <group position={[at.x + ux * (edge - run - 0.04), foot * LEVEL_HEIGHT, at.z + uz * (edge - run - 0.04)]} rotation={[0, yaw, 0]}>
      <mesh geometry={geometry} rotation={[tilt, 0, 0]} {...handlers}>
        {flat(WOOD)}
      </mesh>
    </group>
  );
}
