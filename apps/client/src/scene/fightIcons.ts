import "@fontsource/cinzel-decorative/latin-700.css";
import { CanvasTexture, SRGBColorSpace } from "three";

/**
 * The pictures of the attack intro (`FightFx.tsx`), each drawn once on a 2D canvas: the icon over
 * the fight (melee, ranged or a special attack) and a special attack's name in gold lettering.
 */

/** The red of everything that shows an attack. */
export const ATTACK_RED = "#e53935";
/** The gold of a special used on a friend. */
export const FRIENDLY_GOLD = "#ffc94d";

export function canvasTexture(size: number, draw: (g: CanvasRenderingContext2D, size: number) => void): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const g = canvas.getContext("2d");
  if (g) draw(g, size);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/** The dark disc under an icon: ringed in red for an ordinary attack, in gold for a special one. */
function badge(g: CanvasRenderingContext2D, n: number, ring: string | CanvasGradient = ATTACK_RED): void {
  g.beginPath();
  g.arc(n / 2, n / 2, n * 0.46, 0, Math.PI * 2);
  g.fillStyle = "rgba(40, 8, 8, 0.85)";
  g.fill();
  g.lineWidth = n * 0.05;
  g.strokeStyle = ring;
  g.stroke();
}

function sword(g: CanvasRenderingContext2D, n: number, angle: number): void {
  g.save();
  g.translate(n / 2, n / 2);
  g.rotate(angle);
  g.fillStyle = "#e8edf2";
  g.beginPath();
  g.moveTo(-n * 0.035, n * 0.16);
  g.lineTo(-n * 0.035, -n * 0.27);
  g.lineTo(0, -n * 0.34);
  g.lineTo(n * 0.035, -n * 0.27);
  g.lineTo(n * 0.035, n * 0.16);
  g.closePath();
  g.fill();
  g.fillStyle = "#c9a227";
  g.fillRect(-n * 0.11, n * 0.15, n * 0.22, n * 0.045);
  g.fillStyle = "#6d4c2f";
  g.fillRect(-n * 0.025, n * 0.195, n * 0.05, n * 0.11);
  g.restore();
}

/** Crossed sword and shield: a blow in melee. */
let meleeIcon: CanvasTexture | null = null;
export function meleeTexture(): CanvasTexture {
  meleeIcon ??= canvasTexture(128, (g, n) => {
    badge(g, n);
    sword(g, n, Math.PI / 4);
    sword(g, n, -Math.PI / 4);
    // The shield in front.
    g.beginPath();
    g.moveTo(n * 0.36, n * 0.4);
    g.lineTo(n * 0.64, n * 0.4);
    g.lineTo(n * 0.64, n * 0.55);
    g.quadraticCurveTo(n * 0.64, n * 0.7, n * 0.5, n * 0.77);
    g.quadraticCurveTo(n * 0.36, n * 0.7, n * 0.36, n * 0.55);
    g.closePath();
    g.fillStyle = "#b71c1c";
    g.fill();
    g.lineWidth = n * 0.03;
    g.strokeStyle = "#f5d76e";
    g.stroke();
  });
  return meleeIcon;
}

/** A drawn bow with an arrow on the string: a shot from range. */
let rangedIcon: CanvasTexture | null = null;
export function rangedTexture(): CanvasTexture {
  rangedIcon ??= canvasTexture(128, (g, n) => {
    badge(g, n);
    g.save();
    g.translate(n / 2, n / 2);
    g.rotate(-Math.PI / 4);
    // The bow: an arc, its string pulled back to the arrow's nock.
    g.lineCap = "round";
    g.strokeStyle = "#c58b4a";
    g.lineWidth = n * 0.05;
    g.beginPath();
    g.arc(-n * 0.08, 0, n * 0.3, -Math.PI / 2.4, Math.PI / 2.4);
    g.stroke();
    const tipY = n * 0.3 * Math.sin(Math.PI / 2.4);
    const tipX = -n * 0.08 + n * 0.3 * Math.cos(Math.PI / 2.4);
    g.strokeStyle = "#e8edf2";
    g.lineWidth = n * 0.015;
    g.beginPath();
    g.moveTo(tipX, -tipY);
    g.lineTo(-n * 0.2, 0);
    g.lineTo(tipX, tipY);
    g.stroke();
    // The arrow.
    g.strokeStyle = "#e8edf2";
    g.lineWidth = n * 0.025;
    g.beginPath();
    g.moveTo(-n * 0.22, 0);
    g.lineTo(n * 0.32, 0);
    g.stroke();
    g.fillStyle = "#e8edf2";
    g.beginPath();
    g.moveTo(n * 0.38, 0);
    g.lineTo(n * 0.29, -n * 0.05);
    g.lineTo(n * 0.29, n * 0.05);
    g.closePath();
    g.fill();
    g.fillStyle = ATTACK_RED;
    g.fillRect(-n * 0.25, -n * 0.05, n * 0.08, n * 0.03);
    g.fillRect(-n * 0.25, n * 0.02, n * 0.08, n * 0.03);
    g.restore();
  });
  return rangedIcon;
}

