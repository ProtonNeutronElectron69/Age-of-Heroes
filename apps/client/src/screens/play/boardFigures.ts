import { figureSpots, findFigure, hasHitZones, hitShapeOf, statsOf, unitCard, type FigureState, type GameState, type RulesContext, type Step, type UnitCard, type UnitState } from "@aoh/rules";
import type { Names } from "../../describe";
import type { FigureView } from "../../scene/Figures";
import type { Ghost } from "./types";
import type { useDeployment } from "./useDeployment";
import type { useResurrection } from "./useResurrection";
import type { Turn } from "./useTurn";

interface BoardInputs {
  readonly state: GameState;
  /** The game as the screen shows it: before the last command while its show plays, for the figures' Life. */
  readonly shown: GameState;
  readonly ctx: RulesContext;
  readonly names: Names;
  readonly turn: Turn;
  readonly selected: string | null;
  /** The arrow over the chosen figure is up: a special action's icon stands in its place. */
  readonly arrow: boolean;
  readonly targets: ReadonlySet<string>;
  /** In eye view the camera is inside this figure, so it is left out. */
  readonly hidden: string | null;
  readonly ghosts: readonly Ghost[];
  readonly deployment: ReturnType<typeof useDeployment>;
  readonly resurrection: ReturnType<typeof useResurrection>;
}

/**
 * Board contents: every figure on the board with its state (the acting unit's figures ready,
 * chosen or spent, targets ringed), the figures destroyed a moment ago where they fell, and the
 * figures being placed by deployment or a resurrection.
 */
export function boardFigures({ state, shown, ctx, names, turn, selected, arrow, targets, hidden, ghosts, deployment, resurrection }: BoardInputs): FigureView[] {
  const { active, mayAct, turner } = turn;
  const figures: FigureView[] = [];
  const shaped = hasHitZones(state);
  /** A figure's wounds as shown: an attack still being shown has not dealt its wounds yet. */
  const woundsShown = (id: string, now: number) => (shown === state ? now : (findFigure(shown, id)?.figure.wounds ?? now));
  for (const unit of state.units) {
    const card = unitCard(unit, ctx)!;
    const color = names.playerColor(unit.owner);
    const life = statsOf(card).life;
    for (const f of unit.figures) {
      if (f.destroyed || !f.position) continue;
      // In eye view the camera is inside the viewer's own token, so leave it out.
      if (f.id === hidden) continue;
      let status: FigureView["status"] = "idle";
      if (active && unit.id === active.unitId) {
        status = f.id === selected ? "selected" : mayAct(f.id) ? "ready" : "spent";
      } else if (targets.has(f.id)) {
        status = "target";
      }
      figures.push({
        id: f.id,
        cardId: card.id,
        footprint: card.footprint,
        faction: card.faction,
        owner: unit.owner,
        pose: unit.figures.indexOf(f),
        spots: figureSpots(f, card.footprint, card.height, ctx),
        height: card.height,
        color,
        label: names.tokenLabel(f.id),
        hero: card.figureCount === 1,
        status,
        ...(status === "selected" && arrow ? { arrow: true } : {}),
        ...(life > 1 ? { lifeLeft: life - woundsShown(f.id, f.wounds) } : {}),
        ...(state.config.facing && f.facing !== undefined ? { facing: f.facing } : {}),
        ...(f.id === turner ? { cone: true } : {}),
        ...(shaped ? { hitShape: hitShapeOf(unit, f, card, ctx) } : {}),
      });
    }
  }
  // Figures destroyed a moment ago stay where they fell until they have shaken.
  for (const g of ghosts) {
    const hit = findFigure(state, g.id);
    if (!hit || figures.some((f) => f.id === g.id)) continue;
    const card = unitCard(hit.unit, ctx)!;
    figures.push({
      id: g.id,
      cardId: card.id,
      footprint: card.footprint,
      faction: card.faction,
      owner: hit.unit.owner,
      pose: hit.unit.figures.indexOf(hit.figure),
      spots: g.spots,
      height: card.height,
      color: names.playerColor(hit.unit.owner),
      label: names.tokenLabel(g.id),
      hero: card.figureCount === 1,
      status: "idle",
      ...(statsOf(card).life > 1 ? { lifeLeft: shown === state ? 0 : Math.max(0, statsOf(card).life - woundsShown(g.id, statsOf(card).life)) } : {}),
      ...(state.config.facing && hit.figure.facing !== undefined ? { facing: hit.figure.facing } : {}),
      ...(shaped ? { hitShape: hitShapeOf(hit.unit, hit.figure, card, ctx) } : {}),
    });
  }
  const { deployUnit, deployCard, pending } = deployment;
  if (deployUnit && deployCard) pending.forEach((p, i) => figures.push(placedFigure(names, deployUnit, deployCard, deployUnit.figures[i]!, p.spots)));
  const { resurrecting, resurrectUnit, resurrectCard, resurrectFigures } = resurrection;
  if (resurrecting && resurrectUnit && resurrectCard) resurrecting.items.forEach((p, i) => figures.push(placedFigure(names, resurrectUnit, resurrectCard, resurrectFigures[i]!, p.spots)));
  return figures;
}

/** A figure being placed by deployment or a resurrection, on the spots chosen for it. */
export function placedFigure(names: Names, unit: UnitState, card: UnitCard, f: FigureState, spots: readonly Step[]): FigureView {
  return {
    id: f.id,
    cardId: card.id,
    footprint: card.footprint,
    faction: card.faction,
    owner: unit.owner,
    pose: unit.figures.indexOf(f),
    spots,
    height: card.height,
    color: names.playerColor(unit.owner),
    label: names.tokenLabel(f.id),
    hero: card.figureCount === 1,
    status: "selected",
  };
}
