import { useState } from "react";

/** How large unit cards are drawn in a grid of them (the unit gallery and the draft); each grid says how many go across. */
export type CardSize = "small" | "medium" | "large";
const SIZES: readonly { id: CardSize; name: string }[] = [
  { id: "small", name: "Small" },
  { id: "medium", name: "Medium" },
  { id: "large", name: "Large" },
];

/** A grid's card size, remembered in this browser under `key`. It is a convenience only, so a blocked store just gives medium. */
export function useCardSize(key: string): [CardSize, (size: CardSize) => void] {
  const [size, setSize] = useState<CardSize>(() => {
    try {
      const saved = localStorage.getItem(key);
      return SIZES.find((s) => s.id === saved)?.id ?? "medium";
    } catch {
      return "medium";
    }
  });
  const choose = (next: CardSize) => {
    setSize(next);
    try {
      localStorage.setItem(key, next);
    } catch {
      // Not remembered; nothing else depends on it.
    }
  };
  return [size, choose];
}

/** Small, Medium or Large, beside a grid's filters. */
export function CardSizeControl({ size, onSize }: { size: CardSize; onSize: (size: CardSize) => void }) {
  return (
    <div className="field">
      <span>Size</span>
      <div className="segmented" role="radiogroup" aria-label="Card size">
        {SIZES.map((s) => (
          <button key={s.id} type="button" role="radio" aria-checked={size === s.id} className={size === s.id ? "on" : ""} onClick={() => onSize(s.id)}>
            {s.name}
          </button>
        ))}
      </div>
    </div>
  );
}
