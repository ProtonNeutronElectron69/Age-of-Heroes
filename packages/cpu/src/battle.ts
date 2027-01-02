import {
  cardOf,
  glyphBonus,
  hasLineOfSight,
  hexDistance,
  hexKey,
  hexNeighbors,
  sightBlockers,
  spotsEngaged,
  spotsOf,
  stepKey,
  tokens,
  type Board,
  type FigureState,
  type GameState,
  type PlayerId,
  type RulesContext,
  type SightOptions,
  type Step,
  type UnitCard,
  type UnitState,
} from "@aoh/rules";
import { distances, groundFor, isFlying, type Ground } from "./ground";
import { farAhead, rangeOf, standing, worthOf } from "./value";

/** Everything one player knows about a figure on the field, looked up once a decision. */
export interface Fighter {
  readonly unit: UnitState;
  readonly figure: FigureState;
  readonly card: UnitCard;
  readonly spots: readonly Step[];
  readonly worth: number;
  /** What bringing it down is worth to this player: more than its points if its owner is far ahead. */
  readonly prize: number;
  readonly range: number;
  /** How likely it is to act before this player's unit does again, from 0 to 1. */
  readonly ready: number;
}

/** Sight past the ground alone never changes until a gate breaks, so it is kept from one decision to the next. */
const sights = new WeakMap<Board, { gates: string; seen: Map<string, boolean> }>();
const SIGHTS_KEPT = 60_000;

function sightCache(board: Board, gates: string): Map<string, boolean> {
  let made = sights.get(board);
  if (!made || made.gates !== gates || made.seen.size > SIGHTS_KEPT) sights.set(board, (made = { gates, seen: new Map() }));
  return made.seen;
}

/** A battlefield as one player reads it, for one decision. Everything here follows from what that player may see. */
export class Battle {
  /** Every figure on the field. */
  readonly fighters: readonly Fighter[];
  /** The enemies among them. */
  readonly foes: readonly Fighter[];
  /** The rival far ahead of everyone else, whom this player would rather fight. */
  readonly leader: PlayerId | null;
  private readonly ends = new Map<string, readonly Step[]>();
  private readonly beside = new Map<string, ReadonlySet<string>>();
  private readonly seen: Map<string, boolean>;
  private readonly terrainOnly: SightOptions;

  constructor(
    readonly state: GameState,
    readonly me: PlayerId,
    readonly ctx: RulesContext,
    /** How much more the figures of a player far ahead count (`Weights.leader`). */
    private readonly lean = 0,
  ) {
    this.leader = lean > 0 ? farAhead(state, me, ctx) : null;
    const rivals = Math.max(1, state.players.filter((p) => !p.eliminated && p.id !== me).length);
    this.fighters = state.units.flatMap((unit) => {
      const card = cardOf(unit, ctx);
      // With more rivals about, each enemy is less likely to turn on this player.
      const ready = readiness(state, unit) / Math.sqrt(rivals);
      return standing(unit).map((figure) => ({
        unit,
        figure,
        card,
        spots: spotsOf(unit, figure, ctx),
        worth: worthOf(unit, ctx),
        prize: worthOf(unit, ctx) * this.prized(unit.owner),
        range: rangeOf(state, unit, card, ctx),
        ready,
      }));
    });
    this.foes = this.fighters.filter((f) => f.unit.owner !== me);
    this.terrainOnly = sightBlockers(state, ctx, this.fighters.map((f) => f.figure.id));
    this.seen = sightCache(ctx.board, [...(this.terrainOnly.openGates ?? [])].sort().join());
  }

  /** How much each point of a player's figures counts to this one. */
  readonly prized = (owner: PlayerId): number => (owner === this.leader ? 1 + this.lean : 1);

  /** How much further off an enemy seems, in hexes: when one rival is far ahead, everyone else does. */
  detour(foe: Fighter): number {
    return this.leader !== null && foe.unit.owner !== this.leader ? 4 * this.lean : 0;
  }

  /** The spots a figure could walk to on a turn of its own, where it stands now included. */
  walks(foe: Fighter): readonly Step[] {
    let made = this.ends.get(foe.figure.id);
    if (made) return made;
    const move = foe.card.move + glyphBonus(this.state, foe.unit.id, "move", this.ctx);
    const pinned = this.state.pinned?.includes(foe.figure.id) ?? false;
    const ground = groundFor(this.state, foe.card, this.ctx);
    if (pinned) made = foe.spots;
    else if (isFlying(foe.card)) made = ground.spots.filter((s) => foe.spots.some((f) => hexDistance(f.hex, s.hex) <= move));
    else {
      const far = distances(ground, foe.spots.map((at) => ({ at, cost: 0 })), false, move);
      made = ground.spots.filter((_, i) => far[i]! <= move);
    }
    this.ends.set(foe.figure.id, made);
    return made;
  }

