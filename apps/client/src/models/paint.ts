import { Color } from "three";
import { MODEL_GREY, type ColorScheme } from "./colors";

/**
 * What a part of a detailed figure is painted as. `coat` is the main colour: a uniform, armour,
 * scales or fur take the scheme's model colour (faction or player), so an army still reads at a
 * glance. The rest are natural colours, or shades of the main one.
 */
export type Paint =
  | "coat" | "skin" | "hair" | "powder" | "gold" | "steel" | "wood"
  | "leather" | "boot" | "white" | "black" | "sash" | "blanket" | "eye"
  | "lacquer" | "lace" | "hakama"
  | "belly" | "glow" | "glowGreen" | "leaf"
  | "bone" | "ironDark" | "mail" | "pelt" | "beard" | "hairLight" | "machine" | "glowCyan" | "coatDark" | "tunic"
  | "bark" | "moss" | "straw" | "horse" | "stand"
  | "ghoul" | "orc"
  | "alien" | "brain" | "tongue"
  | "water" | "foam" | "basalt" | "magma" | "ice" | "frost" | "glowIce" | "mud" | "reed"
  | "plate" | "livery" | "amber" | "navy" | "hairBrown" | "skinTan" | "lip"
  | "coatLight" | "bay" | "hoof"
  | "night" | "slate" | "umber" | "indigo" | "oni"
  | "wolf" | "wolfPale" | "fae" | "petal" | "plum" | "marigold" | "gossamer" | "hairGreen" | "timber" | "hide"
  | "alloy" | "undersuit" | "shard" | "glowPale"
  | "rust" | "rag" | "breeches" | "shroud"
  | "toad" | "frog" | "lime" | "glowLime"
  | "deep" | "cinder" | "iceDeep" | "rime" | "bog" | "bogCloth"
  | "polar" | "maw" | "elephant" | "elephantPale" | "eagle" | "eagleDark" | "eagleGrey" | "talon" | "tiger" | "tigerPale"
  | "croc" | "crocPale" | "scute" | "boar" | "bristle" | "snout" | "bison" | "shag" | "wool" | "penguin" | "saffron"
  // The ground on a base, at high quality (`ground.ts`).
  | "stone" | "ash" | "wetSand" | "shell" | "coral" | "gravel" | "flower" | "brass";

export interface PaintLook {
  readonly color: string;
  readonly metalness: number;
  readonly roughness: number;
  /** It gives off its own light: eyes, fire. */
  readonly glow: boolean;
}

/** Whose figure it is and how it is coloured. `main` is the scheme's model colour (`figureColors`). */
export interface PaintContext {
  readonly scheme: ColorScheme;
  readonly main: string;
  readonly faction: string;
}

const blend = (a: string, b: string, t: number) => `#${new Color(a).lerp(new Color(b), t).getHexString()}`;
const look = (color: string, roughness = 0.7, metalness = 0, glow = false): PaintLook => ({ color, roughness, metalness, glow });

