// Plays the advanced lessons (castles, flying and big figures) from How to play: every guided step as its tip says, by
// clicking the board and the highlighted buttons, then into the battle that ends each one, up to its first turn.
// Usage: node e2e/advanced.mjs [castle|flying|big]   (serves the build in apps/client/dist; all three without a name)
import { fail, openLessons, shots } from "./lib/lessons.mjs";

const { page, url, tip, step, next, click, attack, watch, run } = await openLessons({
  name: "advanced",
  port: 4191,
  kept: { "age-of-heroes:tutorial:v1": JSON.stringify({ done: ["move", "attack", "melee", "ground", "round", "battle"], offered: true }) },
});
const only = process.argv[2];
const guide = page.getByRole("dialog", { name: "How to play" });

async function open(title) {
  await page.getByRole("button", { name: "How to play" }).first().click();
  await guide.getByRole("button", { name: "Play the tutorial" }).first().click();
  const play = guide.getByRole("button", { name: new RegExp(`^Play advanced lesson \\d: ${title}$`) });
  await play.scrollIntoViewIfNeeded();
  if (shots) await page.screenshot({ path: `${shots}/advanced-list.png` });
  await play.click();
}

/** The battle after the guided steps: the tokens are the player's to place, the enemy's turns the computer's, and any figure may act. */
async function battle(title) {
  await step(title);
  const rows = page.locator(".token-table tbody tr");
  for (const [row, token] of (await page.locator(".token-table thead th").allInnerTexts()).slice(1).slice(0, await rows.count()).entries()) {
    await rows.nth(row).getByRole("button", { name: new RegExp(`^Token ${token} on`) }).click();
  }
  await page.getByRole("button", { name: "Lock in tokens" }).click();
  await watch("Your battle");
  await tip.getByRole("button", { name: "Got it" }).click();
  await page.getByRole("button", { name: "Show tip: Your battle" }).waitFor();
  if (await page.getByRole("button", { name: "Save game" }).count()) fail("An advanced lesson can be saved");
  await page.getByRole("button", { name: "Leave the tutorial" }).click();
  await page.getByRole("navigation", { name: "Main menu" }).waitFor();
}

await run(async () => {
  await page.goto(url);
  await page.getByRole("navigation", { name: "Main menu" }).waitFor();

  if (!only || only === "castle") {
    await open("Storm the castle");
    await step("A castle");
    await next();
    await step("Up the ladder");
    await click([5, 8, 11]);
    await step("On the battlements");
    await next();
    await step("Down the other side");
    await click([7, 8]);
    await step("Inside!");
    await attack("blue:0#1");
    await watch("Closed to you");
    await click([5, 4, 5], "right");
    await watch("Broken open");
    await page.waitForFunction(() => window.__aohSfx().gateBroken === 1);
    await click([7, 5]);
    await step("Finish it");
    await attack("blue:0#2");
    await watch("The castle is yours");
    await next();
    await battle("Take the castle");
  }

  if (!only || only === "flying") {
    await open("Take to the air");
    await step("Flying");
    await next();
    await step("Up the crag");
    await click([4, 4, 8]);
    await step("Down again");
    await click([6, 4]);
    await step("The second Glimmer");
    await page.keyboard.press("2");
    await step("A perch");
    await click([4, 3, 8]);
    await step("Attack from above");
    await attack("blue:0#1");
    await watch("Taking off");
    await click([2, 7]);
    await watch("Where it lands");
    await next();
    await step("Your turn to fly");
    await next();
    await battle("Rule the skies");
  }

  if (!only || only === "big") {
    await open("Big figures");
    await step("Big figures");
    await next();
    await step("Ride out");
    await click([5, 2]);
    await step("The second Hussar");
    await page.keyboard.press("2");
    await step("Which way around");
    await click([4, 4]);
    await step("Room to stand");
    await next();
    await step("The third Hussar");
    await page.keyboard.press("3");
    await step("Ride them down");
    await click([8, 6]);
    await watch("And strike");
    await attack("blue:0#3");
    await watch("A giant");
    await next();
    await step("Wade in");
    await click([4, 3]);
    await step("Quake Stomp");
    await page.getByRole("radio", { name: "Quake Stomp" }).click();
    await page.locator(".power-actions").getByRole("button", { name: "Quake Stomp" }).click();
    await watch("Shaken");
    await next();
    await battle("Stampede");
  }
}, "Advanced lessons test passed: every guided step plays as its tip says, and each lesson ends in a battle.");
