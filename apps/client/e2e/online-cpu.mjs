// CPU players in an online game, through the real game server: the host adds one in the lobby (with its army, behavior
// and difficulty) and the guest sees it; it drafts, deploys and plays by itself among two people; each of its moves is
// pointed out on both screens before it happens; and once the host has left the game, it plays on against the guest,
// whose browser then does its thinking.
// The rules of who is asked, when, and what is refused are in the server's unit tests (apps/server/test/cpu.test.ts).
// Usage: node e2e/online-cpu.mjs   (needs apps/client/dist and apps/server/dist built)
import { spawn } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { preview } from "vite";

const here = dirname(fileURLToPath(import.meta.url));
const shots = process.env.E2E_SCREENSHOTS;
const failureShots = process.env.E2E_FAILURE_SCREENSHOTS ?? shots;
const GAME_PORT = 8098;
const LONG = { timeout: 60_000 };

const started = Date.now();
const phase = (name) => console.log(`[${((Date.now() - started) / 1000).toFixed(1)}s] ${name}`);
function fail(message) {
  throw new Error(message);
}

const gameServer = spawn(process.execPath, [resolve(here, "../../server/dist/index.js")], {
  env: { ...process.env, PORT: String(GAME_PORT) },
  stdio: ["ignore", "inherit", "inherit"],
});
for (let i = 0; !(await fetch(`http://localhost:${GAME_PORT}/health`).then((r) => r.ok, () => false)); i++) {
  if (i > 50) fail("The game server did not start");
  await new Promise((r) => setTimeout(r, 100));
}
const web = await preview({ preview: { port: 4189, strictPort: true }, logLevel: "error" });
const url = web.resolvedUrls.local[0];

const errors = [];
const everyone = [];
/** One browser per player: in one shared browser their boards queue behind each other to be drawn. */
async function newPlayer(label) {
  const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const context = await browser.newContext({ viewport: { width: 1280, height: 820 }, reducedMotion: "reduce" });
  // Test mode (src/testMode.ts), no dice show (full-game checks it), and the slow CPU pace, so a slow frame does not eat
  // the time a move is pointed out for.
  await context.addInitScript(() => {
    window.__aohTest = true;
    try {
      localStorage.setItem("aoh.display", JSON.stringify({ ...JSON.parse(localStorage.getItem("aoh.display") ?? "{}"), dice: "none", cpuPace: "slow" }));
    } catch {
      // No storage: nothing to set.
    }
  });
  // Every move of a CPU's this page points out, noted as the page shows it, and when the figure then moves: a move is
  // pointed out for only 3 seconds, which a busy machine can spend before the test next looks at the page.
  await context.addInitScript(() => {
    window.__shownMoves = [];
    let ui;
    Object.defineProperty(window, "__aohUi", {
      get: () => ui,
      set(next) {
        ui = next;
        const place = (id) => JSON.stringify(next.placeOf(id));
        for (const m of window.__shownMoves) if (m.movedAt === null && place(m.figure) !== m.from) m.movedAt = Date.now();
        const { cpu } = next;
        if (!cpu?.figure || !cpu.next?.path?.length) return;
        const from = place(cpu.figure);
        const key = `${cpu.figure} ${from} ${JSON.stringify(cpu.next.path)}`;
        if (window.__shownMoves.some((m) => m.key === key)) return;
        window.__shownMoves.push({
          key,
          figure: cpu.figure,
          text: cpu.text,
          from,
          shownAt: Date.now(),
          movedAt: null,
          alert: document.querySelector('[role="alert"]')?.textContent ?? null,
          clock: document.querySelector(".turn-clock") !== null,
        });
      },
    });
  });
  const page = await context.newPage();
  // The Online panel asks the default server's health page before this test's own is typed in: nothing runs there.
  page.on("console", (m) => m.type() === "error" && !/WebSocket/.test(m.text()) && !m.location()?.url?.endsWith("/health") && errors.push(`${label}: ${m.text()}`));
  page.on("pageerror", (e) => errors.push(`${label}: ${e.stack ?? e.message}`));
  const player = { label, browser, page };
  everyone.push(player);
  return player;
}

