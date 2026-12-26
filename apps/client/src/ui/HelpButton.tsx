import { useSyncExternalStore } from "react";

/**
 * The round "?" button and whether How to play is open. The guide itself (`RulesGuide.tsx`) is
 * downloaded on its own, so what the menu and the play screen need of it is here.
 */

export const SECTIONS = [
  { id: "start", title: "Quick start" },
  { id: "cards", title: "Unit cards" },
  { id: "setup", title: "Setting up" },
  { id: "round", title: "Each round" },
  { id: "turn", title: "Your turn" },
  { id: "moving", title: "Moving" },
  { id: "combat", title: "Combat" },
  { id: "battlefield", title: "The battlefield" },
  { id: "winning", title: "Winning" },
  { id: "controls", title: "Controls" },
] as const;

export type GuideSection = (typeof SECTIONS)[number]["id"];

// ---------------------------------------------------------------------------
// Open or closed, and the section last read (kept while the page is open).

let guide: { open: boolean; section: GuideSection } = { open: false, section: "start" };
const listeners = new Set<() => void>();
let opener: HTMLElement | null = null;

export function setGuide(next: typeof guide): void {
  guide = next;
  for (const l of listeners) l();
}

/** Opens the guide, at a section or where it was last left. */
export function openRulesGuide(section?: GuideSection): void {
  opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  setGuide({ open: true, section: section ?? guide.section });
}

export function closeRulesGuide(): void {
  setGuide({ ...guide, open: false });
  opener?.focus();
  opener = null;
}

export function useGuide() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => guide,
  );
}

/**
 * The round "?" button. `floating` pins it to the window's bottom right corner (the menu, the lobby
 * and the draft); without it, it sits in a row of round buttons (the play screen's corner).
 */
export function HelpButton({ floating = false }: { floating?: boolean }) {
  return (
    <button
      type="button"
      className={floating ? "help-fab" : "round-button help-round"}
      aria-label="How to play"
      title="How to play"
      onClick={() => openRulesGuide()}
    >
      <span aria-hidden="true">?</span>
    </button>
  );
}
