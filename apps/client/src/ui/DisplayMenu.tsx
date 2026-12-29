import { useState } from "react";
import { COLOR_SCHEMES, type ColorScheme } from "../models";
import { CornerIcon } from "./Ledger";
import { SoundControls } from "./MusicControl";
import { CPU_PACES, DICE_SHOWS, GRAPHICS_QUALITIES, NAME_TAGS, TABLE_LIGHT, TABLE_STYLES, TILE_LOOKS, TILE_OUTLINES, setDisplay, useDisplay, type DiceShow, type TableStyle } from "../settings";

/**
 * How this screen draws the game: figure models or tokens, the colour scheme
 * for models, the gaming table, how dice rolls are shown and how the camera
 * follows the acting unit, and the music. A small button opens the choices.
 */
export function DisplayMenu() {
  const display = useDisplay();
  const [open, setOpen] = useState(false);
  return (
    <div className="display-menu">
      {open && (
        <section className="panel display-panel" aria-label="Display">
          <h2>Graphics</h2>
          <div className="segmented" role="radiogroup" aria-label="Graphics">
            {GRAPHICS_QUALITIES.map((g) => (
              <button
                key={g.id}
                type="button"
                role="radio"
                aria-checked={display.graphics === g.id}
                className={display.graphics === g.id ? "on" : ""}
                onClick={() => setDisplay({ graphics: g.id })}
              >
                {g.name}
              </button>
            ))}
          </div>
          <p className="muted small">High turns every effect on: soft shadows, sharper tiles and effects in fights. Low is plainer and quicker on slow computers.</p>
          <label className="check">
            <input type="checkbox" checked={display.flow} disabled={display.graphics !== "high"} onChange={(e) => setDisplay({ flow: e.target.checked })} />
            Moving water and lava
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={display.outlineGlow}
              disabled={display.graphics !== "high"}
              onChange={(e) => setDisplay({ outlineGlow: e.target.checked })}
            />
            Outline glow in player colours
          </label>
          <label className="check" title="Shots flying to their target, blasts and flames, sparks, dust and the figures' reactions in a fight">
            <input
              type="checkbox"
              checked={display.battleEffects}
              disabled={display.graphics !== "high"}
              onChange={(e) => setDisplay({ battleEffects: e.target.checked })}
            />
            Battle effects
          </label>
          <h2>Figures</h2>
          <div className="segmented" role="radiogroup" aria-label="Figures">
            {(["models", "tokens"] as const).map((v) => (
              <button
                key={v}
                type="button"
                role="radio"
                aria-checked={display.figures === v}
                className={display.figures === v ? "on" : ""}
                onClick={() => setDisplay({ figures: v })}
              >
                {v === "models" ? "Models" : "Tokens"}
              </button>
            ))}
          </div>
          <p className="muted small">Tokens show what line of sight checks: the hit band, or with hit zones the body in its colour and gear in grey. Press T to switch.</p>
          <div className="field">
            <span>Name tags</span>
            <div className="segmented" role="radiogroup" aria-label="Name tags">
              {NAME_TAGS.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  role="radio"
                  aria-checked={display.nameTags === n.id}
                  className={display.nameTags === n.id ? "on" : ""}
                  onClick={() => setDisplay({ nameTags: n.id })}
                >
                  {n.name}
                </button>
              ))}
            </div>
          </div>
          <p className="muted small">All of them, only the one under the pointer, or none. Press N to switch.</p>
          <label className="field">
            <span>Model colours</span>
            <select
              aria-label="Model colours"
              value={display.scheme}
              disabled={display.figures !== "models"}
              onChange={(e) => setDisplay({ scheme: e.target.value as ColorScheme })}
            >
              {COLOR_SCHEMES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <h2>Look</h2>
          <div className="segmented" role="radiogroup" aria-label="Look">
            {TILE_LOOKS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="radio"
                aria-checked={display.tiles === t.id}
                className={display.tiles === t.id ? "on" : ""}
                onClick={() => setDisplay({ tiles: t.id })}
              >
                {t.name}
              </button>
            ))}
          </div>
          <p className="muted small">Detailed: textured tiles with outlines to count the levels, textured scenery, and painted figures where a unit has one so far. Classic: flat colours and plain figures. Press B to switch.</p>
          <div className="field">
            <span>Tile outlines</span>
            <div className="segmented" role="radiogroup" aria-label="Tile outlines">
              {TILE_OUTLINES.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  role="radio"
                  aria-checked={display.outlines === o.id}
                  className={display.outlines === o.id ? "on" : ""}
                  disabled={display.tiles !== "detailed"}
                  onClick={() => setDisplay({ outlines: o.id })}
                >
                  {o.name}
                </button>
              ))}
            </div>
          </div>
          <p className="muted small">Bold black outlines make the levels easiest to count; soft brown ones let the tiles' pictures show.</p>
          <label className="field">
            <span>Table</span>
            <select aria-label="Table" value={display.table} onChange={(e) => setDisplay({ table: e.target.value as TableStyle })}>
              {TABLE_STYLES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
          <div className="field table-light" title="How bright the light over the board and the table is">
            <span>
              Table light <output aria-hidden="true">{Math.round(display.tableLight * 100)}%</output>
            </span>
            <input
              type="range"
              aria-label="Table light"
              min={TABLE_LIGHT.min}
              max={TABLE_LIGHT.max}
              step={TABLE_LIGHT.step}
              value={display.tableLight}
              onChange={(e) => setDisplay({ tableLight: Number(e.target.value) })}
            />
          </div>
          <label className="field">
            <span>Dice rolls</span>
            <select aria-label="Dice rolls" value={display.dice} onChange={(e) => setDisplay({ dice: e.target.value as DiceShow })}>
              {DICE_SHOWS.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </label>
          <p className="muted small">The full scene shows both units' cards beside the dice, under the fight; a click skips it.</p>
          <fieldset className="checks">
            <legend>Camera follows the acting unit</legend>
            {(
              [
                ["autoPan", "Auto pan"],
                ["autoRotate", "Auto rotate"],
                ["autoZoom", "Auto zoom"],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="check">
                <input type="checkbox" checked={display[key]} onChange={(e) => setDisplay({ [key]: e.target.checked })} />
                {label}
              </label>
            ))}
          </fieldset>
          <p className="muted small">The camera waits for a figure to finish moving. It always comes to an attack that a person's figures make or take, whatever is ticked here.</p>
          <h2>CPU players</h2>
          <div className="field">
            <span>Time to see each action</span>
            <div className="segmented" role="radiogroup" aria-label="CPU turns">
              {CPU_PACES.map((c) => (
                <button key={c.id} type="button" role="radio" aria-checked={display.cpuPace === c.id} className={display.cpuPace === c.id ? "on" : ""} onClick={() => setDisplay({ cpuPace: c.id })}>
                  {c.name} <small>{c.seconds} s</small>
                </button>
              ))}
            </div>
          </div>
          <p className="muted small">
            Before each move and attack, a CPU shows what it is about to do (the arrow over its figure, then its path or its target) for this long. It plays just as well at any speed. Online, the host's choice counts for
            everyone.
          </p>
          <label className="check">
            <input type="checkbox" checked={display.cpuFollow} onChange={(e) => setDisplay({ cpuFollow: e.target.checked })} />
            Camera follows each CPU figure
          </label>
          <p className="muted small">With the pan, rotate and zoom ticked above, and a second more to find the figure before it acts.</p>
          <label className="check">
            <input type="checkbox" checked={display.cpuFights} onChange={(e) => setDisplay({ cpuFights: e.target.checked })} />
            Camera shows attacks and specials between CPUs
          </label>
          <h2>Sound</h2>
          <SoundControls />
        </section>
      )}
      <button type="button" className="display-toggle round-button" aria-label="Display" title="Display" aria-expanded={open} onClick={() => setOpen(!open)}>
        <CornerIcon id="display" />
      </button>
    </div>
  );
}
