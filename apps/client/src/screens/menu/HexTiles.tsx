import { useEffect, useRef, useState } from "react";
import { fbm, noise2, rng, tileArt } from "../../scene/tileArt";

/**
 * Hex Command's backdrop: a field of the game's own hex tiles, painted from the board's tile art
 * (`scene/tileArt.ts`) onto one canvas. The terrain follows two noise fields, height and wetness,
 * so it reads as a battlefield: lakes with sandy shores, grass and woods, rock and snow on the
 * heights, the odd swamp and a little lava. It is painted once, a terrain at a time so the menu
 * never stalls, and fades in when done; the menu's styles dim it and let it drift.
 */

/** The canvas covers the 1280 by 720 stage and a margin round it, so it can drift. */
const W = 1400;
const H = 840;
/** A tile's size: from its middle to a corner, in stage pixels (pointy-topped, like the board's). */
const R = 36;
/** Pixels per stage pixel: sharp when the stage is scaled up on a big window. */
const DPR = 1.5;

type Terrain = "water" | "sand" | "grass" | "forest" | "rock" | "snow" | "swamp" | "lava";
const TERRAINS: readonly Terrain[] = ["grass", "water", "sand", "forest", "rock", "snow", "swamp", "lava"];

/** Which terrain a tile is, from the height and wetness of the land at its middle. */
function terrainAt(height: number, wet: number): Terrain {
  if (height < 0.36) return "water";
  if (height < 0.41) return wet > 0.62 ? "swamp" : "sand";
  if (height > 0.7) return "snow";
  if (height > 0.62) return wet < 0.3 ? "lava" : "rock";
  if (wet > 0.58) return "forest";
  if (wet > 0.52 && height < 0.47) return "swamp";
  return "grass";
}

/** How much light a tile catches: the heights a little brighter, the water a little darker. */
function lightAt(height: number, terrain: Terrain): number {
  if (terrain === "water") return 0.82;
  return 0.78 + Math.min(0.3, (height - 0.36) * 0.9);
}

function hexPath(g: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  g.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 3) * i - Math.PI / 2;
    const px = x + r * Math.cos(a);
    const py = y + r * Math.sin(a);
    if (i === 0) g.moveTo(px, py);
    else g.lineTo(px, py);
  }
  g.closePath();
}

/** The corners of a pointy-topped hex, from the top, clockwise. */
function corner(x: number, y: number, r: number, i: number): [number, number] {
  const a = (Math.PI / 3) * i - Math.PI / 2;
  return [x + r * Math.cos(a), y + r * Math.sin(a)];
}

function paint(canvas: HTMLCanvasElement): void {
  const g = canvas.getContext("2d");
  if (!g) return;
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  // The gaps between tiles are the board's dark outline.
  g.fillStyle = "#07090d";
  g.fillRect(0, 0, W, H);
  const heightNoise = noise2(4101);
  const wetNoise = noise2(4102);
  const random = rng(4103);
  const patterns = new Map<Terrain, CanvasPattern | null>();
  for (const t of TERRAINS) {
    const art = tileArt(t);
    patterns.set(t, art ? g.createPattern(art.top.color, "repeat") : null);
  }
  const dx = Math.sqrt(3) * R;
  const dy = 1.5 * R;
  for (let row = -1; row * dy < H + R; row++) {
    for (let col = -1; col * dx < W + R; col++) {
      const x = col * dx + (row % 2 ? dx / 2 : 0);
      const y = row * dy;
      const height = fbm(heightNoise, x / 330, y / 330);
      const wet = fbm(wetNoise, x / 260 + 7, y / 260 + 3);
      const terrain = terrainAt(height, wet);
      const pattern = patterns.get(terrain);
      const r = R - 1.6;
      hexPath(g, x, y, r);
      if (pattern) {
        // Each tile shows its own patch of the art, at about the board's scale.
        const s = 0.42;
        pattern.setTransform(new DOMMatrix().translate(x + random() * 300, y + random() * 300).scale(s));
        g.fillStyle = pattern;
      } else {
        g.fillStyle = "#3a5a2c";
      }
      g.fill();
      // Light and shade: the heights catch more of it.
      const light = lightAt(height, terrain);
      g.fillStyle = light < 1 ? `rgba(0,0,0,${(1 - light).toFixed(3)})` : `rgba(255,248,230,${((light - 1) * 0.6).toFixed(3)})`;
      g.fill();
      // A bevel like the board's tiles: a lit upper edge and a shaded lower one.
      g.lineWidth = 2;
      g.lineJoin = "round";
      g.strokeStyle = "rgba(255,255,255,0.22)";
      g.beginPath();
      g.moveTo(...corner(x, y, r - 1, 4));
      g.lineTo(...corner(x, y, r - 1, 5));
      g.lineTo(...corner(x, y, r - 1, 0));
      g.lineTo(...corner(x, y, r - 1, 1));
      g.stroke();
      g.strokeStyle = "rgba(0,0,0,0.38)";
      g.beginPath();
      g.moveTo(...corner(x, y, r - 1, 1));
      g.lineTo(...corner(x, y, r - 1, 2));
      g.lineTo(...corner(x, y, r - 1, 3));
      g.lineTo(...corner(x, y, r - 1, 4));
      g.stroke();
    }
  }
}

export function HexTiles() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let cancelled = false;
    // Paint each terrain's art in its own task (the first visit only; the art is kept), then the field.
    const steps = TERRAINS.map((t) => () => void tileArt(t));
    const next = () => {
      if (cancelled) return;
      const step = steps.shift();
      if (step) {
        step();
        window.setTimeout(next, 0);
        return;
      }
      if (canvas.current) paint(canvas.current);
      setReady(true);
    };
    const timer = window.setTimeout(next, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);
  return (
    <span className={`hex-map${ready ? " ready" : ""}`}>
      <canvas ref={canvas} width={W * DPR} height={H * DPR} />
    </span>
  );
}
