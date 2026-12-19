import { ball, both, box, figure, gear, limb, place, spine, squad } from "../build";
import { flightStand } from "../gear";
import { human, type Human, type HumanPose } from "../human";
import type { Paint } from "../paint";
import type { FigureModel, Part, UnitModel, V3 } from "../types";

/**
 * Elemental Fracture's figures: spirits of water, lava, ice and swamp, their bodies made of their
 * element. As with the Sunken Hive, each builder makes the painted, detailed figure; `detail` adds
 * the fine parts, and the classic model is the same shape without them or the paint. The scheme's
 * main colour (`coat`) goes on a part of each that reads from afar: a wave, a robe, shoulder rock.
 */

const paint = (parts: readonly Part[], p: Paint): Part[] => parts.map((x) => ({ ...x, paint: p }));
const bare = (parts: readonly Part[]): Part[] => parts.map(({ paint: _, ...rest }) => rest);
/** Detail only high graphics quality draws; as gear, it never changes a figure's Height or fit. */
const fine = (detail: boolean, parts: readonly Part[]): Part[] =>
  detail ? parts.map((p) => ({ ...p, high: true, role: p.role === "body" ? ("gear" as const) : p.role })) : [];

/** How many of `human()`'s parts come before the legs: hips, chest, neck, head and both arms. */
const UPPER = 14;

/**
 * A human body painted part by part: hips, chest, neck, head, each arm (shoulder, upper arm,
 * elbow, forearm, hand) and each leg (thigh, knee, shin, foot). `legs: false` leaves the legs out,
 * for a figure that rises from a wave or a robe.
 */
function painted(b: Human, look: { hips: Paint; chest: Paint; skin: Paint; arm?: Paint; leg?: Paint }, legs = true): Part[] {
  const order: Paint[] = [look.hips, look.chest, look.skin, look.skin];
  for (let s = 0; s < 2; s++) order.push(look.arm ?? look.skin, look.arm ?? look.skin, look.arm ?? look.skin, look.skin, look.skin);
  for (let s = 0; s < 2; s++) order.push(look.leg ?? look.skin, look.leg ?? look.skin, look.leg ?? look.skin, look.leg ?? look.skin);
  const parts = b.parts.map((p, i) => ({ ...p, paint: order[i] ?? look.skin }));
  return legs ? parts : parts.slice(0, UPPER);
}

/** Two small glowing eyes on the front of a head. */
const glowEyes = (b: Human, p: Paint, spread = 0.034): Part[] =>
  b.onHead(paint([-1, 1].map((x) => box([0.032, 0.012, 0.012], [x * spread, 0.01, 0.084])), p));

/** Feet for a pose that hides its legs: `human()` needs somewhere to put them. */
const HIDDEN_FEET: Pick<HumanPose, "footL" | "footR"> = { footL: [0.08, 0, 0], footR: [-0.08, 0, 0] };

/** A robe or a column swept from the hips down to the ground, written around the hips. */
const skirt = (pelvis: V3, top: number, bottom: number, sides = 8): Part =>
  place([spine([[0, 0.1, top, top * 0.78], [0, -0.16, (top + bottom) / 2, (top + bottom) * 0.4], [0, -pelvis[1] + 0.02, bottom, bottom * 0.84]], { sides })], { at: pelvis })[0]!;

// ---------- Breakwater Surgers ----------

