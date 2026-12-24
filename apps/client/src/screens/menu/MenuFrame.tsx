import "@fontsource/cinzel-decorative/latin-700.css";
import "@fontsource/im-fell-english/latin-400.css";
import "@fontsource/im-fell-english/latin-400-italic.css";
import "@fontsource/im-fell-english-sc/latin-400.css";
import "@fontsource/marcellus-sc/latin-400.css";
import { useEffect, useId, useState, type PointerEvent, type ReactNode } from "react";
import { CreditsButton, SoundControls } from "../../ui/MusicControl";
import { MENU_STYLES, setDisplay, useDisplay, useGraphics, type MenuStyle } from "../../settings";
import { GAME_VERSION, LAST_UPDATED } from "../../version";
import { CompassRose, Icon, type IconName } from "./icons";
import { HexTiles } from "./HexTiles";
import { MenuBoard } from "./MenuBoard";
import "./menu.css";

/** One choice on the main menu. */
export interface MenuCommand {
  /** Also picks its place and colours in each style. */
  readonly id: "local" | "cpu" | "online" | "continue" | "saves" | "editor" | "gallery" | "rules" | "quick";
  readonly label: string;
  /** A short second line; it describes the button to screen readers too. */
  readonly sub?: string;
  readonly icon: IconName;
  readonly onClick: () => void;
  /** The view it opens is showing. */
  readonly on?: boolean;
  readonly disabled?: boolean;
}

interface Props {
  readonly commands: readonly MenuCommand[];
  /** The open view's heading and a line under it. */
  readonly heading: string;
  readonly sub: string;
  /** The open view: game settings, the online room or the saved games. */
  readonly children: ReactNode;
  /** Things outside the layout, such as hidden file inputs. */
  readonly extras?: ReactNode;
}

/** The stage every style is laid out on, scaled to fit the window. */
const STAGE_W = 1280;
const STAGE_H = 720;

/** Below these the window is too narrow or too tall for the landscape stage, and the menu becomes one scrolling column. */
const MIN_STAGE_WIDTH = 760;
const MIN_ASPECT = 1.15;

/** Banner and hex colours for each choice, from the faction palettes. */
const COLOURS: Record<MenuCommand["id"], readonly [string, string]> = {
  local: ["#234573", "#142947"],
  cpu: ["#7d4320", "#4a240e"],
  online: ["#8f1f2b", "#5a1018"],
  continue: ["#2f5d34", "#1b3a1f"],
  saves: ["#7a5a1e", "#4a360f"],
  editor: ["#4a3a5e", "#2c2238"],
  gallery: ["#6b5a3a", "#3a2e18"],
  rules: ["#2f6366", "#1a3a3c"],
  quick: ["#5b6470", "#33393f"],
};

/** The choices that say how the battle is played: one of them is always chosen. */
const WAYS_TO_PLAY: ReadonlySet<MenuCommand["id"]> = new Set(["local", "cpu", "online"]);