  /** Could this enemy walk up and strike a figure on these spots? */
  reaches(foe: Fighter, spots: readonly Step[], height: number): boolean {
    let around = this.beside.get(foe.figure.id);
    if (!around) {
      const near = new Set<string>();
      for (const s of this.walks(foe)) for (const h of hexNeighbors(s.hex)) near.add(`${hexKey(h)}`);
      this.beside.set(foe.figure.id, (around = near));
    }
    if (!spots.some((s) => around.has(hexKey(s.hex)))) return false;
    return this.walks(foe).some((w) => spotsEngaged([w], foe.card.height, spots, height));
  }

  /** Can a figure of this Height on one spot see one on another, past the ground, scenery and gates alone? */
  groundSight(from: Step, fromHeight: number, to: Step, toHeight: number): boolean {
    const key = `${stepKey(from)}/${fromHeight}>${stepKey(to)}/${toHeight}`;
    let sees = this.seen.get(key);
    if (sees === undefined) {
      sees = hasLineOfSight(this.ctx.board, tokens([from], fromHeight), tokens([to], toHeight), this.terrainOnly);
      this.seen.set(key, sees);
    }
    return sees;
  }

  /** Can any hex of one figure see any hex of another, figures left out? */
  anySight(from: readonly Step[], fromHeight: number, to: readonly Step[], toHeight: number): boolean {
    return from.some((a) => to.some((b) => this.groundSight(a, fromHeight, b, toHeight)));
  }

  /**
   * How far every spot is from the enemy, in movement points, for a unit that walks: the nearest
   * enemy, with the ones worth more counting as a little nearer.
   */
  approach(card: UnitCard): { ground: Ground; far: Float64Array } {
    const ground = groundFor(this.state, card, this.ctx);
    const starts = this.foes.flatMap((foe) => {
      const pull = Math.max(0, 2 - foe.worth / 40) + this.detour(foe);
      const at = foe.spots.map((s) => ({ at: s, cost: pull }));
      // An enemy on ground this unit cannot stand on (a ledge too low for it) is reached from beside it.
      const beside = foe.spots.some((s) => ground.index.has(stepKey(s)))
        ? []
        : ground.spots.filter((s) => spotsEngaged([s], card.height, foe.spots, foe.card.height)).map((s) => ({ at: s, cost: pull + 1 }));
      return [...at, ...beside];
    });
    return { ground, far: distances(ground, starts, true) };
  }
}

/** How likely a unit is to act before the player's next turn with the unit in hand. */
function readiness(state: GameState, unit: UnitState): number {
  const token = state.hiddenTokens?.[unit.owner]?.includes(unit.id) ?? Object.values(state.tokens[unit.owner] ?? {}).includes(unit.id);
  return token ? 0.95 : 0.6;
}

/**
 * The state with one figure standing elsewhere (a shallow copy, so it is cheap). On its own turn it is
 * noted where it came from, as the move itself would, so that a Stampede counts its run-up. `walked`
 * says it moved to get there, which a Charge needs and Steady Aim and Twin Cannons must do without.
 */
export function withFigureAt(state: GameState, figureId: string, to: { hex: Step["hex"]; elevation: number; rotation?: number }, facing: number | undefined, walked = false): GameState {
  const { active } = state;
  const unit = active && state.units.find((u) => u.id === active.unitId);
  const from = unit?.figures.find((f) => f.id === figureId)?.position;
  return {
    ...state,
    ...(active && from ? { active: { ...active, startedAt: { [figureId]: from, ...active.startedAt }, moved: walked && !active.moved.includes(figureId) ? [...active.moved, figureId] : active.moved } } : {}),
    units: state.units.map((u) =>
      u.figures.some((f) => f.id === figureId)
        ? {
            ...u,
            figures: u.figures.map((f) =>
              f.id === figureId
                ? { ...f, position: { hex: to.hex, elevation: to.elevation, rotation: to.rotation ?? 0 }, ...(facing === undefined ? {} : { facing }) }
                : f,
            ),
          }
        : u,
    ),
  };
}
