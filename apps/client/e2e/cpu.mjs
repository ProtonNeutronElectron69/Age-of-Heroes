// Plays against the CPU: a game against one CPU from the menu, through the draft (the CPU drafts by itself, and Undo
// pick takes back the player's pick with the CPU's after it), deployment and tokens with no pass screen, to the CPU's
// turns: each move is pointed out (its figure, its path, a line in the turn panel) and waits before it happens, the
// camera goes to each figure (unless Display says not to) and to every attack on the player. A dialog, and Pause CPUs,
// hold the CPU. The dice of an attack on the player fill the screen. Reloaded, the game goes on. Then, from a save file
// written here, one CPU attacks another: the small dice board, with the fight in sight above it until it is over.
// Usage: node e2e/cpu.mjs   (serves the build in apps/client/dist)
import { chromium } from "playwright";
import { preview } from "vite";

const shots = process.env.E2E_SCREENSHOTS;
const failureShots = process.env.E2E_FAILURE_SCREENSHOTS ?? shots;

function fail(message) {
  throw new Error(message);
}

const server = await preview({ preview: { port: 4188, strictPort: true }, logLevel: "error" });
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch({
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, reducedMotion: "reduce" });
// Test mode (src/testMode.ts): a simpler gaming table to draw, and the narrower zoom limits. No dice show (full-game checks
// it), and the slow CPU pace, so a slow frame does not eat the time a move is pointed out for.
await context.addInitScript(() => {
  window.__aohTest = true;
  try {
    localStorage.setItem("aoh.display", JSON.stringify({ ...JSON.parse(localStorage.getItem("aoh.display") ?? "{}"), dice: "none", cpuPace: "slow" }));
  } catch {
    // No storage: nothing to set.
  }
});
const page = await context.newPage();
const errors = [];
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
page.on("pageerror", (e) => errors.push(e.stack ?? e.message));

const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem("age-of-heroes:save:v2")));
const cpuNow = () => page.evaluate(() => window.__aohUi?.cpu ?? null);
const LONG = { timeout: 60_000 };
/** Longer than the slow pace and the moment a new figure gets: there is no state to wait for when nothing should happen. */
const HELD_MS = 5000;

/** The attack being shown, and where its dice are: how far down the window they start, and whether they are the small dice board. */
const diceNow = (p) =>
  p.evaluate(() => ({
    ...window.__aohUi.fight,
    below: document.querySelector(".attack-show.full.below") !== null,
    top: document.querySelector(".attack-show .scene-canvas").getBoundingClientRect().top / window.innerHeight,
  }));

/** A save with two CPUs' heroes side by side and the person's far away, at the start of the first round. */
function cpuDuel() {
  const hexes = [0, 1, 2, 3, 4].flatMap((r) => Array.from({ length: 14 }, (_, c) => ({ q: c - Math.floor(r / 2), r })));
  const spots = [[0, 0], [10, 3], [11, 3]].map(([q, r]) => ({ hex: { q, r }, elevation: 1, rotation: 0 }));
  const map = {
    formatVersion: 1,
    id: "test-cpu-duel",
    name: "CPU duel",
    description: "",
    pieces: hexes.map((origin, i) => ({ id: `p${i}`, shape: "single", terrain: "grass", origin, rotation: 0, layer: 0 })),
    scenery: [],
    startZones: spots.map((s, seat) => ({ seat, hexes: [s.hex] })),
    layouts: { 3: [0, 1, 2] },
  };
  const ids = ["p1", "p2", "p3"];
  const cpu = { difficulty: "normal", army: "melee", style: "aggressive" };
  return {
    formatVersion: 1,
    setup: {
      mapId: map.id,
      seed: 3,
      roundLimit: 5,
      facing: true,
      players: [
        { id: "p1", name: "Ann", color: "#1e88e5" },
        { id: "p2", name: "Red CPU", color: "#e53935", cpu },
        { id: "p3", name: "Green CPU", color: "#43a047", cpu },
      ],
      armies: Object.fromEntries(ids.map((p) => [p, ["kenzo"]])),
    },
    map,
    commands: [
      ...ids.map((player, i) => ({ type: "deployUnit", player, unitId: `${player}:0`, placements: [{ figureId: `${player}:0#1`, ...spots[i] }] })),
      ...ids.map((player) => ({ type: "placeTokens", player, tokens: Object.fromEntries(["1", "2", "3", "X"].map((t) => [t, `${player}:0`])) })),
    ],
  };
}

