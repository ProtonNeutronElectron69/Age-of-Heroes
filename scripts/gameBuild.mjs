// The game's build fingerprint: a short hash of the sources the client and the server must agree on
// online (the rules, the content and the protocol). Both builds stamp it in (`__GAME_BUILD__`, read
// as GAME_BUILD in packages/protocol), and the server refuses a client whose fingerprint differs, so
// a page cached from an older version, or a server not yet redeployed, says so instead of going
// wrong in play. The same sources always give the same fingerprint, on any machine.
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
/** The sources that decide how a game plays and what crosses the wire. */
export const FINGERPRINTED = ["packages/rules/src", "packages/content/src", "packages/protocol/src"];

function filesIn(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? filesIn(path) : [path];
  });
}

/** The fingerprint: 12 hex characters. Line endings are ignored, so a Windows checkout agrees. */
export function gameBuild() {
  const hash = createHash("sha256");
  const files = FINGERPRINTED.flatMap((dir) => filesIn(join(root, dir)))
    .map((path) => ({ path, name: relative(root, path).split(sep).join("/") }))
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  for (const { path, name } of files) {
    hash.update(name);
    hash.update("\0");
    hash.update(readFileSync(path, "utf8").replace(/\r\n/g, "\n"));
    hash.update("\0");
  }
  return hash.digest("hex").slice(0, 12);
}