/** A Surger: a body of surf rising out of a breaking wave, one fist thrown forward. */
function surgerPose(lean: number, detail: boolean): Part[] {
  const pelvis: V3 = [0, 0.52, 0];
  const body = human(
    { pelvis, lean, handL: [0.1, 0.8, 0.4 + lean * 0.004], handR: [-0.22, 0.6, -0.04], elbowR: [-1, -0.5, -0.6], ...HIDDEN_FEET },
    { shoulders: 0.18, bulk: 1.1 },
  );
  // The wave it rises from, and the crest curling over at its front.
  const wave = paint(
    [spine([[-0.04, 0, 0.25, 0.24], [-0.02, 0.14, 0.2, 0.18], [0, 0.34, 0.14, 0.12], [0, pelvis[1] + 0.04, 0.11, 0.085]], { sides: 8 })],
    "coat",
  );
  const curl = paint([spine([[0.12, 0.03, 0.18, 0.07], [0.24, 0.11, 0.14, 0.06], [0.3, 0.22, 0.08, 0.05], [0.24, 0.3, 0.02, 0.02]], { sides: 6 })], "foam");
  const crest = body.onHead(paint([ball([0, 0.06, -0.05], [0.07, 0.06, 0.09], 0)], "foam"));
  return [
    ...painted(body, { hips: "water", chest: "water", skin: "water" }, false),
    ...wave,
    ...curl,
    ...crest,
    ...(detail ? glowEyes(body, "glowCyan") : []),
    // At high quality: spray thrown up round the wave, and ripples down its face.
    ...fine(detail, [
      ...paint([[0.16, 0.3, 0.08], [-0.17, 0.22, 0.02], [0.04, 0.14, 0.2], [-0.08, 0.36, -0.12]].map(([x, y, z]) => ball([x!, y!, z!], 0.022, 0)), "foam"),
      ...paint([0.12, 0.24].map((y) => limb([-0.12, y, 0.12], [0.12, y + 0.02, 0.12], 0.012, 0.012, 4)), "foam"),
    ]),
  ];
}

// ---------- Nerith, the Deep Current ----------

/** Nerith: a tall figure of deep water in a robe of current, holding a ring of water overhead. */
function nerithPose(detail: boolean): Part[] {
  const pelvis: V3 = [0, 0.52, 0];
  const body = human({ pelvis, handL: [0.2, 0.92, 0.06], handR: [-0.2, 0.92, 0.06], elbowL: [1, -0.2, 0], elbowR: [-1, -0.2, 0], ...HIDDEN_FEET }, { shoulders: 0.165, bulk: 0.9 });
  const ring = gear(
    paint(
      Array.from({ length: 10 }, (_, i) => {
        const a = (i / 10) * Math.PI * 2;
        const b = ((i + 1) / 10) * Math.PI * 2;
        const at = (t: number): V3 => [Math.cos(t) * 0.2, 1.02 + Math.sin(t) * 0.1, 0.06];
        return limb(at(a), at(b), 0.024, 0.024, 5);
      }),
      "foam",
    ),
  );
  const fin = body.onHead(paint([spine([[0.02, 0.06, 0.012, 0.03], [-0.06, 0.12, 0.01, 0.025], [-0.12, 0.1, 0.004, 0.01]], { sides: 4 })], "foam"));
  return [
    ...painted(body, { hips: "water", chest: "water", skin: "water" }, false),
    ...paint([skirt(pelvis, 0.12, 0.24)], "coat"),
    ...fin,
    ...ring,
    ...(detail ? glowEyes(body, "glowCyan", 0.03) : []),
    ...(detail ? body.onChest(paint([ball([0, 0.2, 0.1], 0.03, 0)], "glowCyan")) : []),
    // At high quality: foam along the robe's hem, and drops falling from the ring.
    ...fine(detail, [
      ...paint(Array.from({ length: 8 }, (_, i) => {
        const t = (i / 8) * Math.PI * 2;
        return ball([Math.cos(t) * 0.24, 0.04, Math.sin(t) * 0.2], [0.04, 0.025, 0.04], 0);
      }), "foam"),
      ...paint([[0.12, 0.88], [-0.06, 0.84], [0.02, 0.8]].map(([x, y]) => ball([x!, y!, 0.06], 0.014, 0)), "water"),
    ]),
  ];
}

// ---------- Cinderhurlers ----------

/** A rock: a rough ball (its 20 faces read as a broken stone), tipped a little so no two lie alike. */
const rock = (at: V3, size: V3, tilt: V3 = [0, 0, 0]): Part => place([ball([0, 0, 0], size, 0)], { at, turn: tilt })[0]!;

