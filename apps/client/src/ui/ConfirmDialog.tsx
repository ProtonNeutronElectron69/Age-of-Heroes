import { useEffect, useRef, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import "@fontsource/cinzel/latin-700.css";
import "@fontsource/alegreya-sans/latin-400.css";
import "./sheet.css";

/** What a confirm dialog asks, and the words on its buttons. */
export interface ConfirmRequest {
  /** The question, as the dialog's title: "Quit this game?" */
  readonly title: string;
  /** A line under it saying what happens. */
  readonly message?: string;
  /** The button that goes ahead: "Quit", "Delete". */
  readonly confirm: string;
  /** The button that stays: "Cancel" unless given. */
  readonly cancel?: string;
  /** The choice cannot be taken back (deleting, conceding): the button is red. */
  readonly danger?: boolean;
}

interface Open extends ConfirmRequest {
  readonly answer: (yes: boolean) => void;
}

let open: Open | null = null;
const listeners = new Set<() => void>();
let opener: HTMLElement | null = null;

function setOpen(next: Open | null): void {
  open = next;
  for (const l of listeners) l();
}

/**
 * Asks the player to confirm a choice, in a dialog in the game's own look (in place of the
 * browser's `window.confirm`). Resolves true for the confirm button, false for cancel, Escape or a
 * click outside. A second request while one is open answers the first with false.
 */
export function confirmChoice(request: ConfirmRequest): Promise<boolean> {
  open?.answer(false);
  opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  return new Promise((resolve) => {
    const asked: Open = {
      ...request,
      answer: (yes) => {
        if (open === asked) setOpen(null);
        opener?.focus();
        opener = null;
        resolve(yes);
      },
    };
    setOpen(asked);
  });
}

function useConfirm(): Open | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => open,
  );
}

/** The confirm dialog, drawn over the whole page. The app mounts one. */
export function ConfirmDialog() {
  const asked = useConfirm();
  const cancelButton = useRef<HTMLButtonElement>(null);
  const confirmButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    // The safe choice takes the focus for a choice that cannot be undone; otherwise the confirm button.
    (asked?.danger ? cancelButton : confirmButton).current?.focus();
  }, [asked]);
  if (!asked) return null;
  return createPortal(
    <div className="overlay page-overlay confirm-overlay" onClick={() => asked.answer(false)}>
      <section
        className="panel sheet confirm-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby={asked.message ? "confirm-message" : undefined}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.stopPropagation();
            asked.answer(false);
          }
        }}
      >
        <h2 id="confirm-title" className="sheet-title">
          {asked.title}
        </h2>
        <hr className="sheet-rule" />
        {asked.message && <p id="confirm-message">{asked.message}</p>}
        <div className="actions">
          <button ref={cancelButton} type="button" onClick={() => asked.answer(false)}>
            {asked.cancel ?? "Cancel"}
          </button>
          <button ref={confirmButton} type="button" className={asked.danger ? "danger" : "primary"} onClick={() => asked.answer(true)}>
            {asked.confirm}
          </button>
        </div>
      </section>
    </div>,
    document.body,
  );
}
