// Plays against the CPU: a game against one CPU from the menu, through the draft (the CPU drafts by itself, and Undo
// pick takes back the player's pick with the CPU's after it), deployment and tokens with no pass screen, to the CPU's
// turns: each move is pointed out (its figure, its path, a line in the turn panel) and waits before it happens, the
// player can move the camera meanwhile and the CPU does not take it back. A dialog pauses the CPU. Reloaded, the
// game goes on.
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

  // A dialog pauses it: open for longer than its pace, and nothing has been played.
  await untilCpu((c) => c.next !== null, "its next choice");
  await page.getByRole("button", { name: "Save game" }).click();
  await page.getByRole("dialog", { name: "Save game" }).waitFor();
  const played = (await saved()).commands.length;
  await page.waitForTimeout(3500); // Longer than its pace: there is no state to wait for when nothing should happen.
  if ((await saved()).commands.length !== played) fail("The CPU played on behind an open dialog");
  await page.getByRole("dialog", { name: "Save game" }).getByRole("button", { name: "Cancel" }).click();

  // ---- Its attacks leave the camera and the pointer to the player ----------
  // Its pace can be changed under Display: fast, so the armies meet sooner.
  await page.getByRole("button", { name: "Display", exact: true }).click();
  await page.getByRole("radiogroup", { name: "CPU turns" }).getByRole("radio", { name: "Fast" }).click();
  await page.getByRole("button", { name: "Display", exact: true }).click();
  // The intro stays about 2 seconds, and on a slow machine the drag alone can take longer: an attack whose intro
  // has gone by then says nothing, so try with the next one.
  let intro = null;
  for (let tries = 0; !intro; tries++) {
    if (tries === 6) fail("None of six CPU attacks showed its intro after the camera was dragged");
    await untilCpu((c) => c.next?.targets.length > 0, "whom it would attack");
    if (shots) await page.screenshot({ path: `${shots}/cpu-attack.png` });
    // The camera, dragged now, stays where the player put it: no glide to the fight.
    await page.mouse.move(640, 420);
    await page.mouse.down();
    await page.mouse.move(700, 440, { steps: 3 });
    await page.mouse.up();
    // Read in the page as it opens.
    const seen = await page
      .waitForFunction(() => {
        const el = document.querySelector('[role="dialog"][aria-label="Attack begins"]');
        return el && { covers: getComputedStyle(el).pointerEvents !== "none", glides: window.__aoh.cameraBusy() };
      }, null, { timeout: 6000 })
      .catch((e) => {
        if (e.name !== "TimeoutError") throw e;
      });
    intro = (await seen?.jsonValue()) ?? null;
  }
  if (intro.glides) fail("The camera glided to the CPU's attack after the player had moved it");
  if (intro.covers) fail("The CPU's attack covers the board");

  // Reloaded, the game is at the same turn, and the CPU plays on.
  const round = await page.locator(".round-label").innerText();
  await page.reload();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.locator(".round-label").waitFor(LONG);
  if ((await page.locator(".round-label").innerText()) !== round) fail("The game against the CPU came back at another turn");
  await untilCpu((c) => c.next !== null, "anything after a reload");

  if (errors.length > 0) fail(`Console errors:\n${errors.join("\n")}`);
  console.log("CPU test passed: the CPU drafts, deploys and plays by itself, points out each move and attack before making it, waits behind dialogs, leaves the camera to the player, and goes on after a reload.");
} catch (err) {
  if (errors.length > 0) console.error(`Console errors:\n${errors.join("\n")}`);
  if (failureShots) await page.screenshot({ path: `${failureShots}/cpu-failure.png` }).catch(() => {});
  throw err;
} finally {
  await browser.close();
  await new Promise((resolve) => server.httpServer.close(resolve));
}
