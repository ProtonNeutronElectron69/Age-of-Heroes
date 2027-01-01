// Saves a hot-seat game mid-battle and brings it back three ways: from the
// saved games list, from the game kept after a reload, and from a save file.
// Then plays Carry Off from a save file written here: a landing, then a hex to set the enemy down on;
// and turns a big figure round where it stands, with an enemy at its back and no room to swing round.
// Usage: node e2e/saves.mjs   (serves the build in apps/client/dist)
import { chromium } from "playwright";
import { preview } from "vite";

const shotsDir = process.env.E2E_SCREENSHOTS;
const failureShots = process.env.E2E_FAILURE_SCREENSHOTS ?? shotsDir;

function fail(message) {
  throw new Error(message);
}

const server = await preview({ preview: { port: 4182, strictPort: true }, logLevel: "error" });
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch({
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
// Reduced motion stills the board's endless decorations (the arrow's bob, the rings' pulse),
// so the board rests between actions instead of drawing every frame in software.
const context = await browser.newContext({ viewport: { width: 1280, height: 820 }, acceptDownloads: true, reducedMotion: "reduce" });
// Test mode (src/testMode.ts): a simpler gaming table to draw, and the narrower zoom limits.
await context.addInitScript(() => {
  window.__aohTest = true;
  // No dice show: this test does not look at it, and it would cover the board (full-game checks it).
  try {
    localStorage.setItem("aoh.display", JSON.stringify({ ...JSON.parse(localStorage.getItem("aoh.display") ?? "{}"), dice: "none" }));
  } catch {
    // No storage: nothing to set.
  }
});
const page = await context.newPage();
const errors = [];
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
page.on("pageerror", (e) => errors.push(e.stack ?? e.message));
page.on("dialog", (d) => d.accept());
/** Answers the game's own confirm dialog (it replaced the browser's) with its confirm button. */
const confirmIn = async (button) => {
  const ask = page.getByRole("alertdialog");
  await ask.getByRole("button", { name: button, exact: true }).click();
  await ask.waitFor({ state: "detached" });
};
const shot = async (name) => shotsDir && page.screenshot({ path: `${shotsDir}/saves-${name}.png` });

/** What identifies a moment in the game: the round bar and the whole log. */
async function snapshot() {
  const round = await page.locator(".round-label").innerText();
  const log = await page.locator(".log-lines").innerText();
  return { round, log };
}

async function expectSameGame(before, how) {
  await page.locator(".round-label").waitFor();
  // A pass screen may come up first if tokens were being placed; the board state is what matters.
  const after = await snapshot();
  if (after.round !== before.round) fail(`${how}: expected "${before.round}", got "${after.round}"`);
  if (after.log !== before.log) fail(`${how}: the game log differs after loading`);
}

/** Clicks the top of a hex on the board, once the camera is still. */
const clickHex = (hex) => pointAt(hex, 1, true);

/** Moves the pointer to a height above a hex, once the camera is still, and clicks there if asked. */
async function pointAt({ q, r }, elevation, click = false) {
  const at = () => page.evaluate(([q, r, e]) => (window.__aoh?.canvas.isConnected && !window.__aoh.cameraBusy() && !window.__aoh.boardBehind() ? window.__aoh.project(q, r, e) : null), [q, r, elevation]);
  for (let last = null; ; ) {
    const now = await at();
    if (now && last && now.x === last.x && now.y === last.y) return click ? page.mouse.click(now.x, now.y) : page.mouse.move(now.x, now.y);
    last = now;
    await page.waitForTimeout(100);
  }
}

/** A save as its first turn begins: Quillara (p1) beside three Thornwood Boars (p2) on a small field of grass. */
function carryOffGame() {
  const hexes = [0, 1, 2, 3, 4].flatMap((r) => Array.from({ length: 8 }, (_, c) => ({ q: c - Math.floor(r / 2), r })));
  const spots = [[1, 2], [0, 2], [0, 3], [1, 3]].map(([q, r]) => ({ hex: { q, r }, elevation: 1, rotation: 0 }));
  // The roll to grab the Boar succeeds with this seed.
  return smallGame({ name: "Carry Off", seed: 1, hexes, armies: { p1: ["quillara"], p2: ["thornwood-boars"] }, zones: [[spots[0].hex], spots.slice(1).map((s) => s.hex)], spots: [spots.slice(0, 1), spots.slice(1)] });
}

/** A save as its first turn begins: Pyroth (p1) at the end of a passage one hex wide, his back to Dame Rowena (p2) and the field beyond. */
function hemmedInGame() {
  const hexes = [{ q: 0, r: 0 }, { q: 1, r: 0 }, ...[-1, 0, 1].flatMap((r) => [3, 4, 5].map((q) => ({ q, r }))), { q: 2, r: 0 }];
  const at = (q) => ({ hex: { q, r: 0 }, elevation: 1, rotation: 0 });
  return smallGame({ name: "Hemmed in", seed: 1, hexes, armies: { p1: ["pyroth"], p2: ["dame-rowena"] }, zones: [[at(0).hex, at(1).hex], [at(2).hex]], spots: [[at(0)], [at(2)]] });
}

/** A save as its first turn begins: one unit each for two players, on flat grass. */
function smallGame({ name, seed, hexes, armies, zones, spots }) {
  const map = {
    formatVersion: 1,
    id: `test-${name.toLowerCase().replace(/ /g, "-")}`,
    name,
    description: "",
    pieces: hexes.map((origin, i) => ({ id: `p${i}`, shape: "single", terrain: "grass", origin, rotation: 0, layer: 0 })),
    scenery: [],
    startZones: zones.map((hexes, seat) => ({ seat, hexes })),
    layouts: { 2: [0, 1] },
  };
  const deploy = (player, at) => ({ type: "deployUnit", player, unitId: `${player}:0`, placements: at.map((s, i) => ({ figureId: `${player}:0#${i + 1}`, ...s })) });
  const tokens = (player) => ({ type: "placeTokens", player, tokens: Object.fromEntries(["1", "2", "3", "X"].map((t) => [t, `${player}:0`])) });
  return {
    formatVersion: 1,
    setup: {
      mapId: map.id,
      seed,
      roundLimit: 5,
      facing: true,
      bigMoves: "wholeBase",
      players: [
        { id: "p1", name: "Ann", color: "#c0392b" },
        { id: "p2", name: "Bo", color: "#2980b9" },
      ],
      armies,
    },
    map,
    commands: [
      deploy("p1", spots[0]),
      deploy("p2", spots[1]),
      tokens("p1"),
      tokens("p2"),
    ],
  };
}

try {
  await page.goto(url);
  // 100 points: one unit each, for a short game.
  await page.getByLabel("Points per player").fill("100");
  await page.getByLabel("Points per player").blur();
  await page.getByRole("radio", { name: "5 rounds" }).click();
  await page.getByRole("radio", { name: "Point goal 75%" }).click();
  await page.getByRole("button", { name: "Start draft" }).click();

  // Draft: saving is offered here too.
  await page.getByRole("heading", { name: "Draft" }).waitFor();
  if (!(await page.getByRole("button", { name: "Save game" }).count())) fail("No Save button during the draft");
  // The draft opens on the battlefield.
  await page.getByRole("button", { name: "Go to the draft" }).click();
  while (await page.getByRole("heading", { name: "Draft" }).count()) {
    await page.locator(".draft-card button.primary:not([disabled])").first().click();
    // The last pick asks before it ends the draft.
    const finish = page.getByRole("button", { name: "Finish the draft" });
    if (await finish.count()) {
      await finish.click();
      break;
    }
  }
  await page.getByRole("region", { name: "Deployment" }).waitFor();
  while (await page.getByRole("region", { name: "Deployment" }).count()) {
    await page.getByRole("button", { name: "Auto place" }).click();
    await page.getByRole("button", { name: "Confirm" }).click();
  }

  // Place tokens for both players and play two turns (ending them is enough to move the game on),
  // then stop on the next turn, whichever round it falls in: with one token per unit, a small army
  // has only a turn or two each round.
  for (let turns = 0; ; ) {
    if (await page.locator(".pass-card").count()) {
      await page.locator(".pass-card button").click();
      const rows = page.locator(".token-table tbody tr");
      // One token on each unit, as many as there are units, up to the player's tokens.
      const n = await rows.count();
      for (const [row, token] of (await page.locator(".token-table thead th").allInnerTexts()).slice(1).slice(0, n).entries()) {
        await rows.nth(row).getByRole("button", { name: new RegExp(`^Token ${token} on`) }).click();
      }
      await page.getByRole("button", { name: "Lock in tokens" }).click();
      continue;
    }
    const end = page.getByRole("button", { name: "End turn" });
    if (await end.count()) {
      if (turns >= 2) break;
      await end.click();
      // Nobody has acted, so it asks for a second press.
      const anyway = page.getByRole("button", { name: "End turn anyway" });
      if (await anyway.count()) await anyway.click();
      turns++;
      continue;
    }
    await page.waitForTimeout(50);
  }
  await page.getByRole("button", { name: "End turn" }).waitFor();
  const before = await snapshot();

  // Pointing at the point goal in the round bar explains it, and a score's tooltip names it too.
  const goal = (await page.locator(".point-goal").innerText()).match(/^first to (\d+)$/)?.[1];
  if (!goal) fail(`The round bar shows no point goal: ${before.round}`);
  const tip = page.getByRole("tooltip");
  await page.locator(".point-goal").hover();
  if (!(await tip.innerText()).includes(`a score of ${goal} or more`)) fail(`The point goal's tooltip says: ${await tip.innerText()}`);
  await page.locator(".round-bar .score").first().hover();
  if (!(await tip.innerText()).includes(`when a score reaches ${goal} or after round 5`)) fail(`The score's tooltip says: ${await tip.innerText()}`);
  await page.locator(".turn-banner").first().hover();
  await tip.waitFor({ state: "detached" });

  // ---- Save under a name, and download a file -----------------------------
  await page.getByRole("button", { name: "Save game" }).click();
  const dialog = page.getByRole("dialog", { name: "Save game" });
  await dialog.getByLabel("Save name").fill("Test battle");
  await shot("1-dialog");
  await dialog.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByRole("status").filter({ hasText: 'Saved as "Test battle"' }).waitFor();

  await page.getByRole("button", { name: "Save game" }).click();
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("dialog", { name: "Save game" }).getByRole("button", { name: "Download file" }).click(),
  ]);
  const file = await download.path();
  if (!/age-of-heroes-.*\.json$/.test(download.suggestedFilename())) fail(`Odd file name ${download.suggestedFilename()}`);

  // ---- Quit, then load from the list ---------------------------------------
  await page.getByRole("button", { name: "Quit game" }).click();
  await confirmIn("Quit game");
  await page.getByRole("button", { name: "Saved games" }).click();
  const list = page.getByRole("list", { name: "Saved games" });
  await list.waitFor();
  if ((await list.getByRole("listitem").count()) !== 1) fail("Expected one saved game");
  if (!(await page.getByRole("button", { name: "Continue", exact: true }).isDisabled())) fail("A quit game should not be offered to continue");
  await shot("2-list");
  await page.getByRole("button", { name: "Load Test battle", exact: true }).click();
  await expectSameGame(before, "Loading from the list");

  // ---- Reload: the game is kept and offered to continue --------------------
  await page.reload();
  // A new game would replace it, so Start draft and Quick battle ask first; Cancel keeps it.
  for (const name of ["Start draft", "Quick battle"]) {
    await page.getByRole("button", { name }).click();
    const ask = page.getByRole("alertdialog", { name: "Replace your unfinished game?" });
    await ask.waitFor();
    await ask.getByRole("button", { name: "Cancel" }).click();
    await ask.waitFor({ state: "detached" });
  }
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expectSameGame(before, "Continuing after a reload");

  // ---- Quit, then open the downloaded file --------------------------------
  await page.getByRole("button", { name: "Quit game" }).click();
  await confirmIn("Quit game");
  await page.getByRole("button", { name: "Saved games" }).click();
  await page.getByRole("button", { name: "Load a save file" }).waitFor();
  await page.getByLabel("Save file").setInputFiles(file);
  await expectSameGame(before, "Loading the save file");

  await page.getByRole("button", { name: "Quit game" }).click();
  await confirmIn("Quit game");

  // ---- Delete --------------------------------------------------------------
  await page.getByRole("button", { name: "Saved games" }).click();
  await page.getByRole("button", { name: "Delete Test battle", exact: true }).click();
  await confirmIn("Delete");
  if (await page.getByRole("list", { name: "Saved games" }).count()) fail("The save was not deleted");

  // ---- Carry Off, from a save file written here ------------------------------
  // Quillara starts her turn beside three Boars and takes the second: the player picks the landing, then the hex to set the Boar down on.
  await page.getByLabel("Save file").setInputFiles({ name: "carry-off.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(carryOffGame())) });
  const boar = "p2:0#2";
  const carryOff = page.getByRole("radio", { name: "Carry off Thornwood Boars 2" });
  await carryOff.click();
  const placed = (id) => page.evaluate((id) => window.__aohUi.placeOf(id)?.hex, id);
  const landing = { q: 3, r: 1 };
  await clickHex(landing);
  const { dropping, moves } = await page.waitForFunction(() => window.__aohUi.dropping && { dropping: window.__aohUi.dropping, moves: window.__aohUi.moves }).then((h) => h.jsonValue());
  if (dropping.id !== boar) fail(`Carrying off ${dropping.id}, not the Boar`);
  if (dropping.spots.length !== 6 || moves.length > 0) fail(`Expected 6 hexes to set it down on and no moves, got ${dropping.spots.length} and ${moves.length}`);
  if ((await placed("p1:0#1")).q !== 1) fail("She flew before the drop hex was picked");
  await shot("5-carry-off");
  // Esc goes back to picking a landing, with the Boar still chosen.
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => !window.__aohUi.dropping && window.__aohUi.moves.length > 0);
  if ((await carryOff.getAttribute("aria-checked")) !== "true") fail("Esc let go of the Boar");
  await clickHex(landing);
  await page.waitForFunction(() => window.__aohUi.dropping);
  const drop = { q: 4, r: 1 };
  // It opens as every special does, with its name. The intro lasts 2
  // seconds, which a busy machine can spend on one drawn frame, so the page itself notes it as it opens.
  await page.evaluate(() => {
    new MutationObserver((_, watcher) => {
      const intro = document.querySelector(".fight-intro");
      if (!intro) return;
      window.__introSeen = { kind: intro.getAttribute("data-kind"), title: intro.querySelector(".fight-title")?.innerText ?? "" };
      watcher.disconnect();
    }).observe(document.body, { childList: true, subtree: true });
  });
  await clickHex(drop);
  const intro = await page.waitForFunction(() => window.__introSeen).then((h) => h.jsonValue());
  if (intro.kind !== "special" || !/carry off on thornwood boars 2/i.test(intro.title)) fail(`Carry Off opened with a ${intro.kind} intro: ${intro.title}`);
  if ((await page.evaluate(() => window.__aohSfx().special)) !== 1) fail("Carry Off opened without a special ability's sound");
  await shot("6-carry-off-intro");
  await page.waitForFunction(() => window.__aohUi.placeOf("p1:0#1")?.hex.q === 3);
  const boarAt = await placed(boar);
  if (boarAt.q !== drop.q || boarAt.r !== drop.r) fail(`The Boar was set down at ${JSON.stringify(boarAt)}: ${await page.locator(".log-lines").innerText()}`);
  await page.locator(".fight-intro").waitFor({ state: "detached" });
  if (shotsDir) await page.waitForTimeout(1500);
  await shot("7-carried-off");
  if ((await page.evaluate(() => window.__aohUi.targets.length)) > 0) fail("Carry Off left Quillara an attack");
  await page.getByRole("button", { name: "Quit" }).click();
  await confirmIn("Quit game");

  // ---- A big figure turned round where it stands, from a save file written here ------------------------------
  await page.getByLabel("Save file").setInputFiles({ name: "hemmed-in.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(hemmedInGame())) });
  await page.waitForFunction(() => window.__aohUi?.turnsInPlace.length === 1 && window.__aoh?.canvas.isConnected);
  if (await page.evaluate(() => window.__aohUi.targets.length)) fail("Pyroth can attack behind his back");
  // Pointing at him and pressing R shows him the other way round, and a click turns him.
  await pointAt({ q: 0, r: 0 }, 3);
  await page.waitForFunction(() => /press R to turn it on the spot|only turn where it stands/.test(document.body.innerText));
  await page.keyboard.press("r");
  await page.waitForFunction(() => window.__aohUi.preview?.to.rotation === 3);
  await shot("8-turn-round");
  await pointAt({ q: 0, r: 0 }, 3, true);
  await page.waitForFunction(() => window.__aohUi.selectedAt?.rotation === 3 && window.__aohUi.selectedAt.hex.q === 1);
  await page.waitForFunction(() => window.__aohUi.targets.length === 1);
  if (!/Pyroth[^\n]* turns\./.test(await page.locator(".log-lines").innerText())) fail(`The log does not say that he turned: ${await page.locator(".log-lines").innerText()}`);
  await shot("9-turned-round");

  if (errors.length > 0) fail(`Console errors:\n${errors.join("\n")}`);
  console.log(`Saves test passed: saved at ${before.round}, loaded from the list, after a reload and from a file.`);
} catch (err) {
  if (failureShots) await page.screenshot({ path: `${failureShots}/saves-failure.png` }).catch(() => {});
  if (errors.length > 0) console.error(`Console errors:\n${errors.join("\n")}`);
  throw err;
} finally {
  await browser.close();
  await new Promise((resolve) => server.httpServer.close(resolve));
}
