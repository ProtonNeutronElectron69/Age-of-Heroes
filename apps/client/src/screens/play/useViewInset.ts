import { useLayoutEffect, useState, type RefObject } from "react";
import type { ViewInsets } from "../../scene/BoardScene";

/**
 * How far the play screen's side columns reach over the board, in pixels from the screen's left
 * and right edges, for `BoardScene`'s `inset`: the turn sheet and log on the left, and on the
 * right the unit cards while they are unfolded (`rightOn`). Measured again when a column or the
 * window changes size. Undefined until first measured, so the board's first view waits for it.
 */
export function useViewInset(left: RefObject<HTMLElement | null>, right: RefObject<HTMLElement | null>, rightOn: boolean): ViewInsets | undefined {
  const [inset, setInset] = useState<ViewInsets | undefined>(undefined);
  useLayoutEffect(() => {
    const measure = () => {
      const l = left.current;
      const r = right.current;
      const box = (l ?? r)?.parentElement?.getBoundingClientRect();
      if (!box) return;
      const lr = l?.getBoundingClientRect();
      const rr = r?.getBoundingClientRect();
      // A column the layout hides (a narrow window) has no size and covers nothing.
      const next = {
        left: lr && lr.width > 0 ? Math.round(lr.right - box.left) : 0,
        right: rightOn && rr && rr.width > 0 ? Math.round(box.right - rr.left) : 0,
      };
      setInset((was) => (was && was.left === next.left && was.right === next.right ? was : next));
    };
    measure();
    const observer = new ResizeObserver(measure);
    for (const el of [left.current, right.current, left.current?.parentElement]) if (el) observer.observe(el);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [left, right, rightOn]);
  return inset;
}