/** A limb of stacked rocks from `a` to `b`: `n` rough stones, `r` across at the start and `r2` at the end. */
function rockLimb(a: V3, b: V3, n: number, r: number, r2 = r): Part[] {
  return Array.from({ length: n }, (_, i) => {
    const t = n === 1 ? 0.5 : i / (n - 1);
    const s = r + (r2 - r) * t;
    return rock([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], [s, s * 0.9, s], [i * 23, i * 41, i * 17]);
  });
}

/**
 * A Cinderhurler: a hunched heap of black boulders split by molten seams, on stumpy legs, a small
 * head sunk between its shoulders and fists like rocks. Its right arm raises a lump of magma to throw.
 */
function cinderhurlerPose(low: number, detail: boolean): Part[] {
  const hand: V3 = [-0.3, 0.98 - low, -0.08 + low * 0.4];
  const body = [
    rock([0, 0.55, 0], [0.25, 0.23, 0.19], [8, 20, 0]),
    rock([0.02, 0.4, 0.04], [0.19, 0.13, 0.15], [0, 40, 10]),
    rock([0, 0.68, -0.07], [0.17, 0.11, 0.13], [12, 0, 0]),
  ];
  const shoulders = [rock([0.21, 0.69, 0], [0.12, 0.1, 0.11], [0, 30, 0]), rock([-0.21, 0.71, -0.01], [0.12, 0.1, 0.11], [20, 0, 10])];
  const head = [rock([0, 0.8, 0.08], [0.085, 0.08, 0.085], [10, 30, 0])];
  const legs = [...rockLimb([0.11, 0.34, 0], [0.13, 0.08, 0.02], 3, 0.1, 0.09), ...rockLimb([-0.11, 0.34, 0], [-0.13, 0.08, -0.02], 3, 0.1, 0.09)];
  const feet = [rock([0.13, 0.03, 0.04], [0.09, 0.04, 0.11]), rock([-0.13, 0.03, 0.0], [0.09, 0.04, 0.11])];
  const reach = [...rockLimb([0.26, 0.64, 0.02], [0.32, 0.48, 0.1], 3, 0.095, 0.085), ...rockLimb([0.32, 0.48, 0.1], [0.31, 0.36, 0.17], 2, 0.085, 0.08), rock([0.31, 0.3, 0.19], [0.115, 0.1, 0.11], [20, 10, 0])];
  const elbow: V3 = [-0.36, 0.82 - low * 0.5, -0.05];
  const raise = [...rockLimb([-0.26, 0.68, -0.02], elbow, 3, 0.095, 0.085), ...rockLimb(elbow, hand, 2, 0.085, 0.08), rock(hand, [0.09, 0.085, 0.09])];
  const lump = gear(paint([rock([hand[0], hand[1] + 0.1, hand[2]], [0.08, 0.075, 0.08], [30, 10, 0])], "magma"));
  const embers = paint([[-0.03, -12], [0.03, 12]].map(([x, tilt]) => place([limb([0, 0, 0], [0, 0.08, 0], 0.022, 0, 4)], { at: [x!, 0.86, 0.06], turn: [0, 0, tilt!] })[0]!), "magma");
  const seams = paint([limb([-0.12, 0.66, 0.17], [0.04, 0.52, 0.2], 0.014, 0.01, 4), limb([0.04, 0.52, 0.2], [-0.02, 0.38, 0.17], 0.012, 0.008, 4)], "magma");
  return [
    ...paint(body, "basalt"),
    ...paint(shoulders, "coat"),
    ...paint(head, "basalt"),
    ...paint([...legs, ...feet, ...reach, ...raise], "basalt"),
    ...lump,
    ...embers,
    ...seams,
    ...(detail ? paint([-1, 1].map((x) => box([0.03, 0.012, 0.012], [x * 0.032, 0.81, 0.162])), "magma") : []),
    // At high quality: more seams glowing between the rocks, and small stones about the shoulders.
    ...fine(detail, [
      ...paint([limb([0.14, 0.62, 0.15], [0.2, 0.46, 0.12], 0.01, 0.008, 4), limb([0.12, 0.24, 0.07], [0.13, 0.12, 0.08], 0.01, 0.008, 4), limb([-0.12, 0.24, 0.07], [-0.13, 0.12, 0.06], 0.01, 0.008, 4)], "magma"),
      ...paint([rock([0.12, 0.76, -0.08], [0.05, 0.045, 0.05]), rock([-0.1, 0.78, -0.09], [0.045, 0.04, 0.045]), rock([0, 0.5, -0.18], [0.06, 0.05, 0.05])], "basalt"),
    ]),
  ];
}

