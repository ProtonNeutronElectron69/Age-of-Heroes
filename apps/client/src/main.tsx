import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { pageInvite } from "./invite";
import { openingUnderWay } from "./music";
import { rejoinSaved, savedSeat } from "./online";
import { startSounds } from "./sfx";
import { finishSplash } from "./splash";
import "./styles.css";

// After a reload (or coming back later), go straight back to an online seat if there is one,
// unless the page was opened with an invite to another room (the menu then offers to join it).
if (!pageInvite || savedSeat()?.code === pageInvite.code) rejoinSaved();
// Sound effects start with the player's first click or key; hover and click sounds are heard everywhere.
startSounds();

async function start() {
  await openingUnderWay();
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
  // The loading screen (index.html) fades once the first screen is drawn behind it.
  await finishSplash();
}
void start();
