"use client";

import type { Difficulty, RoomStatePayload } from "@/lib/events";

type Props = {
  state: RoomStatePayload;
  selfId: string | null;
  onStart: () => void;
  onSetDifficulty: (d: Difficulty) => void;
};

const DIFFICULTIES: Difficulty[] = ["easy", "medium", "hard", "expert"];

export default function Lobby({ state, selfId, onStart, onSetDifficulty }: Props) {
  const isHost = selfId === state.hostId;
  return (
    <div style={{ display: "grid", gap: 20, maxWidth: 480 }}>
      <div>
        <div style={{ color: "#9aa0ac", fontSize: 14 }}>Room code</div>
        <div style={{ fontSize: 36, letterSpacing: 6, fontWeight: 700 }}>{state.code}</div>
        <div style={{ color: "#9aa0ac", fontSize: 13 }}>Share this code with friends to join.</div>
      </div>

      <div>
        <div style={{ fontSize: 14, color: "#9aa0ac", marginBottom: 8 }}>Difficulty</div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {DIFFICULTIES.map((d) => {
            const selected = state.difficulty === d;
            return (
              <button
                key={d}
                disabled={!isHost}
                onClick={() => onSetDifficulty(d)}
                style={{
                  textTransform: "capitalize",
                  borderColor: selected ? "#4f7dff" : undefined,
                  background: selected ? "#2a3a6a" : undefined,
                }}
              >
                {d}
              </button>
            );
          })}
        </div>
        {!isHost && (
          <div style={{ fontSize: 12, color: "#9aa0ac", marginTop: 6 }}>
            Only the host can change difficulty.
          </div>
        )}
      </div>

      <div>
        <h3 style={{ margin: "0 0 8px" }}>Players ({state.players.length})</h3>
        <ul style={{ margin: 0, paddingLeft: 18 }}>
          {state.players.map((p) => (
            <li key={p.id}>
              {p.nickname}
              {p.id === state.hostId && " 👑"}
              {p.id === selfId && " (you)"}
              {!p.connected && " 💤"}
            </li>
          ))}
        </ul>
      </div>

      {isHost ? (
        <button className="primary" disabled={state.players.length < 1} onClick={onStart}>
          Start race
        </button>
      ) : (
        <div style={{ color: "#9aa0ac" }}>Waiting for host to start…</div>
      )}
    </div>
  );
}