// ---------- Pyroth, the Walking Caldera ----------

/** Pyroth: a hunched colossus of black rock striding along its long base, magma in its chest, its crown a crater. */
function pyrothPose(detail: boolean): Part[] {
  const body = human(
    { pelvis: [0, 0.42, 0], lean: 16, handL: [0.22, 0.26, 0.16], handR: [-0.22, 0.28, -0.02], elbowL: [1, -0.3, -0.4], elbowR: [-1, -0.3, -0.4], footL: [0.1, 0, 0.3], footR: [-0.1, 0, -0.3] },
    { shoulders: 0.19, bulk: 1.7 },
  );
  const fists = paint([ball(body.handL, 0.085, 0), ball(body.handR, 0.085, 0)], "basalt");
  const boulders = body.onChest(paint(both([ball([0.15, 0.33, -0.01], [0.085, 0.08, 0.1], 0)]), "coat"));
  const crater = body.onHead([
    ...paint([limb([0, 0.02, 0], [0, 0.09, 0], 0.085, 0.07, 7)], "basalt"),
    ...paint([limb([0, 0.08, 0], [0, 0.095, 0], 0.055, 0.055, 7)], "magma"),
  ]);
  const heart = body.onChest(paint([ball([0, 0.22, 0.19], [0.07, 0.09, 0.04], 0)], "magma"));
  return [
    ...painted(body, { hips: "basalt", chest: "basalt", skin: "basalt" }),
    ...fists,
    ...boulders,
    ...crater,
    ...heart,
    ...(detail ? glowEyes(body, "magma", 0.035) : []),
    ...(detail ? body.onChest(paint([limb([0.1, 0.1, 0.12], [0.16, 0.24, 0.1], 0.012, 0.008, 4), limb([-0.1, 0.12, 0.12], [-0.15, 0.26, 0.1], 0.012, 0.008, 4)], "magma")) : []),
    // At high quality: smaller rocks on its back, and molten seams down its legs.
    ...fine(detail, [
      ...body.onChest(paint([[0.08, 0.28, -0.13], [-0.09, 0.22, -0.14], [0, 0.14, -0.14]].map(([x, y, z]) => ball([x!, y!, z!], 0.05, 0)), "basalt")),
      ...paint([limb([0.1, 0.3, 0.2], [0.1, 0.1, 0.27], 0.012, 0.008, 4), limb([-0.1, 0.3, -0.2], [-0.1, 0.1, -0.27], 0.012, 0.008, 4)], "magma"),
    ]),
  ];
}

// ---------- Rimehulks ----------

/** A Rimehulk: a heavy block of faceted ice on stout limbs, crystals jutting from its shoulders. */
function rimehulkPose(hunch: number, detail: boolean): Part[] {
  const body = human(
    { lean: 10 + hunch, handL: [0.25, 0.3 - hunch * 0.004, 0.12], handR: [-0.25, 0.32, 0.06], elbowL: [1, -0.4, -0.2], elbowR: [-1, -0.4, -0.2], footL: [0.12, 0, 0.05], footR: [-0.12, 0, -0.05] },
    { shoulders: 0.22, bulk: 1.55 },
  );
  const crystal = (x: number, z: number, tilt: number, size: number): Part =>
    place([limb([0, 0, 0], [0, size, 0], size * 0.32, 0, 5)], { at: [x, 0.3, z], turn: [0, 0, tilt] })[0]!;
  const crystals = body.onChest(paint([crystal(0.16, -0.02, -25, 0.16), crystal(0.2, -0.06, -40, 0.11), crystal(-0.16, -0.02, 25, 0.16), crystal(-0.2, -0.06, 40, 0.11), crystal(0, -0.08, 0, 0.12)], "frost"));
  return [
    ...painted(body, { hips: "ice", chest: "ice", skin: "ice", arm: "coat", leg: "coat" }),
    ...crystals,
    ...(detail ? glowEyes(body, "glowIce", 0.03) : []),
    // At high quality: frost on its fists and feet, and a crack across the chest.
    ...fine(detail, [
      ...paint([ball(body.handL, 0.06, 0), ball(body.handR, 0.06, 0)], "frost"),
      ...body.onChest(paint([limb([-0.1, 0.24, 0.12], [0.08, 0.12, 0.12], 0.008, 0.008, 4)], "glowIce")),
    ]),
  ];
}