/** Click the first of these buttons that is there, in the page, so one that goes meanwhile is no error. */
const press = (p, ...names) =>
  p.page.evaluate((names) => {
    const buttons = [...document.querySelectorAll("button")].filter((b) => !b.disabled);
    const found = names.map((n) => buttons.find((b) => b.textContent.trim() === n)).find(Boolean);
    found?.click();
    return found?.textContent.trim() ?? null;
  }, names);

/** Whatever the game waits for from this person: place tokens, or end the turn. */
async function keepUp(p) {
  const rows = p.page.locator(".token-table tbody tr");
  if (await rows.count()) {
    const n = await rows.count();
    for (const [row, token] of (await p.page.locator(".token-table thead th").allInnerTexts()).slice(1).slice(0, n).entries()) {
      await rows.nth(row).getByRole("button", { name: new RegExp(`^Token ${token} on`) }).click();
    }
    await p.page.getByRole("button", { name: "Lock in tokens" }).click();
    return;
  }
  await press(p, "End turn anyway", "End turn");
}

/** Keep these people's side of the game going until one of them sees the CPU point out what `wanted` accepts. */
async function untilCpu(people, wanted, what) {
  const until = Date.now() + 90_000;
  while (Date.now() < until) {
    for (const p of people) {
      const cpu = await p.page.evaluate(() => window.__aohUi?.cpu ?? null);
      if (cpu && wanted(cpu)) return cpu;
    }
    for (const p of people) await keepUp(p);
    await people[0].page.waitForTimeout(60);
  }
  fail(`The CPU never showed ${what}`);
}

/** Keep both people's side of the game going until one CPU move has been pointed out, and then made, on both screens. */
async function movedOnBoth(a, b) {
  const until = Date.now() + 90_000;
  while (Date.now() < until) {
    const [onA, onB] = await Promise.all([a, b].map((p) => p.page.evaluate(() => window.__shownMoves.filter((m) => m.movedAt !== null))));
    for (const move of onA) {
      const same = onB.find((m) => m.key === move.key);
      if (same) return [move, same];
    }
    for (const p of [a, b]) await keepUp(p);
    await a.page.waitForTimeout(60);
  }
  fail("No CPU move was pointed out on both screens before it was made");
}

