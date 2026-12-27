// Checks the main menu in each of its four styles: every choice is there, nothing scrolls on a
// landscape window, the War Table board is drawn, the chosen style is kept after a reload, and the
// menu music plays and can be turned off; the sound controls and credits are on every style, and the
// menu buttons make their hover and click sounds unless sounds are off. The map picker's list stays inside the
// menu in every style, dims maps that cannot host the chosen number of players, and works from the keyboard.
// How to play opens from its choice (in every style but Hex Command, whose eight hexes leave it to the "?")
// and from the "?" in the corner, which covers nothing, and fits a phone. Hex Command's hexes never overlap.
// Play against CPU offers up to four seats, each a CPU or a person, with an army and a behavior for each CPU and
// one difficulty, and fits with all of them; a quick battle against the CPU gives it a drafted army of its own.
// The loading screen shows the game's name and its developer for its least time, then goes; its music sounds before the menu is drawn; the first key starts the menu music and the next skips the rest.
// Usage: node e2e/menu.mjs   (serves the build in apps/client/dist)
import { chromium } from "playwright";
import { preview } from "vite";

const shots = process.env.E2E_SCREENSHOTS;
const failureShots = process.env.E2E_FAILURE_SCREENSHOTS ?? shots;
const STYLES = ["War Table", "Atlas", "Banner Hall", "Hex Command"];
const CHOICES = ["Hot seat", "Play against CPU", "Play online", "Continue", "Saved games", "Map editor", "Unit gallery", "How to play", "Quick battle"];

function fail(message) {
  throw new Error(message);
}

const server = await preview({ preview: { port: 4186, strictPort: true }, logLevel: "error" });
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch({
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--autoplay-policy=no-user-gesture-required"],
});
const errors = [];

/** The page opened last, for a screenshot if the test fails. */
let lastPage = null;

