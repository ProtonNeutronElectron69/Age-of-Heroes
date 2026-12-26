import { CPU_ARMIES, CPU_DIFFICULTIES, CPU_STYLES, SEAT_COLORS, SEAT_COLOR_NAMES, mostArmies, type CpuWish } from "@aoh/content";
import type { CpuDifficulty } from "@aoh/rules";
import { useEffect, useState } from "react";
import { inviteLink } from "../invite";
import { builtServerUrl, claimArmy, leaveOnline, normalizeServerUrl, setRoomCpus, startRoom, useOnline } from "../online";
import { CpuSelects } from "../ui/CpuSelects";

/** Waiting room for an online game: share the code, see who is here, and start. */
export function LobbyScreen() {
  const online = useOnline();
  const room = online.room;
  const waiting = online.status === "connecting" || online.status === "playing" || !room;
  // After a few seconds without an answer, explain that the server may be waking up.
  const [slow, setSlow] = useState(false);
  /** What was just copied, to say so on its button for a moment. */
  const [copied, setCopied] = useState<"link" | "code" | null>(null);
  const copy = (text: string, what: "link" | "code") => {
    void navigator.clipboard?.writeText(text).then(() => {
      setCopied(what);
      window.setTimeout(() => setCopied((c) => (c === what ? null : c)), 2000);
    });
  };
  useEffect(() => {
    if (!waiting) return setSlow(false);
    const t = window.setTimeout(() => setSlow(true), 5000);
    return () => window.clearTimeout(t);
  }, [waiting]);

  if (waiting) {
    return (
      <div className="screen setup">
        <section className="panel setup-panel" aria-label="Connecting">
          <h1>{online.status === "playing" ? "Joining the game..." : "Connecting..."}</h1>
          <p className="muted">{online.notice ?? `Reaching the game server at ${online.serverUrl || "the server"}.`}</p>
          {slow && (
            <p className="muted small">
              Still trying. A server that has been idle can take up to a minute to wake up.
            </p>
          )}
          <div className="actions">
            <button type="button" onClick={leaveOnline}>
              Cancel
            </button>
          </div>
        </section>
      </div>
    );
  }

  const me = room.members.find((m) => m.playerId === online.me);
  // The link opens the game ready to join this room (and names the server if it is not the build's own).
  const invite = inviteLink(location.href, room.code, online.serverUrl, normalizeServerUrl(builtServerUrl()));
  const canShare = typeof navigator.share === "function";
  const isHost = me?.host ?? false;
  const { cpus, cpuDifficulty } = room;
  const count = room.members.length + cpus.length;
  const max = mostArmies(room.playerCounts, cpus.length);
  const setCpus = (seats: readonly CpuWish[], difficulty: CpuDifficulty = cpuDifficulty) => setRoomCpus(seats, difficulty);
  const canAddCpu = count < mostArmies(room.playerCounts, cpus.length + 1);
  const resume = room.resume;
  // A resumed game continues once every army still in it has its player back.
  const missing = resume ? resume.armies.filter((a) => !a.taken && !a.out) : [];
  const canStart = isHost && (resume ? missing.length === 0 : room.playerCounts.includes(count));
  const choosing = resume !== null && online.me === null && online.wantsSeat;

  return (
    <div className="screen setup">
      <section className="panel setup-panel lobby" aria-label="Lobby">
        <h1>{resume ? "Resumed game" : "Online game"}</h1>
        {resume && (
          <p className="small">
            {resume.name ? <strong>{resume.name}</strong> : "A saved game"},{" "}
            {resume.phase === "draft"
              ? "in the draft"
              : resume.phase === "deploy"
                ? "during deployment"
                : `round ${resume.round}`}
            .
          </p>
        )}
        <p className="muted">Share the invite link or this code so others can join from their own device.</p>
        <p className="room-code" aria-label="Room code">
          {room.code}
        </p>
        <div className="invite-actions">
          <button type="button" className="primary" data-link={invite} onClick={() => copy(invite, "link")}>
            {copied === "link" ? "Link copied" : "Copy invite link"}
          </button>
          {canShare && (
            <button
              type="button"
              onClick={() => {
                void navigator.share({ title: "Age of Heroes", text: `Join my game of Age of Heroes: room ${room.code}`, url: invite }).catch(() => {});
              }}
            >
              Share invite
            </button>
          )}
          <button type="button" className="link-button" onClick={() => copy(room.code, "code")}>
            {copied === "code" ? "Code copied" : "Copy code"}
          </button>
        </div>

        {resume ? (
          <>
            <h2>Armies</h2>
            <p className="muted small">
              {choosing ? "Which army is yours?" : "Each player picks their own army when they join."}
            </p>
            <ul className="player-list lobby-players" aria-label="Armies">
              {resume.armies.map((a) => {
                const holder = room.members.find((m) => m.playerId === a.playerId);
                return (
                  <li key={a.playerId}>
                    <span className="swatch" style={{ background: a.color }} />
                    <span className="army-name">
                      {a.name}
                      {holder && holder.playerId === online.me ? " (you)" : ""}
                      {holder?.host ? <span className="tag host-tag">host</span> : null}
                      {holder && !holder.connected ? <span className="muted small"> disconnected</span> : null}
                    </span>
                    {a.out ? (
                      <span className="muted small">out of the game</span>
                    ) : a.cpu ? (
                      <span className="muted small">played by the CPU</span>
                    ) : holder ? (
                      <span className="muted small">taken</span>
                    ) : choosing ? (
                      <button type="button" className="primary" onClick={() => claimArmy(a.playerId)}>
                        This is me
                      </button>
                    ) : (
                      <span className="muted small">waiting</span>
                    )}
                  </li>
                );
              })}
            </ul>
          </>
        ) : (
          <>
            <h2>
              Players ({count} of up to {max})
            </h2>
            <ul className="player-list lobby-players">
              {room.members.map((m) => (
                <li key={m.playerId}>
                  <span className="swatch" style={{ background: m.color }} />
                  <span>
                    {m.name}
                    {m.playerId === online.me ? " (you)" : ""}
                    {m.host ? <span className="tag host-tag">host</span> : null}
                    {!m.connected ? <span className="muted small"> disconnected</span> : null}
                  </span>
                </li>
              ))}
              {cpus.map((cpu, i) => {
                const seat = room.members.length + i;
                const who = SEAT_COLOR_NAMES[seat]!;
                return (
                  <li key={`cpu-${i}`} className="lobby-cpu">
                    <span className="swatch" style={{ background: SEAT_COLORS[seat] }} />
                    <span className="army-name">{who} CPU</span>
                    {isHost ? (
                      <>
                        <CpuSelects who={who} wish={cpu} onChange={(next) => setCpus(cpus.map((c, j) => (j === i ? next : c)))} />
                        <button type="button" aria-label={`Remove ${who} CPU`} onClick={() => setCpus(cpus.filter((_, j) => j !== i))}>
                          Remove
                        </button>
                      </>
                    ) : (
                      <span className="muted small">
                        {CPU_ARMIES.find((a) => a.id === cpu.army)!.name} army, behavior: {CPU_STYLES.find((s) => s.id === cpu.style)?.name.toLowerCase() ?? "a surprise"}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
            {isHost && (
              <div className="lobby-add-cpu">
                <button type="button" disabled={!canAddCpu} onClick={() => setCpus([...cpus, { army: "balanced", style: "surprise" }])}>
                  Add CPU player
                </button>
                {!canAddCpu && <span className="muted small">A game with CPU players has up to {mostArmies(room.playerCounts, 1)} armies on this map.</span>}
              </div>
            )}
            {cpus.length > 0 &&
              (isHost ? (
                <>
                  <h2>CPU difficulty</h2>
                  <div className="segmented" role="radiogroup" aria-label="CPU difficulty">
                    {CPU_DIFFICULTIES.map((d) => (
                      <button key={d.id} type="button" role="radio" aria-checked={cpuDifficulty === d.id} className={cpuDifficulty === d.id ? "on" : ""} title={d.text} onClick={() => setCpus(cpus, d.id)}>
                        {d.name}
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <p className="muted small">CPU difficulty: {CPU_DIFFICULTIES.find((d) => d.id === cpuDifficulty)!.name}.</p>
              ))}
          </>
        )}
        {room.spectators > 0 && !choosing && (
          <p className="muted small">
            {room.spectators} watching
          </p>
        )}

        <h2>Game</h2>
        <p className="small">
          {room.mapName}, {room.budget !== null ? `${room.budget} points` : "no points limit"}
          {room.factionPure ? ", faction-pure" : ""}, {room.roundLimit === null ? "no round limit" : `${room.roundLimit} rounds`},{" "}
          {room.pointGoal ? `a point goal of ${room.pointGoal}%` : "no point goal"},{" "}
          {room.glyphs ? `${room.glyphs} ${room.glyphs === 1 ? "glyph" : "glyphs"}` : "no glyphs"},{" "}
          {room.turnTimer ? `${room.turnTimer} minutes a turn` : "no turn timer"}.
        </p>

        {online.error && (
          <p className="issues" role="alert">
            {online.error}
          </p>
        )}
        <div className="actions">
          {choosing ? null : online.me === null ? (
            <p className="muted">
              {resume && online.wantsSeat
                ? "Every army is taken, so you are watching."
                : "You are watching. The game starts when the host is ready."}
            </p>
          ) : isHost ? (
            <button type="button" className="primary" disabled={!canStart} onClick={startRoom}>
              {resume
                ? canStart
                  ? "Continue game"
                  : `Waiting for ${missing.map((a) => a.name).join(", ")}`
                : canStart
                  ? "Start game"
                  : `Waiting for players (${room.playerCounts.join(", ")} needed)`}
            </button>
          ) : (
            <p className="muted">Waiting for the host to {resume ? "continue" : "start"}.</p>
          )}
          <button type="button" onClick={leaveOnline}>
            Leave
          </button>
        </div>
        {!online.connected && <p className="muted small">Connection lost. Reconnecting...</p>}
      </section>
    </div>
  );
}
