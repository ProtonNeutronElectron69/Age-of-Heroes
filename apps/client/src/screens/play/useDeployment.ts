import { currentDeployment, deploymentPlacements, sameStep, type FigurePlacement, type GameState, type RulesContext, type Step } from "@aoh/rules";
import { useMemo, useState } from "react";
import { canControl, dispatch, type Session } from "../../session";
import type { Pending } from "./types";

/** Deployment: the unit this device places now, the spots it may take and the figures placed so far. */
export function useDeployment(session: Session, state: GameState, ctx: RulesContext, rotation: number) {
  // Placements chosen so far, tied to the unit being deployed so a new unit never sees the last one's.
  const [pendingState, setPendingState] = useState<{ unitId: string | null; items: Pending[] }>({
    unitId: null,
    items: [],
  });
  const nextDeployment = state.phase === "deploy" ? currentDeployment(state) : null;
  // Online, only the deploying player's device places figures; everyone else waits.
  const deploying = nextDeployment && canControl(session, nextDeployment.player) ? nextDeployment : null;
  const deployUnit = deploying ? state.units.find((u) => u.id === deploying.unitId)! : null;
  const deployCard = deployUnit ? ctx.cards.get(deployUnit.cardId)! : null;
  const deployBig = deployCard ? deployCard.footprint !== "1" : false;
  const pending = deploying && pendingState.unitId === deploying.unitId ? pendingState.items : [];
  const setPending = (items: Pending[]) => setPendingState({ unitId: deploying?.unitId ?? null, items });
  const deployOptions = useMemo(
    () =>
      deploying && deployCard
        ? deploymentPlacements(state, deploying.player, deployCard, ctx, pending.flatMap((p) => p.spots))
        : [],
    [state, deploying, deployCard, ctx, pending],
  );

  const deployAt = (step: Step) =>
    deployOptions.find((o) => sameStep(o.placement, step) && o.placement.rotation === rotation) ??
    deployOptions.find((o) => sameStep(o.placement, step));

  const confirmDeploy = () => {
    if (!deploying || !deployUnit) return;
    const placements: FigurePlacement[] = deployUnit.figures.map((f, i) => ({ figureId: f.id, ...pending[i]!.placement }));
    dispatch({ type: "deployUnit", player: deploying.player, unitId: deployUnit.id, placements });
  };
  const autoDeploy = () => {
    if (!deployUnit || !deployCard || !deploying) return;
    const filled = [...pending];
    while (filled.length < deployUnit.figures.length) {
      const next = deploymentPlacements(state, deploying.player, deployCard, ctx, filled.flatMap((p) => p.spots))[0];
      if (!next) break;
      filled.push(next);
    }
    setPending(filled);
  };
  return { nextDeployment, deploying, deployUnit, deployCard, deployBig, pending, setPending, deployOptions, deployAt, confirmDeploy, autoDeploy };
}
