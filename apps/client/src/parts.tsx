import { useEffect, useState, type ComponentType, type ReactNode } from "react";

/**
 * A part of the game that is downloaded on its own, the first time it is opened or, sooner, by
 * `preloadParts` once the menu is up. Until it is here the screen says "Loading"; when it is
 * already here it shows at once, with no flash of that.
 */
export type Part<P> = ComponentType<P> & { readonly preload: () => Promise<unknown> };

interface PartOptions {
  /** Show nothing while it loads or if it cannot be had: for decoration. */
  readonly quiet?: boolean;
  /** It is a dialog: what is said meanwhile lies over the page, and this closes it. */
  readonly close?: () => void;
}

export function part<P extends object>(load: () => Promise<ComponentType<P>>, { quiet = false, close }: PartOptions = {}): Part<P> {
  let ready: ComponentType<P> | null = null;
  let asked: Promise<ComponentType<P>> | null = null;
  const preload = () => {
    asked ??= load().then((c) => (ready = c));
    // Asked again next time if the download failed.
    asked.catch(() => (asked = null));
    return asked;
  };
  function Loaded(props: P): ReactNode {
    const [Shown, setShown] = useState<ComponentType<P> | null>(() => ready);
    const [failed, setFailed] = useState(false);
    useEffect(() => {
      if (Shown) return;
      let gone = false;
      preload().then(
        (c) => !gone && setShown(() => c),
        () => !gone && setFailed(true),
      );
      return () => {
        gone = true;
      };
    }, [Shown]);
    if (Shown) return <Shown {...props} />;
    if (quiet) return null;
    const wait = failed ? <PartFailed close={close} /> : <PartLoading />;
    return close ? <div className="overlay page-overlay">{wait}</div> : wait;
  }
  return Object.assign(Loaded, { preload });
}

function PartLoading() {
  return (
    <div className="screen part-wait" role="status">
      <p>Loading…</p>
    </div>
  );
}

/** Mostly after an update: the page is from before it, and the files it asks for are gone. */
function PartFailed({ close }: { close?: () => void }) {
  return (
    <div className="screen part-wait" role="alert">
      <section className="panel sheet">
        <h2>Could not load this part</h2>
        <p>The game may have been updated since you opened it, or the connection dropped. Reload the page to go on; a game in progress is kept.</p>
        <div className="part-wait-buttons">
          {close && (
            <button type="button" onClick={close}>
              Close
            </button>
          )}
          <button type="button" className="primary" onClick={() => window.location.reload()}>
            Reload the page
          </button>
        </div>
      </section>
    </div>
  );
}

/** Fetches parts one after another, the likeliest first; one that fails is left for when it is opened. */
export async function preloadParts(parts: readonly { readonly preload: () => Promise<unknown> }[]): Promise<void> {
  // Not for a player who has asked their browser to save data.
  if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return;
  for (const p of parts) await p.preload().catch(() => {});
}
