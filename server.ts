import { createServer } from "node:http";
import next from "next";
import { Server as IOServer, Socket } from "socket.io";
import { EV } from "./lib/events";
import type {
  CellAck,
  CreateAck,
  Difficulty,
  FinishedPayload,
  GameStartedPayload,
  JoinAck,
  PlayerFinishedPayload,
  ProgressPayload,
  RoomStatePayload,
  SetDifficultyAck,
  SubmitAck,
} from "./lib/events";
import {
  createRoom,
  endRace,
  getRoom,
  handleDisconnect,
  joinRoom,
  markRacing,
  recordCell,
  setDifficulty,
  standingsFor,
  startGame,
  submitBoard,
  toPublicState,
} from "./lib/rooms";

const dev = process.env.NODE_ENV !== "production";
const port = Number(process.env.PORT) || 3000;
const app = next({ dev });
const handle = app.getRequestHandler();

const progressThrottle = new Map<string, NodeJS.Timeout>();
const pendingProgress = new Map<string, ProgressPayload>();

function broadcastState(io: IOServer, code: string) {
  const room = getRoom(code);
  if (!room) return;
  const payload: RoomStatePayload = toPublicState(room);
  io.to(code).emit(EV.ROOM_STATE, payload);
}

function scheduleProgress(io: IOServer, code: string, payload: ProgressPayload) {
  pendingProgress.set(`${code}:${payload.playerId}`, payload);
  if (progressThrottle.has(code)) return;
  const t = setTimeout(() => {
    progressThrottle.delete(code);
    const room = getRoom(code);
    if (!room) {
      for (const k of pendingProgress.keys()) if (k.startsWith(`${code}:`)) pendingProgress.delete(k);
      return;
    }
    for (const [k, p] of [...pendingProgress.entries()]) {
      if (!k.startsWith(`${code}:`)) continue;
      io.to(code).emit(EV.GAME_PROGRESS, p);
      pendingProgress.delete(k);
    }
  }, 150);
  progressThrottle.set(code, t);
}

function emitFinished(io: IOServer, code: string) {
  const room = getRoom(code);
  if (!room) return;
  const payload: FinishedPayload = { standings: standingsFor(room) };
  io.to(code).emit(EV.GAME_FINISHED, payload);
  broadcastState(io, code);
}

