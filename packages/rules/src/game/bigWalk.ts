import { DIRECTIONS, hexAdd, hexDistance, hexEquals, hexKey, hexSub, type Hex } from "../hex";
import { footprintCells, type Footprint } from "../shapes";
import { moveCostOf } from "../terrain";
import { canTrample } from "./abilities";
import { blockingScenery, insideGate } from "./castle";
import type { MoveOption } from "./movement";
import {
  asPathStep,
  canStep,
  engagedIds,
  fallDice,
  stayOnBonus,
  strikesOn,
  terrainOf,
  toPlacement,
  walkKey,
  type Enemy,
  type Mover,
  type Walk,
} from "./mover";
import { placementKey, placementSpots, standingElevation, type Placement } from "./placement";
import { stepKey, unitCard, type Occupant } from "./queries";
import type { PathStep, RulesContext, Step } from "./types";

/**
 * How a figure on several hexes walks in games with `bigMoves`. Any one hex of its base
 * leads: that hex walks as a single-hex figure does, and the rest of the base settles round it.
 *
 * - The same hex leads for the whole turn, or a figure could walk for free by changing ends.
 * - The steps of a move are the leading hex's, or the furthest hex of the base's (`reach`) if it goes
 *   further, or swinging the base ahead would carry the figure on for free. Climbs and rough ground
 *   count for the leading hex alone. Games with `bigMoves: "anyHex"` count its steps alone too.
 * - The base goes along with it, swinging and sliding round it as it must. It has to lie
 *   somehow at every step: on the board, clear of enemies and scenery (a low wall may be climbed
 *   across, as ever).
 * - Ground higher than the leading hex can be passed, for 1 Move a level of the highest of it, paid
 *   once a turn.
 * - Water and swamp stop it, and ice is rolled for, only where its whole base must lie on them; lava
 *   is rolled for, once a step, where any of its base must touch it.
 * - Turning round on the hexes it already covers is free, and not a move at all.
 *
 * The path of such a move is the leading hex's: where it starts, each hex it steps to, and last the
 * placement the figure ends in (the only step with a rotation).
 */

/** One step of a big figure's walk, as it is played. */
export interface BigStep {
  /** The leading hex's step. Equal when the figure only swings round that hex. */
  readonly from: Step;
  readonly to: Step;
  /** What the figure covers before the step, for the enemies beside it: its base as it set out, then its leading hex. */
  readonly fromSpots: readonly Step[];
  readonly spots: Step[];
  readonly strikes: readonly Enemy[];
  readonly beside: ReadonlySet<string>;
  readonly walk: Walk;
  readonly trampled: readonly Occupant[];
  /** Levels the leading hex drops. */
  readonly drop: number;
  /** The lava it must touch on this step, if any: one spot, for one roll. */
  readonly entered: readonly Step[];
  /** Where it is wholly in water or swamp, which ends its movement, or null. */
  readonly stops: Step | null;
  /** It is wholly on ice, and may slip: where it would come to rest, or null. */
  readonly slips: Placement | null;
  /** Where the figure stands before and after the step. */
  readonly stood: Placement;
  readonly stands: Placement;
  /** The placements to show it moving through. */
  readonly shown: readonly Placement[];
}

export interface BigWalk {
  readonly steps: readonly BigStep[];
  readonly cost: number;
  /** Terrain with a bonus for staying on it that the whole move kept to, or null. */
  readonly bonus: { readonly terrain: string; readonly bonus: number } | null;
  /** Where the leading hex ends. */
  readonly lead: Step;
  /** Levels above its leading hex the base was lifted, if that had to be paid for (else 0). */
  readonly lifted: number;
}

/** Do these spots cover just the hexes the figure covers now? */
export function spinsInPlace(mover: Mover, spots: readonly Step[]): boolean {
  return spots.every((s) => mover.startSpots.some((f) => hexEquals(f.hex, s.hex) && f.elevation === s.elevation));
}

/** The other ways the figure can lie on the hexes it covers. They cost nothing. */
export function spinOptions(mover: Mover, ctx: RulesContext): Map<string, MoveOption> {
  const options = new Map<string, MoveOption>();
  for (const front of mover.startSpots) {
    for (let rotation = 0; rotation < 6; rotation++) {
      const to: Placement = { ...front, rotation };
      if (placementKey(to) === placementKey(mover.start)) continue;
      const spots = placementSpots(mover.footprint, mover.stats.height, to, ctx);
      if (!spots || !spinsInPlace(mover, spots)) continue;
      const step = asPathStep(to, mover.footprint);
      options.set(placementKey(to), { to: step, spots, path: [step], cost: 0, hazards: 0, spin: true });
    }
  }
  return options;
}

