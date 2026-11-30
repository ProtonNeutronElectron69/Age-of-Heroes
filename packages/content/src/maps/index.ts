import { mapSchema, type MapDefinition } from "@aoh/rules";
import frostspinePeaks from "./frostspine-peaks.json";
import glacierPass from "./glacier-pass.json";
import mirewoodFen from "./mirewood-fen.json";
import provingGrounds from "./proving-grounds.json";
import riverbend from "./riverbend.json";
import shatteredCrown from "./shattered-crown.json";
import stonecragKeep from "./stonecrag-keep.json";
import theMesa from "./the-mesa.json";
import twinFords from "./twin-fords.json";

/** Parse and validate a map file. Throws with a readable message if the data is malformed. */
export function loadMap(data: unknown): MapDefinition {
  const parsed = mapSchema.safeParse(data);
  if (!parsed.success) {
    const details = parsed.error.issues.map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`);
    throw new Error(`Invalid map data:\n${details.join("\n")}`);
  }
  return parsed.data;
}

/** The premade map library. */
export const MAPS: readonly MapDefinition[] = [provingGrounds, twinFords, theMesa, glacierPass, frostspinePeaks, mirewoodFen, riverbend, shatteredCrown, stonecragKeep].map(loadMap);
