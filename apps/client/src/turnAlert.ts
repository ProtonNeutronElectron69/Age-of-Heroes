import { turnKey, waitingOn } from "@aoh/rules";
import { useEffect, useSyncExternalStore } from "react";
import { useOnline } from "./online";
import { useSession } from "./session";
import { playSound } from "./sfx";

/**
 * Online, when the game starts waiting on this player (their turn, their tokens, their initiative
 * roll, their deployment or draft) while the game's tab is in the background: the tab's title says
 * "Your turn", a soft chime plays (following the Sounds setting) and, if the player allowed it, the
 * browser shows a notice. The title goes back once the tab is looked at again.
 */

/** Whether this browser may show notices: to ask (the online bar offers it once), allowed, refused, or not possible. */
export type NoticeChoice = "ask" | "granted" | "denied" | "unsupported";

const listeners = new Set<() => void>();

function noticeChoice(): NoticeChoice {
  if (typeof Notification === "undefined") return "unsupported";
  return Notification.permission === "default" ? "ask" : Notification.permission;
}

/** Ask the browser to allow turn notices (from a click: browsers only ask then). */
export async function askForTurnNotices(): Promise<void> {
  if (typeof Notification === "undefined") return;
  try {
    await Notification.requestPermission();
  } finally {
    for (const l of listeners) l();
  }
}

export function useTurnNoticeChoice(): NoticeChoice {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    noticeChoice,
  );
}

const YOUR_TURN = "Your turn";
/** The page's own title, to put back. */
const baseTitle = typeof document === "undefined" ? "" : document.title;
/** The last moment of the game this player was told about, so each turn alerts once. */
let alertedFor: string | null = null;

function restoreTitle(): void {
  if (document.title !== baseTitle) document.title = baseTitle;
}

if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") restoreTitle();
  });
}

/** Alert this player when the online game starts waiting on them while the tab is hidden. Call once, from the app. */
export function useTurnAlert(): void {
  const session = useSession();
  const code = useOnline().code;
  const online = session?.kind === "online" ? session : null;
  const me = online?.me ?? null;
  const state = online?.state ?? null;
  const mine = state !== null && me !== null && waitingOn(state).includes(me);
  // One alert per turn (or per phase and round outside the turns).
  const moment = state ? (turnKey(state) ?? `${state.phase}:${state.round}`) : null;
  useEffect(() => {
    if (!mine || !moment) {
      restoreTitle();
      return;
    }
    if (alertedFor === moment) return;
    alertedFor = moment;
    if (!document.hidden) return;
    document.title = `${YOUR_TURN} - ${baseTitle}`;
    playSound("ping", { evenHidden: true });
    if (noticeChoice() === "granted") {
      try {
        const notice = new Notification(YOUR_TURN, { body: `Age of Heroes${code ? `, room ${code}` : ""}`, tag: "age-of-heroes-turn" });
        notice.onclick = () => {
          window.focus();
          notice.close();
        };
      } catch {
        // Some browsers only show notices from a service worker; the title and chime still tell.
      }
    }
  }, [mine, moment, code]);
}