/** Place the player's tokens, one on each unit. */
async function placeTokens() {
  const rows = page.locator(".token-table tbody tr");
  const n = await rows.count();
  for (const [row, token] of (await page.locator(".token-table thead th").allInnerTexts()).slice(1).slice(0, n).entries()) {
    await rows.nth(row).getByRole("button", { name: new RegExp(`^Token ${token} on`) }).click();
  }
  await page.getByRole("button", { name: "Lock in tokens" }).click();
}

/** End the player's turns and place their tokens until the CPU points something out that `wanted` accepts. */
async function untilCpu(wanted, what) {
  const until = Date.now() + 180_000;
  while (Date.now() < until) {
    if (await page.locator(".pass-screen").count()) fail("A game with one person asked to pass the screen");
    const cpu = await cpuNow();
    if (cpu && wanted(cpu)) return cpu;
    if (await page.locator(".token-table").count()) await placeTokens();
    // In the page, so a button that goes meanwhile is no error.
    await page.evaluate(() => [...document.querySelectorAll("button")].find((b) => /^End turn/.test(b.textContent.trim()) && !b.disabled)?.click());
    await page.waitForTimeout(60);
  }
  fail(`The CPU never showed ${what}`);
}

try {
  await page.goto(url);
  await page.getByRole("radio", { name: "Play against CPU" }).click();
  await page.getByLabel("Points per player").fill("200");
  await page.getByLabel("Points per player").blur();
  await page.getByRole("radio", { name: "Hard", exact: true }).click();
  await page.getByRole("combobox", { name: /CPU behavior$/ }).selectOption({ label: "Aggressive" });
  await page.getByRole("button", { name: "Start draft" }).click();

  // ---- The draft: the CPU answers each pick by itself ----------------------
  await page.getByRole("button", { name: "Go to the draft" }).click();
  const picks = async () => (await saved()).commands.filter((c) => c.type === "draftPick");
  const setup = (await saved()).setup;
  const [me, cpu] = [setup.players.find((p) => !p.cpu).id, setup.players.find((p) => p.cpu).id];
  const { armyBonus, edge, cpu: seat } = setup.players.find((p) => p.cpu);
  if (seat.difficulty !== "hard" || seat.style !== "aggressive" || armyBonus !== 15 || edge) fail(`The CPU's seat is ${JSON.stringify({ seat, armyBonus, edge })}`);
  if (!(await page.getByText("a CPU has 230").count())) fail("The draft does not say the CPU has more points");
  const myPick = page.locator(".draft-card button.primary:not([disabled])");
  await myPick.first().click(LONG);
  await page.waitForFunction((id) => JSON.parse(localStorage.getItem("age-of-heroes:save:v2")).commands.some((c) => c.type === "draftPick" && c.player === id), cpu, LONG);
  // Undo takes back the CPU's picks since as well, and it is the player's pick again.
  await page.getByText(/choose a unit/).waitFor(LONG);
  await page.getByRole("button", { name: "Undo pick" }).click();
  if ((await saved()).commands.at(-1).type !== "draftUndo" || (await saved()).commands.at(-1).player !== me) fail("Undo pick did not take back the player's own pick");
  const before = (await picks()).length;
  await myPick.first().click();
  await page.waitForFunction((n) => JSON.parse(localStorage.getItem("age-of-heroes:save:v2")).commands.filter((c) => c.type === "draftPick").length > n, before, LONG);
  // Done: the CPU finishes its own army and the draft ends.
  while (await page.getByRole("heading", { name: "Draft" }).count()) {
    await page.evaluate(() => {
      const button = (t) => [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === t && !b.disabled);
      (button("Finish the draft") ?? button("Done drafting"))?.click();
    });
    await page.waitForTimeout(60);
  }

  // ---- Deployment, and tokens with no pass screen --------------------------
  while (!(await page.locator(".token-table").count())) {
    await page.evaluate(() => {
      const button = (t) => [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === t && !b.disabled);
      (button("Confirm") ?? button("Auto place"))?.click();
    });
    await page.waitForTimeout(60);
  }

  // ---- A CPU's move is pointed out before it happens -----------------------
  const intent = await untilCpu((c) => c.next?.path?.length > 0, "where a figure would move");
  const shownAt = Date.now();
  const place = (id) => page.evaluate((f) => window.__aohUi.placeOf(f), id);
  const start = await place(intent.figure);
  if (!intent.text.includes("CPU moves")) fail(`The turn panel says "${intent.text}" as the CPU moves`);
  const panel = await page.getByRole("region", { name: "Current turn" }).innerText();
  if (!panel.includes(intent.text)) fail("The turn panel does not say what the CPU is about to do");
  if (await page.getByRole("button", { name: "End turn" }).count()) fail("The player can end the CPU's turn");
  if (shots) await page.screenshot({ path: `${shots}/cpu-move.png` });

  await page.waitForFunction((from) => JSON.stringify(window.__aohUi.placeOf(from.id)) !== from.at, { id: intent.figure, at: JSON.stringify(start) }, LONG);
  if (Date.now() - shownAt < 2000) fail("The CPU moved less than two seconds after pointing it out");

  // The camera has gone to the figure it moved, as Display has it by default.
  const follows = (id) => page.waitForFunction((f) => window.__aohUi.followed === f, id, { timeout: 5000 });
  await untilCpu((c) => c.next?.path?.length > 0, "its next move");
  await follows((await cpuNow()).figure);

  // Pause CPUs holds what it has pointed out, and the board and the cards stay free; Resume (here the K key) lets it go on.
  const heldAt = await untilCpu((c) => c.next?.path?.length > 0, "a move to pause");
  await page.getByRole("button", { name: "Pause CPUs" }).click();
  const heldCommands = (await saved()).commands.length;
  if (!(await page.getByRole("region", { name: "Current turn" }).innerText()).includes("Paused")) fail("The turn panel does not say the CPU is paused");
  await page.waitForTimeout(HELD_MS);
  if ((await saved()).commands.length !== heldCommands) fail("The CPU played on while it was paused");
  if ((await cpuNow()).text !== heldAt.text) fail("The pause took down what the CPU was about to do");
  if (shots) await page.screenshot({ path: `${shots}/cpu-paused.png` });
  await page.keyboard.press("k");
  await page.getByRole("button", { name: "Pause CPUs" }).waitFor();
  await page.waitForFunction((n) => JSON.parse(localStorage.getItem("age-of-heroes:save:v2")).commands.length > n, heldCommands, LONG);

  // A dialog pauses it: open for longer than its pace, and nothing has been played.
  await untilCpu((c) => c.next !== null, "its next choice");
  await page.getByRole("button", { name: "Save game" }).click();
  await page.getByRole("dialog", { name: "Save game" }).waitFor();
  const played = (await saved()).commands.length;
  await page.waitForTimeout(HELD_MS);
  if ((await saved()).commands.length !== played) fail("The CPU played on behind an open dialog");
  await page.getByRole("dialog", { name: "Save game" }).getByRole("button", { name: "Cancel" }).click();

  // ---- The camera's two choices, and its attacks on the player ----------------
  // Its pace can be changed under Display: fast, so the armies meet sooner.
  await page.getByRole("button", { name: "Display", exact: true }).click();
  await page.getByRole("radiogroup", { name: "CPU turn speed" }).getByRole("radio", { name: "Fast" }).click();
  await page.getByRole("checkbox", { name: "Camera follows each CPU figure" }).uncheck();
  await page.getByRole("checkbox", { name: "Camera shows attacks and specials between CPUs" }).uncheck();
  await page.getByRole("combobox", { name: "Dice rolls" }).selectOption({ label: "Full scene" });
  await page.getByRole("button", { name: "Display", exact: true }).click();
  // The camera stays where it is as the CPU picks its figures now.
  // One pointed out before the switch went off may still be the one the camera went to, so wait for another.
  const last = await page.evaluate(() => window.__aohUi.followed);
  const alone = await untilCpu((c) => c.next?.path?.length > 0 && c.figure !== null && c.figure !== last, "a move with the camera left alone");
  if ((await page.evaluate(() => window.__aohUi.followed)) === alone.figure) fail("The camera followed a CPU's figure with that switched off");
  // An attack on the player's own figures is always shown, even from where the player has just moved the camera; the
  // pointer stays free. The intro stays about 2 seconds, and on a slow machine the drag alone can take longer: an
  // attack whose show has gone by then says nothing, so try with the next one.
  let intro = null;
  for (let tries = 0; !intro; tries++) {
    if (tries === 6) fail("None of six CPU attacks showed its intro after the camera was dragged");
    await untilCpu((c) => c.next?.targets.length > 0, "whom it would attack");
    if (shots) await page.screenshot({ path: `${shots}/cpu-attack.png` });
    await page.mouse.move(640, 420);
    await page.mouse.down();
    await page.mouse.move(700, 440, { steps: 3 });
    await page.mouse.up();
    // Read in the page as it opens, once the page has said which fight it is (just after it draws).
    const seen = await page
      .waitForFunction(() => {
        const el = document.querySelector('[role="dialog"][aria-label="Attack begins"]');
        const fight = window.__aohUi.fight;
        return el && fight && { covers: getComputedStyle(el).pointerEvents !== "none", framed: fight.framed };
      }, null, { timeout: 6000 })
      .catch((e) => {
        if (e.name !== "TimeoutError") throw e;
      });
    intro = (await seen?.jsonValue()) ?? null;
  }
  if (!intro.framed) fail("The camera did not come to the CPU's attack on the player");
  if (intro.covers) fail("The CPU's attack covers the board");

  // The player is in this fight, so its dice fill the screen.
  await page.locator('.attack-show[data-done="true"]').waitFor(LONG);
  const mine = await diceNow(page);
  if (!mine.wide || mine.below || mine.top > 0.4) fail(`The dice of an attack on the player do not fill the screen: ${JSON.stringify(mine)}`);
  if (shots) await page.screenshot({ path: `${shots}/cpu-attack-dice.png` });
  await page.waitForFunction(() => window.__aohUi.fight === null, null, LONG);

  // Reloaded, the game is at the same turn, and the CPU plays on.
  const round = await page.locator(".round-label").innerText();
  await page.reload();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.locator(".round-label").waitFor(LONG);
  if ((await page.locator(".round-label").innerText()) !== round) fail("The game against the CPU came back at another turn");
  await untilCpu((c) => c.next !== null, "anything after a reload");

  // ---- One CPU attacks another: the small dice board, under the fight -------------
  const other = await context.newPage();
  other.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  other.on("pageerror", (e) => errors.push(e.stack ?? e.message));
  await page.goto("about:blank");
  // The full dice scene, for this page (the first one turned it on in the Display panel).
  await other.addInitScript(() => localStorage.setItem("aoh.display", JSON.stringify({ dice: "scene", cpuPace: "slow" })));
  await other.goto(url);
  await other.getByRole("button", { name: "Saved games" }).click();
  await other.getByLabel("Save file").setInputFiles({ name: "cpus.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(cpuDuel())) });
  await other.getByRole("button", { name: "Load anyway" }).click(); // The first page's game is still unfinished.
  await other.evaluate(() => {
    // The person's turn, if it comes first, is ended (twice: nobody has acted).
    window.setInterval(() => [...document.querySelectorAll("button")].find((b) => /^End turn/.test(b.textContent.trim()) && !b.disabled)?.click(), 200);
  });
  await other.locator('.attack-show[data-done="true"]').waitFor(LONG);
  const theirs = await diceNow(other);
  if (theirs.wide || !theirs.below || theirs.top < 0.5) fail(`The dice of a fight between CPUs are not in the small dice board: ${JSON.stringify(theirs)}`);
  if (theirs.part !== "dice" || !theirs.shown || !theirs.framed) fail(`The fight between CPUs left the board before its dice were read: ${JSON.stringify(theirs)}`);
  if (shots) await other.screenshot({ path: `${shots}/cpu-small-dice.png` });
  await other.waitForFunction(() => window.__aohUi.fight === null, null, LONG);

  if (errors.length > 0) fail(`Console errors:\n${errors.join("\n")}`);
  console.log("CPU test passed: the CPU drafts, deploys and plays by itself, points out each move and attack before making it, waits behind dialogs and while paused, brings the camera to what matters, goes on after a reload, and fights another CPU above the small dice board.");
} catch (err) {
  if (errors.length > 0) console.error(`Console errors:\n${errors.join("\n")}`);
  if (failureShots) await context.pages().at(-1).screenshot({ path: `${failureShots}/cpu-failure.png` }).catch(() => {});
  throw err;
} finally {
  await browser.close();
  await new Promise((resolve) => server.httpServer.close(resolve));
}