app.prepare().then(() => {
  const httpServer = createServer((req, res) => handle(req, res));
  const io = new IOServer(httpServer, { cors: { origin: "*" } });

  io.on("connection", (socket: Socket) => {
    let currentCode: string | null = null;
    let currentPlayerId: string | null = null;

    socket.on(
      EV.ROOM_CREATE,
      (data: { nickname: string; playerId?: string }, ack: (r: CreateAck) => void) => {
        const { room, playerId } = createRoom(
          socket.id,
          (data?.nickname ?? "").slice(0, 20),
          data?.playerId
        );
        currentCode = room.code;
        currentPlayerId = playerId;
        socket.join(room.code);
        ack({ ok: true, code: room.code, playerId });
        broadcastState(io, room.code);
      }
    );

    socket.on(
      EV.ROOM_JOIN,
      (
        data: { code: string; nickname: string; playerId?: string },
        ack: (r: JoinAck) => void
      ) => {
        const code = (data?.code ?? "").toUpperCase();
        const result = joinRoom(code, socket.id, (data?.nickname ?? "").slice(0, 20), data?.playerId);
        if (!result.ok) {
          ack({ ok: false, error: result.error });
          return;
        }
        currentCode = result.room.code;
        currentPlayerId = result.playerId;
        socket.join(result.room.code);
        ack({ ok: true, playerId: result.playerId, isReconnect: result.isReconnect });
        broadcastState(io, result.room.code);
        if (result.isReconnect && result.room.puzzle && result.room.status !== "lobby") {
          const payload: GameStartedPayload = {
            puzzle: result.room.puzzle.puzzle,
            totalBlanks: result.room.puzzle.totalBlanks,
            startsAt: result.room.startedAt ?? result.room.startsAt ?? Date.now(),
          };
          socket.emit(EV.GAME_STARTED, payload);
        }
      }
    );

    socket.on(
      EV.ROOM_SET_DIFFICULTY,
      (data: { difficulty: Difficulty }, ack?: (r: SetDifficultyAck) => void) => {
        if (!currentCode || !currentPlayerId) {
          ack?.({ ok: false, error: "Not in room" });
          return;
        }
        const result = setDifficulty(currentCode, currentPlayerId, data.difficulty);
        if (!result.ok) {
          ack?.({ ok: false, error: result.error });
          return;
        }
        ack?.({ ok: true });
        broadcastState(io, result.room.code);
      }
    );

    function launch(code: string) {
      const room = getRoom(code);
      if (!room) return;
      io.to(room.code).emit(EV.GAME_COUNTDOWN, { startsAt: room.startsAt });
      broadcastState(io, room.code);
      setTimeout(() => {
        const r = markRacing(room.code);
        if (!r || !r.puzzle) return;
        const payload: GameStartedPayload = {
          puzzle: r.puzzle.puzzle,
          totalBlanks: r.puzzle.totalBlanks,
          startsAt: r.startedAt ?? Date.now(),
        };
        io.to(r.code).emit(EV.GAME_STARTED, payload);
        broadcastState(io, r.code);
      }, Math.max(0, (room.startsAt ?? Date.now()) - Date.now()));
    }

    socket.on(EV.GAME_START, () => {
      if (!currentCode || !currentPlayerId) return;
      const result = startGame(currentCode, currentPlayerId);
      if (!result.ok) return;
      launch(result.room.code);
    });

    socket.on(EV.GAME_PLAY_AGAIN, () => {
      if (!currentCode || !currentPlayerId) return;
      const result = startGame(currentCode, currentPlayerId);
      if (!result.ok) return;
      launch(result.room.code);
    });

    socket.on(
      EV.GAME_CELL,
      (
        data: { row: number; col: number; value: string | null },
        ack?: (r: CellAck) => void
      ) => {
        if (!currentCode || !currentPlayerId) {
          ack?.({ ok: false, error: "Not in a room" });
          return;
        }
        const result = recordCell(currentCode, currentPlayerId, data.row, data.col, data.value);
        if (!result.ok) {
          ack?.({ ok: false, error: result.error });
          return;
        }
        ack?.({ ok: true });
        scheduleProgress(io, result.room.code, {
          playerId: result.player.id,
          filledCount: result.player.filled.size,
          totalBlanks: result.room.puzzle!.totalBlanks,
        });
      }
    );

    socket.on(EV.GAME_SUBMIT, (_data: unknown, ack?: (r: SubmitAck) => void) => {
      if (!currentCode || !currentPlayerId) {
        ack?.({ ok: false, error: "Not in a room" });
        return;
      }
      const result = submitBoard(currentCode, currentPlayerId);
      if (!result.ok) {
        ack?.({ ok: false, error: result.error });
        return;
      }
      if (!result.solved) {
        ack?.({ ok: true, solved: false });
        return;
      }
      ack?.({ ok: true, solved: true, finishedAt: result.finishedAt, elapsedMs: result.elapsedMs });
      const finishedPayload: PlayerFinishedPayload = {
        playerId: result.player.id,
        nickname: result.player.nickname,
        finishedAt: result.finishedAt,
        elapsedMs: result.elapsedMs,
      };
      io.to(result.room.code).emit(EV.GAME_PLAYER_FINISHED, finishedPayload);
      broadcastState(io, result.room.code);
      if (result.room.status === "finished") emitFinished(io, result.room.code);
    });

    socket.on(EV.GAME_END, () => {
      if (!currentCode || !currentPlayerId) return;
      const result = endRace(currentCode, currentPlayerId);
      if (!result.ok) return;
      emitFinished(io, result.room.code);
    });

    socket.on("disconnect", () => {
      const room = handleDisconnect(socket.id);
      if (room) broadcastState(io, room.code);
    });
  });

  httpServer.listen(port, () => {
    console.log(`> Sudoku Race ready on http://localhost:${port}`);
  });
});
