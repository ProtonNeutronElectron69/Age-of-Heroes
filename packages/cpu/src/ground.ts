import {
  blockingScenery,
  canStep,
  gateBroken,
  gatesOf,
  hasAbility,
  hexNeighbors,
  ladderNext,
  ladderStep,
  moveCostOf,
  placementSpots,
  stepKey,
  type Board,
  type GameState,
  type RulesContext,
  type Step,
  type TerrainRules,
  type UnitCard,
} from "@aoh/rules";

/** What breaking through a closed castle gate counts as, in movement points. */
const GATE_COST = 9;
/** What entering lava counts as for a figure it can destroy, in movement points. */
const LAVA_COST = 14;

interface Edge {
  readonly to: number;
  readonly cost: number;
}

/**
 * The ground as one kind of figure walks it: every spot it could stand on, and what each step
 * costs. Figures are left out, so one graph serves a whole game (until a gate is broken).
 */
export interface Ground {
  readonly spots: readonly Step[];
  readonly index: ReadonlyMap<string, number>;
  readonly out: readonly (readonly Edge[])[];
  readonly into: readonly (readonly Edge[])[];
}

const grounds = new WeakMap<Board, Map<string, Ground>>();

export function terrainAt(step: Step, ctx: RulesContext): TerrainRules | undefined {
  const surface = ctx.board.surfaceAt(step.hex, step.elevation);
  return surface && ctx.terrain.get(surface.terrain);
}

export const isFlying = (card: UnitCard): boolean => hasAbility(card, "flying");

/** The ground for a card's figures. Large bases use the spots they fit on, and are walked by the hex that leads: any of the base, or in older games its front. */
export function groundFor(state: GameState, card: UnitCard, ctx: RulesContext): Ground {
  const climbs = hasAbility(card, "mag-lock-boots");
  const open = gatesOf(ctx).filter((g) => gateBroken(state, g)).map((g) => g.placement.id);
  const anyHex = card.footprint !== "1" && state.config.bigMoves !== undefined;
  const key = [card.height, card.footprint, climbs, anyHex, ...open].join("|");
  let made = grounds.get(ctx.board);
  if (!made) grounds.set(ctx.board, (made = new Map()));
  let ground = made.get(key);
  if (!ground) made.set(key, (ground = build(card, climbs, anyHex, ctx)));
  return ground;
}

function build(card: UnitCard, climbs: boolean, anyHex: boolean, ctx: RulesContext): Ground {
  const single = card.footprint === "1";
  const spots: Step[] = [];
  const index = new Map<string, number>();
  const add = (step: Step) => {
    const key = stepKey(step);
    if (index.has(key)) return;
    index.set(key, spots.length);
    spots.push(step);
  };
  const gated = (s: Step) => blockingScenery(ctx, s.hex, s.elevation)?.rules.gate !== undefined;
  for (const hex of ctx.board.hexes()) {
    for (const s of ctx.board.surfaces(hex)) {
      const step = { hex, elevation: s.elevation };
      const fits = single
        ? placementSpots("1", card.height, { ...step, rotation: 0 }, ctx, true)
        : [0, 1, 2, 3, 4, 5].some((rotation) => placementSpots(card.footprint, card.height, { ...step, rotation }, ctx, true));
      if (fits) add(step);
    }
    // The rungs of a ladder are spots too, for figures on one hex.
    if (single && ctx.board.ladderIn(hex)) {
      const seen = [...ctx.board.surfaces(hex).map((s) => ({ hex, elevation: s.elevation }))];
      for (let i = 0; i < seen.length; i++) {
        for (const next of ladderNext(ctx, seen[i]!)) {
          if (index.has(stepKey(next)) || next.hex.q !== hex.q || next.hex.r !== hex.r) continue;
          add(next);
          seen.push(next);
        }
      }
    }
  }
  // Wherever its front fits, so does the rest of the base: those hexes may lead too.
  if (anyHex) {
    for (const front of [...spots]) {
      for (let rotation = 0; rotation < 6; rotation++) for (const s of placementSpots(card.footprint, card.height, { ...front, rotation }, ctx, true) ?? []) add(s);
    }
  }
  const out: Edge[][] = spots.map(() => []);
  const into: Edge[][] = spots.map(() => []);
  const link = (a: number, b: number, cost: number) => {
    out[a]!.push({ to: b, cost });
    into[b]!.push({ to: a, cost });
  };
  spots.forEach((from, a) => {
    if (single) {
      for (const to of ladderNext(ctx, from)) {
        const b = index.get(stepKey(to));
        const step = ladderStep(ctx, from, to);
        if (b !== undefined && step) link(a, b, step.cost);
      }
    }
    for (const hex of hexNeighbors(from.hex)) {
      for (const s of ctx.board.surfaces(hex)) {
        const to = { hex, elevation: s.elevation };
        const b = index.get(stepKey(to));
        if (b === undefined) continue;
        const closed = gated(to) && !gated(from);
        if (!canStep(from, to, card.height, ctx, true, climbs) && !(closed && Math.abs(to.elevation - from.elevation) <= card.height)) continue;
        const terrain = terrainAt(to, ctx);
        const rise = climbs ? 0 : Math.max(0, to.elevation - from.elevation);
        // A drop of the figure's own Height or more hurts: go round if the way round is short.
        const fall = !climbs && from.elevation - to.elevation >= card.height ? 4 : 0;
        const wall = ctx.board.sceneryAt(to.hex, to.elevation)?.rules.climb ?? 0;
        const lava = terrain?.entryDestroyOnOrBelow === undefined ? 0 : LAVA_COST;
        link(a, b, moveCostOf(terrain) + rise + fall + wall + lava + (closed && !canStep(from, to, card.height, ctx, true, climbs) ? GATE_COST : 0));
      }
    }
  });
  return { spots, index, out, into };
}

/** A small binary heap of spots by distance. */
class Heap {
  private readonly items: [number, number][] = [];

  get size(): number {
    return this.items.length;
  }

  push(d: number, at: number): void {
    const a = this.items;
    a.push([d, at]);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (a[p]![0] <= a[i]![0]) break;
      [a[p], a[i]] = [a[i]!, a[p]!];
      i = p;
    }
  }

  pop(): [number, number] {
    const a = this.items;
    const top = a[0]!;
    const last = a.pop()!;
    if (a.length > 0) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < a.length && a[l]![0] < a[m]![0]) m = l;
        if (r < a.length && a[r]![0] < a[m]![0]) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i]!, a[m]!];
        i = m;
      }
    }
    return top;
  }
}

/** The cheapest way between spots and a set of starts: `toward` measures from each spot to the nearest start, otherwise from it. */
export function distances(ground: Ground, starts: readonly { readonly at: Step; readonly cost: number }[], toward: boolean, limit = Infinity): Float64Array {
  const best = new Float64Array(ground.spots.length).fill(Infinity);
  const heap = new Heap();
  for (const s of starts) {
    const i = ground.index.get(stepKey(s.at));
    if (i !== undefined && s.cost < best[i]!) {
      best[i] = s.cost;
      heap.push(s.cost, i);
    }
  }
  const links = toward ? ground.into : ground.out;
  while (heap.size > 0) {
    const [d, at] = heap.pop();
    if (d > best[at]!) continue;
    for (const e of links[at]!) {
      const next = d + e.cost;
      if (next > limit || next >= best[e.to]!) continue;
      best[e.to] = next;
      heap.push(next, e.to);
    }
  }
  return best;
}
