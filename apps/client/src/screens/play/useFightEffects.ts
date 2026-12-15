import { useMemo, useState } from "react";
import { useReducedMotion } from "../../motion";
import type { FigureReactions } from "../../scene/Figures";
import { Bursts } from "../../scene/Particles";
import { useGraphics } from "../../settings";

/** Effects at high graphics quality: particle bursts and the figures' reactions in a fight. */
export function useFightEffects(battleEffects: boolean) {
  const reducedMotion = useReducedMotion();
  // Battle effects (High quality, and on under Display): the shots, bursts and reactions in a fight.
  const fx = useGraphics() === "high" && !reducedMotion && battleEffects;
  const bursts = useMemo(() => new Bursts(), []);
  const [reactions, setReactions] = useState<FigureReactions | null>(null);
  const react = (list: FigureReactions["list"]) => {
    if (fx && list.length > 0) setReactions((r) => ({ key: (r?.key ?? 0) + 1, list }));
  };
  return { fx, bursts, reactions, react };
}

export type FightEffects = ReturnType<typeof useFightEffects>;