/** A star of eight points, every other one longer. */
function star(g: CanvasRenderingContext2D, n: number, long: number, short: number, inner: number, color: string): void {
  g.beginPath();
  for (let i = 0; i < 16; i++) {
    const r = n * (i % 2 === 1 ? inner : i % 4 === 0 ? long : short);
    const a = (i * Math.PI) / 8;
    g.lineTo(n / 2 + r * Math.sin(a), n / 2 - r * Math.cos(a));
  }
  g.closePath();
  g.fillStyle = color;
  g.fill();
}

/** A starburst in a gold ring: a special attack. */
let specialIcon: CanvasTexture | null = null;
export function specialTexture(): CanvasTexture {
  specialIcon ??= canvasTexture(256, (g, n) => {
    const ring = g.createLinearGradient(0, 0, n, n);
    ring.addColorStop(0, "#fbe3a1");
    ring.addColorStop(0.45, "#d9b15c");
    ring.addColorStop(1, "#8a6524");
    badge(g, n, ring);
    star(g, n, 0.38, 0.25, 0.13, "#e0701f");
    star(g, n, 0.33, 0.18, 0.095, "#f6cf6b");
    star(g, n, 0.2, 0.1, 0.055, "#fffbe8");
  });
  return specialIcon;
}

/** The lettering of the game's name on the loading screen (`splash/splash.css`). */
const NAME_FONT = '700 96px "Cinzel Decorative", "Cinzel", Georgia, serif';
/** Fetched as the game starts, so it is here by the first special attack. */
if (typeof document !== "undefined") void document.fonts?.load(NAME_FONT).catch(() => undefined);

const NAME_HEIGHT = 160;
/** Where the letters stand in the picture, and the room at each end for their shadow. */
const NAME_BASELINE = 112;
const NAME_PAD = 32;

export interface NameTexture {
  /** The name in gold with a dark edge, and the white-gold it flashes in over that. */
  readonly gold: CanvasTexture;
  readonly flash: CanvasTexture;
  /** The pictures' width against their height. */
  readonly aspect: number;
}

function nameCanvas(name: string, width: number, paint: (g: CanvasRenderingContext2D, write: (how: "fill" | "stroke") => void) => void): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = NAME_HEIGHT;
  const g = canvas.getContext("2d");
  if (g) {
    g.font = NAME_FONT;
    g.textAlign = "center";
    g.lineJoin = "round";
    paint(g, (how) => (how === "fill" ? g.fillText(name, width / 2, NAME_BASELINE) : g.strokeText(name, width / 2, NAME_BASELINE)));
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

const nameTextures = new Map<string, NameTexture>();
/** A special attack's name in the loading screen's gold. */
export function nameTexture(name: string): NameTexture {
  const kept = nameTextures.get(name);
  if (kept) return kept;
  const ruler = document.createElement("canvas").getContext("2d");
  if (ruler) ruler.font = NAME_FONT;
  const width = Math.ceil(ruler?.measureText(name).width ?? NAME_HEIGHT) + 2 * NAME_PAD;
  const made: NameTexture = {
    gold: nameCanvas(name, width, (g, write) => {
      g.shadowColor = "rgba(8, 4, 0, 0.9)";
      g.shadowBlur = 16;
      g.shadowOffsetY = 3;
      g.lineWidth = 11;
      g.strokeStyle = "#1a0d03";
      write("stroke");
      g.shadowColor = "transparent";
      // The title's sheet of gold, its dark bands a little lighter to read at this size.
      const gold = g.createLinearGradient(0, NAME_BASELINE - 76, 0, NAME_BASELINE + 8);
      gold.addColorStop(0.12, "#fff3c9");
      gold.addColorStop(0.34, "#f6d583");
      gold.addColorStop(0.52, "#d9a441");
      gold.addColorStop(0.6, "#b98532");
      gold.addColorStop(0.74, "#e6bc62");
      gold.addColorStop(0.92, "#a87424");
      g.fillStyle = gold;
      write("fill");
    }),
    flash: nameCanvas(name, width, (g, write) => {
      g.shadowColor = "rgba(255, 184, 61, 0.9)";
      g.shadowBlur = 22;
      g.fillStyle = "#fff3cf";
      write("fill");
    }),
    aspect: width / NAME_HEIGHT,
  };
  // Kept once the lettering has arrived; until then the next one tries again.
  if (document.fonts.check(NAME_FONT)) nameTextures.set(name, made);
  return made;
}
