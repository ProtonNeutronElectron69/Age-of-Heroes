import { waitingOn } from "@aoh/rules";
import { useEffect, useState } from "react";
import { useOnline } from "../online";
import type { Session } from "../session";
import { askForTurnNotices, useTurnNoticeChoice } from "../turnAlert";

/** Minutes and seconds, as 2:13. */
function minutes(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/**
 * For online games: who this device is, and whether the server connection is up; while the server
 * restarts and the game comes back, what it is waiting for; who the game waits on that has gone,
 * and for how long; and, once, an offer of a browser notice when this player's turn starts.
 */
export function OnlineBar({ session }: { session: Session }) {
  const online = useOnline();
  const notices = useTurnNoticeChoice();
  // The game waits on a player who has gone: say so, with how long they have been away.
  const awaited = session.kind === "online" ? waitingOn(session.state).filter((id) => id !== session.me && online.away[id] !== undefined) : [];
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (awaited.length === 0) return;
    setNow(Date.now());
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [awaited.length]);
  if (session.kind !== "online") return null;
  const me = session.state.players.find((p) => p.id === session.me);
  // A room brought back after the server restarted waits for every army's player to come back.
  const resume = online.room?.started ? null : online.room?.resume;
  const waitingFor = resume ? resume.armies.filter((a) => !a.taken && !a.out).map((a) => a.name) : [];
  return (
    <div className={`online-bar ${online.connected ? "" : "offline"}`} role="status">
      {me ? (
        <>
          <span className="swatch" style={{ background: me.color }} /> Playing as <strong>{me.name}</strong>
        </>
      ) : (
        <>Watching</>
      )}
      <span className="muted"> in room {online.code}</span>
      {online.notice ? (
        <span className="reconnecting"> {online.notice}</span>
      ) : waitingFor.length > 0 ? (
        <span className="reconnecting"> Bringing the game back: waiting for {waitingFor.join(", ")}...</span>
      ) : (
        !online.connected && <span className="reconnecting"> Connection lost, reconnecting...</span>
      )}
      {online.connected && !online.notice && awaited.length > 0 && (
        <span className="away-wait">
          {" "}
          Waiting for{" "}
          {awaited
            .map((id) => `${session.state.players.find((p) => p.id === id)?.name ?? id} (away ${minutes(now - online.away[id]!)})`)
            .join(", ")}
        </span>
      )}
      {me && notices === "ask" && (
        <button type="button" className="notice-ask" onClick={() => void askForTurnNotices()} title="A notice from your browser when your turn starts while this tab is in the background">
          Notify me on my turn
        </button>
      )}
    </div>
  );
}