const ORIGIN: Hex = { q: 0, r: 0 };

/** A way a base can lie round its leading hex: its rotation, which of its hexes leads, and every hex's offset from that one. */
interface Lie {
  readonly rotation: number;
  readonly index: number;
  readonly offsets: readonly Hex[];
  /** The lies it can go to while the leading hex stays put: a swing round it, a slide by a hex, or a turn on the same hexes. */
  readonly next: readonly number[];
}

const knownLies = new Map<Footprint, readonly Lie[]>();

/** Every way a footprint can lie round one of its hexes. Sets of them are kept as bits, by their place in this list. */
function liesOf(footprint: Footprint): readonly Lie[] {
  let lies = knownLies.get(footprint);
  if (lies) return lies;
  const plain: Omit<Lie, "next">[] = [];
  for (let rotation = 0; rotation < 6; rotation++) {
    const cells = footprintCells(footprint, ORIGIN, rotation);
    cells.forEach((lead, index) => plain.push({ rotation, index, offsets: cells.map((c) => hexSub(c, lead)) }));
  }
  const covers = (l: Omit<Lie, "next">) => l.offsets.map(hexKey).sort().join(" ");
  const reaches = (a: Omit<Lie, "next">, b: Omit<Lie, "next">) => {
    const turn = (b.rotation - a.rotation + 6) % 6;
    if (a.index === b.index) return turn === 1 || turn === 5;
    return (turn === 0 && hexDistance(a.offsets[0]!, b.offsets[0]!) === 1) || covers(a) === covers(b);
  };
  // Nearest first: a swing or a slide looks better than changing ends.
  lies = plain.map((a) => ({
    ...a,
    next: plain.flatMap((b, i) => (b !== a && reaches(a, b) ? [i] : [])).sort((i, j) => Number(covers(plain[i]!) === covers(a)) - Number(covers(plain[j]!) === covers(a))),
  }));
  knownLies.set(footprint, lies);
  return lies;
}

/** What the base meets lying one way round its leading hex at a spot. */
interface Ground {
  /** Levels it is lifted above the leading hex; Infinity where it cannot lie so. */
  readonly lift: number;
  /** Wholly in water or swamp that would end its movement. */
  readonly wet: boolean;
  /** Wholly on ice it could slip on. */
  readonly icy: boolean;
  /** Lava it did not already touch as it set out, or null. */
  readonly lava: Step | null;
}

/** A place a big figure can end its move, with its leading hex at a spot. */
interface Stand {
  readonly to: Placement;
  readonly key: string;
  readonly spots: Step[];
  /** How it lies round the leading hex. */
  readonly lie: number;
  readonly lift: number;
  /** How many steps the furthest of its hexes has gone to get there (`reach`). */
  readonly reach: number;
}

/** What one figure's walk asks about the ground, each spot worked out once. */
class Walker {
  readonly height: number;
  readonly lies: readonly Lie[];
  private readonly grounds = new Map<string, Ground[]>();
  private readonly standsAt = new Map<string, Stand[]>();
  /** Levels of lift that kept it from lying some way with a lower one: what paying for them may open up. */
  readonly wanted = new Set<number>();
  /** The steps to everywhere from where the figure set out, once asked for (`reach`). */
  private away: ReadonlyMap<string, number> | null = null;

  constructor(
    readonly mover: Mover,
    readonly occ: Map<string, Occupant>,
    readonly enemies: readonly Enemy[],
    readonly ctx: RulesContext,
    /** Steps beyond which it need not count how far the base has gone. */
    readonly limit = Infinity,
  ) {
    this.height = mover.stats.height;
    this.lies = liesOf(mover.footprint);
  }

  /** In water or swamp that would end this figure's movement. */
  private wet(s: Step): boolean {
    const t = terrainOf(s, this.ctx);
    return t?.stopGroup !== undefined && !this.mover.wades.has(t.id);
  }

  /** On ice this figure could slip on. */
  private icy(s: Step): boolean {
    return !this.mover.sureFooted && terrainOf(s, this.ctx)?.slip !== undefined;
  }

  private lava(s: Step): boolean {
    return !this.mover.lavaProof && terrainOf(s, this.ctx)?.entryDestroyOnOrBelow !== undefined;
  }

