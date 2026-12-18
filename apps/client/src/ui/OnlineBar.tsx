import { useOnline } from "../online";
import type { Session } from "../session";

/**
 * For online games: who this device is, and whether the server connection is up; while the server
 * restarts and the game comes back, what it is waiting for.
 */
export function OnlineBar({ session }: { session: Session }) {
  const online = useOnline();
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
    </div>
  );
}