async function open(viewport, { splash = false, sound = false } = {}) {
  const context = await browser.newContext({ viewport });
  // Test mode (src/testMode.ts): a simpler gaming table to draw, and the narrower zoom limits.
  await context.addInitScript(() => {
    window.__aohTest = true;
  });
  // Test mode takes the loading screen down at once; this shows it as players see it.
  if (splash) {
    await context.addInitScript((sound) => {
      window.__aohSplash = true;
      // Most players' browsers play no sound before the first click or key. Playwright's own calls into the
      // page count as a click for Chromium, so this stands in for that rule.
      let touched = sound;
      for (const type of ["pointerdown", "keydown"]) window.addEventListener(type, () => (touched = true), true);
      const play = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () {
        if (!touched) return Promise.reject(new DOMException("No click yet", "NotAllowedError"));
        const started = play.call(this);
        // How the first sound began, for the check that the music does not wait for the menu.
        started.then(() => (window.__firstSound ??= { volume: this.volume, at: this.currentTime, menu: document.getElementById("root").childElementCount > 0 }), () => {});
        return started;
      };
    }, sound);
  }
  const page = await context.newPage();
  lastPage = page;
  // The Online panel asks the game server's health page and, when that fails, tries a game
  // connection; no server runs in this test, so both fail (the panel says "Unreachable"), which the
  // browser logs. Nothing else may.
  const probe = (m) => m.location()?.url?.endsWith("/health") || /^WebSocket connection to '.*\/ws' failed/.test(m.text());
  page.on("console", (m) => m.type() === "error" && !probe(m) && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(url, splash ? { waitUntil: "commit" } : undefined);
  if (!splash) await page.getByRole("button", { name: "Start draft" }).waitFor();
  return page;
}

/** Nothing on the page scrolls, and every part of the menu is inside the window. */
async function fits(page, what) {
  const r = await page.evaluate(() => {
    const doc = document.scrollingElement;
    const out = [...document.querySelectorAll(".menu-title, .menu-cmds .mc, .menu-panel, .menu-styles, .menu-sound, .menu-version")].filter((el) => {
      const b = el.getBoundingClientRect();
      return b.left < -1 || b.top < -1 || b.right > innerWidth + 1 || b.bottom > innerHeight + 1;
    });
    const panel = document.querySelector(".menu-panel");
    // The music controls cover nothing else.
    const sound = document.querySelector(".menu-sound")?.getBoundingClientRect();
    const under = sound
      ? [...document.querySelectorAll(".menu-title h1, .menu-title p, .menu-cmds .mc, .menu-panel, .menu-styles, .menu-version")].filter((el) => {
          // The title's box can span the stage, so measure its words.
          const words = document.createRange();
          words.selectNodeContents(el);
          const b = el.closest(".menu-title") ? words.getBoundingClientRect() : el.getBoundingClientRect();
          return b.left < sound.right && sound.left < b.right && b.top < sound.bottom && sound.top < b.bottom;
        })
      : [];
    // The "?" in the corner covers nothing either.
    const help = document.querySelector(".help-fab")?.getBoundingClientRect();
    const helpOut = !help || help.right > innerWidth + 1 || help.bottom > innerHeight + 1;
    const helpOver = help
      ? [...document.querySelectorAll(".menu-title h1, .menu-cmds .mc, .menu-panel button, .menu-styles, .menu-sound, .menu-version")]
          .filter((el) => {
            const b = el.getBoundingClientRect();
            return b.left < help.right && help.left < b.right && b.top < help.bottom && help.top < b.bottom;
          })
          .map((el) => el.className || el.textContent)
      : [];
    return { scroll: doc.scrollHeight > innerHeight + 1 || doc.scrollWidth > innerWidth + 1, out: out.map((el) => el.className), under: under.map((el) => el.className || el.tagName), panel: panel.scrollHeight > panel.clientHeight + 1, helpOut, helpOver };
  });
  if (r.helpOut) fail(`${what}: the "?" button is missing or outside the window`);
  if (r.helpOver.length) fail(`${what}: the "?" button covers part of the menu: ${r.helpOver.join(", ")}`);
  if (r.scroll) fail(`${what}: the page scrolls`);
  if (r.out.length) fail(`${what}: parts of the menu are outside the window: ${r.out.join(", ")}`);
  if (r.under.length) fail(`${what}: the music controls cover part of the menu: ${r.under.join(", ")}`);
  if (r.panel) fail(`${what}: the settings panel overflows`);
}

/** Hex Command's eight hexes each have their own place in the honeycomb: no two middles closer than a hex is wide. */
async function hexesApart(page, what) {
  const over = await page.evaluate(() => {
    // Where the styles place each hex, before any transform (they pop into place as the style opens).
    const hexes = [...document.querySelectorAll(".menu-cmds .mc")];
    return hexes.flatMap((a, i) =>
      hexes
        .slice(i + 1)
        .filter((b) => Math.hypot(a.offsetLeft - b.offsetLeft, a.offsetTop - b.offsetTop) < a.offsetWidth)
        .map((b) => `${a.innerText} / ${b.innerText}`.replace(/\n/g, " ")),
    );
  });
  if (over.length) fail(`${what}: hexes overlap: ${over.join(", ")}`);
}

/** The map picker opens a list of every map inside the stage, dims maps that cannot host six players, and closes on Escape. */
async function mapListWorks(page, what, keys) {
  const picker = page.getByRole("combobox", { name: "Map", exact: true });
  await picker.click();
  const list = page.getByRole("listbox", { name: "Maps" });
  await list.waitFor();
  const r = await list.evaluate((el) => {
    const b = el.getBoundingClientRect();
    const s = el.closest(".menu-stage").getBoundingClientRect();
    const inside = b.top >= s.top - 1 && b.bottom <= s.bottom + 1 && b.left >= s.left - 1 && b.right <= s.right + 1 && b.bottom <= innerHeight + 1;
    return { inside, options: el.querySelectorAll("[role=option]").length, dim: el.querySelectorAll("[role=option].dim").length };
  });
  if (!r.inside) fail(`${what}: the map list goes outside the menu`);
  if (r.options < 8) fail(`${what}: the map list shows ${r.options} maps`);
  if (r.dim === 0) fail(`${what}: with six players chosen, no map is dimmed`);
  await fits(page, `${what} with the map list open`);
  await page.keyboard.press("Escape");
  await list.waitFor({ state: "detached" });
  if (!keys) return;
  // The keyboard: the arrows open the list and move through it, Enter chooses, and Home goes to the first choice,
  // the random battlefield; the map chosen at first is then chosen again with a click.
  const before = await picker.innerText();
  await picker.focus();
  await page.keyboard.press("ArrowDown");
  await list.waitFor();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await list.waitFor({ state: "detached" });
  if ((await picker.innerText()) === before) fail(`${what}: choosing a map with the keyboard did not change it`);
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Home");
  await page.keyboard.press("Enter");
  if (!(await picker.innerText()).includes("Random battlefield")) fail(`${what}: Home and Enter did not choose the random battlefield, first in the list`);
  await chooseMap(page, before.split("\n")[0]);
  if ((await picker.innerText()) !== before) fail(`${what}: the first map could not be chosen again`);
}

/** Choose a map from the picker's list by its name. */
async function chooseMap(page, name) {
  await page.getByRole("combobox", { name: "Map", exact: true }).click();
  await page.getByRole("listbox", { name: "Maps" }).getByRole("option", { name: new RegExp(`^${name}`) }).click();
}

/** The random battlefield: its size, ground and cover choices fit the menu, here and online; then the first map again. */
async function randomFits(page, what) {
  await chooseMap(page, "Random battlefield");
  for (const group of ["size", "ground", "cover"]) {
    if ((await page.getByRole("radiogroup", { name: `Random battlefield ${group}` }).count()) !== 1) fail(`${what}: no random battlefield ${group} choice`);
  }
  // Six players need at least a medium battlefield.
  if (!(await page.getByRole("radiogroup", { name: "Random battlefield size" }).getByRole("radio", { name: "Small" }).isDisabled())) fail(`${what}: a small random battlefield is offered for six players`);
  await fits(page, `${what} with a random battlefield`);
  await page.getByRole("radio", { name: "Online" }).click();
  await page.getByRole("button", { name: "Create room" }).waitFor();
  await fits(page, `${what} online with a random battlefield`);
  await page.getByRole("radio", { name: "Hot seat" }).click();
  await chooseMap(page, "Proving Grounds");
}

/** Play against CPU: a seat for each player, an army and a behavior for each CPU, one difficulty; all of it fits. */
async function cpuFits(page, what) {
  await page.getByRole("radio", { name: "Play against CPU" }).click();
  if (await page.getByRole("radio", { name: "5", exact: true }).count()) fail(`${what}: more than four players offered against the CPU`);
  await page.getByRole("radio", { name: "4", exact: true }).click();
  if ((await page.getByRole("list", { name: "Who plays each army" }).getByRole("listitem").count()) !== 4) fail(`${what}: not four seats against the CPU`);
  for (const [select, choices] of [["CPU army", 6], ["CPU behavior", 5]]) {
    const each = page.getByRole("combobox", { name: new RegExp(`${select}$`) });
    if ((await each.count()) !== 3 || (await each.first().locator("option").count()) !== choices) fail(`${what}: not a ${select} with ${choices} choices for each of three CPUs`);
  }
  const levels = page.getByRole("radiogroup", { name: "CPU difficulty" });
  if ((await levels.getByRole("radio").allInnerTexts()).join() !== "Easy,Normal,Hard") fail(`${what}: the difficulties are not Easy, Normal and Hard`);
  await fits(page, `${what} against three CPUs`);
  // The tallest the panel gets: a random battlefield and no points limit as well.
  await chooseMap(page, "Random battlefield");
  await page.getByLabel("No limit").check();
  await fits(page, `${what} against three CPUs, with a random battlefield and no points limit`);
  await page.getByLabel("No limit").uncheck();
  // A seat can be another person's instead.
  await page.getByRole("combobox", { name: /is played by$/ }).first().selectOption("person");
  if ((await page.getByRole("combobox", { name: /CPU army$/ }).count()) !== 2) fail(`${what}: a seat given to a person still chooses a CPU army`);
  await page.getByRole("combobox", { name: /is played by$/ }).first().selectOption("cpu");
  await chooseMap(page, "Proving Grounds");
  await page.getByRole("radio", { name: "Hot seat" }).click();
}

try {
  for (const viewport of [{ width: 1280, height: 720 }, { width: 1920, height: 1080 }, { width: 1024, height: 768 }]) {
    const page = await open(viewport);
    const size = `${viewport.width}x${viewport.height}`;
    for (const style of STYLES) {
      await page.getByRole("radiogroup", { name: "Menu style" }).getByRole("radio", { name: style }).click();
      const id = style.toLowerCase().replace(/ /g, "-");
      await page.locator(`[data-menu-style="${id}"]`).waitFor();
      // Hex Command keeps its eight hexes: How to play is the "?" in the corner there (every style has it).
      for (const name of CHOICES) {
        const want = style === "Hex Command" && name === "How to play" ? 0 : 1;
        if ((await page.getByRole("navigation", { name: "Main menu" }).getByRole(name === "Hot seat" || name.startsWith("Play") ? "radio" : "button", { name, exact: true }).count()) !== want) {
          fail(want ? `${style}: no "${name}" choice` : `${style}: a "${name}" hex as well as the "?"`);
        }
      }
      // How the game ends (the round limit and the point goal) and the turn timer: none of any by default.
      for (const [group, none] of [["Round limit", "No round limit"], ["Point goal", "No point goal"], ["Turn timer", "No turn timer"]]) {
        const radios = page.getByRole("radiogroup", { name: group });
        if ((await radios.count()) !== 1) fail(`${style}: no ${group} choice`);
        if ((await radios.getByRole("radio", { name: none }).getAttribute("aria-checked")) !== "true") fail(`${style}: ${group} is not None by default`);
      }
      await fits(page, `${style} at ${size}`);
      if (style === "Hex Command") await hexesApart(page, `${style} at ${size}`);
      // Music on or off, its volume and the credits are on every style.
      const sound = page.locator(".menu-sound");
      for (const name of ["Music", "Sounds"]) {
        if ((await sound.getByRole("checkbox", { name }).count()) !== 1 || (await sound.getByRole("slider", { name: `${name} volume` }).count()) !== 1) {
          fail(`${style}: no ${name} controls`);
        }
      }
      await sound.getByRole("button", { name: "Credits" }).click();
      const credits = page.getByRole("dialog", { name: "Credits" });
      const listed = await credits.innerText();
      if (!listed.includes("The Fall of Arcana")) fail(`${style}: the credits do not list the music`);
      if (!/sound effects/i.test(listed) || !listed.includes("Kenney")) fail(`${style}: the credits do not list the sound effects`);
      await credits.getByRole("button", { name: "Close" }).click();
      await credits.waitFor({ state: "detached" });
      // The version and last update sit in a corner: "v1.0 · Last updated MM/DD/YYYY".
      const version = await page.locator(".menu-version").innerText();
      if (!/^v\d+\.\d+(\.\d+)? · Last updated \d{2}\/\d{2}\/\d{4}$/.test(version)) fail(`${style}: the version reads "${version}"`);
      await page.getByRole("radio", { name: "Online" }).click();
      await page.getByRole("button", { name: "Create room" }).waitFor();
      // Online games always have a turn timer: no Off, and 15 minutes to begin with.
      const timer = page.getByRole("radiogroup", { name: "Turn timer" });
      if ((await timer.getByRole("radio", { name: "No turn timer" }).count()) !== 0) fail(`${style}: online games offer no turn timer`);
      if ((await timer.getByRole("radio", { name: "15 minutes a turn" }).getAttribute("aria-checked")) !== "true") fail(`${style}: online games do not start at 15 minutes a turn`);
      await fits(page, `${style} online at ${size}`);
      await page.getByRole("button", { name: "Saved games" }).click();
      await page.getByRole("button", { name: "Load a save file" }).waitFor();
      await fits(page, `${style} saved games at ${size}`);
      await page.getByRole("radio", { name: "Hot seat" }).click();
      await page.getByRole("radio", { name: "6", exact: true }).click();
      await fits(page, `${style} with six players at ${size}`);
      await mapListWorks(page, `${style} at ${size}`, size === "1280x720");
      await randomFits(page, `${style} at ${size}`);
      await cpuFits(page, `${style} at ${size}`);
      if (shots && size === "1280x720") await page.screenshot({ path: `${shots}/menu-${id}.png` });
      await page.getByRole("radio", { name: "2", exact: true }).click();
    }
    await page.context().close();
  }

  // The War Table draws the board and its figures behind the menu.
  const page = await open({ width: 1280, height: 720 });
  await page.getByRole("radio", { name: "War Table" }).click();
  await page.waitForFunction(() => (window.__aoh?.stats().triangles ?? 0) > 20000);

  // How to play opens from the menu, steps through its sections, closes on Escape, and the "?" in the
  // corner opens it again where it was left.
  await page.getByRole("navigation", { name: "Main menu" }).getByRole("button", { name: "How to play" }).click();
  const guide = page.getByRole("dialog", { name: "How to play" });
  await guide.waitFor();
  const sections = guide.getByRole("navigation", { name: "Guide sections" }).getByRole("button");
  if ((await sections.count()) < 11) fail(`How to play has ${await sections.count()} sections`);
  // It opens on the tutorial, for a player who has not finished it (tutorial.mjs plays it).
  await guide.getByRole("button", { name: "Start the tutorial" }).waitFor();
  await guide.getByRole("button", { name: "Next: Quick start" }).click();
  await guide.getByRole("button", { name: "Next: Unit cards" }).click();
  await guide.getByRole("heading", { name: "Unit cards" }).waitFor();
  if ((await guide.locator(".rg-card .hex-card").count()) !== 1) fail("How to play shows no example unit card");
  const inside = await guide.evaluate((el) => {
    const b = el.getBoundingClientRect();
    return b.top >= 0 && b.left >= 0 && b.bottom <= innerHeight && b.right <= innerWidth;
  });
  if (!inside) fail("How to play does not fit the window");
  await page.keyboard.press("Escape");
  await guide.waitFor({ state: "detached" });
  await page.locator(".help-fab").click();
  await guide.getByRole("heading", { name: "Unit cards" }).waitFor();
  await guide.getByRole("button", { name: "Close" }).click();
  await guide.waitFor({ state: "detached" });

  // The chosen style is kept.
  await page.getByRole("radio", { name: "Atlas" }).click();
  await page.reload();
  await page.locator('[data-menu-style="atlas"]').waitFor();
  if ((await page.getByRole("radio", { name: "Atlas" }).getAttribute("aria-checked")) !== "true") fail("The Atlas style was not kept after a reload");

  // Menu buttons answer the pointer and a click with a sound, and the Sounds box silences them.
  const sfx = () => page.evaluate(() => window.__aohSfx?.() ?? {});
  const before = await sfx();
  await page.getByRole("button", { name: "Saved games" }).hover();
  await page.getByRole("button", { name: "Saved games" }).click();
  const after = await sfx();
  if (!((after.hover ?? 0) > (before.hover ?? 0))) fail("Mousing over a menu button made no sound");
  if (!((after.click ?? 0) > (before.click ?? 0))) fail("Clicking a menu button made no sound");
  await page.getByRole("checkbox", { name: "Sounds" }).uncheck();
  const quiet = await sfx();
  await page.getByRole("button", { name: "Unit gallery" }).hover();
  await page.getByRole("button", { name: "Map editor" }).hover();
  if (((await sfx()).hover ?? 0) !== (quiet.hover ?? 0)) fail("Sounds off still played the hover sound");
  await page.getByRole("checkbox", { name: "Sounds" }).check();
  await page.getByRole("radio", { name: "Hot seat" }).click();

  // The menu music plays once the player has clicked; the Music box stops it, and the choice is kept.
  await page.getByRole("radio", { name: "War Table" }).click();
  await page.waitForFunction(() => window.__aohMusic?.().mood === "menu" && window.__aohMusic().playing);
  await page.getByRole("checkbox", { name: "Music" }).uncheck();
  await page.waitForFunction(() => window.__aohMusic().mood === null && !window.__aohMusic().playing);
  await page.reload();
  await page.locator('[data-menu-style="war-table"]').waitFor();
  if (await page.getByRole("checkbox", { name: "Music" }).isChecked()) fail("Music off was not kept after a reload");

  // A phone held upright gets one scrolling column with every choice.
  const phone = await open({ width: 400, height: 860 });
  if (!(await phone.locator(".main-menu.compact").count())) fail("A narrow window should get the one-column menu");
  if ((await phone.evaluate(() => document.querySelector(".main-menu").scrollWidth > innerWidth + 1))) fail("The phone menu scrolls sideways");
  await phone.getByRole("button", { name: "Unit gallery" }).waitFor();
  // How to play fits a phone too: its sections become a row, and nothing scrolls sideways.
  await phone.locator(".help-fab").click();
  await phone.getByRole("dialog", { name: "How to play" }).waitFor();
  if (await phone.evaluate(() => document.querySelector(".rules-guide").scrollWidth > document.querySelector(".rules-guide").clientWidth + 1)) fail("How to play scrolls sideways on a phone");
  await phone.keyboard.press("Escape");
  // Each page draws the War Table's board in software: close the ones done with, so the next is not starved.
  await phone.context().close();
  await page.context().close();

  // A quick battle starts at once at deployment: random armies, already drafted, on a premade map.
  const quick = await open({ width: 1280, height: 720 });
  await quick.getByRole("button", { name: "Quick battle" }).click();
  await quick.getByRole("region", { name: "Deployment" }).waitFor();
  const game = await quick.evaluate(() => JSON.parse(localStorage.getItem("age-of-heroes:save:v2")));
  const players = new Set(game.commands.filter((c) => c.type === "draftPick").map((c) => c.player));
  if (players.size !== 2) fail(`A quick battle should draft two armies, not ${players.size}`);
  if (/^random/.test(game.setup.mapId)) fail(`A quick battle should be on a premade map, not ${game.setup.mapId}`);

  await quick.context().close();

  // The loading screen: the name and the credit fit the window, it stays for its least time (5 seconds from
  // opening the page), then leaves the page with the menu behind it. A key skips it, and goes no further.
  for (const viewport of [{ width: 1280, height: 720 }, { width: 400, height: 860 }]) {
    const opening = await open(viewport, { splash: true, sound: viewport.width === 1280 });
    const what = `The loading screen at ${viewport.width}x${viewport.height}`;
    const splash = opening.getByRole("status", { name: "Age of Heroes, developed by ProtonNeutronElectron69" });
    await splash.waitFor();
    const words = await splash.evaluate((el) => {
      const parts = [".sp-words", ".sp-gold .sp-age", ".sp-gold .sp-heroes", ".sp-by", ".sp-developer", ".sp-bar"].map((s) => el.querySelector(s));
      return parts.every((p) => {
        const w = p.offsetWidth;
        const b = p.getBoundingClientRect();
        return w > 20 && b.left >= 0 && b.right <= innerWidth && b.top >= 0 && b.bottom <= innerHeight;
      });
    });
    if (!words) fail(`${what} does not fit the window`);
    // The browser holds the music back until the first click or key: that one starts it, 8 seconds in, and the next skips the wait.
    if (viewport.width === 400) {
      await opening.waitForFunction(() => window.__aohMusic?.().blocked);
      await opening.keyboard.press("Space");
      await opening.waitForFunction(() => window.__aohMusic().playing && window.__aohMusic().at >= 8);
      await opening.keyboard.press("Space");
    }
    // Drawn in software, its animations and the War Table board share the processor: give it time.
    await splash.waitFor({ state: "detached", timeout: 60_000 });
    const seconds = await opening.evaluate(() => performance.now() / 1000);
    if (viewport.width === 1280) {
      if (seconds < 5) fail(`${what} went after ${seconds.toFixed(1)} seconds`);
      // Drawing the menu keeps the page too busy to start a sound, so the music must be heard before that.
      const first = await opening.evaluate(() => window.__firstSound);
      if (!first || first.menu || first.at < 8 || !(first.volume > 0)) fail(`${what} should start the music before the menu is drawn: ${JSON.stringify(first)}`);
      // The tab's icon, as an SVG and as a picture: a headless browser asks for neither by itself.
      const icons = await opening.evaluate(() =>
        Promise.all(
          [...document.querySelectorAll('link[rel="icon"]')].map(async (link) => {
            const image = new Image();
            image.src = link.href;
            return { type: link.type, drawn: await image.decode().then(() => image.naturalWidth > 0, () => false) };
          }),
        ),
      );
      const drawn = icons.filter((i) => i.drawn).map((i) => i.type);
      if (!drawn.includes("image/svg+xml") || !drawn.includes("image/png")) fail(`The tab icons do not load: ${JSON.stringify(icons)}`);
    }
    await opening.getByRole("button", { name: "Unit gallery" }).click();
    await opening.getByRole("heading", { name: "Unit gallery" }).waitFor();
    await opening.context().close();
  }

  if (errors.length > 0) fail(`Console errors:\n${errors.join("\n")}`);
  console.log(`Menu test passed: all ${STYLES.length} styles fit at three window sizes, the chosen style is kept, the music plays and can be turned off, the menu answers with sounds, and How to play opens from the menu and the corner.`);
} catch (err) {
  if (failureShots && lastPage) await lastPage.screenshot({ path: `${failureShots}/menu-failure.png` }).catch(() => {});
  throw err;
} finally {
  await browser.close();
  await new Promise((resolve) => server.httpServer.close(resolve));
}