  /** Is an enemy here one the figure cannot go through? */
  blockedBy(o: Occupant | undefined): boolean {
    if (!o || o.unit.owner === this.mover.unit.owner || this.mover.phase) return false;
    const card = unitCard(o.unit, this.ctx);
    return !card || !canTrample(this.mover.card, card);
  }

  /** The spot in one hex that part of the base passes over with the leading hex at `lead`, and how far that lifts it, or null when it cannot. */
  private over(h: Hex, lead: Step): { at: Step; lift: number } | null {
    const { ctx, height } = this;
    let best: { at: Step; lift: number } | null = null;
    for (const s of ctx.board.surfaces(h)) {
      const at: Step = { hex: h, elevation: s.elevation };
      let top = s.elevation;
      const scenery = blockingScenery(ctx, h, s.elevation);
      if (scenery && lead.elevation < s.elevation + scenery.rules.height) {
        // Scenery cannot be climbed over, but for a low wall; a closed gate only lets out a figure from inside.
        if (scenery.rules.climb !== undefined) top += scenery.rules.climb;
        else if (!scenery.rules.gate || !this.mover.startSpots.every((f) => insideGate(scenery, f))) continue;
      }
      // The top of a castle's wall is scenery too.
      if (top > lead.elevation && ctx.board.castleCell(h, s.elevation - 1)) continue;
      const floor = Math.max(lead.elevation, top);
      if (s.elevation + s.clearance < floor + height) continue;
      const o = this.occ.get(stepKey(at));
      if (this.blockedBy(o) && s.elevation < floor + height && floor < s.elevation + (unitCard(o!.unit, ctx)?.height ?? 0)) continue;
      const lift = floor - lead.elevation;
      if (!best || lift < best.lift) best = { at, lift };
    }
    return best;
  }

  /** What the base meets round its leading hex, for each way it can lie. */
  ground(lead: Step): Ground[] {
    const key = stepKey(lead);
    let grounds = this.grounds.get(key);
    if (grounds) return grounds;
    const parts = new Map<string, { at: Step; lift: number } | null>();
    const covered = new Set(this.mover.startSpots.map(stepKey));
    grounds = this.lies.map(({ offsets, index }) => {
      let lift = 0;
      let wet = this.wet(lead);
      let icy = this.icy(lead);
      let lava = this.lava(lead) && !covered.has(key) ? lead : null;
      for (const [i, offset] of offsets.entries()) {
        if (i === index) continue;
        const h = hexAdd(lead.hex, offset);
        const id = hexKey(h);
        if (!parts.has(id)) parts.set(id, this.over(h, lead));
        const part = parts.get(id);
        if (!part) return { lift: Infinity, wet, icy, lava };
        lift = Math.max(lift, part.lift);
        wet &&= this.wet(part.at);
        icy &&= this.icy(part.at);
        if (this.lava(part.at) && !covered.has(stepKey(part.at))) lava ??= part.at;
      }
      return { lift: lift > this.height && !this.mover.climbs ? Infinity : lift, wet, icy, lava };
    });
    this.grounds.set(key, grounds);
    return grounds;
  }

  /** Of some ways to lie, those it can take at this spot lifted no more than `cap` levels, and all it can swing or slide to from them. */
  settle(lead: Step, from: number, cap: number): number {
    const grounds = this.ground(lead);
    let can = 0;
    grounds.forEach(({ lift }, i) => {
      if (lift <= cap) can |= 1 << i;
      else if (lift < Infinity) this.wanted.add(lift);
    });
    let set = from & can;
    for (let fresh = set; fresh !== 0; ) {
      let found = 0;
      this.lies.forEach((l, i) => {
        if (fresh & (1 << i)) for (const n of l.next) found |= 1 << n;
      });
      fresh = found & can & ~set;
      set |= fresh;
    }
    return set;
  }

  /** The ways the figure lies round one of its own hexes as it sets out, or could at once. */
  setOut(lead: Step, cap: number): number {
    const at = this.lies.findIndex((l) => l.rotation === this.mover.start.rotation && hexEquals(hexAdd(lead.hex, l.offsets[0]!), this.mover.start.hex));
    // It stands there now, whatever is above or below it.
    const grounds = this.ground(lead);
    if (grounds[at]!.lift > cap) grounds[at] = { ...grounds[at]!, lift: 0 };
    return this.settle(lead, 1 << at, cap);
  }

