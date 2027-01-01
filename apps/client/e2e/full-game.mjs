// Plays a complete 2-player game through the real UI in headless Chromium.
// The one-off checks (dragging, H, the name tags (N), folding the unit card, the hover card, eye view, the camera
// following, the dice, Undo, the turn timer, the log's lines, filter and grip) are made in the first round or two; after that the test
// ends each turn at once until the round limit ends the game. The rules tests
// cover playing many turns.
// Usage: node e2e/full-game.mjs   (serves the build in apps/client/dist)
import { chromium } from "playwright";
import { preview } from "vite";

/** A short game: small armies and the lowest round limit. */
const POINTS = 300;
const ROUNDS = 5;
/** Attacks to make before the rest of the turns are ended at once. */
const ATTACKS_WANTED = 3;
const shotsDir = process.env.E2E_SCREENSHOTS; // optional folder for screenshots
const failureShots = process.env.E2E_FAILURE_SCREENSHOTS ?? shotsDir; // or just for a failure
/** Draw calls allowed for the board during deployment. */
const MAX_DRAW_CALLS = 300;

function fail(message) {
  throw new Error(message);
}

const started = Date.now();
const phase = (name) => console.log(`[${((Date.now() - started) / 1000).toFixed(1)}s] ${name}`);

const server = await preview({ preview: { port: 4180, strictPort: true }, logLevel: "error" });
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch({
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
// Reduced motion stills the board's endless decorations (the arrow's bob, the rings' pulse),
// so the board rests between actions instead of drawing every frame in software.
const page = await browser.newPage({ viewport: { width: 1400, height: 860 }, reducedMotion: "reduce" });
// Test mode (src/testMode.ts): a simpler gaming table to draw, and the narrower zoom limits.
await page.addInitScript(() => {
  window.__aohTest = true;
});
const errors = [];
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
page.on("pageerror", (e) => errors.push(e.message));
page.on("dialog", (d) => d.accept());

const shot = async (name) => shotsDir && page.screenshot({ path: `${shotsDir}/full-game-${name}.png` });
const hexDistance = (a, b) => {
  const dq = a.q - b.q;
  const dr = a.r - b.r;
  return (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2;
};

/** Screen point for a spot, if it is drawn on the canvas and not hidden behind a panel. */
async function screenPoint(q, r, elevation) {
  return page.evaluate(
    ({ q, r, elevation }) => {
      const p = window.__aoh?.project(q, r, elevation);
      if (!p) return null;
      const el = document.elementFromPoint(p.x, p.y);
      return el && el.tagName === "CANVAS" ? p : null;
    },
    { q, r, elevation },
  );
}

/**
 * Triangles drawn once a change has shown: the count first differs from `before`
 * (or equals `expect`), then holds for 3 frames. Waiting for the change, rather
 * than for many steady frames, is quick even at a few frames a second. With
 * `steady` it only waits for that many frames in a row to draw the same.
 * Gives up after 20 seconds.
 */
async function trianglesAfter({ before, expect, steady }) {
  const t = await page.evaluate(
    ({ before, expect, steady }) =>
      new Promise((resolve) => {
        const end = performance.now() + 20000;
        let last = -1;
        let same = 0;
        const tick = () => {
          const t = window.__aoh?.stats().triangles ?? 0;
          const changed = steady ? true : expect !== undefined ? t === expect : t !== before;
          same = changed && t === last ? same + 1 : 0;
          last = t;
          if (same >= (steady ?? 3) || performance.now() > end) resolve(t);
          else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }),
    { before: before ?? -1, expect, steady },
  );
  return t;
}

/** Screen point of a figure's name tag, which floats just above the figure. */
async function tagOf(id) {
  return page.evaluate((id) => {
    const el = document.querySelector(`.label-anchor[data-id="${id}"]`);
    if (!el || el.style.visibility === "hidden") return null;
    const b = el.getBoundingClientRect();
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  }, id);
}

/**
 * Waits until the camera has stopped moving: `frames` frames in a row project the same point.
 * The camera glides to the acting figure after a turn starts or a squad figure acts, so clicks wait for it.
 */
/**
 * After a squad figure moves: it keeps the selection while it has movement left (a move may be made
 * in pieces), and otherwise hands it to the squad's next figure that can act.
 */
function squadHandOff(before, after) {
  if (!after.selected) return;
  // Moved on to the next figure, or kept for the next piece of this one's move. (With no other figure
  // able to act, the selection also stays where it is, as it always has.)
  if (after.selected !== before.selected || after.moves.length > 0) cycled++;
}

/** Click a hex the chosen figure may move to: twice, if the move is a risky one, which asks first. */
async function clickMove(p) {
  await page.mouse.click(p.x, p.y);
  await page.waitForTimeout(120);
  if (await page.evaluate(() => window.__aohUi?.asked)) await page.mouse.click(p.x, p.y);
}

/** Move the chosen figure again, with what its first piece left, and check that it went. */
async function secondPiece(ui) {
  // A passing strike's show would take the click; try again with a later move.
  if (await page.locator(".fight-intro, [role=dialog][aria-label='Attack']").count()) return;
  await steadyCamera();
  for (const m of ui.moves.slice(0, 8)) {
    const p = await screenPoint(m.hex.q, m.hex.r, m.elevation);
    if (!p) continue;
    await clickMove(p);
    const went = await page
      .waitForFunction(({ id, was }) => JSON.stringify(window.__aohUi?.selectedAt) !== was || window.__aohUi?.selected !== id, { id: ui.selected, was: JSON.stringify(ui.selectedAt) }, { timeout: 5000 })
      .then(() => true, () => false);
    if (went) {
      splitChecked = true;
      moves++;
      return;
    }
  }
}

/**
 * Once: after a move, R turns an eighth the figure the play screen says it will (new games have
 * facing): the chosen one, which may have handed the selection on, or the one that moved.
 */
let turnChecked = false;
async function checkTurning() {
  if (turnChecked) return;
  // A move renders first, and a squad hands the selection on in the next render: read the figure
  // R will turn only once that has settled, or R may turn the newly chosen one instead.
  const ui = await page.evaluate(
    () =>
      new Promise((resolve) => {
        let last = JSON.stringify(window.__aohUi?.turning);
        let same = 0;
        const tick = () => {
          const now = JSON.stringify(window.__aohUi?.turning);
          same = now === last ? same + 1 : 0;
          last = now;
          if (same >= 3) resolve(window.__aohUi);
          else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }),
  );
  if (!ui?.turning) return;
  const { id, facing } = ui.turning;
  await page.keyboard.press("r");
  const want = (facing + 45) % 360;
  const turned = await page
    .waitForFunction(({ id, want }) => window.__aohUi?.turning?.id === id && window.__aohUi.turning.facing === want, { id, want }, { timeout: 5000 })
    .then(() => true, () => false);
  if (!turned) fail(`R did not turn ${id} from ${facing} to ${want} degrees: ${JSON.stringify(await page.evaluate(() => window.__aohUi?.turning))}`);
  turnChecked = true;
}

async function steadyCamera(frames = 5) {
  await page.evaluate(
    (frames) =>
      new Promise((resolve) => {
        let last = "";
        let same = 0;
        const tick = () => {
          const p = JSON.stringify(window.__aoh?.project(0, 0, 0));
          // A glide waiting for a hop to land has not started yet: the camera is not settled.
          same = p === last && !window.__aoh?.cameraBusy() ? same + 1 : 0;
          last = p;
          if (same >= frames) resolve();
          else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }),
    frames,
  );
}

/**
 * Pulls the camera back and drags the board until this figure is in the middle of the view: a turn starts with the
 * camera close on the acting figure, which can leave every enemy off screen for a whole game. Returns a function that
 * puts the camera back where it was.
 */
async function lookAt(id) {
  const middle = { x: 700, y: 430 };
  const zoom = async (by) => {
    await page.mouse.move(middle.x, middle.y);
    for (let i = 0; i < 8; i++) await page.mouse.wheel(0, by);
    await steadyCamera();
  };
  const drag = async (dx, dy) => {
    await page.mouse.move(middle.x, middle.y);
    await page.mouse.down({ button: "right" });
    await page.mouse.move(middle.x + dx, middle.y + dy, { steps: 4 });
    await page.mouse.up({ button: "right" });
    await steadyCamera();
  };
  const within = (d, most) => Math.round(Math.max(-most, Math.min(most, d)));
  await steadyCamera();
  await zoom(240);
  const drags = [];
  for (let i = 0; i < 12; i++) {
    const at = await page.evaluate((id) => {
      const b = document.querySelector(`.label-anchor[data-id="${id}"]`)?.getBoundingClientRect();
      return b ? { x: b.x + b.width / 2, y: b.y + b.height / 2 } : null;
    }, id);
    if (!at || (Math.abs(at.x - middle.x) < 100 && Math.abs(at.y - middle.y) < 100)) break;
    const by = [within(middle.x - at.x, 300), within(middle.y - at.y, 200)];
    await drag(...by);
    drags.push(by);
  }
  // Off the board, so nothing is under the pointer.
  await page.mouse.move(120, 140);
  return async () => {
    for (const [dx, dy] of drags.reverse()) await drag(-dx, -dy);
    await zoom(-240);
    await page.mouse.move(120, 140);
  };
}

/** True once the board draws no frame for 1.5 seconds; false if it is still drawing after 15. */
async function boardRests() {
  return page.evaluate(
    () =>
      new Promise((resolve) => {
        const end = performance.now() + 15000;
        let last = window.__aoh.stats().frames;
        let since = performance.now();
        const check = () => {
          const now = window.__aoh.stats().frames;
          if (now !== last) {
            last = now;
            since = performance.now();
          }
          if (performance.now() - since > 1500) resolve(true);
          else if (performance.now() > end) resolve(false);
          else setTimeout(check, 100);
        };
        check();
      }),
  );
}

/** Whether a right click in the middle of this opens the browser's own menu. The press is not a click on the board. */
async function opensBrowserMenu(target) {
  await page.evaluate(() => {
    window.__menuKeptShut = null;
    window.addEventListener("contextmenu", (e) => setTimeout(() => (window.__menuKeptShut ??= e.defaultPrevented)), { capture: true, once: true });
  });
  await target.click({ button: "right" });
  await page.waitForFunction(() => window.__menuKeptShut !== null);
  return !(await page.evaluate(() => window.__menuKeptShut));
}

/** The Display button, the Save game and Quit buttons and the "?" stay inside the window, whatever the cards above them. */
async function buttonsOnScreen(when) {
  const off = await page.evaluate(() =>
    [".display-toggle", ".hud-right .menu", ".display-panel", ".help-round"].filter((sel) => {
      const el = document.querySelector(sel);
      if (!el) return false;
      const b = el.getBoundingClientRect();
      return b.top < 0 || b.bottom > innerHeight + 1;
    }),
  );
  if (off.length) fail(`${when}, these are pushed off screen: ${off.join(", ")}`);
}

let moves = 0;
let motionChecked = false;
let initiativeChecked = false;
let sceneChecked = false;
let diceOnlyChecked = false;

/** Chooses how dice rolls are shown, under Display. */
async function setDiceRolls(value) {
  await page.getByRole("button", { name: "Display" }).click();
  await page.getByLabel("Dice rolls").selectOption(value);
  await page.getByRole("button", { name: "Display" }).click();
}

/**
 * The initiative d20s. On one device nobody clicks to roll: the dice are thrown by themselves. The first
 * time, the log must keep the result back while the dice roll, show the values the dice landed on once
 * the show is over, list the players from highest to lowest, and close by itself. Later shows are skipped and closed.
 */
/** The second press, if the turn was ended with figures that had not acted. */
async function endAnyway() {
  const anyway = page.getByRole("button", { name: "End turn anyway" });
  // The next turn draws a new view, which is slow in software: the click gets the usual long timeout.
  if (await anyway.count()) await anyway.click();
}

async function handleInitiative() {
  const dialog = page.getByRole("dialog", { name: "Initiative" });
  if (!(await dialog.count())) return false;
  if (!initiativeChecked) {
    const buttons = await dialog.getByRole("button", { name: /^Roll for / }).count();
    if (buttons > 0) fail(`On one device the initiative dice should throw by themselves, but ${buttons} wait for a click`);
    const logged = () => page.locator(".log-lines li").filter({ hasText: "Initiative:" }).count();
    const before = await logged();
    const turnsEnded = () => page.evaluate(() => JSON.parse(localStorage.getItem("age-of-heroes:save:v2")).commands.filter((c) => c.type === "endTurn").length);
    const endedBefore = await turnsEnded();
    // Space behind the dice does nothing: it once ended the first player's turn unseen.
    await page.keyboard.press(" ");
    await page.locator('.initiative-show[data-done="true"]').waitFor({ timeout: 15000 });
    const values = await dialog.locator(".initiative-value").allInnerTexts();
    // Highest first. Tied players show every roll ("18 then 9"), the first of them in order; the unit tests check that later rolls order them.
    const first = values.map((v) => parseInt(v, 10));
    if (first.some((v, i) => !(v > 0) || v > first[i - 1])) fail(`The initiative rolls should be listed from highest to lowest, not ${values.join(", ")}`);
    if ((await logged()) !== before) fail("The log gave the initiative result away before the show ended");
    await shot("4b-initiative");
    // The result stays up a moment, then the show closes by itself.
    await dialog.waitFor({ state: "detached", timeout: 15000 });
    const log = (await page.locator(".log-lines li").filter({ hasText: "Initiative:" }).last().innerText()).trim();
    for (const v of values) if (!log.includes(v.trim())) fail(`The d20 showed ${v}, but the log says "${log}"`);
    if ((await turnsEnded()) !== endedBefore) fail("Space ended a turn behind the initiative dice");
    // The strip with the result goes by itself, with nothing clicked.
    await page.locator(".dice-overlay").waitFor({ state: "detached", timeout: 15000 });
    initiativeChecked = true;
    return true;
  }
  if (await dialog.getByRole("button", { name: "Skip" }).count()) {
    await dialog.getByRole("button", { name: "Skip" }).click().catch(() => {});
  }
  // The show may close by itself before the click lands.
  await dialog.getByRole("button", { name: "Continue" }).click({ timeout: 5000 }).catch(() => {});
  await dialog.waitFor({ state: "detached", timeout: 15000 });
  return true;
}

/** Set once the intro has been seen to name the fight and the board has floated a wound number. */
let introChecked = false;
/** The token panel was checked to keep one token on each unit. */
let tokensChecked = false;
let introSkipped = false;
let woundsChecked = false;
let woundsBefore = null;
/** The log's last line before the attack being made: the log keeps the attack's line back until its show ends. */
let lastLogLineBefore = null;
const lastLogLine = async () => (await page.locator(".log-lines li").last().innerText({ timeout: 2000 }).catch(() => "")).trim();

/**
 * The attack intro: the board shows who attacks whom for two seconds before any dice. The first one
 * is checked and left to play out; once dice rolls are off, one is skipped with a click. Then the
 * test waits for it to go, as a click on the board meanwhile would only skip it.
 */
async function handleAttackIntro() {
  const intro = page.getByRole("dialog", { name: "Attack begins" });
  if (!(await intro.waitFor({ timeout: 5000 }).then(() => true, () => false))) {
    if (!introChecked) fail("An attack did not open with its intro");
    return;
  }
  if (!introChecked) {
    // Read the intro in one go: it lasts two seconds, and drawn in software it could close between two reads.
    const read = await page.evaluate(() => {
      const box = document.querySelector('[role="dialog"][aria-label="Attack begins"]');
      if (!box) return null;
      const last = [...document.querySelectorAll(".log-lines li")].at(-1);
      return { kind: box.getAttribute("data-kind"), title: box.querySelector(".fight-title")?.innerText ?? "", wounds: window.__aoh.woundsShown(), log: (last?.innerText ?? "").trim() };
    });
    // Closed already: check the next attack's.
    if (!read) return;
    introChecked = true;
    const { kind, title } = read;
    woundsBefore = read.wounds;
    // Nothing gives the result away while the attack is shown: the log keeps its line back.
    if (lastLogLineBefore !== null && read.log !== lastLogLineBefore) fail("The log gave the attack's result away during its intro");
    await shot("6a-attack-intro");
    if (!["melee", "ranged", "special"].includes(kind)) fail(`The intro shows no melee, ranged or special icon: ${kind}`);
    if (!/attacks|strikes|:/.test(title)) fail("The intro does not say who attacks whom");
    // The battle music comes in with the attack.
    await page.waitForFunction(() => window.__aohMusic?.().mood === "battle", null, { timeout: 3000 }).catch(() => fail("An attack did not bring in the battle music"));
  } else if (diceOnlyChecked && !introSkipped) {
    // A click skips it, judged by the play screen's count of skips, not by the clock. The click is
    // sent to the intro itself: Playwright would first wait for two steady animation frames, and drawn
    // in software while the camera glides to the fight, that can take longer than the two-second
    // intro; and a mouse click that arrives once the intro has gone would land on the board.
    const before = await page.evaluate(() => window.__aohUi.introsSkipped());
    const clicked = await intro.dispatchEvent("click", undefined, { timeout: 2000 }).then(() => true, () => false);
    const skipped = clicked && (await page.waitForFunction((n) => window.__aohUi.introsSkipped() > n, before, { timeout: 5000 }).then(() => true, () => false));
    if (skipped) introSkipped = true;
    else if (clicked) fail("A click did not skip the attack intro");
    // Otherwise the intro had already ended by itself: try again with the next attack.
  }
  await intro.waitFor({ state: "detached", timeout: 15000 });
}

/**
 * The attack show. The first is the full scene: both units' cards over a dimmed board and dice
 * that land on the rolled faces, with the same result the dice panel keeps afterwards. The next
 * is dice only. After that, dice rolls are switched off. A click closes it (it also closes itself).
 */
async function handleAttackShow() {
  const dialog = page.getByRole("dialog", { name: "Attack", exact: true });
  if (!(await dialog.count())) return false;
  // The click is sent to the show itself, not to a point on the screen: the show also closes by itself,
  // and a mouse click that arrives just after it has gone lands on the board and moves the chosen figure.
  const close = async () => {
    await dialog.dispatchEvent("click", undefined, { timeout: 2000 }).catch(() => {});
    await dialog.waitFor({ state: "detached" });
  };
  // Figures trampled in a move roll without an attack: the checks below want one with both sides' dice.
  if (!/^Attack:/.test(await dialog.locator(".scene-faces").innerText())) {
    await close();
    return true;
  }
  if (!sceneChecked) {
    if ((await dialog.locator(".scene-card").count()) !== 2) fail("The attack scene should show both units' cards");
    await page.locator('.attack-show[data-done="true"]').waitFor({ timeout: 15000 });
    if (!(await dialog.locator(".show-linger").count())) fail("No bar runs down while the attack's result stays up");
    const result = (await dialog.locator(".scene-result").innerText()).trim();
    await shot("6-attack-scene");
    await close();
    const panel = (await page.getByRole("status", { name: "Dice" }).innerText()).replace(/\s+/g, " ");
    if (!panel.includes(result)) fail(`The scene showed "${result}", but the dice panel says "${panel}"`);
    sceneChecked = true;
    await setDiceRolls("dice");
  } else if (!diceOnlyChecked) {
    if (!(await page.locator(".attack-show.dice-only").count())) fail("Dice only should roll the dice without the scene");
    if (await dialog.locator(".scene-card").count()) fail("Dice only should not show the units' cards");
    await page.locator('.attack-show[data-done="true"]').waitFor({ timeout: 15000 });
    await shot("6b-dice-only");
    await close();
    diceOnlyChecked = true;
    await setDiceRolls("none");
  } else {
    await close();
  }
  return true;
}
let hoverChecked = false;
let tagsChecked = false;
let foldChecked = false;
/** An enemy was clicked to see its reach. */
let reachChecked = false;
let followChecked = false;
let attacks = 0;
let eyeChecked = false;
let squadMoves = 0;
let cycled = 0;
/** A figure was moved in two pieces: a short move, then on with what it had left. */
let splitChecked = false;
let dragged = false;
let jumpChecked = false;
let tipChecked = false;
let previewChecked = false;
/** A move was taken back with Undo. */
let undoChecked = false;
/** The log's lines were clicked, filtered and resized. */
let logChecked = false;

/** Middle-clicks a point on the board and returns the hex tooltip's text, then closes it with Escape. */
async function hexTipAt(x, y) {
  await page.mouse.click(x, y, { button: "middle" });
  const tip = page.getByRole("tooltip", { name: "Hex information" });
  await tip.waitFor({ timeout: 5000 });
  const text = await tip.innerText();
  await page.keyboard.press("Escape");
  await tip.waitFor({ state: "hidden" });
  return text;
}

try {
  phase("setup");
  await page.goto(url);
  // A small army keeps the game short; the buttons start at 500.
  await page.getByLabel("Points per player").fill(String(POINTS));
  await page.getByLabel("Points per player").blur();
  await page.getByRole("radio", { name: `${ROUNDS} rounds` }).click();
  // A turn timer long enough never to end a turn of this test.
  await page.getByRole("radio", { name: "15 minutes a turn" }).click();
  await shot("1-setup");
  // Glyphs: four at first; the stepper goes up to all eleven and back.
  const glyphCount = page.getByLabel("Glyphs on the battlefield");
  if ((await glyphCount.innerText()) !== "4") fail(`Glyphs start at "${await glyphCount.innerText()}", not 4`);
  await page.getByRole("button", { name: "More glyphs" }).click();
  if ((await glyphCount.innerText()) !== "5") fail("More glyphs did not add one");
  await page.getByRole("button", { name: "Fewer glyphs" }).click();
  await page.getByRole("button", { name: "Start draft" }).click();

  // Draft: it opens on the battlefield, with every player's start zone marked, before anyone picks.
  await page.getByRole("heading", { name: "Draft" }).waitFor();
  const battlefield = page.getByRole("region", { name: "Battlefield" });
  await battlefield.waitFor();
  await page.waitForFunction(() => window.__aoh?.canvas.isConnected && window.__aoh.stats().frames > 0);
  await shot("2a-draft-map");
  // A middle click on a hex shows its terrain.
  const field = await battlefield.boundingBox();
  const draftTip = await hexTipAt(field.x + field.width / 2, field.y + field.height / 2);
  if (!/Elevation \d/.test(draftTip)) fail(`The hex tooltip in the draft shows no elevation: ${draftTip}`);
  await page.getByRole("button", { name: "Go to the draft" }).click();

  // The draft's cards sort and filter as the unit gallery's do.
  await page.locator(".draft-card").first().waitFor();
  const allCards = await page.locator(".draft-card").count();
  await page.getByRole("combobox", { name: "Type" }).selectOption("hero");
  const heroes = await page.locator(".draft-card").count();
  if (!(heroes > 0 && heroes < allCards)) fail(`Filtering the draft to heroes showed ${heroes} of ${allCards} cards`);
  await page.getByRole("combobox", { name: "Sort by" }).selectOption("points");
  const points = await page.locator(".draft-card").evaluateAll((list) => list.map((c) => Number(c.dataset.points)));
  if (points.some((p, i) => i > 0 && p > points[i - 1])) fail(`Sorting the draft by points, highest first, gave ${points.join(", ")}`);
  await page.getByRole("button", { name: "Clear filters" }).click();
  if ((await page.locator(".draft-card").count()) !== allCards) fail("Clearing the draft's filters did not bring every card back");
  // Size lays out fewer, larger cards, and is remembered.
  for (const [name, want] of [["Small", 4], ["Large", 2], ["Medium", 3]]) {
    await page.getByRole("radio", { name }).click();
    const across = await page.locator(".card-grid").evaluate((g) => getComputedStyle(g).gridTemplateColumns.split(" ").length);
    if (across !== want) fail(`${name} cards lie ${across} across in the draft, not ${want}`);
    const kept = await page.evaluate(() => localStorage.getItem("aoh.draft.size"));
    if (kept !== name.toLowerCase()) fail(`The draft remembers ${kept} cards after choosing ${name}`);
  }
  // Back to the usual order: the draft below takes the first card it can, and the dearest first would leave tiny armies.
  await page.getByRole("combobox", { name: "Sort by" }).selectOption("faction");

  // Then take the first card that is still available each pick.
  // Every unit shows its hex card, with the name and rules text fitted inside it.
  await page.waitForFunction(() => {
    const cards = document.querySelectorAll(".draft-card .hex-card");
    const fitted = [...document.querySelectorAll(".draft-card .hc-name, .draft-card .hc-rules")];
    return cards.length > 0 && fitted.every((el) => el.style.getPropertyValue("--fs"));
  });
  const cardFit = await page.evaluate(() => ({
    cards: document.querySelectorAll(".draft-card .hex-card").length,
    slots: document.querySelectorAll(".draft-card").length,
    spilled: [...document.querySelectorAll(".draft-card .hc-rules")].filter((el) => el.scrollHeight > el.clientHeight + 1).length,
    undrawn: [...document.querySelectorAll(".draft-card .hex-card")].filter((el) => !el.querySelector(".hc-art path")).map((el) => el.dataset.card),
  }));
  if (cardFit.cards !== cardFit.slots) fail(`${cardFit.slots} units in the draft but ${cardFit.cards} hex cards`);
  if (cardFit.spilled) fail(`${cardFit.spilled} cards have rules text that does not fit`);
  // Every unit in the roster has its drawing.
  if (cardFit.undrawn.length) fail(`Cards without unit art: ${cardFit.undrawn.join(", ")}`);
  await shot("2-draft");
  let mapReopened = false;
  // A pick can be taken back: the unit leaves its army and can be drafted again.
  await page.locator(".draft-card button.primary:not([disabled])").first().click();
  await page.getByRole("button", { name: "Undo pick" }).click();
  await page.waitForFunction(() => document.querySelectorAll(".armies li").length === 0);
  if (await page.getByRole("button", { name: "Undo pick" }).count()) fail("Undo pick is offered with nothing drafted");
  let lastPickAsked = false;
  // A different unit each pick while there is one, so the armies mix one-hex figures (which R turns) with bigger ones.
  const drafted = new Set();
  while (await page.getByRole("heading", { name: "Draft" }).count()) {
    const open = page.locator(".draft-card").filter({ has: page.locator("button.primary:not([disabled])") });
    const ids = await open.locator(".hex-card").evaluateAll((cards) => cards.map((c) => c.dataset.card));
    const next = Math.max(0, ids.findIndex((id) => !drafted.has(id)));
    drafted.add(ids[next]);
    await open.nth(next).locator("button.primary").click();
    // The pick that ends the draft asks first, as it cannot be taken back.
    const last = page.getByRole("alertdialog", { name: "Finish the draft?" });
    if (await last.count()) {
      lastPickAsked = true;
      await last.getByRole("button", { name: "Finish the draft" }).click();
      await page.getByRole("region", { name: "Deployment" }).waitFor();
    }
    // The battlefield can be looked at again at any time during the draft.
    if (!mapReopened && (await page.getByRole("button", { name: "View map" }).count())) {
      mapReopened = true;
      await page.getByRole("button", { name: "View map" }).click();
      await battlefield.waitFor();
      await page.getByRole("button", { name: "Go to the draft" }).click();
    }
  }
  if (!mapReopened) fail("The draft ended before the map could be opened again");
  if (!lastPickAsked) fail("The draft ended without asking");

  phase("deployment");
  // Deployment: auto place the first unit, then each player places the rest of their army with one button.
  await page.getByRole("region", { name: "Deployment" }).waitFor();
  // The board's own canvas hook, once it has drawn a frame.
  await page.waitForFunction(() => window.__aoh?.canvas.isConnected && window.__aoh.stats().frames > 0);
  await shot("3-deploy");
  // The board draws each terrain as one instanced mesh; one mesh per hex took over 1000 draw calls.
  const { calls } = await page.evaluate(() => window.__aoh.stats());
  if (calls > MAX_DRAW_CALLS) fail(`The board took ${calls} draw calls (limit ${MAX_DRAW_CALLS})`);
  let checkedFigures = false;
  let restPlaced = false;
  while (await page.getByRole("region", { name: "Deployment" }).count()) {
    if (await page.locator('[aria-label="Deployment"][aria-busy="true"]').count()) {
      await page.waitForTimeout(50);
      continue;
    }
    const rest = page.getByRole("button", { name: "Place the rest of my army" });
    if (checkedFigures && (await rest.count())) {
      restPlaced = await rest.click({ timeout: 3000 }).then(() => true, () => restPlaced);
      continue;
    }
    // The last unit of an army placed by itself may go down before the click lands.
    const auto = page.getByRole("button", { name: "Auto place" });
    if (!(await auto.click({ timeout: 3000 }).then(() => true, () => false))) continue;
    if (!checkedFigures) {
      checkedFigures = true;
      // Placed figures are drawn as models; T swaps them for tokens, and the Display menu brings the models back.
      const models = await trianglesAfter({ steady: 2 });
      await page.keyboard.press("t");
      const tokens = await trianglesAfter({ before: models });
      if (tokens === models) fail(`T did not swap the models for tokens (${models} triangles either way)`);
      // The "?" in the corner opens How to play over the game, and keys pressed in it never reach the board.
      await page.locator(".help-round").click();
      const guide = page.getByRole("dialog", { name: "How to play" });
      await guide.waitFor();
      await page.keyboard.press("t");
      await page.keyboard.press("Escape");
      await guide.waitFor({ state: "detached" });
      if ((await trianglesAfter({ steady: 2 })) !== tokens) fail("A key pressed in How to play reached the board");
      await page.getByRole("button", { name: "Display" }).click();
      await page.getByRole("radio", { name: "Models" }).click();
      // A game has its own music, and the Display panel has its controls.
      if ((await page.evaluate(() => window.__aohMusic?.().mood)) !== "play") fail("The game is not playing its own music");
      if ((await page.getByRole("region", { name: "Display" }).getByRole("checkbox", { name: "Music" }).count()) !== 1) fail("The Display panel has no Music box");
      await buttonsOnScreen("With the Display panel open");
      // A right drag can end over a panel, where the browser's menu must stay shut too.
      if (await opensBrowserMenu(page.getByRole("region", { name: "Display" }))) fail("A right click on a panel opens the browser's menu");
      // The camera follows the acting unit by panning, turning and zooming, each a box of its own and all ticked at first.
      for (const name of ["Auto pan", "Auto rotate", "Auto zoom"]) {
        if (!(await page.getByRole("checkbox", { name }).isChecked())) fail(`${name} is not ticked at first`);
      }
      const back = await trianglesAfter({ expect: models });
      if (back !== models) fail(`The models did not come back: ${back} triangles, not ${models}`);
      // The tiles are detailed at first, with bold outlines drawn as wide lines (triangles); the classic
      // look has thin ones (lines). The choice switches them on the spot, and B does too.
      if (!(await page.getByRole("radio", { name: "Detailed" }).isChecked())) fail("The tiles are not detailed at first");
      if ((await page.evaluate(() => window.__aoh.stats().lines)) !== 0) fail("The detailed tiles drew thin outlines");
      await page.getByRole("radio", { name: "Classic" }).click();
      await page.waitForFunction(() => window.__aoh.stats().lines > 0);
      await page.keyboard.press("b");
      await page.waitForFunction(() => window.__aoh.stats().lines === 0);
      if (!(await page.getByRole("radio", { name: "Detailed" }).isChecked())) fail("B did not bring the detailed tiles back");
      // The board stands on a gaming table, in one of three styles.
      const tables = new Set([back]);
      let last = back;
      for (const table of ["felt", "mat"]) {
        await page.getByLabel("Table", { exact: true }).selectOption(table);
        last = await trianglesAfter({ before: last });
        tables.add(last);
      }
      if (tables.size !== 3) fail(`The three tables should differ, but drew ${[...tables].join(", ")} triangles`);
      await page.getByLabel("Table", { exact: true }).selectOption("tavern");
      if ((await trianglesAfter({ expect: back })) !== back) fail("The first table did not come back");
      await page.getByRole("button", { name: "Display" }).click();
      // The board is drawn only when something changes: with reduced motion, once its short animations end, it rests.
      if (!(await boardRests())) fail("The board kept drawing while nothing moved");
    }
    await page.getByRole("button", { name: "Confirm" }).click();
  }

  if (!restPlaced) fail("No army was placed with one button");

  phase("play");
  let glyphsChecked = false;
  const handled = new Set();
  let turnKey = "";
  let roundSeen = "";
  /** Every one-off check is done: from here on, turns are ended at once. */
  const checksDone = () =>
    dragged && jumpChecked && tipChecked && previewChecked && undoChecked && logChecked && followChecked && hoverChecked && reachChecked && tagsChecked && foldChecked && eyeChecked && sceneChecked && diceOnlyChecked && attacks >= ATTACKS_WANTED && (squadMoves === 0 || cycled > 0);
  for (let step = 0; step < 2000; step++) {
    if (await page.getByRole("dialog", { name: "Game over" }).count()) break;
    // The dice show covers the board: deal with it before anything else. A move can draw a passing
    // strike, whose intro may still be on: let it play first.
    if (await page.getByRole("dialog", { name: "Attack begins" }).count()) await handleAttackIntro();
    if ((await handleInitiative()) || (await handleAttackShow())) continue;

    // Secret token placement behind the pass screen.
    if (await page.locator(".pass-card").count()) {
      await page.locator(".pass-card button").click();
      const rows = page.locator(".token-table tbody tr");
      const n = await rows.count();
      // One token on each unit (the rule now), as many as there are units, up to the player's tokens.
      const ids = (await page.locator(".token-table thead th").allInnerTexts()).slice(1);
      const tokens = ids.slice(0, Math.min(ids.length, n));
      for (const [row, token] of tokens.entries()) {
        await rows.nth(row).getByRole("button", { name: new RegExp(`^Token ${token} on`) }).click();
      }
      // A second token on a unit takes the first one's place.
      if (!tokensChecked && n >= 2 && tokens.length >= 2) {
        tokensChecked = true;
        const [first, second] = tokens;
        await rows.nth(0).getByRole("button", { name: new RegExp(`^Token ${second} on`) }).click();
        if ((await rows.nth(0).getByRole("button", { name: new RegExp(`^Token ${first} on`) }).getAttribute("aria-pressed")) !== "false") fail("A unit kept two tokens");
        if (await page.getByRole("button", { name: "Lock in tokens" }).count()) fail("Tokens could be locked in with one left off");
        await rows.nth(0).getByRole("button", { name: new RegExp(`^Token ${first} on`) }).click();
        await rows.nth(1).getByRole("button", { name: new RegExp(`^Token ${second} on`) }).click();
      }
      if (step === 0 || attacks === 0) await shot("4-tokens");
      await page.getByRole("button", { name: "Lock in tokens" }).click();
      continue;
    }

    const turn = page.getByRole("region", { name: "Current turn" });
    if (!(await turn.count())) {
      await page.waitForTimeout(50);
      continue;
    }
    // Once, at the first turn (nothing covers the board by then): the glyphs scattered face down once every
    // unit was placed are listed under the drawer's Glyphs tab, which shows one tab at a time.
    if (!glyphsChecked) {
      glyphsChecked = true;
      await page.getByRole("tab", { name: "Glyphs" }).click();
      await page.getByRole("region", { name: "Glyphs" }).getByText("4 face down on the battlefield").waitFor();
      if (await page.locator(".log-lines").isVisible()) fail("The log is still showing under the Glyphs tab");
      // Pointing at a score in the round bar says what it is made of; the tooltip goes with the pointer.
      await page.locator(".round-bar .score").first().hover();
      const scoreTip = page.getByRole("tooltip");
      if (!/score: -?\d+.*Won.*Lost.*best score wins/s.test(await scoreTip.innerText())) fail(`The score's tooltip says: ${await scoreTip.innerText()}`);
      await page.locator(".round-label").hover();
      await scoreTip.waitFor({ state: "detached" });
      await page.getByRole("tab", { name: "Log" }).click();
      await page.locator(".log-lines").waitFor();
      // The turn timer counts down from 15 minutes.
      const clock = (await turn.getByRole("timer").innerText()).trim();
      if (!/^1[45]:\d\d$/.test(clock)) fail(`The turn timer reads "${clock}" at the start of a turn`);
      // Ending a turn with figures that have not acted asks for a second press; anything else in between takes that back.
      await page.waitForFunction(() => window.__aohUi?.selected && window.__aohUi.moves.length > 0);
      const banner = await turn.locator(".turn-banner").innerText();
      await page.keyboard.press(" ");
      await page.getByRole("button", { name: "End turn anyway" }).waitFor({ timeout: 5000 });
      await turn.getByText(/not acted yet/).waitFor();
      if ((await turn.locator(".turn-banner").innerText()) !== banner) fail("The first press of Space ended a turn nobody had acted in");
    }
    // Once, after the checks of the camera following the acting figure (a click on the log moves the camera
    // away): a line of the log turns the camera to where it happened; the filter shows only moves; the
    // drawer's grip makes it larger, and a double click puts it back.
    if (!logChecked && followChecked && hoverChecked) {
      logChecked = true;
      await steadyCamera();
      const before = await page.evaluate(() => JSON.stringify(window.__aoh.project(0, 0, 0)));
      const lines = page.locator(".log-lines .log-jump");
      if ((await lines.count()) === 0) fail("No line of the log shows where it happened");
      await lines.first().click();
      await steadyCamera();
      if ((await page.evaluate(() => JSON.stringify(window.__aoh.project(0, 0, 0)))) === before) fail("Clicking a line of the log did not move the camera");
      await page.getByRole("radiogroup", { name: "Show in the log" }).getByRole("radio", { name: "Moves" }).click();
      const shown = await page.locator(".log-lines li:not(.log-round)").allInnerTexts();
      const stray = shown.filter((t) => !/deploys|moves|turns|takes back|slides|rolls/.test(t));
      if (shown.length === 0 || stray.length > 0) fail(`The Moves filter shows: ${JSON.stringify(stray.length ? stray : shown)}`);
      await page.getByRole("radiogroup", { name: "Show in the log" }).getByRole("radio", { name: "All" }).click();
      const drawer = page.locator(".ledger-drawer");
      const was = await drawer.boundingBox();
      const grip = await page.getByRole("separator", { name: "Resize the drawer" }).boundingBox();
      await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2);
      await page.mouse.down();
      await page.mouse.move(grip.x + 120, grip.y - 60, { steps: 4 });
      await page.mouse.up();
      const grown = await drawer.boundingBox();
      if (grown.width < was.width + 100 || grown.height < was.height + 40) fail(`Dragging the grip did not resize the drawer: ${JSON.stringify(was)} to ${JSON.stringify(grown)}`);
      await buttonsOnScreen("With the drawer made larger");
      await page.getByRole("separator", { name: "Resize the drawer" }).dblclick();
      const back = await drawer.boundingBox();
      if (Math.abs(back.width - was.width) > 1) fail(`A double click did not put the drawer back: ${JSON.stringify(back)}`);
    }
    const key = await turn.locator(".turn-banner").innerText();
    const round = await page.locator(".round-label").innerText();
    if (round.split(",")[0] !== roundSeen) {
      roundSeen = round.split(",")[0];
      phase(`${roundSeen}: ${moves} moves, ${attacks} attacks so far`);
    }
    if (`${round}|${key}` !== turnKey) {
      turnKey = `${round}|${key}`;
      handled.clear();
      // A new turn brings the camera to the acting figure and shows its unit's card.
      await page.locator(".hud-right .unit-card-main").waitFor();
      const acting = await page.evaluate(() => window.__aohUi?.selected);
      if (acting && !followChecked) {
        await steadyCamera();
        // Judge only a turn that is still the same turn, with the figure it now has chosen.
        const still = (await turn.locator(".turn-banner").innerText()) === key && (await page.locator(".round-label").innerText()) === round;
        const now = await page.evaluate(() => window.__aohUi?.selected);
        if (still && now) {
          const tag = await tagOf(now);
          const view = page.viewportSize();
          if (!tag || Math.abs(tag.x - view.width / 2) > view.width * 0.2 || Math.abs(tag.y - view.height / 2) > view.height * 0.3) {
            fail(`The camera did not come to the acting figure ${now} at the start of a turn: its tag is at ${JSON.stringify(tag)}`);
          }
          followChecked = true;
        }
      }
      // Resting the pointer on another unit's figure shows its card below the acting unit's, until the pointer leaves.
      if (acting && !hoverChecked) {
        const unit = acting.split("#")[0];
        const others = await page.evaluate((unit) => [...document.querySelectorAll(".label-anchor")].map((a) => a.dataset.id).filter((id) => id.split("#")[0] !== unit), unit);
        for (const id of others) {
          const tag = await tagOf(id);
          if (!tag) continue;
          const at = { x: tag.x, y: tag.y + 30 };
          if (!(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.tagName === "CANVAS", at))) continue;
          await page.mouse.move(at.x, at.y);
          const shown = await page.locator(".hud-right .unit-card-other").waitFor({ timeout: 3000 }).then(() => true, () => false);
          if (shown) await buttonsOnScreen("With two unit cards showing");
          // Over the turn panel, off the board.
          await page.mouse.move(120, 140);
          if (!shown) continue;
          await page.locator(".hud-right .unit-card-other").waitFor({ state: "detached" });
          hoverChecked = true;
          break;
        }
      }
      // A left click on any enemy, a target first, never attacks: it shows how far it could move and attack; Escape hides it.
      if (acting && hoverChecked && !reachChecked) {
        const foes = await page.evaluate((owner) => {
          const targets = new Set(window.__aohUi.targets.map((t) => t.id));
          const ids = [...document.querySelectorAll(".label-anchor")].map((a) => a.dataset.id).filter((id) => id.split(":")[0] !== owner);
          return ids.sort((a, b) => Number(targets.has(b)) - Number(targets.has(a)));
        }, acting.split(":")[0]);
        const lookBack = await lookAt(foes[0]);
        for (const id of foes) {
          const tag = await tagOf(id);
          if (!tag) continue;
          const at = { x: tag.x, y: tag.y + 30 };
          if (!(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.tagName === "CANVAS", at))) continue;
          await page.mouse.move(at.x, at.y);
          if (await page.evaluate(() => window.__aohUi.reach)) fail("Pointing at an enemy showed its reach without a click");
          // Only a click that lands on an enemy: a hex in front of it may be a move.
          if (!(await page.locator(".hud-right .unit-card-other").waitFor({ timeout: 3000 }).then(() => true, () => false))) continue;
          await page.mouse.click(at.x, at.y);
          const reach = await page.waitForFunction(() => window.__aohUi.reach, null, { timeout: 3000 }).then((h) => h.jsonValue(), () => null);
          if (!reach) continue;
          if (reach.strikes === 0) fail(`The reach of ${id} has nowhere it could attack`);
          await page.locator(".reach-key").waitFor();
          await shot("5b-enemy-reach");
          await page.keyboard.press("Escape");
          await page.waitForFunction(() => !window.__aohUi.reach);
          await page.mouse.move(120, 140);
          reachChecked = true;
          break;
        }
        await lookBack();
      }
      // N steps the name tags: on hover only the tag of the figure under the pointer shows, then none, then all again.
      if (acting && hoverChecked && !tagsChecked) {
        const tagsShown = () => page.evaluate(() => [...document.querySelectorAll(".figure-label:not(.tag-off)")].map((t) => t.parentElement.dataset.id));
        const all = await tagsShown();
        await page.keyboard.press("n");
        // The pointer is over the turn panel, so no tag shows.
        await page.waitForFunction(() => document.querySelectorAll(".figure-label:not(.tag-off)").length === 0);
        for (const id of all) {
          const tag = await tagOf(id);
          if (!tag) continue;
          const at = { x: tag.x, y: tag.y + 30 };
          if (!(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.tagName === "CANVAS", at))) continue;
          await page.mouse.move(at.x, at.y);
          const alone = await page
            .waitForFunction((id) => {
              const shown = [...document.querySelectorAll(".figure-label:not(.tag-off)")].map((t) => t.parentElement.dataset.id);
              return shown.length === 1 && shown[0] === id;
            }, id, { timeout: 3000 })
            .then(() => true, () => false);
          if (!alone) {
            await page.mouse.move(120, 140);
            continue;
          }
          await page.keyboard.press("n");
          await page.waitForFunction(() => document.querySelectorAll(".figure-label:not(.tag-off)").length === 0);
          await page.mouse.move(120, 140);
          tagsChecked = true;
          break;
        }
        if (!tagsChecked) await page.keyboard.press("n");
        // Back to all of them.
        await page.keyboard.press("n");
        await page.waitForFunction(() => document.querySelectorAll(".figure-label.tag-off").length === 0);
        if ((await tagsShown()).length !== all.length) fail("Not every name tag came back after N went round");
      }
      // C folds the unit card to a tab, and the board's picture slides right into the space it leaves;
      // the tab opens it again and the picture slides back.
      if (acting && tagsChecked && !foldChecked) {
        await steadyCamera();
        const middle = () => page.evaluate(() => window.__aoh.project(0, 0, 0).x);
        const open = await middle();
        await page.keyboard.press("c");
        await page.locator(".hud-right .card-tab").waitFor();
        if (await page.locator(".hud-right .unit-card-main").count()) fail("The unit card stayed open after C");
        await page.waitForFunction((open) => window.__aoh.project(0, 0, 0).x > open + 40, open, { timeout: 5000 }).catch(() => fail("The picture did not move over when the unit card folded"));
        await page.locator(".hud-right .card-tab").click();
        await page.locator(".hud-right .unit-card-main").waitFor();
        await page.waitForFunction((open) => Math.abs(window.__aoh.project(0, 0, 0).x - open) < 2, open, { timeout: 5000 }).catch(() => fail("The picture did not come back when the unit card opened"));
        foldChecked = true;
      }
    }

    // A move can draw a passing strike, which plays the attack intro (and the dice show while it is on).
    // The dice panel is hidden while it plays, so let it finish before closing the panel.
    if (await page.getByRole("dialog", { name: "Attack begins" }).count()) await handleAttackIntro();
    if (await page.getByRole("dialog", { name: "Attack", exact: true }).count()) await handleAttackShow();
    // The dice stay up until closed (or the next action): close them so they do not cover the board.
    const closeDice = page.getByRole("button", { name: "Close dice" });
    // A new round's dice panel shows for a moment before the initiative show covers it. If the panel
    // goes before the click lands, start the step again: its top lets the show play.
    if ((await closeDice.count()) && !(await closeDice.click({ timeout: 3000 }).then(() => true, () => false))) continue;
    if (checksDone()) {
      await page.getByRole("button", { name: "End turn" }).click();
      await endAnyway();
      continue;
    }

    // Screen points are only good once the camera has stopped gliding.
    await steadyCamera(1);
    const ui = await page.evaluate(() => window.__aohUi);
    // A middle click on a hex the figure could move to shows that hex's terrain and elevation.
    if (!tipChecked && ui?.moves.length) {
      const m = ui.moves[0];
      const p = await screenPoint(m.hex.q, m.hex.r, m.elevation);
      if (p) {
        tipChecked = true;
        const text = await hexTipAt(p.x, p.y);
        if (!/Elevation \d/.test(text)) fail(`The hex tooltip shows no elevation: ${text}`);
      }
    }
    const squad = (await turn.locator(".figure-button").count()) > 1;
    // Attack whenever the selected figure has a target.
    if (ui?.selected && ui.targets.length > 0 && !handled.has(`a:${ui.selected}`)) {
      handled.add(`a:${ui.selected}`);
      const t = ui.targets[0];
      // Points up the target's height: big figures crowded together can stand in front of one
      // another, so a click on one point may land on another figure (the attacker, say).
      const spots = [];
      for (const k of [0.5, 0.85, 0.2]) {
        const s = await screenPoint(t.hex.q, t.hex.r, t.elevation + t.height * k);
        if (s) spots.push(s);
      }
      if (spots.length) {
        const shownBefore = await page.evaluate(() => window.__aoh.woundsShown());
        lastLogLineBefore = await lastLogLine();
        let opened = false;
        for (const p of spots) {
          // A right click attacks; a left click only looks.
          await page.mouse.click(p.x, p.y, { button: "right" });
          // Every attack opens with its intro on the board, whatever Dice rolls says.
          opened = await page.getByRole("dialog", { name: "Attack begins" }).waitFor({ timeout: 5000 }).then(() => true, () => false);
          if (opened) break;
          // The click chose another figure: leave this attack to the loop.
          if ((await page.evaluate(() => window.__aohUi?.selected)) !== ui.selected) break;
        }
        // No spot took the click: try another figure. The end of the game fails if no intro was ever seen.
        if (!opened) continue;
        await handleAttackIntro();
        // The attack show comes up next, until dice rolls are switched off.
        if (!diceOnlyChecked && (await page.getByRole("dialog", { name: "Attack", exact: true }).waitFor({ timeout: 5000 }).then(() => true, () => false))) {
          await handleAttackShow();
        }
        // Once the show is over, the wounds float up from the figures hit (0 for a miss).
        if (!woundsChecked && woundsBefore !== null) {
          await page.waitForFunction((n) => window.__aoh.woundsShown() > n, woundsBefore, { timeout: 15000 });
          woundsChecked = true;
        }
        // The click made an attack if, once its shows are over, its wound numbers floated up (a 0 for
        // a miss); an attack click cannot start any other. Judged by that, not by a render soon after
        // the click: the first attack's dice scene can hold the page up for seconds in software.
        const attacked = await page
          .waitForFunction((n) => window.__aoh.woundsShown() > n, shownBefore, { timeout: 15000 })
          .then(() => true, () => false);
        if (attacked) attacks++;
        // Only straight after the first attack: a later click that made no attack leaves the count at 1.
        if (attacked && attacks === 1) {
          await shot("6-attack");
          // The roll stays on screen: it no longer clears itself after a few seconds.
          await page.waitForTimeout(5500);
          if (!(await page.getByRole("status", { name: "Dice" }).count())) fail("The dice cleared themselves");
        }
        continue;
      }
    }
    // Without reduced motion the arrow bobs and the rings pulse for good, so the board keeps drawing;
    // with it they stand still and the board rests.
    if (ui?.selected && !motionChecked) {
      motionChecked = true;
      await page.emulateMedia({ reducedMotion: "no-preference" });
      const drew = await page.evaluate(
        () =>
          new Promise((resolve) => {
            const start = window.__aoh.stats().frames;
            const end = performance.now() + 15000;
            const check = () => {
              if (window.__aoh.stats().frames - start >= 5) resolve(true);
              else if (performance.now() > end) resolve(false);
              else setTimeout(check, 100);
            };
            check();
          }),
      );
      if (!drew) fail("The arrow and rings did not move without reduced motion");
      await page.emulateMedia({ reducedMotion: "reduce" });
      if (!(await boardRests())) fail("The board kept drawing with reduced motion");
    }
    // H makes the chosen figure jump, so it can be found: its name tag rises and comes back down.
    // In a squad only that figure jumps; the rest of the squad stays where it is.
    if (ui?.selected && !jumpChecked) {
      await steadyCamera();
      const tagTop = (id) => document.querySelector(`.label-anchor[data-id="${id}"]`)?.getBoundingClientRect().y;
      const rest = await page.evaluate(tagTop, ui.selected);
      const unit = ui.selected.split("#")[0];
      const squadmates = await page.evaluate(
        ({ unit, selected }) =>
          [...document.querySelectorAll(".label-anchor")]
            .filter((a) => a.dataset.id.split("#")[0] === unit && a.dataset.id !== selected && a.style.visibility !== "hidden")
            .map((a) => [a.dataset.id, a.getBoundingClientRect().y]),
        { unit, selected: ui.selected },
      );
      if (rest !== undefined && (await tagOf(ui.selected))) {
        await page.keyboard.press("h");
        const rose = await page
          .waitForFunction(({ id, rest }) => document.querySelector(`.label-anchor[data-id="${id}"]`)?.getBoundingClientRect().y < rest - 25, { id: ui.selected, rest }, { timeout: 5000 })
          .then(() => true, () => false);
        if (!rose) fail("H did not make the acting figure jump");
        for (const [id, y] of squadmates) {
          const now = await page.evaluate(tagTop, id);
          if (now !== undefined && Math.abs(now - y) > 2) fail(`H made ${id} jump too, not just the chosen figure`);
        }
        jumpChecked = true;
        // Back on its hex before anything is clicked.
        await page.waitForFunction(({ id, rest }) => Math.abs(document.querySelector(`.label-anchor[data-id="${id}"]`)?.getBoundingClientRect().y - rest) < 2, { id: ui.selected, rest });
      }
    }
    // Move the selected figure toward the nearest enemy, once.
    if (ui?.selected && !handled.has(`m:${ui.selected}`) && ui.moves.length > 0) {
      handled.add(`m:${ui.selected}`);
      const score = (m) => Math.min(...ui.enemies.map((e) => hexDistance(m.hex, e.hex)));
      const ranked = [...ui.moves].sort((a, b) => score(a) - score(b));
      // Until it has worked once, move by dragging the figure onto the hex. The camera must stay still meanwhile.
      // (Onto a hex without risks: a risky one asks for a click after the drop, which the tutorial test covers.)
      if (!dragged) {
        const tag = await tagOf(ui.selected);
        const grip = tag && { x: tag.x, y: tag.y + 30 };
        const onCanvas = grip && (await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.tagName === "CANVAS", grip));
        let drop = null;
        for (const m of ranked.filter((r) => !r.asks).slice(0, 8)) {
          drop = await screenPoint(m.hex.q, m.hex.r, m.elevation);
          if (drop) break;
        }
        if (onCanvas && drop) {
          const camera = await page.evaluate(() => JSON.stringify(window.__aoh.project(0, 0, 0)));
          await page.mouse.move(grip.x, grip.y);
          await page.mouse.down();
          await page.mouse.move(grip.x + 8, grip.y + 8, { steps: 2 });
          const held = await page.waitForFunction(() => window.__aohUi?.dragging, null, { timeout: 3000 }).then(() => true, () => false);
          if (held) {
            await page.mouse.move(drop.x, drop.y, { steps: 6 });
            const over = await page.waitForFunction(() => window.__aohUi?.dragging?.over, null, { timeout: 3000 }).then(() => true, () => false);
            if (over && moves === 0) await shot("5-dragging");
            // Checked while the figure is still held: once it lands, the camera may follow the squad's next figure.
            if ((await page.evaluate(() => JSON.stringify(window.__aoh.project(0, 0, 0)))) !== camera) fail("Dragging a figure turned the camera");
            await page.mouse.up();
            if (over) {
              await page.waitForFunction((was) => JSON.stringify(window.__aohUi.moves) !== was, JSON.stringify(ui.moves));
              const after = await page.evaluate(() => window.__aohUi);
              dragged = true;
              moves++;
              if (squad) squadMoves++;
              if (squad) squadHandOff(ui, after);
              await checkTurning();
              continue;
            }
          } else {
            await page.mouse.up();
          }
        }
      }
      // Until it has worked once, make a short move first, so the figure has movement left for a second piece.
      const near = (m) => (ui.selectedAt ? hexDistance(m.hex, ui.selectedAt.hex) : 0);
      const order = splitChecked ? ranked : [...ui.moves].sort((a, b) => near(a) - near(b));
      for (const m of order.slice(0, 8)) {
        const p = await screenPoint(m.hex.q, m.hex.r, m.elevation);
        if (!p) continue;
        // Once a game: hovering the hex shows where the figure ends and which way it will face, and the move leaves it so.
        let preview = null;
        if (!previewChecked) {
          await page.mouse.move(p.x, p.y);
          preview = await page
            .waitForFunction(({ q, r }) => {
              const v = window.__aohUi?.preview;
              return v && v.to.hex.q === q && v.to.hex.r === r ? v : null;
            }, m.hex, { timeout: 5000 })
            .then((h) => h.jsonValue(), () => null);
          // Another figure's model can stand over the hex (big cavalry crowded together) and take the
          // pointer, so no preview shows: try the next hex. The end of the game fails if none ever did.
          if (!preview) continue;
        }
        const linesBefore = await page.locator(".log-lines li").count();
        await clickMove(p);
        await page.waitForTimeout(120);
        const { after, lines } = await page.evaluate(() => ({ after: window.__aohUi, lines: document.querySelectorAll(".log-lines li").length }));
        // A big figure's model can stand over the hex and take the click, which chooses that figure: its
        // moves differ, but nothing moved and the log has no new line. Leave that figure to the loop. (A
        // move that rolled dice holds its line back while its show plays, and the show is on the page.)
        if (after.selected !== ui.selected && lines === linesBefore && !(await page.locator(".fight-intro, [role=dialog]").count())) break;
        if (after.moves.length === 0 || JSON.stringify(after.moves) !== JSON.stringify(ui.moves)) {
          moves++;
          if (preview) {
            const facing = await page.evaluate((id) => window.__aohUi.facingOf(id), ui.selected);
            if (facing !== preview.facing) fail(`The preview showed ${ui.selected} ending its move facing ${preview.facing} degrees, but it faces ${facing}`);
            previewChecked = true;
          }
          if (moves === 1) await shot("5-moved");
          if (squad) squadMoves++;
          if (squad) squadHandOff(ui, after);
          await checkTurning();
          // The same figure, still chosen with movement left, moves on: the second piece of its move.
          if (!splitChecked && after.selected === ui.selected && after.moves.length > 0) await secondPiece(after);
          // Once a game (after the move in pieces): Undo takes the move back, leaving the figure where it
          // was, and one undo fewer. A move that rolled dice cannot be taken back; a later one is tried.
          else if (!undoChecked && splitChecked) {
            const undo = turn.getByRole("button", { name: /^Undo/ });
            if (await undo.isEnabled()) {
              const label = await undo.innerText();
              await undo.click();
              await page.locator(".log-lines li", { hasText: "'s move (" }).waitFor();
              const went = await page
                .waitForFunction(({ id, at }) => window.__aohUi?.selected === id && JSON.stringify(window.__aohUi.selectedAt) === at, { id: ui.selected, at: JSON.stringify(ui.selectedAt) }, { timeout: 5000 })
                .then(() => true, () => false);
              if (!went) {
                const back = await page.evaluate(() => window.__aohUi);
                fail(`Undo left ${back.selected} at ${JSON.stringify(back.selectedAt)}, not ${ui.selected} at ${JSON.stringify(ui.selectedAt)}`);
              }
              if ((await undo.innerText()) === label) fail(`Undo did not use up an undo: it still reads ${label}`);
              undoChecked = true;
            }
          }
          break;
        }
      }
      continue;
    }
    if (ui?.selected) {
      handled.add(`a:${ui.selected}`);
      handled.add(`m:${ui.selected}`);
    }
    // Switch to a squad figure that can still do something, or end the turn.
    const buttons = turn.locator(".figure-button:not([disabled])");
    let switched = false;
    for (let i = 0; i < (await buttons.count()); i++) {
      await buttons.nth(i).click();
      const now = await page.evaluate(() => window.__aohUi);
      const sel = now?.selected;
      if (sel && ((now.targets.length > 0 && !handled.has(`a:${sel}`)) || (now.moves.length > 0 && !handled.has(`m:${sel}`)))) {
        switched = true;
        break;
      }
    }
    if (!switched) {
      const endTurn = page.getByRole("button", { name: "End turn" });
      const eye = page.getByRole("button", { name: "Eye view" });
      // Once a game: eye view must be closed before the turn can end.
      if (!eyeChecked && (await eye.isEnabled())) {
        eyeChecked = true;
        await eye.click();
        await page.getByRole("button", { name: "Exit eye view" }).waitFor();
        if (await endTurn.isEnabled()) fail("End turn is allowed while in eye view");
        // Eye view turns only within the figure's front cone, so a view already at one edge cannot turn
        // further that way: a drag, then the arrow keys, each try one way and then the other.
        const probe = () => page.evaluate(() => JSON.stringify(window.__aoh?.project(0, 0, 0)));
        const turned = (before) =>
          page.waitForFunction((b) => JSON.stringify(window.__aoh?.project(0, 0, 0)) !== b, before, { timeout: 3000 }).then(() => true, () => false);
        const drag = async (dx) => {
          const before = await probe();
          await page.mouse.move(800, 500);
          await page.mouse.down();
          await page.mouse.move(800 + dx, 520, { steps: 8 });
          await page.mouse.up();
          return turned(before);
        };
        if (!(await drag(120)) && !(await drag(-240))) fail("Dragging in eye view did not turn the camera either way");
        const key = async (name) => {
          const before = await probe();
          await page.keyboard.down(name);
          const moved = await turned(before);
          await page.keyboard.up(name);
          return moved;
        };
        if (!(await key("ArrowRight")) && !(await key("ArrowLeft"))) fail("The arrow keys did not turn the eye view camera either way");
        await page.getByRole("button", { name: "Exit eye view" }).click();
        await page.getByRole("button", { name: "Eye view" }).waitFor();
      }
      // Space ends the turn (the button does the same).
      if (step % 2 === 0) await page.keyboard.press(" ");
      else await endTurn.click();
      await endAnyway();
    }
  }

  phase("game over");
  const over = page.getByRole("dialog", { name: "Game over" });
  if (!(await over.count())) fail("The game did not reach the game over screen");
  await shot("7-game-over");
  await page.waitForFunction(() => window.__aohMusic?.().mood === "victory", null, { timeout: 3000 }).catch(() => fail("The game over screen did not bring in the victory music"));
  // The game's sound effects were asked for: drafting and placing, hops, the attack, its dice and wounds, and each new round.
  const sfx = await page.evaluate(() => window.__aohSfx?.() ?? {});
  const unheard = ["placed", "hop", "dice", "round"].filter((id) => !(sfx[id] > 0));
  if (!(sfx.melee > 0 || sfx.ranged > 0)) unheard.push("melee or ranged");
  if (unheard.length) fail(`No sound for: ${unheard.join(", ")} (${JSON.stringify(sfx)})`);
  const heading = await over.getByRole("heading").innerText();
  if (!/wins|share the win|Nobody/.test(heading)) fail(`Unexpected result: ${heading}`);

  // The battle summary: a line per player through every turn, award cards, a row per unit, and the
  // chart's tip on hover; a column heading sorts the table, and Escape goes back to the panel.
  phase("battle summary");
  await over.getByRole("button", { name: "Battle summary" }).click();
  const summary = page.getByRole("dialog", { name: "Battle summary" });
  await summary.waitFor();
  // The chart draws once its box has a size.
  await summary.locator(".score-line").first().waitFor({ state: "attached", timeout: 10000 });
  const lines = await summary.locator(".score-line").count();
  if (lines !== 2) fail(`The score chart has ${lines} lines, not one per player`);
  const turnsCharted = await summary.locator(".score-line").first().evaluate((l) => l.getAttribute("points").trim().split(" ").length);
  const turnsFact = Number(await summary.locator(".summary-facts dt", { hasText: "Turns" }).locator("xpath=following-sibling::dd[1]").innerText());
  if (turnsCharted < turnsFact + 1) fail(`The chart has ${turnsCharted} points for ${turnsFact} turns`);
  if (attacks > 0 && (await summary.locator(".summary-award").count()) === 0) fail("No award cards after a game with attacks");
  const unitRows = await summary.locator(".summary-units tbody tr").count();
  if (unitRows < 2) fail(`The unit table has ${unitRows} rows`);
  const plot = await summary.locator(".summary-fig").boundingBox();
  await page.mouse.move(plot.x + plot.width / 2, plot.y + plot.height / 2);
  await summary.locator(".summary-tip").waitFor({ timeout: 5000 });
  await summary.getByRole("button", { name: "Wounds taken" }).click();
  if ((await summary.locator('th[aria-sort="descending"]').innerText()) !== "Wounds taken") fail("A column heading did not sort the unit table");
  await shot("8-battle-summary");
  await page.keyboard.press("Escape");
  await over.waitFor({ timeout: 5000 });
  if (moves === 0) fail("No figure moved during the game");
  if (!turnChecked) fail("No figure that had moved was turned with R");
  if (!dragged) fail("No figure was ever moved by dragging it");
  if (!jumpChecked) fail("The H key was never tried");
  if (!previewChecked) fail("The move preview was never checked");
  if (!followChecked) fail("The camera was never checked following the acting figure");
  if (!hoverChecked) fail("Resting the pointer on another unit never showed its card");
  if (!reachChecked) fail("Clicking an enemy never showed its reach");
  if (!tagsChecked) fail("The N key never showed a name tag on hover alone");
  if (!foldChecked) fail("The unit card was never folded to its tab");
  if (!eyeChecked) fail("Eye view was never tried");
  if (!motionChecked) fail("The arrow and rings were never checked with and without reduced motion");
  if (!initiativeChecked) fail("The initiative d20s were never rolled");
  if (!sceneChecked || !diceOnlyChecked) fail("The attack scene and dice only were not both seen");
  if (!introChecked || !woundsChecked) fail("No attack intro or wound number was seen");
  if (squadMoves > 0 && cycled === 0) fail("Squads never moved on to their next figure after a move");
  if (!splitChecked) fail("No figure moved in two pieces");
  if (!undoChecked) fail("No move was taken back with Undo");
  if (!logChecked) fail("The log's lines, filter and grip were never tried");
  if (errors.length > 0) fail(`Console errors:\n${errors.join("\n")}`);
  console.log(`Full game played: ${moves} moves, ${attacks} attacks. Result: ${heading}`);
} catch (err) {
  if (failureShots) await page.screenshot({ path: `${failureShots}/full-game-failure.png` }).catch(() => {});
  if (errors.length > 0) console.error(`Console errors:\n${errors.join("\n")}`);
  throw err;
} finally {
  await browser.close();
  await new Promise((resolve) => server.httpServer.close(resolve));
}