function useFit(): { compact: boolean; scale: number } {
  const [fit, setFit] = useState(() => measure());
  useEffect(() => {
    const onResize = () => setFit(measure());
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  return fit;
}

function measure(): { compact: boolean; scale: number } {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const compact = w < MIN_STAGE_WIDTH || w / h < MIN_ASPECT;
  return { compact, scale: Math.min(w / STAGE_W, h / STAGE_H) };
}

/** Where the pointer is over a button, from -0.5 to 0.5 across and down: styles may tilt it or light it there. */
function tilt(e: PointerEvent<HTMLButtonElement>) {
  const b = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty("--mx", ((e.clientX - b.left) / b.width - 0.5).toFixed(3));
  e.currentTarget.style.setProperty("--my", ((e.clientY - b.top) / b.height - 0.5).toFixed(3));
}

function untilt(e: PointerEvent<HTMLButtonElement>) {
  e.currentTarget.style.setProperty("--mx", "0");
  e.currentTarget.style.setProperty("--my", "0");
}

function CommandButton({ c, index }: { c: MenuCommand; index: number }) {
  const subId = useId();
  const [colour, shade] = COLOURS[c.id];
  const radio = WAYS_TO_PLAY.has(c.id);
  return (
    <button
      type="button"
      className={`mc mc-${c.id}${c.on ? " on" : ""}`}
      style={{ "--c": colour, "--c2": shade, "--i": index } as React.CSSProperties}
      onClick={c.onClick}
      onPointerMove={tilt}
      onPointerLeave={untilt}
      disabled={c.disabled}
      aria-label={c.label}
      aria-describedby={c.sub ? subId : undefined}
      {...(radio ? { role: "radio", "aria-checked": !!c.on } : { "aria-pressed": c.id === "saves" ? !!c.on : undefined })}
    >
      <span className="mc-bg" aria-hidden="true" />
      <span className="mc-face">
        <span className="mc-icon">
          <Icon name={c.icon} />
        </span>
        <span className="mc-text">
          <b>{c.label}</b>
          {c.sub && <small id={subId}>{c.sub}</small>}
        </span>
      </span>
    </button>
  );
}

/** A torch in an iron sconce on the hall's wall: three tongues of flame that flicker, and embers rising. */
function Torch({ side }: { side: "l" | "r" }) {
  const flame = "M20 2C25 17 35 28 34 45C33 59 27 68 20 68C13 68 7 59 6 45C5 28 15 17 20 2Z";
  return (
    <span className={`hall-torch ${side}`}>
      <span className="torch-plate" />
      <span className="torch-arm" />
      <span className="torch-stick" />
      <span className="torch-glow" />
      <svg className="torch-flame" viewBox="0 0 40 70">
        <defs>
          <radialGradient id={`flame-${side}`} cx="50%" cy="75%" r="70%">
            <stop offset="0" stopColor="#fff6c8" />
            <stop offset="0.35" stopColor="#ffc25a" />
            <stop offset="0.75" stopColor="#ff6a1e" />
            <stop offset="1" stopColor="#b8240c" stopOpacity="0.2" />
          </radialGradient>
        </defs>
        <path className="f1" d={flame} fill={`url(#flame-${side})`} />
        <path className="f2" d={flame} fill="#ffd36e" />
        <path className="f3" d={flame} fill="#fffbe6" />
      </svg>
      <span className="torch-embers">
        <i />
        <i />
        <i />
        <i />
        <i />
      </span>
    </span>
  );
}

function StylePicker({ style }: { style: MenuStyle }) {
  return (
    <div className="menu-styles" role="radiogroup" aria-label="Menu style">
      <span className="menu-styles-label">Menu style</span>
      {MENU_STYLES.map((s) => (
        <button
          key={s.id}
          type="button"
          role="radio"
          aria-checked={style === s.id}
          className={style === s.id ? "on" : ""}
          onClick={() => setDisplay({ menu: s.id })}
        >
          {s.name}
        </button>
      ))}
    </div>
  );
}

/**
 * The main menu's frame in the player's chosen style. Every style has the same
 * choices and the same settings; only the look and the layout change. On a
 * landscape window the menu is laid out on a 1280 by 720 stage scaled to fit, so
 * nothing scrolls; a narrow or upright window gets one scrolling column.
 */
export function MenuFrame({ commands, heading, sub, children, extras }: Props) {
  const { menu: style } = useDisplay();
  const low = useGraphics() === "low";
  const { compact, scale } = useFit();
  // Hex Command keeps to its eight hexes: How to play is the "?" in the corner there, as in every style.
  const shown = style === "hex-command" ? commands.filter((c) => c.id !== "rules") : commands;
  const where = shown.filter((c) => WAYS_TO_PLAY.has(c.id));
  const rest = shown.filter((c) => !WAYS_TO_PLAY.has(c.id));
  const order = (c: MenuCommand) => shown.indexOf(c);

  return (
    <div className={`screen main-menu ms-${style}${compact ? " compact" : ""}${low ? " low" : ""}`} data-menu-style={style}>
      {style === "war-table" && <MenuBoard />}
      <div className="menu-fit">
        <div
          className="menu-stage"
          style={compact ? undefined : { width: STAGE_W, height: STAGE_H, transform: `translate(-50%, -50%) scale(${scale})` }}
        >
          <div className="menu-decor" aria-hidden="true">
            {style === "atlas" && (
              <>
                <span className="atlas-book">
                  <span className="atlas-page l" />
                  <span className="atlas-page r" />
                </span>
                <span className="atlas-ribbon" />
                <span className="atlas-grid" />
                <CompassRose className="atlas-rose" />
              </>
            )}
            {style === "banner-hall" && (
              <>
                <span className="hall-wall" />
                <span className="hall-light l" />
                <span className="hall-light r" />
                <Torch side="l" />
                <Torch side="r" />
                <span className="hall-rod">
                  <i className="finial l" />
                  <i className="finial r" />
                </span>
              </>
            )}
            {style === "hex-command" && (
              <>
                {!compact && <HexTiles />}
                <span className="hex-glow" />
              </>
            )}
          </div>
          <header className="menu-title">
            {style === "war-table" && <span className="war-crest" aria-hidden="true" />}
            <h1>
              Age of <span>Heroes</span>
            </h1>
            <p>{style === "banner-hall" ? "Choose your banner" : style === "atlas" ? "A tactics game for two to six commanders" : "A tactics game for 2 to 6 players"}</p>
          </header>
          <nav className="menu-cmds" aria-label="Main menu">
            <div role="radiogroup" aria-label="How to play the battle" className="mc-where">
              {where.map((c) => (
                <CommandButton key={c.id} c={c} index={order(c)} />
              ))}
            </div>
            {rest.map((c) => (
              <CommandButton key={c.id} c={c} index={order(c)} />
            ))}
          </nav>
          <section className="menu-panel" aria-label={heading}>
            <header className="menu-panel-head">
              <h2>{heading}</h2>
              <p>{sub}</p>
            </header>
            {children}
          </section>
          <StylePicker style={style} />
          <div className="menu-sound">
            <SoundControls />
            <CreditsButton />
          </div>
          <p className="menu-version">
            {GAME_VERSION}
            {LAST_UPDATED && ` · Last updated ${LAST_UPDATED}`}
          </p>
        </div>
      </div>
      {extras}
    </div>
  );
}