  /** What the base cannot help meeting at a spot, if it may lie in any of these ways. */
  meets(lead: Step, set: number): { sunk: boolean; slick: boolean; lava: Step | null } {
    let sunk = true;
    let slick = true;
    let lava: Step | null = null;
    let cool = false;
    this.ground(lead).forEach((g, i) => {
      if (!(set & (1 << i))) return;
      sunk &&= g.wet;
      slick &&= g.icy;
      if (g.lava) lava ??= g.lava;
      else cool = true;
    });
    return { sunk, slick, lava: cool ? null : lava };
  }

  /** Every place the figure can stand with its leading hex at a spot, but where it stands now. */
  stands(lead: Step): Stand[] {
    const key = stepKey(lead);
    let known = this.standsAt.get(key);
    if (known) return known;
    known = [];
    this.lies.forEach(({ rotation, index, offsets }, lie) => {
      const hex = hexAdd(lead.hex, offsets[0]!);
      for (const s of index === 0 ? [{ elevation: lead.elevation }] : this.ctx.board.surfaces(hex)) {
        const to: Placement = { hex, elevation: s.elevation, rotation };
        const spots = placementSpots(this.mover.footprint, this.height, to, this.ctx);
        if (!spots || spots[index]!.elevation !== lead.elevation || !this.free(spots) || spinsInPlace(this.mover, spots)) continue;
        known!.push({ to, key: placementKey(to), spots, lie, lift: standingElevation(spots) - lead.elevation, reach: this.reach(spots) });
      }
    });
    this.standsAt.set(key, known);
    return known;
  }

  free(spots: readonly Step[]): boolean {
    return spots.every((s) => (this.occ.get(stepKey(s))?.figure.id ?? this.mover.figure.id) === this.mover.figure.id);
  }

  /** What the leading hex's step to an adjacent spot costs, or why it cannot be taken. */
  stepCost(from: Step, to: Step): number | string {
    const { mover, ctx } = this;
    if (!canStep(from, to, this.height, ctx, true, mover.climbs)) return "The figure cannot move that way";
    if (this.blockedBy(this.occ.get(stepKey(to)))) return "The path goes through an enemy figure";
    const terrain = terrainOf(to, ctx);
    const wade = mover.wades.has(terrain?.id ?? "");
    const climb = mover.climbs ? 0 : Math.max(0, to.elevation - from.elevation);
    return (wade ? 1 / mover.pace : moveCostOf(terrain)) + climb + (ctx.board.sceneryAt(to.hex, to.elevation)?.rules.climb ?? 0);
  }

  /** How much of a Move one step onto a spot takes, before climbs and rough ground: 1, or less where the figure swims. */
  stride(to: Step): number {
    return this.mover.wades.has(terrainOf(to, this.ctx)?.id ?? "") ? 1 / this.mover.pace : 1;
  }

  /**
   * How many steps the furthest hex of a base that ends on these spots has gone, each from the nearest
   * hex the figure set out on, round whatever bars the way; Infinity past `limit`. 0 in games that count
   * the leading hex alone.
   */
  reach(spots: readonly Step[]): number {
    if (!this.mover.wholeBase) return 0;
    this.away ??= this.stepsAway();
    return Math.max(...spots.map((s) => this.away!.get(stepKey(s)) ?? Infinity));
  }

  /** The steps from the hexes the figure set out on to everywhere a hex could walk. */
  private stepsAway(): Map<string, number> {
    const { mover, ctx } = this;
    const steps = new Map(mover.startSpots.map((s) => [stepKey(s), 0]));
    const rounds: Step[][] = [[...mover.startSpots]];
    for (let i = 0; i < rounds.length && i < this.limit * mover.pace; i++) {
      for (const from of rounds[i] ?? []) {
        if (steps.get(stepKey(from)) !== i / mover.pace) continue;
        for (const d of DIRECTIONS) {
          const hex = hexAdd(from.hex, d);
          for (const s of ctx.board.surfaces(hex)) {
            const to: Step = { hex, elevation: s.elevation };
            if (typeof this.stepCost(from, to) === "string") continue;
            const next = i + Math.round(this.stride(to) * mover.pace);
            if ((steps.get(stepKey(to)) ?? Infinity) <= next / mover.pace) continue;
            steps.set(stepKey(to), next / mover.pace);
            (rounds[next] ??= []).push(to);
          }
        }
      }
    }
    return steps;
  }

  /** Levels the base may be above the leading hex before that costs anything: as it set out, or as already paid this turn. */
  allowance(lead: Step): number {
    return this.mover.climbs ? this.height * 100 : Math.max(this.mover.lifted, standingElevation(this.mover.startSpots) - lead.elevation);
  }

