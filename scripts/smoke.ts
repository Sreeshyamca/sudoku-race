import { io, Socket } from "socket.io-client";
import { EV } from "../lib/events";
import type {
  CellAck,
  CreateAck,
  FinishedPayload,
  GameStartedPayload,
  JoinAck,
  PlayerFinishedPayload,
  RoomStatePayload,
  SubmitAck,
} from "../lib/events";

const URL = "http://localhost:3000";

function makeClient(name: string): Promise<Socket> {
  return new Promise((resolve) => {
    const sock = io(URL, { transports: ["websocket"] });
    sock.on("connect", () => {
      console.log(`[${name}] connected as ${sock.id}`);
      resolve(sock);
    });
  });
}

function once<T>(sock: Socket, event: string): Promise<T> {
  return new Promise((resolve) => sock.once(event, (p: T) => resolve(p)));
}

function solveSudoku(puzzle: string): string | null {
  const board = puzzle.split("").map((ch) => (ch === "." ? 0 : Number(ch)));

  function isValid(idx: number, v: number): boolean {
    const row = Math.floor(idx / 9);
    const col = idx % 9;
    for (let i = 0; i < 9; i++) {
      if (board[row * 9 + i] === v) return false;
      if (board[i * 9 + col] === v) return false;
    }
    const br = Math.floor(row / 3) * 3;
    const bc = Math.floor(col / 3) * 3;
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        if (board[(br + r) * 9 + (bc + c)] === v) return false;
      }
    }
    return true;
  }

  function backtrack(idx: number): boolean {
    if (idx === 81) return true;
    if (board[idx] !== 0) return backtrack(idx + 1);
    for (let v = 1; v <= 9; v++) {
      if (isValid(idx, v)) {
        board[idx] = v;
        if (backtrack(idx + 1)) return true;
        board[idx] = 0;
      }
    }
    return false;
  }

  if (!backtrack(0)) return null;
  return board.join("");
}

async function main() {
  const a = await makeClient("A");
  const b = await makeClient("B");

  const stateA: { last: RoomStatePayload | null } = { last: null };
  a.on(EV.ROOM_STATE, (s: RoomStatePayload) => (stateA.last = s));

  const createAck = await new Promise<CreateAck>((resolve) => {
    a.emit(EV.ROOM_CREATE, { nickname: "Alice" }, resolve);
  });
  if (!createAck.ok) throw new Error("create failed: " + createAck.error);
  console.log(`Room created: ${createAck.code}`);
  const code = createAck.code;

  const joinAck = await new Promise<JoinAck>((resolve) => {
    b.emit(EV.ROOM_JOIN, { code, nickname: "Bob" }, resolve);
  });
  if (!joinAck.ok) throw new Error("join failed: " + joinAck.error);
  console.log(`Bob joined`);

  await new Promise((r) => setTimeout(r, 100));
  if (!stateA.last || stateA.last.players.length !== 2) {
    throw new Error("Alice didn't see 2 players");
  }
  console.log(`Both players in lobby. Difficulty: ${stateA.last.difficulty}`);

  // Host switches difficulty
  a.emit(EV.ROOM_SET_DIFFICULTY, { difficulty: "easy" });
  await new Promise((r) => setTimeout(r, 100));
  if (stateA.last.difficulty !== "easy") {
    throw new Error("Difficulty did not switch to easy");
  }
  console.log("Difficulty switched to easy");

  const startedPromise = once<GameStartedPayload>(a, EV.GAME_STARTED);
  a.emit(EV.GAME_START);
  const started = await startedPromise;
  console.log(`Game started. Puzzle has ${started.totalBlanks} blanks.`);

  const solution = solveSudoku(started.puzzle);
  if (!solution) throw new Error("Solver failed");
  console.log(`Solver produced a solution of length ${solution.length}`);

  // Bob submits incomplete — should be solved: false
  const earlySubmit = await new Promise<SubmitAck>((resolve) => {
    b.emit(EV.GAME_SUBMIT, {}, resolve);
  });
  if (!earlySubmit.ok) throw new Error("Early submit errored: " + earlySubmit.error);
  if (earlySubmit.solved) throw new Error("Early submit reported solved with empty board");
  console.log("Early submit correctly reported not-solved.");

  // Bob fills wrong values for first 3 blanks then submits → should be solved: false
  let placed = 0;
  for (let idx = 0; idx < 81 && placed < 5; idx++) {
    if (started.puzzle[idx] !== ".") continue;
    const v = solution[idx] === "1" ? "2" : "1"; // wrong
    const row = Math.floor(idx / 9);
    const col = idx % 9;
    await new Promise<CellAck>((resolve) => {
      b.emit(EV.GAME_CELL, { row, col, value: v }, resolve);
    });
    placed++;
  }
  console.log("Bob placed 5 wrong cells.");

  // The cell ack should NOT reveal correctness (no `correct` field in new API)
  const firstBlankIdx = started.puzzle.indexOf(".");
  const checkAck = await new Promise<CellAck>((resolve) => {
    b.emit(
      EV.GAME_CELL,
      { row: Math.floor(firstBlankIdx / 9), col: firstBlankIdx % 9, value: "5" },
      resolve
    );
  });
  if (!checkAck.ok) throw new Error("cell ack errored: " + (checkAck as { error: string }).error);
  if ("correct" in (checkAck as object)) {
    throw new Error("Cell ack leaked correctness");
  }
  console.log("Cell ack does NOT leak correctness ✓");

  // Alice fills the entire solution then submits
  const playerFinishedPromise = once<PlayerFinishedPayload>(b, EV.GAME_PLAYER_FINISHED);
  for (let idx = 0; idx < 81; idx++) {
    if (started.puzzle[idx] !== ".") continue;
    const row = Math.floor(idx / 9);
    const col = idx % 9;
    a.emit(EV.GAME_CELL, { row, col, value: solution[idx] });
  }
  await new Promise((r) => setTimeout(r, 200));

  const aliceSubmit = await new Promise<SubmitAck>((resolve) => {
    a.emit(EV.GAME_SUBMIT, {}, resolve);
  });
  if (!aliceSubmit.ok) throw new Error("Alice submit errored: " + aliceSubmit.error);
  if (!aliceSubmit.solved) throw new Error("Alice submit reported not-solved with full correct board");
  console.log(`Alice solved in ${aliceSubmit.elapsedMs}ms ✓`);

  const finishBroadcast = await playerFinishedPromise;
  console.log(`Bob received GAME_PLAYER_FINISHED: ${finishBroadcast.nickname} in ${finishBroadcast.elapsedMs}ms ✓`);

  // Race should NOT be over yet (Bob hasn't finished). State should still be racing.
  await new Promise((r) => setTimeout(r, 100));
  if (stateA.last?.status !== "racing") {
    throw new Error(`Race ended prematurely. status=${stateA.last?.status}`);
  }
  console.log("Race continues until all players finish ✓");

  // Host ends the race
  const finishedPromise = once<FinishedPayload>(b, EV.GAME_FINISHED);
  a.emit(EV.GAME_END);
  const final = await finishedPromise;
  console.log(
    `Final standings: ${final.standings
      .map((s) => `${s.nickname}=${s.finishedAt ? Math.floor((s.elapsedMs ?? 0) / 1000) + "s" : "DNF"}`)
      .join(", ")}`
  );

  console.log("\n✅ Smoke test passed.");
  a.close();
  b.close();
  process.exit(0);
}

main().catch((err) => {
  console.error("❌ Smoke test failed:", err);
  process.exit(1);
});
