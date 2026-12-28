import type { MoveRisk, Step } from "@aoh/rules";
import type { Names } from "./describe";

/** "A", "A and B", "A, B and C". */
const listed = (words: readonly string[]) => (words.length < 2 ? (words[0] ?? "") : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`);

/** Each different figure once, by name, in the order they come up. */
const figures = (risks: readonly { readonly figureId: string }[], names: Names) => listed([...new Set(risks.map((r) => r.figureId))].map((id) => names.figure(id)));

/**
 * What a move risks, in plain lines for the tag beside its hex: which enemies strike and why, and what
 * each special tile or drop on the way may do. It never says how likely any of it is.
 */
export function warningLines(risks: readonly MoveRisk[], names: Names, iceStops: boolean): string[] {
  const of = <K extends MoveRisk["kind"]>(kind: K) => risks.filter((r): r is Extract<MoveRisk, { kind: K }> => r.kind === kind);
  const lines: string[] = [];
  const strikes = of("strike");
  const leaving = strikes.filter((s) => s.why === "leaves");
  const beside = strikes.filter((s) => s.why === "beside");
  const strike = (n: number) => (n === 1 ? "a passing strike" : `${n} passing strikes`);
  if (beside.length > 0) lines.push(`Keeps moving beside ${figures(beside, names)}: ${strike(beside.length)}.`);
  if (leaving.length > 0) lines.push(`Leaves ${figures(leaving, names)}: ${strike(leaving.length)}.`);
  const drops = of("fall");
  if (drops.length > 0) lines.push(`Drops ${listed(drops.map((d) => String(d.levels)))} levels: the fall may wound it.`);
  const lava = of("lava").length;
  if (lava > 0) lines.push(lava === 1 ? "Steps into lava: it may be destroyed." : `Steps into ${lava} hexes of lava: each may destroy it.`);
  const ice = of("ice").length;
  if (ice > 0) lines.push(`Steps onto ${ice === 1 ? "ice" : `${ice} hexes of ice`}: it may slip${iceStops ? " and lose the rest of its turn" : ""}.`);
  for (const { terrain } of of("stop")) lines.push(`Enters ${names.terrain(terrain).toLowerCase()}: its movement ends there.`);
  for (const { terrain } of of("swamp")) lines.push(`Ending its turn on ${names.terrain(terrain).toLowerCase()} may wound it.`);
  const lurkers = of("lurk");
  if (lurkers.length > 0) lines.push(`Stops beside ${figures(lurkers, names)}, lurking in the wet: ${lurkers.length === 1 ? "it attacks" : "they attack"} at once.`);
  return lines;
}

/** The spots to mark on the board: the tiles and drops that may hurt, and where the enemies that strike stand. */
export function warningSpots(risks: readonly MoveRisk[], spotsOf: (figureId: string) => readonly Step[]): Step[] {
  const spots = new Map<string, Step>();
  for (const r of risks) {
    for (const s of r.kind === "strike" || r.kind === "lurk" ? spotsOf(r.figureId) : [r.at]) spots.set(`${s.hex.q},${s.hex.r}@${s.elevation}`, s);
  }
  return [...spots.values()];
}