  /** The hexes that may lead: any of the base, or the one that already has this turn. */
  leads(): Step[] {
    const { lead, startSpots } = this.mover;
    return lead ? startSpots.filter((s) => hexEquals(s.hex, lead)) : [...startSpots];
  }

  /** Was the figure wholly in water or swamp as it set out? */
  startsSunk(): boolean {
    return this.mover.startSpots.every((s) => this.wet(s));
  }

  /** What a figure meets where it ends: its lava only if it has not been rolled for on the way there. */
  ends(at: Step, stand: Stand, stepped: boolean, led: ReadonlySet<string>): { sunk: boolean; slick: boolean; lava: Step | null } {
    const covered = (s: Step) => this.mover.startSpots.some((f) => stepKey(f) === stepKey(s));
    const lava = stepped && this.lava(at) ? at : (stand.spots.find((s) => this.lava(s) && !covered(s) && !led.has(stepKey(s))) ?? null);
    return { sunk: stand.spots.every((s) => this.wet(s)), slick: stand.spots.every((s) => this.icy(s)), lava };
  }

  /** What a figure meets as its leading hex passes a spot. */
  passes(at: Step, set: number): { sunk: boolean; slick: boolean; lava: Step | null } {
    const met = this.meets(at, set);
    return this.lava(at) ? { ...met, lava: at } : met;
  }
}

interface Label {
  readonly at: Step;
  readonly key: string;
  /** Move used by the leading hex's steps. */
  readonly walked: number;
  /** How much of that was its steps alone, without climbs and rough ground. */
  readonly strides: number;
  /** The ways the base may lie here. */
  readonly set: number;
  readonly hazards: number;
  /** The step that led here, without the enemies the figure leaves or stays beside and what it lies on: those depend on whether it ends here. */
  readonly before: ReadonlySet<string>;
  readonly walkBefore: Walk;
  readonly hazardsBefore: number;
  readonly walk: Walk;
  /** Wholly in water or swamp here, and since this step. */
  readonly sunk: boolean;
  readonly stopped: boolean;
  readonly prev: Label | null;
}