// ---------- Vashka the Hoarfrost ----------

/** Vashka: a slender frost spirit in a robe of rime and a crown of crystals, an ice spear in its left hand. */
function vashkaPose(detail: boolean): Part[] {
  const pelvis: V3 = [0, 0.52, 0];
  const body = human({ pelvis, handL: [0.2, 0.64, 0.12], handR: [-0.26, 0.72, 0.18], elbowL: [1, -0.6, -0.2], ...HIDDEN_FEET }, { shoulders: 0.155, bulk: 0.82 });
  const spear = gear([...paint([limb([0.2, 0.02, 0.12], [0.2, 1.02, 0.12], 0.016, 0.014, 5)], "ice"), ...paint([limb([0.2, 1.02, 0.12], [0.2, 1.16, 0.12], 0.04, 0, 4)], "glowIce")]);
  const crown = body.onHead(paint([[-0.04, 14, 0.07], [0, 0, 0.1], [0.04, -14, 0.07]].map(([x, tilt, size]) => place([limb([0, 0, 0], [0, size!, 0], 0.02, 0, 4)], { at: [x!, 0.07, 0.02], turn: [0, 0, tilt!] })[0]!), "glowIce"));
  const flake = gear(paint([0, 60, 120].map((t) => place([box([0.1, 0.012, 0.012])], { at: [body.handR[0], body.handR[1] + 0.1, body.handR[2]], turn: [0, 0, t] })[0]!), "glowIce"));
  return [
    ...painted(body, { hips: "ice", chest: "ice", skin: "ice" }, false),
    ...paint([skirt(pelvis, 0.11, 0.22)], "coat"),
    ...spear,
    ...crown,
    ...flake,
    ...(detail ? glowEyes(body, "glowIce", 0.03) : []),
    // At high quality: icicles round the robe's hem, and frost on the shoulders.
    ...fine(detail, [
      ...paint(Array.from({ length: 8 }, (_, i) => {
        const t = (i / 8) * Math.PI * 2;
        return limb([Math.cos(t) * 0.21, 0.09, Math.sin(t) * 0.18], [Math.cos(t) * 0.22, 0.01, Math.sin(t) * 0.19], 0.025, 0, 4);
      }), "frost"),
      ...body.onChest(paint(both([ball([0.13, 0.32, 0], [0.05, 0.03, 0.05], 0)]), "frost")),
    ]),
  ];
}

// ---------- Marsh Glimmers ----------

/** A Marsh Glimmer: a drifting flame of marsh light on a flight stand, a wisp trailing behind. `sway` bends it. */
function glimmerPose(sway: number, detail: boolean): Part[] {
  const flame = paint(
    [spine([[0, 0.3, 0.03, 0.03], [0, 0.4, 0.2, 0.2], [0, 0.55, 0.24, 0.24], [0, 0.74, 0.16, 0.16], [sway * 0.003, 0.9, 0.07, 0.07], [sway * 0.006, 1, 0.008, 0.008]], { sides: 8 })],
    "glowGreen",
  );
  const wisp = paint([spine([[-0.1, 0.42, 0.08, 0.08], [-0.22, 0.34, 0.05, 0.05], [-0.32, 0.3, 0.01, 0.01]], { sides: 5, x: sway * 0.004 })], "coat");
  const eyes = paint([-1, 1].map((x) => box([0.05, 0.026, 0.026], [x * 0.065, 0.58, 0.232])), "eye");
  return [
    ...paint(flightStand([0, 0.32, 0]), "stand"),
    ...flame,
    ...wisp,
    ...eyes,
    // At high quality: motes of light drifting round it.
    ...fine(detail, paint([[0.3, 0.7, 0.04], [-0.28, 0.5, 0.08], [0.1, 0.92, -0.16]].map(([x, y, z]) => ball([x!, y!, z!], 0.018, 0)), "glowGreen")),
  ];
}

