import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseAst } from "vite";
import { describe, expect, it } from "vitest";

/** The sources whose text players read, and the data files beside them (cards and maps). */
const ROOT = fileURLToPath(new URL("../../../", import.meta.url));
const SOURCES = ["apps/client/src", "apps/server/src", "packages/content/src", "packages/cpu/src", "packages/protocol/src", "packages/rules/src"];
const PAGE = "apps/client/index.html";

/** British spellings and turns of phrase (the owner wants American English in the game). */
const BRITISH = new RegExp(
  [
    String.raw`\b(colour|favour|honour|armour|neighbour|behaviour|flavour|harbour|rumour|labour)\w*`,
    String.raw`\b(centred?|centres|metres?|grey\w*|towards|afterwards|whilst|amongst|cancelled|labelled|levelled|travell\w+|modell\w+|licences?|defence|offence|storeys?|learnt|burnt|ticked|unticked)\b`,
    String.raw`\b\w+(isation|ised|ising)\b(?<!\b(raised|advised|promised|surprised|revised|devised|supervised|comprised|disguised|rising|arising|raising|advising|promising|surprising))`,
    String.raw`\bstraight ?away\b`,
    String.raw`\b(look|turn|turns|turning|go|goes|way|fit|outline|settles|follows|walk) round\b`,
  ].join("|"),
  "i",
);

/** Every string, template part and JSX text in a source file that reads as prose: it has a space, or starts with a capital. */
function prose(code: string, lang: "ts" | "tsx"): string[] {
  const found: string[] = [];
  const visit = (node: unknown): void => {
    if (Array.isArray(node)) return node.forEach(visit);
    if (!node || typeof node !== "object") return;
    const n = node as { type?: string; value?: unknown };
    if (n.type?.startsWith("Import")) return;
    const text = n.type === "TemplateElement" ? (n.value as { cooked?: string }).cooked : n.type === "Literal" || n.type === "JSXText" ? n.value : null;
    // Shaders are code, not words.
    if (typeof text === "string" && /^[A-Z]|\s/.test(text.trim()) && !/\b(vec[234]|float|gl_\w+)\b/.test(text)) found.push(text.replace(/\s+/g, " ").trim());
    Object.values(node).forEach(visit);
  };
  visit(parseAst(code, { lang }));
  return found;
}

describe("text for players", () => {
  it("is in American English", () => {
    const wrong: string[] = [];
    for (const dir of SOURCES) {
      for (const file of readdirSync(join(ROOT, dir), { recursive: true, encoding: "utf8" })) {
        const path = join(ROOT, dir, file);
        const texts = /\.tsx?$/.test(file) ? prose(readFileSync(path, "utf8"), file.endsWith("x") ? "tsx" : "ts") : file.endsWith(".json") ? readFileSync(path, "utf8").split("\n") : [];
        for (const t of texts) if (BRITISH.test(t)) wrong.push(`${dir}/${file}: ${t.slice(0, 160)}`);
      }
    }
    const page = readFileSync(join(ROOT, PAGE), "utf8").replace(/<!--[\s\S]*?-->|\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, "");
    for (const line of page.split("\n")) if (BRITISH.test(line)) wrong.push(`${PAGE}: ${line.trim().slice(0, 160)}`);
    expect(wrong).toEqual([]);
  });
});
