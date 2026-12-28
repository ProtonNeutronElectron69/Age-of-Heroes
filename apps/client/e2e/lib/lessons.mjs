// What the tests that play the tutorial's lessons share: the page, and playing a lesson as its tips say.
import { chromium } from "playwright";
import { preview } from "vite";

export const shots = process.env.E2E_SCREENSHOTS;
const failureShots = process.env.E2E_FAILURE_SCREENSHOTS ?? shots;

export function fail(message) {
  throw new Error(message);
}

/**
 * Serves the build on `port` and opens a page on it. `flags` are set on the window (test hooks) and `kept` in the
 * browser's storage before the game loads. `name` starts the names of its screenshots.
 */
export async function openLessons({ name, port, flags = {}, kept = {} }) {
  const server = await preview({ preview: { port, strictPort: true }, logLevel: "error" });
  const url = server.resolvedUrls.local[0];
  const browser = await chromium.launch({
    args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
  });
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, reducedMotion: "reduce" });
  await context.addInitScript((given) => {
    window.__aohTest = true;
    Object.assign(window, given.flags);
    for (const [key, value] of Object.entries(given.kept)) if (localStorage.getItem(key) === null) localStorage.setItem(key, value);
  }, { flags, kept });
  const page = await context.newPage();
  page.setDefaultTimeout(60_000);
  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.stack ?? e.message));

  const tip = page.getByRole("status", { name: "Tutorial" });
  let shot = 0;
  /** Wait for the tip with this title; its picture is kept when E2E_SCREENSHOTS is set. */
  async function step(title) {
    await tip.getByRole("heading", { name: title, exact: true }).waitFor();
    await settled();
    // The tip is whole in the window, whatever it points at.
    const inside = await tip.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return r.left >= 0 && r.top >= 0 && r.right <= window.innerWidth && r.bottom <= window.innerHeight;
    });
    if (!inside) fail(`The tip "${title}" is partly outside the window`);
    if (shots) await page.screenshot({ path: `${shots}/${name}-${String(++shot).padStart(2, "0")}-${title.replace(/\W+/g, "-").toLowerCase()}.png` });
  }
  /** The camera is at rest and the board is this lesson's. */
  const settled = () => page.waitForFunction(() => !window.__aoh || (window.__aoh.canvas.isConnected && !window.__aoh.cameraBusy()));
  const next = (name = "Next") => tip.getByRole("button", { name, exact: true }).click();

  /** Where a hex ([column, row], as the lessons write them) or a figure is on the page. */
  async function spot(target) {
    // A lesson's next battlefield brings a new board.
    await page.waitForFunction(() => window.__aoh?.canvas.isConnected && window.__aoh.stats().frames > 1);
    // The tip can be up a moment before the board knows of the change that brought it, and before the camera moves to its hex.
    await page.waitForFunction(() => !window.__aoh.boardBehind());
    await settled();
    return page.evaluate((t) => {
      const place = typeof t === "string" ? window.__aohUi.placeOf(t) : null;
      const hex = place ? place.hex : { q: t[0] - Math.floor(t[1] / 2), r: t[1] };
      return window.__aoh.project(hex.q, hex.r, place ? place.elevation + 1.5 : (t[2] ?? 1));
    }, target);
  }
  async function click(target, button = "left") {
    const { x, y } = await spot(target);
    await page.mouse.move(x, y);
    await page.mouse.click(x, y, { button });
    if (button !== "left" || typeof target === "string") return;
    // A risky move only shows its danger at the first click, and goes at the second.
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    if (!(await page.evaluate(() => window.__aohUi?.asked))) return;
    const warned = page.locator(".move-warning");
    await warned.waitFor();
    const over = await page.evaluate(() => {
      const [a, b] = [".move-warning", "[role=status][aria-label=Tutorial]"].map((s) => document.querySelector(s)?.getBoundingClientRect());
      return a && b ? a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom : false;
    });
    if (over) fail(`The tutorial's tip covers the warning at ${target}`);
    if (shots) await page.screenshot({ path: `${shots}/${name}-${String(++shot).padStart(2, "0")}-warning.png` });
    await page.mouse.click(x, y);
  }
  const attack = (figure) => click(figure, "right");
  async function drag(button) {
    await page.mouse.move(640, 420);
    await page.mouse.down({ button });
    await page.mouse.move(760, 440, { steps: 4 });
    await page.mouse.move(860, 460, { steps: 4 });
    await page.mouse.up({ button });
  }
  /** Close the dice show whenever it is up, until the tip with this title comes. */
  async function watch(title) {
    const heading = tip.getByRole("heading", { name: title, exact: true });
    const until = Date.now() + 60_000;
    while (!(await heading.count())) {
      if (Date.now() > until) fail(`The tip "${title}" never came`);
      await page.evaluate(() => (document.querySelector(".fight-intro:not(.through)") ?? document.querySelector(".attack-show:not(.through), .initiative-show"))?.click());
      await page.waitForTimeout(60);
    }
    await step(title);
  }
  async function finishLesson(title, button) {
    const over = page.getByRole("dialog", { name: title });
    await over.waitFor();
    if (shots) await page.screenshot({ path: `${shots}/${name}-${String(++shot).padStart(2, "0")}-over.png` });
    await over.getByRole("button", { name: button }).click();
  }

  /** Runs the test, then closes everything; a failure keeps a picture of the page. */
  async function run(test, passed) {
    try {
      await test();
      if (errors.length > 0) fail(`Browser errors:\n${errors.join("\n")}`);
      console.log(passed);
    } catch (e) {
      if (failureShots) await page.screenshot({ path: `${failureShots}/${name}-failure.png` }).catch(() => {});
      if (errors.length > 0) console.error(errors.join("\n"));
      console.error(e);
      process.exitCode = 1;
    } finally {
      await browser.close();
      server.httpServer.close();
    }
  }
  return { page, url, tip, step, next, spot, click, attack, drag, watch, finishLesson, run };
}