// ---------- The Rot Mother ----------

/** The Rot Mother: a hunched figure of bog mud and moss, reeds in its hair, long arms reaching. */
function rotMotherPose(detail: boolean): Part[] {
  const pelvis: V3 = [0, 0.48, 0];
  const body = human(
    { pelvis, lean: 28, look: -6, handL: [0.22, 0.36, 0.32], handR: [-0.25, 0.42, 0.2], elbowL: [1, -0.2, -0.4], elbowR: [-1, -0.2, -0.4], ...HIDDEN_FEET },
    { shoulders: 0.17, bulk: 1 },
  );
  const reeds = body.onHead(paint([[-0.04, 10], [0, -4], [0.04, -16]].map(([x, tilt]) => place([limb([0, 0, 0], [0, 0.16, 0], 0.012, 0.006, 4)], { at: [x!, 0.06, -0.02], turn: [-12, 0, tilt!] })[0]!), "reed"));
  const moss = body.onHead(paint([ball([0, 0.05, -0.02], [0.1, 0.06, 0.1], 0)], "moss"));
  return [
    ...painted(body, { hips: "mud", chest: "mud", skin: "mud" }, false),
    ...paint([skirt(pelvis, 0.13, 0.26)], "coat"),
    ...moss,
    ...reeds,
    ...(detail ? glowEyes(body, "glowGreen", 0.03) : []),
    // At high quality: claws on its hands, and marsh-light bubbles in its mud.
    ...fine(detail, [
      ...paint([body.handL, body.handR].flatMap((h) => [-1, 0, 1].map((k) => limb(h, [h[0] + k * 0.025, h[1] - 0.06, h[2] + 0.05], 0.012, 0, 3))), "bone"),
      ...body.onChest(paint([[0.06, 0.14, 0.11], [-0.05, 0.22, 0.11], [0.02, 0.28, 0.1]].map(([x, y, z]) => ball([x!, y!, z!], 0.018, 0)), "glowGreen")),
    ]),
  ];
}

// ---------- The units ----------

/** A unit's poses in each look: the classic one plain, the detailed one painted. */
function looks(build: (detail: boolean) => Part[][], finish: (poses: Part[][]) => FigureModel[]): { classic: UnitModel; detailed: UnitModel } {
  return { classic: { figures: finish(build(false).map(bare)) }, detailed: { figures: finish(build(true)) } };
}
const hero = (height: number) => (poses: Part[][]) => [figure(poses[0]!, height)];
const band = (height: number) => (poses: Part[][]) => squad(poses, height);

const UNITS: Record<string, { classic: UnitModel; detailed: UnitModel }> = {
  "breakwater-surgers": looks((d) => [surgerPose(8, d), surgerPose(20, d)], band(5)),
  nerith: looks((d) => [nerithPose(d)], hero(6)),
  cinderhurlers: looks((d) => [cinderhurlerPose(0, d), cinderhurlerPose(0.12, d)], band(4)),
  pyroth: looks((d) => [pyrothPose(d)], hero(9)),
  rimehulks: looks((d) => [rimehulkPose(0, d), rimehulkPose(8, d)], band(6)),
  vashka: looks((d) => [vashkaPose(d)], hero(5)),
  "marsh-glimmers": looks((d) => [glimmerPose(10, d), glimmerPose(-12, d)], band(3)),
  "rot-mother": looks((d) => [rotMotherPose(d)], hero(6)),
};

/** The classic models. */
export const ELEMENTALS: Record<string, UnitModel> = Object.fromEntries(Object.entries(UNITS).map(([id, u]) => [id, u.classic]));

/** The detailed, painted models. */
export const ELEMENTALS_DETAILED: Record<string, UnitModel> = Object.fromEntries(Object.entries(UNITS).map(([id, u]) => [id, u.detailed]));
