import type { UnitModel } from "./types";
import { ASHEN_DETAILED } from "./units/ashen";
import { CONCORD_DETAILED } from "./units/concord";
import { DAWNHOLD_DETAILED } from "./units/dawnhold";
import { ELEMENTALS_DETAILED } from "./units/elementals";
import { HIVE_DETAILED } from "./units/hive";
import { KAGERO_DETAILED } from "./units/kagero";
import { NEXUS_DETAILED } from "./units/nexus";
import { VERDANT_DETAILED } from "./units/verdant";
import { WILDLANDS_DETAILED } from "./units/wildlands";

/**
 * The detailed figure models, painted part by part (`paint.ts`), drawn in the detailed look. Each
 * faction's file makes both looks from one set of poses, so they share their Heights and footprints.
 * A unit without one here keeps its classic model in both looks.
 */
export const DETAILED_MODELS: Readonly<Record<string, UnitModel>> = {
  ...DAWNHOLD_DETAILED,
  ...CONCORD_DETAILED,
  ...KAGERO_DETAILED,
  ...VERDANT_DETAILED,
  ...NEXUS_DETAILED,
  ...ASHEN_DETAILED,
  ...HIVE_DETAILED,
  ...ELEMENTALS_DETAILED,
  ...WILDLANDS_DETAILED,
};
