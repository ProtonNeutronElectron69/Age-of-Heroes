import { useCallback, useEffect, useRef, useState } from "react";

/** How long the pointer rests on a figure before its card shows, and how long the card stays after it leaves. */
const HOVER_DELAY_MS = 500;
const HOVER_GRACE_MS = 150;

/**
 * The figure whose card to show for the pointer: it changes only after the
 * pointer has rested on a figure for HOVER_DELAY_MS, and clears shortly after
 * it leaves. Passing between a figure's parts (or its label) does not flicker.
 */
export function useDelayedHover(): [string | null, (id: string | null) => void] {
  const [shown, setShown] = useState<string | null>(null);
  const shownRef = useRef<string | null>(null);
  const aim = useRef<string | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const show = (id: string | null) => {
    shownRef.current = id;
    setShown(id);
  };
  const onHover = useCallback((id: string | null) => {
    if (id === aim.current) return;
    aim.current = id;
    window.clearTimeout(timer.current);
    if (id === shownRef.current) return;
    timer.current = window.setTimeout(() => show(id), id === null ? HOVER_GRACE_MS : HOVER_DELAY_MS);
  }, []);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return [shown, onHover];
}
