"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  getSocket,
  setNickname,
  setPlayerIdFor,
  getNickname,
} from "@/lib/client/socket";
import { EV } from "@/lib/events";
import type { CreateAck, JoinAck } from "@/lib/events";

export default function Home() {
  const router = useRouter();
  const [nickname, setNick] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const saved = getNickname();
    if (saved) setNick(saved);
  }, []);

  function create() {
    if (!nickname.trim()) {
      setError("Enter a nickname");
      return;
    }
    setBusy(true);
    setError("");
    setNickname(nickname.trim());
    const socket = getSocket();
    socket.emit(EV.ROOM_CREATE, { nickname: nickname.trim() }, (ack: CreateAck) => {
      setBusy(false);
      if (!ack.ok) {
        setError(ack.error);
        return;
      }
      setPlayerIdFor(ack.code, ack.playerId);
      router.push(`/room/${ack.code}`);
    });
  }

  function join() {
    if (!nickname.trim()) {
      setError("Enter a nickname");
      return;
    }
    if (!joinCode.trim()) {
      setError("Enter a room code");
      return;
    }
    setBusy(true);
    setError("");
    setNickname(nickname.trim());
    const code = joinCode.trim().toUpperCase();
    const socket = getSocket();
    socket.emit(
      EV.ROOM_JOIN,
      { code, nickname: nickname.trim() },
      (ack: JoinAck) => {
        setBusy(false);
        if (!ack.ok) {
          setError(ack.error);
          return;
        }
        setPlayerIdFor(code, ack.playerId);
        router.push(`/room/${code}`);
      }
    );
  }

  return (
    <main className="page">
      <h1 className="title">Sudoku Race</h1>
      <p className="subtitle">Same puzzle, separate boards. First to finish wins.</p>

      <div style={{ display: "grid", gap: 20, maxWidth: 420 }}>
        <label style={{ display: "grid", gap: 8 }}>
          <span>Nickname</span>
          <input
            value={nickname}
            onChange={(e) => setNick(e.target.value)}
            placeholder="Your name"
            maxLength={20}
          />
        </label>

        <div style={{ display: "grid", gap: 12, padding: 16, border: "1px solid #2a2f3b", borderRadius: 12 }}>
          <strong>Create a new room</strong>
          <button className="primary" disabled={busy} onClick={create}>
            Create room
          </button>
        </div>

        <div style={{ display: "grid", gap: 12, padding: 16, border: "1px solid #2a2f3b", borderRadius: 12 }}>
          <strong>Join with a code</strong>
          <input
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
            placeholder="ABC123"
            maxLength={6}
            style={{ letterSpacing: 4, textTransform: "uppercase" }}
          />
          <button disabled={busy} onClick={join}>
            Join room
          </button>
        </div>

        {error && <div style={{ color: "#ff7676" }}>{error}</div>}
      </div>
    </main>
  );
}
