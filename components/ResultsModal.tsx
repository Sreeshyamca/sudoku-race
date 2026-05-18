"use client";

import type { FinishedPayload } from "@/lib/events";

type Props = {
  result: FinishedPayload;
  selfId: string | null;
  isHost: boolean;
  onPlayAgain: () => void;
  onLeave: () => void;
};

function formatMs(ms: number | null): string {
  if (ms == null) return "—";
  const totalSec = Math.floor(ms / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export default function ResultsModal({ result, selfId, isHost, onPlayAgain, onLeave }: Props) {
  const winner = result.standings.find((s) => s.finishedAt != null) ?? null;
  const isWinner = winner?.playerId === selfId;
  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.7)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 100,
        padding: 16,
      }}
    >
      <div
        style={{
          background: "#1c1f27",
          padding: 32,
          borderRadius: 12,
          minWidth: 360,
          maxWidth: 480,
          width: "100%",
          border: "1px solid #3a3f4b",
        }}
      >
        <h2 style={{ margin: "0 0 8px" }}>
          {isWinner
            ? "🏆 You won!"
            : winner
            ? `🏁 ${winner.nickname} won`
            : "Race ended"}
        </h2>
        <div style={{ color: "#9aa0ac", marginBottom: 20 }}>Final standings</div>
        <ol style={{ paddingLeft: 20, margin: "0 0 24px" }}>
          {result.standings.map((s) => (
            <li key={s.playerId} style={{ marginBottom: 6 }}>
              <span style={{ fontWeight: s.playerId === selfId ? 600 : 400 }}>{s.nickname}</span>
              {" — "}
              {s.finishedAt ? `solved in ${formatMs(s.elapsedMs)}` : `${s.filledCount} filled (didn't finish)`}
            </li>
          ))}
        </ol>
        <div style={{ display: "flex", gap: 8 }}>
          {isHost && (
            <button className="primary" onClick={onPlayAgain}>
              Play again
            </button>
          )}
          <button onClick={onLeave}>Leave room</button>
        </div>
      </div>
    </div>
  );
}
