import { useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { hexKey, hexNeighbors, type FigureReach, type Hex, type Step } from "@aoh/rules";
import { Color, SRGBColorSpace } from "three";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { LineSegments2 } from "three/examples/jsm/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "three/examples/jsm/lines/LineSegmentsGeometry.js";
import { THREAT_MOVE_COLOR, THREAT_MOVE_INSET, THREAT_STRIKE_COLOR, THREAT_STRIKE_INSET, areaOutline, gapsWithin, pathLine, reachOutline, type Segments } from "./moveRange";
import { glowing } from "./glow";
import { useGlow } from "./PostEffects";

/** The lines' widths, in world units (a hex is about 2 across). */
const REACH_WIDTH = 0.12;
const PATH_WIDTH = 0.13;
const STRIKE_WIDTH = 0.06;

/** One set of wide coloured lines, in a single draw call, made again when its points change. */
function Lines({ segments, width }: { segments: Segments; width: number }) {
  const invalidate = useThree((s) => s.invalidate);
  // Just bright enough to glow faintly while the board blooms.
  const glow = useGlow();
  const line = useMemo(() => {
    if (segments.positions.length === 0) return null;
    const g = new LineSegmentsGeometry();
    g.setPositions(segments.positions);
    // The colours are picked on screen (sRGB); the line shader works in linear light.
    const c = new Color();
    const linear = segments.colors.slice();
    for (let i = 0; i < linear.length; i += 3) {
      c.copy(glowing(c.setRGB(linear[i]!, linear[i + 1]!, linear[i + 2]!, SRGBColorSpace), glow));
      linear[i] = c.r;
      linear[i + 1] = c.g;
      linear[i + 2] = c.b;
    }
    g.setColors(linear);
    const m = new LineMaterial({ vertexColors: true, linewidth: width, worldUnits: true, transparent: true, opacity: 0.95 });
    const l = new LineSegments2(g, m);
    l.raycast = () => {};
    // Over the tiles and their markers.
    l.renderOrder = 2;
    return l;
  }, [segments, width, glow]);
  useEffect(() => {
    invalidate();
    return () => {
      line?.geometry.dispose();
      (line?.material as LineMaterial | undefined)?.dispose();
      invalidate();
    };
  }, [line, invalidate]);
  return line ? <primitive object={line} /> : null;
}

/**
 * Where the chosen figure may move: an outline round the whole area it can reach, an orange
 * outline inside each spot that is risky to move to (`riskyMoves`: passing strikes, falls and
 * special tiles), and the path to the hovered spot. Render it inside the board's group (a child of
 * `BoardScene`). Both are still lines: a resting board draws nothing.
 */
export function MoveLines({
  reach,
  danger,
  path,
}: {
  reach: readonly Step[];
  danger: readonly Step[];
  /** The hovered move: where the figure stands, then each step to the spot. */
  path: { readonly start: Step; readonly steps: readonly Step[] } | null;
}) {
  const outline = useMemo(() => reachOutline(reach, danger), [reach, danger]);
  const route = useMemo(() => (path ? pathLine(path.start, path.steps) : null), [path]);
  return (
    <>
      <Lines segments={outline} width={REACH_WIDTH} />
      {route && <Lines segments={route} width={PATH_WIDTH} />}
    </>
  );
}

/**
 * An enemy's reach on its next turn: a red outline round where it could move, and a thinner, darker one
 * round everywhere it could then attack. Figures and boulders in the middle get no outline (`taken`),
 * and the attack line leaves out the board's edge. Still lines too, inside the board's group.
 */
export function ReachLines({ reach, taken, onBoard }: { reach: FigureReach; taken: (hex: Hex) => boolean; onBoard: (hex: Hex) => boolean }) {
  const { moves, strikes } = useMemo(() => {
    const all = [...reach.strikes, ...reach.moves];
    const gaps = gapsWithin(all, taken, onBoard);
    for (const s of all) for (const n of hexNeighbors(s.hex)) if (!onBoard(n)) gaps.add(hexKey(n));
    return {
      moves: areaOutline(reach.moves, THREAT_MOVE_INSET, THREAT_MOVE_COLOR, gapsWithin(reach.moves, taken, onBoard)),
      strikes: areaOutline(all, THREAT_STRIKE_INSET, THREAT_STRIKE_COLOR, gaps),
    };
  }, [reach]);
  return (
    <>
      <Lines segments={moves} width={REACH_WIDTH} />
      <Lines segments={strikes} width={STRIKE_WIDTH} />
    </>
  );
}
