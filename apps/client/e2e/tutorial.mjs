// Plays the tutorial: a new player is offered it once; from How to play, every guided lesson is played as its tips say, by
// clicking the board and the highlighted buttons, and anything else is refused; the last lesson is a battle against the CPU,
// played to the turns. Finished lessons keep their check mark, and the unfinished game kept in the browser is not touched.
// Usage: node e2e/tutorial.mjs   (serves the build in apps/client/dist)
import { fail, openLessons, shots } from "./lib/lessons.mjs";

const { page, url, tip, step, next, spot, click, attack, drag, watch, finishLesson, run } = await openLessons({ name: "tutorial", port: 4190, flags: { __aohOffer: true } });
const guide = page.getByRole("dialog", { name: "How to play" });
const kept = () => page.evaluate(() => localStorage.getItem("age-of-heroes:save:v2"));

await run(async () => {
  // ---- The offer: a new player gets it once --------------------------------
  await page.goto(url);
  const offer = page.getByRole("alertdialog", { name: "New to Age of Heroes?" });
  await offer.waitFor();
  if (shots) await page.screenshot({ path: `${shots}/tutorial-offer.png` });
  await offer.getByRole("button", { name: "Not now" }).click();
  await page.reload();
  await page.getByRole("navigation", { name: "Main menu" }).waitFor();
  await page.waitForTimeout(600);
  if (await offer.count()) fail("The tutorial was offered a second time");

  // ---- An unfinished game, which the lessons must leave alone --------------
  await page.getByRole("button", { name: "Quick battle" }).click();
  await page.getByRole("region", { name: "Deployment" }).waitFor();
  await page.getByRole("button", { name: "How to play" }).click();
  if (!(await guide.getByRole("heading", { name: "Quick start" }).count())) fail("In a game, How to play does not open on Quick start");
  await guide.getByRole("button", { name: "Play the tutorial" }).first().click();
  if (await guide.getByRole("button", { name: "Start the tutorial" }).isEnabled()) fail("The tutorial can be started over another game");
  await page.keyboard.press("Escape");
  const unfinished = await kept();
  if (!unfinished) fail("The quick battle was not kept");
  await page.reload();
  // The page comes back to the menu, or straight to the game: either way the menu is one step away.
  await page.getByRole("navigation", { name: "Main menu" }).waitFor();

  // ---- From How to play, whose first page it is ----------------------------
  await page.getByRole("button", { name: "How to play" }).first().click();
  await guide.getByRole("heading", { name: "Play the tutorial" }).waitFor();
  if (shots) await page.screenshot({ path: `${shots}/tutorial-how-to-play.png` });
  await guide.getByRole("button", { name: "Start the tutorial" }).click();

  // ---- 1. Look around and move ---------------------------------------------
  await step("Welcome");
  if (await page.getByRole("button", { name: "Save game" }).count()) fail("A lesson can be saved");
  // Only the step's own action is let through.
  // (End turn first asks about the figure that has not acted, as in any game.)
  await page.keyboard.press("Space");
  await page.keyboard.press("Space");
  await tip.getByText("Follow the tip to go on.").waitFor();
  await next();
  await step("Turn the camera");
  await drag("left");
  await step("Move the camera");
  await drag("right");
  await step("Zoom");
  await page.mouse.move(700, 450);
  for (let i = 0; i < 4; i++) await page.mouse.wheel(0, 240);
  await step("Move Rowena");
  await click([3, 6]);
  await tip.getByText("Follow the tip to go on.").waitFor();
  await click([4, 5]);
  await step("Keep going");
  await click([5, 3]);
  await step("Changed your mind?");
  await page.getByRole("button", { name: /^Undo/ }).click();
  await step("Your choice");
  await click([5, 5]);
  await step("Which way she looks");
  await page.mouse.move(640, 60);
  await page.keyboard.press("r");
  await step("Display");
  await next();
  await step("All the controls");
  await next();
  await step("End your turn");
  await page.getByRole("button", { name: "End turn" }).click();
  await finishLesson("Lesson complete", "Next: Attack");

  // ---- 2. Attack -----------------------------------------------------------
  await step("An attacker from afar");
  await next();
  await step("Know your enemy");
  await click("blue:0#1");
  await step("Its reach");
  await next();
  await step("Line of sight");
  await click([3, 6]);
  await step("Through her eyes");
  await page.getByRole("button", { name: "Eye view" }).click();
  await step("And back");
  await page.keyboard.press("e");
  await step("Attack!");
  await attack("blue:0#1");
  await watch("Reading the dice");
  await tip.getByText("1 wound").waitFor();
  await next();
  await step("Done for now");
  await page.keyboard.press("Space");
  await step("Up close");
  await click([3, 3]);
  await step("Strike from behind");
  await attack("blue:0#1");
  await watch("Destroyed");
  await next("Finish");
  await finishLesson("Lesson complete", "Next: Close combat and squads");

  // ---- 3. Close combat and squads ------------------------------------------
  await step("A squad");
  await next();
  await step("Engaged");
  await next();
  await step("Getting away");
  await click([1, 3]);
  await watch("It missed!");
  await next();
  await watch("Next figure");
  await page.keyboard.press("2");
  await step("A special ability");
  await page.getByRole("radio", { name: "Lobbed Grenade" }).click();
  await step("Throw it");
  await attack("blue:0#2");
  await watch("One more");
  await attack(await page.evaluate(() => window.__aohUi.targets[0]?.id));
  await watch("End your turn");
  await page.getByRole("button", { name: "End turn" }).click();
  await watch("Well blocked");
  await next("Finish");
  await finishLesson("Lesson complete", "Next: The ground");

  // ---- 4. The ground -------------------------------------------------------
  await step("High ground");
  await click([3, 2, 4]);
  await step("Worth the climb");
  await attack("blue:0#1");
  await watch("Mind the drop");
  await next();
  await step("Road");
  await click([8, 1]);
  await step("Second rifleman");
  await page.keyboard.press("2");
  await step("Water");
  // Dropped on a risky hex, a figure goes back and the move asks for a click; Esc cancels it.
  const [grip, wade] = [await spot("red:0#2"), await spot([3, 4])];
  await page.mouse.move(grip.x, grip.y);
  await page.mouse.down();
  await page.mouse.move(grip.x + 8, grip.y + 8, { steps: 2 });
  await page.waitForFunction(() => window.__aohUi?.dragging);
  await page.mouse.move(wade.x, wade.y, { steps: 6 });
  await page.waitForFunction(() => window.__aohUi?.dragging?.over);
  await page.mouse.up();
  await page.waitForFunction(() => window.__aohUi?.asked && !window.__aohUi.dragging);
  await page.locator(".move-warning", { hasText: "Enters water: its movement ends there." }).waitFor();
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => !window.__aohUi?.asked);
  // The click helper clicks a risky hex twice: the first click asks again, as the move was cancelled.
  await click([3, 4]);
  await step("Third rifleman");
  await click("red:0#3");
  await step("Ice");
  await click([5, 7]);
  await watch("Slipped!");
  await next();
  await step("Lava");
  await click([7, 4], "middle");
  await step("The small print");
  await next();
  await step("Swamp");
  await next();
  await step("Cover");
  await next("Finish");
  await finishLesson("Lesson complete", "Next: A full round");

  // ---- 5. A full round -----------------------------------------------------
  await step("Who acts this round?");
  await next();
  await step("Place your tokens");
  await page.getByRole("button", { name: /^Token 1 on Dame Rowena/ }).click();
  await page.getByRole("button", { name: /^Token 2 on Vashka/ }).click();
  await page.getByRole("button", { name: /^Token X on Concord/ }).click();
  await page.getByRole("button", { name: "Lock in tokens" }).click();
  await watch("Initiative");
  await next();
  await step("A glyph");
  await click([4, 3]);
  await step("Pick it up");
  await page.getByRole("button", { name: "End turn" }).click();
  await step("Blue's turn");
  await watch("Use the glyph");
  await page.getByRole("tab", { name: /Glyphs/ }).click();
  await page.getByRole("button", { name: "Use", exact: true }).click();
  await page.getByRole("group", { name: /^Use Glyph of/ }).getByRole("button", { name: /Vashka/ }).click();
  await step("Put it to use");
  await attack("blue:0#2");
  await watch("Scoring");
  await next();
  await step("End the round");
  await page.getByRole("button", { name: "End turn" }).click();
  await finishLesson("Lesson complete", "All lessons");

  // ---- The check marks, and the game that was left alone -------------------
  await guide.getByRole("button", { name: "Continue: Your first battle" }).waitFor();
  const done = await guide.locator(".rg-lessons .done").count();
  if (done !== 5) fail(`${done} lessons are marked as finished, not 5`);
  if ((await kept()) !== unfinished) fail("The lessons changed the unfinished game");
  await page.reload();
  await page.getByRole("button", { name: "How to play" }).first().click();
  if ((await guide.locator(".rg-lessons .done").count()) !== 5) fail("The finished lessons were forgotten");

  // ---- 6. The first battle: free, with the CPU playing by itself ------------
  await guide.getByRole("button", { name: "Continue: Your first battle" }).click();
  await step("The battlefield");
  await page.getByRole("button", { name: "Go to the draft" }).click();
  await step("Draft your army");
  await tip.getByRole("button", { name: "Got it" }).click();
  await page.getByRole("button", { name: /^Show tip/ }).waitFor();
  while (await page.getByRole("heading", { name: "Draft", exact: true }).count()) {
    await page.evaluate(() => {
      const button = (t) => [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === t && !b.disabled);
      (button("Finish the draft") ?? document.querySelector(".draft-card button.primary:not([disabled])") ?? button("Done drafting"))?.click();
    });
    await page.waitForTimeout(60);
  }
  await step("Deploy");
  while (!(await page.locator(".token-table").count())) {
    await page.evaluate(() => {
      const button = (t) => [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === t && !b.disabled);
      (button("Place the rest of my army") ?? button("Confirm") ?? button("Auto place"))?.click();
    });
    await page.waitForTimeout(60);
  }
  await step("Place your tokens");
  const rows = page.locator(".token-table tbody tr");
  for (const [row, token] of (await page.locator(".token-table thead th").allInnerTexts()).slice(1).slice(0, await rows.count()).entries()) {
    await rows.nth(row).getByRole("button", { name: new RegExp(`^Token ${token} on`) }).click();
  }
  await page.getByRole("button", { name: "Lock in tokens" }).click();
  await watch("Fight!");
  if ((await kept()) !== unfinished) fail("The last lesson changed the unfinished game");
  await page.getByRole("button", { name: "Leave the tutorial" }).click();
  await page.getByRole("navigation", { name: "Main menu" }).waitFor();
  if (await page.locator(".tutorial-tip").count()) fail("A tip is left over on the menu");
}, "Tutorial test passed: it is offered once, every guided lesson plays as its tips say, the last battle starts, and no other game is touched.");