/** The colour and finish of one paint. In the grey scheme every part is grey, like an unpainted miniature. */
export function paintLook(p: Paint, { scheme, main, faction }: PaintContext): PaintLook {
  if (scheme === "grey") return look(MODEL_GREY);
  // A card's own colour in faction colours; in a player's, theirs (darkened if asked), so the army still reads.
  const own = (color: string, towards = main, by = 0) => (scheme === "faction" ? color : blend(main, towards, by));
  const beast = (color: string) => (scheme === "faction" ? color : blend(color, main, 0.22));
  switch (p) {
    case "coat": return look(main);
    case "skin": return look("#d9a988");
    case "hair": return look("#2a1f19");
    case "powder": return look("#d6d2c8");
    case "gold": return look("#e0b85a", 0.4, 0.25);
    case "steel": return look("#c8d0d8", 0.3, 0.3);
    // House Kagero's spear shafts are lacquered.
    case "wood": return faction === "House Kagero" ? look("#4a2016", 0.4) : look("#7a4a28");
    case "leather": return look("#6d4a2c");
    case "boot": return look("#1f1a17", 0.4);
    case "white": return look("#ece8de");
    case "black": return look("#1c1c1f", 0.45);
    case "sash": return look("#b22a2a");
    case "blanket": return look("#7c8798");
    case "eye": return look("#141414");
    case "lacquer": return look("#18181b", 0.3);
    case "lace": return look("#ecdcae");
    case "hakama": return look("#2e3240");
    case "belly": return look("#e3cf9e");
    case "glow": return look("#ffb02e", 0.7, 0, true);
    case "glowGreen": return look("#a6fa66", 0.7, 0, true);
    case "leaf": return look("#5d9a3c");
    case "bone": return look("#e2d9bf", 0.6);
    case "ironDark": return look("#4a4d52", 0.45, 0.2);
    case "mail": return look("#8d939b", 0.4, 0.25);
    case "pelt": return look("#8a6a4a");
    case "beard": return look("#9a5a2a");
    case "hairLight": return look("#d9c27a");
    case "machine": return look("#3c4149", 0.45, 0.15);
    case "glowCyan": return look("#5ff0ff", 0.7, 0, true);
    // A darker shade of the main colour: a cloak or a lining.
    case "coatDark": return look(blend(main, "#000000", 0.4));
    // A lighter shade of it: a pauldron or a shoulder plate over the coat.
    case "coatLight": return look(`#${new Color(main).offsetHSL(0, 0, 0.12).getHexString()}`, 0.55);
    // A tunic under a cloak: the main colour turned towards a woodland brown.
    case "tunic": return look(blend(main, "#5a4a30", 0.5));
    case "bark": return look("#5e4834", 0.8);
    // Moss on bark: the main colour turned towards a moss green.
    case "moss": return look(blend(main, "#55762f", 0.55), 0.85);
    case "straw": return look("#c9a865", 0.75);
    case "horse": return look("#6e4529", 0.6);
    case "bay": return look("#4a3a36", 0.6);
    case "hoof": return look("#1c1816", 0.5);
    // A flight stand: dark, like the clear plastic of a real one seen against the board.
    case "stand": return look("#3d434c", 0.3);
    case "ghoul": return look("#93a88f", 0.75);
    case "orc": return look("#73a04e", 0.65);
    // The Sunken Hive: slick grey-green hide, a swollen lilac brain, a pink tongue.
    case "alien": return look("#8ba6a3", 0.4);
    case "brain": return look("#b6a8c9", 0.45);
    case "tongue": return look("#d4708e", 0.3);
    // Elemental Fracture: glossy water and ice, black rock, glowing magma and frost, bog mud and reeds.
    case "water": return look("#4496d6", 0.15, 0.05);
    case "foam": return look("#e6f5fc", 0.5);
    case "basalt": return look("#4a352f", 0.9);
    case "magma": return look("#ff7a1e", 0.7, 0, true);
    case "ice": return look("#bfe3f2", 0.15, 0.08);
    case "frost": return look("#eef9ff", 0.4);
    case "glowIce": return look("#d4f4ff", 0.7, 0, true);
    case "mud": return look("#667040", 0.8);
    case "reed": return look("#9c8a52", 0.8);
    // The Dawnhold Covenant, as on its cards: ivory plate, red cloth, amber trim and a scholar's
    // blue. In a player's colour the plate is steel and the cloth is theirs, so the army still reads.
    case "plate": return scheme === "faction" ? look(blend(main, "#ffffff", 0.35), 0.35, 0.05) : look("#c8d0d8", 0.3, 0.3);
    case "livery": return look(scheme === "faction" ? "#b8322f" : blend(main, "#000000", 0.35));
    case "amber": return look("#d4951c", 0.6);
    case "navy": return look(scheme === "faction" ? "#2f4a7a" : blend(main, "#000000", 0.45));
    // House Kagero, as on its cards. A shinobi's or a ronin's cloth is the player's in their colours.
    case "night": return look(own("#2f3250", "#000000", 0.45));
    case "slate": return look(own("#454c68"));
    case "umber": return look(own("#554740"));
    case "indigo": return look("#27304f");
    case "oni": return look(own("#c0402c"));
    // The Verdant Court: the Prowlers' blue-grey fur, and the fae's green skin, petal gowns and golden wings.
    case "wolf": return look(own("#565c7c", "#4a4c5c", 0.35), 0.8);
    case "wolfPale": return look(own("#9499b6", "#ffffff", 0.4), 0.8);
    case "fae": return look("#c3dca0");
    case "petal": return look(own("#a83268"));
    case "plum": return look(own("#8a2756"));
    case "marigold": return look(own("#c9861a"));
    case "gossamer": return look("#efd27c", 0.35);
    case "hairGreen": return look("#2f6a34");
    case "timber": return look("#75532f", 0.8);
    case "hide": return look("#6f5d49", 0.8);
    // The Nexus Collective: grey metal limbs, a dark suit under the armour, and pale lights and shards.
    case "alloy": return look("#87949e", 0.4, 0.2);
    case "undersuit": return look("#322b36", 0.8);
    case "shard": return look(own("#b3efe3", "#ffffff", 0.7), 0.25);
    case "glowPale": return look("#c9fff4", 0.7, 0, true);
    // The Ashen Host: old iron gone brown, and rotten cloth, which is a player's in their colours.
    case "rust": return look("#86695a", 0.7, 0.1);
    case "rag": return look(own("#5c382a", "#000000", 0.3), 0.85);
    case "breeches": return look("#3a2a24", 0.8);
    case "shroud": return look(own("#4b3f54", "#000000", 0.4), 0.85);
    // More of the Sunken Hive: green hides, and the lime of its spines and its glowing spores.
    case "toad": return look("#76966a", 0.45);
    case "frog": return look("#86a585", 0.45);
    case "lime": return look("#bfe34c", 0.5);
    case "glowLime": return look("#cdff5e", 0.7, 0, true);
    // Elemental Fracture's own colours, each a player's in theirs: a robe of deep water, crusted rock, thick ice and rotten cloth.
    case "deep": return look(own("#275f9c"), 0.3);
    case "cinder": return look(own("#7a4c3a"), 0.9);
    case "iceDeep": return look(own("#7db3d6"), 0.25, 0.05);
    case "rime": return look(own("#5788ae"), 0.5);
    case "bog": return look(own("#3f4d28", "#000000", 0.35), 0.85);
    case "bogCloth": return look(own("#4b4a2a"), 0.85);
    case "hairBrown": return look("#6e4524");
    case "skinTan": return look("#b98660");
    case "lip": return look("#9c5444");
    // The Wildlands Beasts: each animal's own coat, which leans a little towards the player's colour in theirs.
    case "polar": return look(beast("#ece6d4"), 0.85);
    case "maw": return look("#b5535c", 0.5);
    case "elephant": return look(beast("#857d77"), 0.85);
    case "elephantPale": return look(beast("#a39a92"), 0.85);
    case "eagle": return look(beast("#5d6570"));
    case "eagleDark": return look(beast("#3a404a"));
    case "eagleGrey": return look(beast("#a4aab1"));
    case "talon": return look("#dcae3c", 0.5);
    case "tiger": return look(beast("#d97b2a"), 0.75);
    case "tigerPale": return look("#f3ead6", 0.8);
    case "croc": return look(beast("#5f6d3b"), 0.6);
    case "crocPale": return look("#cfc792", 0.65);
    case "scute": return look(beast("#3d4722"), 0.7);
    case "boar": return look(beast("#6c5240"), 0.85);
    case "bristle": return look("#2c211c", 0.9);
    case "snout": return look("#c4877a", 0.5);
    case "bison": return look(beast("#875731"), 0.85);
    case "shag": return look(beast("#4d3423"), 0.9);
    case "wool": return look(beast("#38261b"), 0.95);
    case "penguin": return look(beast("#262d3a"), 0.6);
    case "saffron": return look("#f2ad2e", 0.6);
    case "stone": return look("#8f8a80", 0.8);
    case "ash": return look("#5d5956", 0.95);
    case "wetSand": return look("#b39a6c", 0.5);
    case "shell": return look("#efe3d0", 0.45);
    case "coral": return look("#d0644e", 0.6);
    case "gravel": return look("#b3ad9f", 0.85);
    case "flower": return look("#ead24a", 0.6);
    case "brass": return look("#c99a3e", 0.35, 0.4);
  }
}
