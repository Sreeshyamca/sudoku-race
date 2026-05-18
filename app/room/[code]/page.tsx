"use client";

import { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  getSocket,
  resetSocket,
  getNickname,
  getPlayerIdFor,
  setPlayerIdFor,
  clearPlayerIdFor,
} from "@/lib/client/socket";
import { EV } from "@/lib/events";
import type {
  CellAck,
  CountdownPayload,
  Difficulty,
  FinishedPayload,
  GameStartedPayload,
  JoinAck,
  PlayerFinishedPayload,
  ProgressPayload,
  RoomStatePayload,
  SubmitAck,
} from "@/lib/events";
import SudokuBoard from "@/components/SudokuBoard";
import ProgressList from "@/components/ProgressList";
import Lobby from "@/components/Lobby";
import Countdown from "@/components/Countdown";
import ResultsModal from "@/components/ResultsModal";
import NumberPad from "@/components/NumberPad";

export default function RoomPage() {
  const params = useParams<{ code: string }>();
  const router = useRouter();
  const code = (params.code ?? "").toUpperCase();

  const [state, setState] = useState<RoomStatePayload | null>(null);
  const [selfId, setSelfId] = useState<string | null>(null);
  const [puzzle, setPuzzle] = useState<string | null>(null);
  const [filled, setFilled] = useState<Map<number, string>>(new Map());
  const [selected, setSelected] = useState<number | null>(null);
  const [countdownAt, setCountdownAt] = useState<number | null>(null);
  const [result, setResult] = useState<FinishedPayload | null>(null);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());
  const [submitFeedback, setSubmitFeedback] = useState<{ ok: boolean; ts: number } | null>(null);
  const [recentFinishers, setRecentFinishers] = useState<PlayerFinishedPayload[]>([]);
  const joinedRef = useRef(false);

  useEffect(() => {
    const socket = getSocket();
    const nickname = getNickname() || "Player";
    const storedPid = getPlayerIdFor(code);

    function attemptJoin() {
      socket.emit(
        EV.ROOM_JOIN,
        { code, nickname, playerId: storedPid },
        (ack: JoinAck) => {
          if (!ack.ok) {
            setJoinError(ack.error);
            return;
          }
          setSelfId(ack.playerId);
          setPlayerIdFor(code, ack.playerId);
        }
      );
    }

    const onState = (payload: RoomStatePayload) => {
      setState(payload);
      if (payload.status === "lobby") {
        setPuzzle(null);
        setFilled(new Map());
        setSelected(null);
        setCountdownAt(null);
        setResult(null);
        setRecentFinishers([]);
      }
    };
    const onCountdown = (payload: CountdownPayload) => {
      setCountdownAt(payload.startsAt);
      setResult(null);
      setFilled(new Map());
      setSelected(null);
      setRecentFinishers([]);
    };
    const onStarted = (payload: GameStartedPayload) => {
      setPuzzle(payload.puzzle);
      setCountdownAt(null);
      setFilled(new Map());
      setSelected(null);
      setResult(null);
    };
    const onProgress = (payload: ProgressPayload) => {
      setState((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          players: prev.players.map((p) =>
            p.id === payload.playerId ? { ...p, filledCount: payload.filledCount } : p
          ),
        };
      });
    };
    const onPlayerFinished = (payload: PlayerFinishedPayload) => {
      setRecentFinishers((prev) => [...prev, payload].slice(-3));
    };
    const onFinished = (payload: FinishedPayload) => {
      setResult(payload);
    };

    socket.on(EV.ROOM_STATE, onState);
    socket.on(EV.GAME_COUNTDOWN, onCountdown);
    socket.on(EV.GAME_STARTED, onStarted);
    socket.on(EV.GAME_PROGRESS, onProgress);
    socket.on(EV.GAME_PLAYER_FINISHED, onPlayerFinished);
    socket.on(EV.GAME_FINISHED, onFinished);

    if (!joinedRef.current) {
      joinedRef.current = true;
      if (socket.connected) attemptJoin();
      else socket.once("connect", attemptJoin);
    }

    return () => {
      socket.off(EV.ROOM_STATE, onState);
      socket.off(EV.GAME_COUNTDOWN, onCountdown);
      socket.off(EV.GAME_STARTED, onStarted);
      socket.off(EV.GAME_PROGRESS, onProgress);
      socket.off(EV.GAME_PLAYER_FINISHED, onPlayerFinished);
      socket.off(EV.GAME_FINISHED, onFinished);
    };
  }, [code]);

  useEffect(() => {
    if (state?.status !== "racing" || !state.startedAt) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [state?.status, state?.startedAt]);

  function handleCell(row: number, col: number, value: string | null) {
    if (!puzzle) return;
    const idx = row * 9 + col;
    setFilled((prev) => {
      const next = new Map(prev);
      if (value == null) next.delete(idx);
      else next.set(idx, value);
      return next;
    });
    getSocket().emit(EV.GAME_CELL, { row, col, value }, (_ack: CellAck) => {});
  }

  function handlePadValue(value: string | null) {
    if (selected == null || !puzzle) return;
    if (puzzle[selected] !== ".") return;
    const row = Math.floor(selected / 9);
    const col = selected % 9;
    handleCell(row, col, value);
  }

  function submit() {
    getSocket().emit(EV.GAME_SUBMIT, {}, (ack: SubmitAck) => {
      if (!ack.ok) {
        setSubmitFeedback({ ok: false, ts: Date.now() });
        return;
      }
      if (ack.solved) {
        setSubmitFeedback({ ok: true, ts: Date.now() });
      } else {
        setSubmitFeedback({ ok: false, ts: Date.now() });
      }
    });
  }

  function startRace() {
    getSocket().emit(EV.GAME_START);
  }
  function setDifficulty(d: Difficulty) {
    getSocket().emit(EV.ROOM_SET_DIFFICULTY, { difficulty: d });
  }
  function playAgain() {
    setResult(null);
    getSocket().emit(EV.GAME_PLAY_AGAIN);
  }
  function endRace() {
    getSocket().emit(EV.GAME_END);
  }
  function leave() {
    clearPlayerIdFor(code);
    resetSocket();
    router.push("/");
  }

  if (joinError) {
    return (
      <main className="page">
        <h1 className="title">Could not join</h1>
        <p style={{ color: "#ff7676" }}>{joinError}</p>
        <button onClick={() => router.push("/")}>Back to home</button>
      </main>
    );
  }

  if (!state) {
    return (
      <main className="page">
        <p>Connecting…</p>
      </main>
    );
  }

  const inLobby = state.status === "lobby";
  const showBoard =
    puzzle != null &&
    (state.status === "racing" || state.status === "countdown" || state.status === "finished");
  const totalBlanks = state.totalBlanks || (puzzle ? puzzle.split("").filter((c) => c === ".").length : 0);
  const myPlayer = state.players.find((p) => p.id === selfId);
  const finishedSelf = myPlayer?.finishedAt != null;
  const canSubmit =
    state.status === "racing" && !finishedSelf && filled.size === totalBlanks && totalBlanks > 0;
  const isHost = selfId === state.hostId;
  const elapsed = state.startedAt ? now - state.startedAt : 0;
  const elapsedDisplay = `${Math.floor(elapsed / 60000)}:${String(Math.floor((elapsed % 60000) / 1000)).padStart(2, "0")}`;

  return (
    <main className="page">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 16 }}>
        <h1 className="title">Sudoku Race</h1>
        <div style={{ color: "#9aa0ac" }}>
          Room <span style={{ fontWeight: 700, color: "#e8eaed", letterSpacing: 2 }}>{state.code}</span>
        </div>
      </div>

      {inLobby ? (
        <Lobby state={state} selfId={selfId} onStart={startRace} onSetDifficulty={setDifficulty} />
      ) : (
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 32,
            alignItems: "flex-start",
          }}
        >
          <div style={{ display: "grid", gap: 12 }}>
            {state.status === "racing" && (
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div style={{ fontSize: 22, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>{elapsedDisplay}</div>
                <div style={{ color: "#9aa0ac", fontSize: 13 }}>
                  Difficulty: <span style={{ textTransform: "capitalize" }}>{state.difficulty}</span>
                </div>
              </div>
            )}
            {showBoard && puzzle && (
              <SudokuBoard
                puzzle={puzzle}
                filled={filled}
                selected={selected}
                onSelect={setSelected}
                onCell={handleCell}
                disabled={state.status !== "racing" || finishedSelf}
              />
            )}
            <NumberPad
              onValue={handlePadValue}
              disabled={state.status !== "racing" || finishedSelf || selected == null}
            />
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <button
                className="primary"
                disabled={!canSubmit}
                onClick={submit}
                title={
                  filled.size < totalBlanks
                    ? "Fill every cell before submitting"
                    : "Submit your solution"
                }
              >
                Submit ({filled.size}/{totalBlanks})
              </button>
              {isHost && state.status === "racing" && (
                <button onClick={endRace}>End race for everyone</button>
              )}
              {submitFeedback && Date.now() - submitFeedback.ts < 4000 && (
                <span style={{ color: submitFeedback.ok ? "#3ddc97" : "#ff7676" }}>
                  {submitFeedback.ok ? "Solved! Waiting for others…" : "Not solved yet — keep trying."}
                </span>
              )}
              {finishedSelf && (
                <span style={{ color: "#3ddc97" }}>✅ You finished. Waiting for others…</span>
              )}
            </div>
          </div>
          <div style={{ minWidth: 240, flex: "1 1 240px" }}>
            <ProgressList
              players={state.players}
              totalBlanks={totalBlanks}
              selfId={selfId}
              hostId={state.hostId}
              startedAt={state.startedAt}
              isRacing={state.status === "racing"}
            />
            {recentFinishers.length > 0 && state.status === "racing" && (
              <div style={{ marginTop: 16, padding: 10, background: "#1c1f27", borderRadius: 8 }}>
                <div style={{ fontSize: 13, color: "#9aa0ac", marginBottom: 4 }}>Just finished</div>
                {recentFinishers.map((f) => (
                  <div key={f.playerId + f.finishedAt} style={{ fontSize: 14 }}>
                    🏁 {f.nickname} — {Math.floor(f.elapsedMs / 1000)}s
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {countdownAt && state.status === "countdown" && <Countdown startsAt={countdownAt} />}

      {result && (
        <ResultsModal
          result={result}
          selfId={selfId}
          isHost={isHost}
          onPlayAgain={playAgain}
          onLeave={leave}
        />
      )}
    </main>
  );
}