/** Every place a big figure could walk to within `budget`, keyed by placementKey, each with its safest and then shortest path. */
export function bigWalkOptions(
  mover: Mover,
  budget: number,
  onlyTerrain: string | null,
  occ: Map<string, Occupant>,
  enemies: readonly Enemy[],
  ctx: RulesContext,
): Map<string, MoveOption> {
  const walker = new Walker(mover, occ, enemies, ctx, budget);
  const parts = mover.pace;
  const height = walker.height;
  const inTerrain = (s: Step) => !onlyTerrain || terrainOf(s, ctx)?.id === onlyTerrain;
  const engaged = new Map<string, ReadonlySet<string>>();
  const besideAt = (key: string, spots: readonly Step[]) => {
    let ids = engaged.get(key);
    if (!ids) engaged.set(key, (ids = engagedIds(enemies, spots, height)));
    return ids;
  };
  const besideStart = engagedIds(enemies, mover.startSpots, height);
  const best = new Map<string, { stand: Stand; label: Label; cost: number; hazards: number; stops: boolean; shuffles: boolean; paid: boolean }>();
  const none: readonly Occupant[] = [];
  const steps = new Map<string, { at: Step; key: string; cost: number; stride: number }[]>();
  /** The leading hex's steps on from a spot. */
  const around = (from: Step, key: string) => {
    let known = steps.get(key);
    if (known) return known;
    known = [];
    for (const d of DIRECTIONS) {
      const hex = hexAdd(from.hex, d);
      for (const s of ctx.board.surfaces(hex)) {
        const at: Step = { hex, elevation: s.elevation };
        const cost = inTerrain(at) ? walker.stepCost(from, at) : "";
        if (typeof cost !== "string") known.push({ at, key: stepKey(at), cost, stride: walker.stride(at) });
      }
    }
    steps.set(key, known);
    return known;
  };

  /** All it can do led by one hex, its base lifted at most `cap` levels for `extra` Move. */
  const explore = (start: Step, cap: number, extra: number) => {
    const startLie = walker.lies.findIndex((l) => l.rotation === mover.start.rotation && hexEquals(hexAdd(start.hex, l.offsets[0]!), mover.start.hex));
    const labels = new Map<string, Label>();
    const buckets: Label[][] = Array.from({ length: Math.floor((budget - extra) * parts) + 1 }, () => []);
    buckets[0]!.push({
      at: start,
      key: "",
      walked: 0,
      strides: 0,
      set: walker.setOut(start, cap),
      hazards: 0,
      before: besideStart,
      walkBefore: mover.walk,
      hazardsBefore: 0,
      walk: mover.walk,
      sunk: walker.startsSunk(),
      stopped: false,
      prev: null,
    });
    for (const bucket of buckets) {
      for (const label of bucket) {
        if (label.prev && labels.get(label.key) !== label) continue;
        // End here, whichever way the base may lie.
        const led = new Set<string>();
        if (label.prev) for (let l: Label | null = label; l; l = l.prev) led.add(stepKey(l.at));
        for (const stand of walker.stands(label.at)) {
          const cost = label.walked + extra + Math.max(0, stand.reach - label.strides);
          if (cost > budget) continue;
          if (!(label.set & (1 << stand.lie)) || stand.lift > cap || !stand.spots.every(inTerrain)) continue;
          const current = best.get(stand.key);
          if (current && current.hazards <= label.hazardsBefore && current.cost < cost) continue;
          const beside = label.before.size === 0 ? label.before : besideAt(stand.key, stand.spots);
          const { strikes } = strikesOn(mover, enemies, label.before, beside, none, label.prev !== null, label.walkBefore, ctx);
          const met = walker.ends(label.at, stand, label.prev !== null, led);
          const hazards = label.hazardsBefore + strikes.length + (met.lava ? 1 : 0) + (met.slick ? 1 : 0);
          // Of moves as safe and as long, one where the base goes along as it lies looks the most natural.
          const shuffles = stand.lie !== startLie;
          if (current) {
            if (current.hazards < hazards || (current.hazards === hazards && current.cost < cost)) continue;
            if (current.hazards === hazards && current.cost === cost && (!current.shuffles || shuffles)) continue;
          }
          best.set(stand.key, { stand, label, cost, hazards, stops: met.sunk && !(label.prev ?? label).sunk, shuffles, paid: extra > 0 });
        }
        if (label.stopped) continue;
        // Or walk on.
        const from = stepKey(label.at);
        for (const { at, key: to, cost: step, stride } of around(label.at, from)) {
          const walked = label.walked + step;
          if (walked + extra > budget) continue;
          const set = walker.settle(at, label.set, cap);
          if (set === 0) continue;
          const met = walker.passes(at, set);
          const before = label.prev ? besideAt(from, [label.at]) : besideStart;
          const victim = occ.get(to);
          const trampled = victim && victim.unit.owner !== mover.unit.owner && !mover.phase ? [victim] : none;
          const { strikes, walk } = strikesOn(mover, enemies, before, besideAt(to, [at]), trampled, true, label.walk, ctx);
          const dangers = label.hazards + (fallDice(label.at.elevation - at.elevation, height, ctx, mover.climbs) > 0 ? 1 : 0);
          const hazards = dangers + strikes.length + (met.lava ? 1 : 0) + (met.slick ? 1 : 0);
          const stopped = met.sunk && !label.sunk;
          const strides = label.strides + stride;
          const key = `${to}|${walked}|${mover.wholeBase ? strides : ""}|${set}|${stopped}|${met.sunk}|${mover.zone ? walkKey(walk) : ""}`;
          const existing = labels.get(key);
          if (existing && existing.hazards <= hazards) continue;
          const walkBefore = trampled.length > 0 ? { ...label.walk, ridden: walk.ridden } : label.walk;
          const next: Label = { at, key, walked, strides, set, hazards, before, walkBefore, hazardsBefore: dangers, walk, sunk: met.sunk, stopped, prev: label };
          labels.set(key, next);
          buckets[Math.round(walked * parts)]!.push(next);
        }
      }
    }
  };
  for (const start of walker.leads()) for (const { cap, extra } of lifts(walker, start, budget)) explore(start, cap, extra);

  const options = spinOptions(mover, ctx);
  for (const [key, { stand, label, cost, hazards, stops, paid }] of best) {
    const to = asPathStep(stand.to, mover.footprint);
    const path: PathStep[] = [to];
    for (let l: Label | null = label; l; l = l.prev) path.unshift({ hex: l.at.hex, elevation: l.at.elevation });
    let sure = { cost, hazards, stops };
    // Whom it rides down, and so who cannot strike at it, depends on how it lies on the way, and a lift on the path alone: count again.
    if (mover.trample || paid) {
      const walked = playWalk(walker, path);
      if (typeof walked !== "string") sure = { cost: walked.cost, hazards: hazardsOf(walked, mover, ctx), stops: walked.steps.some((s) => s.stops) };
    }
    options.set(key, { to, spots: stand.spots, path, cost: sure.cost, hazards: sure.hazards, ...(sure.stops ? { stops: true as const } : {}) });
  }
  return options;
}

