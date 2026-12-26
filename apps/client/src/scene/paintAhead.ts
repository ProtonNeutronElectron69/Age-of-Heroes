import { getDisplay, graphicsNow } from "../settings";
import { sceneryPaint, type SceneryFinish } from "./sceneryPaint";
import { SHARP, TILE_FINISH, tileArt, tileNormals } from "./tileArt";

/** What the trees, walls and boulders of the menu's battlefield are finished in (`SceneryModel` in `BoardScene.tsx`). */
const FINISHES: readonly SceneryFinish[] = ["soil", "bark", "needles", "needlesLight", "greystone", "capstone", "rock"];

/**
 * Paints the textures the War Table menu's board needs, behind the loading screen, while three.js and
 * the figures are still downloading. The board (the Proving Grounds) has every terrain, so a battle
 * on any map finds its tiles painted too. Each piece is its own task, so the page never freezes for
 * long. All are kept, and the board paints for itself any that is missing.
 */
export async function paintAhead(report: (share: number) => void): Promise<void> {
  if (getDisplay().tiles === "detailed") {
    const high = graphicsNow() === "high";
    const k = high ? SHARP : 1;
    const steps: (() => void)[] = [];
    for (const id of Object.keys(TILE_FINISH)) {
      steps.push(() => tileArt(id, k));
      if (high) steps.push(() => tileNormals(id, "top"), () => tileNormals(id, "side"));
    }
    for (const f of FINISHES) steps.push(() => sceneryPaint(f));
    for (const [i, step] of steps.entries()) {
      step();
      report((i + 1) / steps.length);
      await new Promise((resolve) => window.setTimeout(resolve, 0));
    }
  }
  report(1);
}
