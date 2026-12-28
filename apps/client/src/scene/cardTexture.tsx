import type { UnitCard } from "@aoh/rules";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { CanvasTexture, SRGBColorSpace, type Texture } from "three";
import { TEST_MODE } from "../testMode";
import { HexCard } from "../ui/HexCard";

/**
 * A unit card as a picture for the 3D table: the same card the screens show (`HexCard`), its rules
 * text included, painted once into a canvas. An SVG picture cannot use the page's fonts, so the
 * card is laid out out of sight on the page; the drawing is painted from its SVG without the
 * lettering, and then every word is painted where the page put it.
 */

/** The card drawing's box, in card units (see `HexCard`), and how many pixels a unit gets. */
export const CARD_BOX = { x: -6, y: -6, width: 532, height: 512 } as const;
/** Enough for the rules text (about 11 units tall) to read with the camera close to the card. */
const PIXELS = 2;

/** The card's fonts (see `hex-card.css`), which must be in before its text is fitted and painted. */
const FONTS = ["600 12px Cinzel", "700 12px Cinzel", "800 12px Cinzel", "400 12px 'Alegreya Sans'", "700 12px 'Alegreya Sans'"];

const cache = new Map<string, Promise<Texture>>();

/** Set the canvas's lettering to an element's own, and return the element's style. */
function styleFrom(g: CanvasRenderingContext2D, el: Element): CSSStyleDeclaration {
  const style = getComputedStyle(el);
  g.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  if ("letterSpacing" in g) g.letterSpacing = style.letterSpacing === "normal" ? "0px" : style.letterSpacing;
  return style;
}

/** Paint the SVG's own lettering: the traits, stats, Life, points and faction. */
function paintSvgText(g: CanvasRenderingContext2D, svg: SVGSVGElement, origin: DOMRect): void {
  for (const el of svg.querySelectorAll("text")) {
    const m = el.getScreenCTM();
    if (!m) continue;
    const style = styleFrom(g, el);
    const text = el.textContent ?? "";
    const x = Number(el.getAttribute("x") ?? 0);
    const y = Number(el.getAttribute("y") ?? 0);
    g.save();
    g.transform(m.a, m.b, m.c, m.d, m.e - origin.left, m.f - origin.top);
    g.textAlign = style.textAnchor === "middle" ? "center" : style.textAnchor === "end" ? "right" : "left";
    if (style.stroke !== "none") {
      g.globalAlpha = Number(style.strokeOpacity);
      g.strokeStyle = style.stroke;
      g.lineWidth = Number.parseFloat(style.strokeWidth);
      g.strokeText(text, x, y);
    }
    g.globalAlpha = Number(style.fillOpacity);
    g.fillStyle = style.fill;
    g.fillText(text, x, y);
    g.restore();
  }
}

/** Paint the name and the rules text, which the page wraps and fits: each word where it lies there. */
function paintPageText(g: CanvasRenderingContext2D, overlay: Element, origin: DOMRect): void {
  const walker = document.createTreeWalker(overlay, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  g.textAlign = "left";
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const style = styleFrom(g, node.parentElement!);
    const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } = g.measureText("x");
    g.fillStyle = style.color;
    g.globalAlpha = Number(style.opacity);
    // A word may also break after a hyphen.
    for (const word of node.textContent!.matchAll(/[^\s-]+-*|-+/g)) {
      range.setStart(node, word.index);
      range.setEnd(node, word.index + word[0].length);
      const box = range.getBoundingClientRect();
      const text = style.textTransform === "uppercase" ? word[0].toUpperCase() : word[0];
      g.fillText(text, box.left - origin.left, box.top - origin.top + (box.height - up - down) / 2 + up);
    }
  }
  g.globalAlpha = 1;
}

/** The card's drawing as a picture, without its lettering. */
async function drawingOf(svg: SVGSVGElement): Promise<HTMLImageElement> {
  const copy = svg.cloneNode(true) as SVGSVGElement;
  for (const text of copy.querySelectorAll("text")) text.remove();
  copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  copy.setAttribute("width", String(CARD_BOX.width * PIXELS));
  copy.setAttribute("height", String(CARD_BOX.height * PIXELS));
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = () => reject(new Error("The card picture did not load"));
  });
  return image;
}

async function paint(card: UnitCard, ownerColor: string): Promise<Texture> {
  // Without its fonts the card is lettered in the page's stand-ins, as on the screen.
  await Promise.all(FONTS.map((f) => document.fonts.load(f))).catch(() => undefined);
  // Outside React's own work, so drawing the card at once is allowed; and one card at a time, so the page keeps up.
  await new Promise((resolve) => window.setTimeout(resolve, 0));
  const holder = document.createElement("div");
  holder.setAttribute("aria-hidden", "true");
  // One pixel to a card unit.
  holder.style.cssText = `position:fixed;left:-9999px;top:0;width:${CARD_BOX.width}px;visibility:hidden;pointer-events:none`;
  document.body.append(holder);
  const root = createRoot(holder);
  try {
    flushSync(() => root.render(<HexCard card={card} ownerColor={ownerColor} />));
    const svg = holder.querySelector("svg")!;
    const canvas = document.createElement("canvas");
    canvas.width = CARD_BOX.width * PIXELS;
    canvas.height = CARD_BOX.height * PIXELS;
    const g = canvas.getContext("2d")!;
    g.drawImage(await drawingOf(svg), 0, 0, canvas.width, canvas.height);
    g.scale(PIXELS, PIXELS);
    const origin = holder.getBoundingClientRect();
    paintSvgText(g, svg, origin);
    paintPageText(g, holder.querySelector(".hc-overlay")!, origin);
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    // Texture sharpening is left out for browser tests, which draw without a graphics card.
    if (!TEST_MODE) texture.anisotropy = 8;
    return texture;
  } finally {
    root.unmount();
    holder.remove();
  }
}

/** The picture of a card with its owner's colour on the token disc. Painted once and kept for the visit. */
export function cardTexture(card: UnitCard, ownerColor: string): Promise<Texture> {
  // In an older game a CPU at Easy or Hard fields units with other stats than the card's.
  const key = `${card.id}|${card.life},${card.attack},${card.defense}|${ownerColor}`;
  let found = cache.get(key);
  if (!found) {
    found = paint(card, ownerColor);
    cache.set(key, found);
  }
  return found;
}
