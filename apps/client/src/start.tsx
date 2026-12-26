import { StrictMode, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { App, LATER } from "./App";
import { pageInvite } from "./invite";
import { rejoinSaved, savedSeat } from "./online";
import { preloadParts } from "./parts";
import { startSounds } from "./sfx";
import { afterStart } from "./startup";
import "./all.css";

/** Draws the game; settles once its first screen is on the page. */
export function start(): Promise<void> {
  // After a reload (or coming back later), go straight back to an online seat if there is one,
  // unless the page was opened with an invite to another room (the menu then offers to join it).
  if (!pageInvite || savedSeat()?.code === pageInvite.code) rejoinSaved();
  // Sound effects start with the player's first click or key; hover and click sounds are heard everywhere.
  startSounds();
  afterStart(() => void preloadParts(LATER));

  return new Promise((resolve) => {
    createRoot(document.getElementById("root")!).render(
      <StrictMode>
        <App />
        <Shown then={resolve} />
      </StrictMode>,
    );
  });
}

function Shown({ then }: { then: () => void }) {
  useEffect(then, [then]);
  return null;
}
