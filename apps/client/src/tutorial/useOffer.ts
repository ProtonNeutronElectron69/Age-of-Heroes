import { useEffect } from "react";
import { pageInvite } from "../invite";
import { TEST_MODE } from "../testMode";
import { confirmChoice } from "../ui/ConfirmDialog";
import { mayOffer, noteOffered, startLesson } from "./tutorial";

/**
 * Offers the tutorial to a player who has never opened the game in this browser, once, when the
 * main menu is up (`onMenu`) and the loading screen has gone. Not to one who came by an invite.
 */
export function useTutorialOffer(onMenu: boolean): void {
  useEffect(() => {
    if (!onMenu || pageInvite || !mayOffer() || (TEST_MODE && !window.__aohOffer)) return;
    const query = new URLSearchParams(window.location.search);
    if (["cards", "models", "dice"].some((page) => query.has(page))) return;
    const timer = window.setInterval(() => {
      if (document.getElementById("splash") || document.querySelector(".page-overlay")) return;
      window.clearInterval(timer);
      if (!mayOffer()) return;
      noteOffered();
      void confirmChoice({
        title: "New to Age of Heroes?",
        message: "Learn the game in a few short lessons, played on small battlefields. You can also find them later under How to play.",
        confirm: "Start the tutorial",
        cancel: "Not now",
      }).then((yes) => yes && startLesson("move"));
    }, 200);
    return () => window.clearInterval(timer);
  }, [onMenu]);
}