try {
  const [dana, eve] = await Promise.all([newPlayer("dana"), newPlayer("eve")]);

  // ---- The lobby ------------------------------------------------------------
  await dana.page.goto(url);
  await dana.page.getByRole("radio", { name: "Online" }).click();
  const field = dana.page.getByLabel("Game server address");
  if (!(await field.isVisible())) await dana.page.getByRole("button", { name: "Advanced" }).click();
  await field.fill(`ws://localhost:${GAME_PORT}/ws`);
  await dana.page.getByLabel("Your name").fill("Dana");
  await dana.page.getByLabel("Points per player").fill("200");
  await dana.page.getByLabel("Points per player").blur();
  await dana.page.getByRole("button", { name: "Create room" }).click();
  const invite = await dana.page.getByRole("button", { name: "Copy invite link" }).getAttribute("data-link");
  await eve.page.goto(invite);
  await eve.page.getByLabel("Your name").fill("Eve");
  await eve.page.getByRole("button", { name: "Join", exact: true }).click();
  await eve.page.getByText("Waiting for the host to start.").waitFor();
  if (await eve.page.getByRole("button", { name: "Add CPU player" }).count()) fail("A guest could add a CPU player");

  // Four armies at most: with two people there is room for two CPUs, and one is taken out again.
  const add = dana.page.getByRole("button", { name: "Add CPU player" });
  await add.click();
  await dana.page.getByRole("combobox", { name: "Yellow CPU behavior" }).selectOption({ label: "Aggressive" });
  await add.click();
  await dana.page.getByRole("button", { name: "Remove Purple CPU" }).waitFor();
  if (!(await add.isDisabled())) fail("A third CPU player could join two people");
  if (shots) await dana.page.screenshot({ path: `${shots}/online-cpu-lobby.png` });
  await dana.page.getByRole("button", { name: "Remove Purple CPU" }).click();
  await dana.page.getByRole("radio", { name: "Hard", exact: true }).click();
  await eve.page.getByText("Balanced army, behavior: aggressive").waitFor();
  await eve.page.getByText("CPU difficulty: Hard.").waitFor();
  if (shots) await eve.page.screenshot({ path: `${shots}/online-cpu-lobby-guest.png` });
  await dana.page.getByRole("button", { name: "Start game" }).click(LONG);

  // ---- The draft: the CPU drafts along with the people -------------------------
  phase("draft");
  for (const p of [dana, eve]) await p.page.getByRole("button", { name: "Go to the draft" }).click(LONG);
  await eve.page.getByText("a CPU has 230").waitFor();
  await dana.page.locator(".draft-card button.primary:not([disabled])").first().click(LONG);
  await eve.page.getByText(/Drafted by Yellow CPU/).first().waitFor(LONG);
  while (!(await dana.page.locator(".round-label").count()) || !(await eve.page.locator(".round-label").count())) {
    for (const p of [dana, eve]) {
      // One unit is enough for Eve; Dana has hers.
      if (await p.page.getByRole("heading", { name: "Draft" }).count()) {
        if (p === eve && !(await p.page.getByRole("button", { name: "Undo pick" }).count())) await p.page.evaluate(() => document.querySelector(".draft-card button.primary:not([disabled])")?.click());
        else await press(p, "Finish the draft", "Done drafting");
      } else await press(p, "Confirm", "Auto place");
    }
    await dana.page.waitForTimeout(60);
    if (Date.now() - started > 180_000) fail("The draft and deployment never ended");
  }

  // ---- The CPU's move is pointed out on both screens before it happens ----------
  phase("the CPU's turn");
  await untilCpu([dana, eve], (c) => c.next?.path?.length > 0, "where a figure would move");
  if (shots) await eve.page.screenshot({ path: `${shots}/online-cpu-move.png` });
  const moved = await movedOnBoth(dana, eve);
  for (const [p, move] of [[dana, moved[0]], [eve, moved[1]]]) {
    if (!move.text.includes("Yellow CPU moves")) fail(`${p.label}'s turn panel says "${move.text}" as the CPU moves`);
    // Rolls for initiative cross on the way to the server: nobody's screen may complain about it.
    if (move.alert) fail(`${p.label} sees an error: ${move.alert}`);
    if (move.clock) fail(`The turn timer runs on the CPU's turn on ${p.label}'s screen`);
  }
  // A page held up in drawing shows the move late, so the longer of the two counts.
  if (Math.max(...moved.map((m) => m.movedAt - m.shownAt)) < 1500) fail("The CPU moved at once, before anyone could follow it");

  // ---- Either person may pause the CPU for both, and either may let it go on --------
  phase("a pause");
  await eve.page.getByRole("button", { name: "Pause CPUs" }).click(LONG);
  const resume = dana.page.getByRole("button", { name: "Resume CPUs" });
  await resume.waitFor(LONG);
  await resume.click(LONG);
  await eve.page.getByRole("button", { name: "Pause CPUs" }).waitFor(LONG);

  // ---- The host leaves: the guest's browser thinks for it from then on ----------
  phase("the host leaves");
  await dana.page.getByRole("button", { name: "Leave game" }).click(LONG);
  await dana.page.getByRole("alertdialog").getByRole("button", { name: "Leave game" }).click(LONG);
  await dana.page.getByRole("radio", { name: "Online" }).waitFor(LONG);
  await dana.browser.close();
  everyone.splice(everyone.indexOf(dana), 1);
  // Two CPU turns, so the second was worked out with the host long gone.
  const first = await untilCpu([eve], (c) => c.next !== null, "anything after the host left");
  await eve.page.waitForFunction((text) => window.__aohUi.cpu?.text !== text, first.text, LONG);
  await untilCpu([eve], (c) => c.next !== null, "anything more after the host left");

  if (errors.length > 0) fail(`Console errors:\n${errors.join("\n")}`);
  console.log("Online CPU test passed: the host adds CPU players in the lobby, they draft and play among people, both screens see each move pointed out first, and the game goes on without the host.");
} catch (err) {
  if (errors.length > 0) console.error(`Console errors:\n${errors.join("\n")}`);
  if (failureShots) for (const p of everyone) await p.page.screenshot({ path: `${failureShots}/online-cpu-${p.label}-failure.png` }).catch(() => {});
  throw err;
} finally {
  await Promise.all(everyone.map((p) => p.browser.close()));
  await new Promise((r) => web.httpServer.close(r));
  gameServer.kill();
}