/**
 * The lifts worth trying for a base led by one hex, lowest first: the levels it may be above that hex
 * for nothing, then each higher one that something met on the way asks for, and what it costs.
 */
function* lifts(walker: Walker, start: Step, budget: number): Generator<{ cap: number; extra: number }> {
  const free = walker.allowance(start);
  let cap = free;
  for (;;) {
    walker.wanted.clear();
    yield { cap, extra: cap - free };
    const more = [...walker.wanted].filter((l) => l > cap && l - free <= budget);
    if (more.length === 0) return;
    cap = Math.min(...more);
  }
}

function hazardsOf(walk: BigWalk, mover: Mover, ctx: RulesContext): number {
  return walk.steps.reduce((n, s) => n + s.strikes.length + s.entered.length + (s.slips ? 1 : 0) + (fallDice(s.drop, mover.stats.height, ctx, mover.climbs) > 0 ? 1 : 0), 0);
}

/** Check a big figure's path (see the top of this file) and work out all that happens on it, or say why it is not allowed. */
export function walkBig(mover: Mover, path: readonly PathStep[], occ: Map<string, Occupant>, enemies: readonly Enemy[], ctx: RulesContext): BigWalk | string {
  return playWalk(new Walker(mover, occ, enemies, ctx), path);
}

function playWalk(walker: Walker, path: readonly PathStep[]): BigWalk | string {
  const { mover, ctx, occ, enemies, height, lies } = walker;
  const last = path[path.length - 1];
  if (!last || path.length < 2) return "The figure must end somewhere new";
  const led: Step[] = path.slice(0, -1).map((s) => ({ hex: s.hex, elevation: s.elevation }));
  const start = walker.leads().find((s) => stepKey(s) === stepKey(led[0]!));
  if (!start) return mover.lead ? "The hex that leads a figure must lead it for the whole turn" : "A move is led by one of the figure's own hexes";
  const end = led[led.length - 1]!;
  const to = toPlacement(last, mover.start, mover.footprint);
  const spots = placementSpots(mover.footprint, height, to, ctx);
  if (!spots) return "The figure does not fit there";
  if (spinsInPlace(mover, spots)) return "The figure must end somewhere new";
  if (!spots.some((s) => stepKey(s) === stepKey(end))) return "The figure must end on the hex that leads it";
  if (!walker.free(spots)) return "A figure cannot end its move on another figure";
  const stand = walker.stands(end).find((s) => s.key === placementKey(to))!;

  let cost = 0;
  let strides = 0;
  for (let i = 1; i < led.length; i++) {
    const step = walker.stepCost(led[i - 1]!, led[i]!);
    if (typeof step === "string") return step;
    cost += step;
    strides += walker.stride(led[i]!);
  }
  // The least lift that lets the base come along, and the ways it may lie at each step.
  let sets: number[] | null = null;
  let lifted = 0;
  for (const { cap, extra } of lifts(walker, start, Infinity)) {
    const tried = [walker.setOut(start, cap)];
    for (let i = 1; i < led.length; i++) tried.push(walker.settle(led[i]!, tried[i - 1]!, cap));
    if (stand.lift > cap) walker.wanted.add(stand.lift);
    else if (tried[tried.length - 1]! & (1 << stand.lie)) {
      sets = tried;
      cost += extra;
      if (extra > 0) lifted = cap;
      break;
    }
  }
  if (!sets) return "There is no room for the figure's base to go that way";
  cost += Math.max(0, stand.reach - strides);

  // How it is shown to lie on the way, worked out from the end: as it will lie there for as long as it can.
  const shown: number[][] = led.map(() => []);
  let lie = stand.lie;
  for (let i = led.length - 1; i >= 0; i--) {
    const reached = i === 0 ? 1 << lies.findIndex((l) => l.rotation === mover.start.rotation && hexEquals(hexAdd(start.hex, l.offsets[0]!), mover.start.hex)) : sets[i - 1]!;
    shown[i] = turnsTo(lies, sets[i]!, reached, lie);
    lie = shown[i]![0]!;
  }
  const placed = (lead: Step, i: number): Placement => {
    const { rotation, offsets } = lies[i]!;
    const lift = walker.ground(lead)[i]!.lift;
    return walker.stands(lead).find((s) => s.lie === i)?.to ?? { hex: hexAdd(lead.hex, offsets[0]!), elevation: lead.elevation + (lift < Infinity ? lift : 0), rotation };
  };

  const steps: BigStep[] = [];
  let walk = mover.walk;
  let sunk = walker.startsSunk();
  let fromSpots: Step[] = mover.startSpots;
  let stood = mover.start;
  const passed = new Set<string>();
  const ridden = new Set<string>();
  // Where it would lie if it slipped: as it lies there if it can, else any way it can, else where it last could.
  let rest = mover.start;
  // Swings before the first step go with it.
  const swings = led.length > 1 ? shown[0]!.slice(1).map((l) => placed(start, l)) : [];
  for (let i = Math.min(1, led.length - 1); i < led.length; i++) {
    const stepped = i > 0;
    const at = led[i]!;
    const from = stepped ? led[i - 1]! : at;
    const final = i === led.length - 1;
    const now = final ? spots : [at];
    if (stepped) passed.add(stepKey(from)).add(stepKey(at));
    const ways = shown[i]!;
    // The enemies its base goes over, as it is shown to pass.
    const trampled: Occupant[] = [];
    if (stepped && mover.trample) {
      for (const hexOver of ways.flatMap((l) => lies[l]!.offsets.map((o) => hexAdd(at.hex, o)))) {
        for (const s of ctx.board.surfaces(hexOver)) {
          const o = occ.get(stepKey({ hex: hexOver, elevation: s.elevation }));
          if (!o || o.unit.owner === mover.unit.owner || walker.blockedBy(o) || ridden.has(o.figure.id)) continue;
          if (Math.abs(s.elevation - at.elevation) > 1) continue;
          ridden.add(o.figure.id);
          trampled.push(o);
        }
      }
    }
    const standing = walker.stands(at);
    rest = final ? to : ((standing.find((s) => s.lie === ways[ways.length - 1]) ?? standing.find((s) => sets[i]! & (1 << s.lie)))?.to ?? rest);
    const beside = engagedIds(enemies, now, height);
    const { strikes, walk: next } = strikesOn(mover, enemies, engagedIds(enemies, fromSpots, height), beside, trampled, stepped, walk, ctx);
    const met = final ? walker.ends(at, stand, stepped, passed) : walker.passes(at, sets[i]!);
    const stops = met.sunk && !sunk;
    if (stops && !final) return "A figure wholly in water or swamp can go no farther";
    const path = (stepped ? ways : ways.slice(1)).map((l) => placed(at, l));
    if (final) path[path.length - 1] = to;
    steps.push({
      from,
      to: at,
      fromSpots,
      spots: now,
      strikes,
      beside,
      walk: next,
      trampled,
      drop: from.elevation - at.elevation,
      entered: met.lava ? [met.lava] : [],
      stops: stops ? at : null,
      slips: met.slick ? rest : null,
      stood,
      stands: path[path.length - 1]!,
      shown: i === 1 ? [...swings, ...path] : path,
    });
    walk = next;
    sunk = met.sunk;
    fromSpots = now;
    stood = path[path.length - 1]!;
  }

  const bonus = mover.bonusTerrainKept ? stayOnBonus(mover.startSpots, ctx) : null;
  const kept = bonus !== null && [...led, ...spots].every((s) => terrainOf(s, ctx)?.id === bonus.terrain);
  if (mover.bonusOnly && ![...led, ...spots].every((s) => terrainOf(s, ctx)?.id === mover.bonusOnly)) return `This move may only go through ${mover.bonusOnly}`;
  return { steps, cost, bonus: kept ? bonus : null, lead: end, lifted };
}

/** The shortest way of swings and slides to one way of lying from any of some others, going only through those in `set`. */
function turnsTo(lies: readonly Lie[], set: number, from: number, to: number): number[] {
  const after = new Map<number, number | null>([[to, null]]);
  for (const at of after.keys()) {
    if (from & (1 << at)) {
      const way = [];
      for (let l: number | null = at; l !== null; l = after.get(l) ?? null) way.push(l);
      return way;
    }
    for (const n of lies[at]!.next) if (set & (1 << n) && !after.has(n)) after.set(n, at);
  }
  return [to]; // `set` was made from `from`; cannot happen
}
