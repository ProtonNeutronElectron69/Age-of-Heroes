import { MAPS, buildBoard } from "@aoh/content";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { TILE_FINISH } from "../src/scene/tileArt";

const src = fileURLToPath(new URL("../src", import.meta.url));
const files = (readdirSync(src, { recursive: true }) as string[]).map((f) => join(src, f));

/** What a file imports as it loads: not types, and not `import()`, which is asked for later. */
function imports(file: string): string[] {
  const text = readFileSync(file, "utf8");
  return [...text.matchAll(/^(?:import|export)\s+(?!type\b)(?:[^"';]*?\sfrom\s+)?"([^"]+)"/gm)].map((m) => m[1]!);
}

/** Every client file and library that comes with `entry`. */
function comesWith(entry: string): { files: Set<string>; libraries: Set<string> } {
  const seen = new Set<string>();
  const libraries = new Set<string>();
  const queue = [join(src, entry)];
  while (queue.length > 0) {
    const file = queue.pop()!;
    if (seen.has(file)) continue;
    seen.add(file);
    if (!/\.tsx?$/.test(file)) continue;
    for (const to of imports(file)) {
      if (!to.startsWith(".")) {
        libraries.add(to);
        continue;
      }
      const at = resolve(dirname(file), to);
      const found = [at, `${at}.ts`, `${at}.tsx`, join(at, "index.ts")].find((f) => /\.\w+$/.test(f) && existsSync(f));
      expect(found, `${to} in ${relative(src, file)}`).toBeDefined();
      queue.push(found!);
    }
  }
  return { files: new Set([...seen].map((f) => relative(src, f))), libraries };
}

const isThree = (library: string) => library === "three" || library.startsWith("three/") || library.startsWith("@react-three/");

describe("what is downloaded before the menu", () => {
  it("the first script brings neither the game nor three.js", () => {
    const { libraries } = comesWith("main.tsx");
    expect([...libraries].filter((l) => isThree(l) || l.startsWith("react-dom"))).toEqual([]);
  });

  it("the menu comes without three.js, the figure models, the card art or the other screens", () => {
    const { files: with_, libraries } = comesWith("start.tsx");
    expect([...libraries].filter(isThree)).toEqual([]);
    expect([...with_].filter((f) => /^(models\/(units|index)|ui\/art\/|screens\/(Play|Draft|Editor|.*Gallery)|ui\/RulesGuide)/.test(f))).toEqual([]);
    expect(with_).toContain("screens/SetupScreen.tsx");
  });

  it("textures are painted without three.js, so it can be downloading meanwhile", () => {
    expect([...comesWith("scene/paintAhead.ts").libraries].filter(isThree)).toEqual([]);
  });

  it("the menu's board has every terrain, so all are painted ahead", () => {
    const terrains = new Set(buildBoard(MAPS[0]!).board.cells().map((c) => c.terrain));
    expect([...terrains].sort()).toEqual(Object.keys(TILE_FINISH).sort());
  });
});

describe("the stylesheet", () => {
  it("lists every stylesheet once, and nothing else brings its own", () => {
    // The loading screen's is built into index.html instead.
    const listed = [...readFileSync(join(src, "all.css"), "utf8").matchAll(/@import "(\.\/[^"]+)"/g)].map((m) => m[1]!.slice(2));
    const sheets = files.filter((f) => f.endsWith(".css")).map((f) => relative(src, f)).filter((f) => f !== "all.css" && f !== "splash/splash.css");
    expect([...listed].sort()).toEqual(sheets.sort());
    const importers = files.filter((f) => /\.tsx?$/.test(f) && imports(f).some((i) => i.endsWith(".css"))).map((f) => relative(src, f));
    expect(importers).toEqual(["start.tsx"]);
  });
});
