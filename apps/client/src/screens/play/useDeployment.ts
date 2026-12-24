import { currentDeployment, deploymentPlacements, sameStep, unitCard, type FigurePlacement, type GameState, type RulesContext, type Step } from "@aoh/rules";
import { useEffect, useMemo, useRef, useState } from "react";
import { canControl, dispatch, type Session } from "../../session";
import type { Pending } from "./types";

/** How long each unit's figures are seen going down while the rest of an army is placed. */
const PLACE_REST_MS = 180;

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
  const deployCard = deployUnit ? unitCard(deployUnit, ctx)! : null;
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

  const deploy = (items: readonly Pending[]) => {
    if (!deploying || !deployUnit) return false;
    const placements: FigurePlacement[] = deployUnit.figures.map((f, i) => ({ figureId: f.id, ...items[i]!.placement }));
    return dispatch({ type: "deployUnit", player: deploying.player, unitId: deployUnit.id, placements });
  };
  const confirmDeploy = () => {
    deploy(pending);
  };
  /** The figures placed so far and the rest of the unit's on the first free spots. */
  const filled = (): Pending[] => {
    const items = [...pending];
    if (!deployUnit || !deployCard || !deploying) return items;
    while (items.length < deployUnit.figures.length) {
      const next = deploymentPlacements(state, deploying.player, deployCard, ctx, items.flatMap((p) => p.spots))[0];
      if (!next) break;
      items.push(next);
    }
    return items;
  };
  const autoDeploy = () => setPending(filled());

  // The rest of an army: units go down in turn, so each of the player's is placed as its turn comes.
  const [placingRest, setPlacingRest] = useState<readonly string[]>([]);
  /** The unit sent last: if its turn has not passed, the server refused it, so it is not sent again. */
  const restSent = useRef<string | null>(null);
  const placeRest = (player: string, on: boolean) => {
    if (on) restSent.current = null;
    setPlacingRest((list) => (on ? [...list.filter((p) => p !== player), player] : list.filter((p) => p !== player)));
  };
  const restNow = !!deploying && placingRest.includes(deploying.player) && !session.pending;
  useEffect(() => {
    if (!restNow || !deploying || !deployUnit) return;
    const timer = window.setTimeout(() => {
      const items = filled();
      const again = restSent.current === deployUnit.id;
      restSent.current = deployUnit.id;
      // No room for it on the first free spots, or refused: the player places it by hand.
      if (again || items.length < deployUnit.figures.length || !deploy(items)) placeRest(deploying.player, false);
    }, PLACE_REST_MS);
    return () => window.clearTimeout(timer);
  }, [restNow, deployUnit?.id]);
  /** Units a player still has to place, the one being placed now included. */
  const unitsLeft = (player: string) => (state.phase === "deploy" && state.deploy ? state.deploy.queue.slice(state.deploy.index).filter((q) => q.player === player).length : 0);
  return { placingRest, placeRest, unitsLeft, nextDeployment, deploying, deployUnit, deployCard, deployBig, pending, setPending, deployOptions, deployAt, confirmDeploy, autoDeploy };
}
