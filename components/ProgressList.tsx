"use client";

import { useEffect, useState } from "react";
import type { PlayerPublic } from "@/lib/events";

type Props = {
  players: PlayerPublic[];
  totalBlanks: number;
  selfId: string | null;
  hostId: string;
  startedAt: number | null;
  isRacing: boolean;
};

export default function ProgressList({
  players,
  totalBlanks,
  selfId,
  hostId,
  startedAt,
  isRacing,
}: Props) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!isRacing || !startedAt) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [isRacing, startedAt]);

  function formatMs(ms: number): string {
    const totalSec = Math.floor(ms / 1000);
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${m}:${String(s).padStart(2, "0")}`;
  }

  return (
    <div style={{ display: "grid", gap: 10 }}>
      <h3 style={{ margin: 0 }}>Players</h3>
      {players.map((p) => {
        const pct = totalBlanks > 0 ? Math.round((p.filledCount / totalBlanks) * 100) : 0;
        const isSelf = p.id === selfId;
        const isHost = p.id === hostId;
        const elapsed =
          p.finishedAt && startedAt
            ? p.finishedAt - startedAt
            : startedAt
            ? now - startedAt
            : 0;
        const showTime = startedAt != null;
        return (
          <div key={p.id} style={{ display: "grid", gap: 4, opacity: p.connected ? 1 : 0.5 }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14 }}>
              <span>
                {p.nickname}
                {isSelf && " (you)"}
                {isHost && " 👑"}
                {p.finishedAt && " ✅"}
                {!p.connected && " 💤"}
              </span>
              <span style={{ color: "#9aa0ac", fontVariantNumeric: "tabular-nums" }}>
                {showTime ? formatMs(elapsed) : ""} · {p.filledCount}/{totalBlanks || "—"}
              </span>
            </div>
            <div style={{ background: "#1c1f27", borderRadius: 4, height: 8, overflow: "hidden" }}>
              <div
                style={{
                  width: `${pct}%`,
                  height: "100%",
                  background: p.finishedAt ? "#3ddc97" : isSelf ? "#4f7dff" : "#7d63ff",
                  transition: "width 0.2s",
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
