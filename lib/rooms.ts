import { customAlphabet } from "nanoid";
import { generate, indexOf, isBlank, isFullySolved, Puzzle } from "./sudoku";
import type { Difficulty, PlayerPublic, RoomStatePayload, RoomStatus } from "./events";

const codeGen = customAlphabet("ABCDEFGHJKLMNPQRSTUVWXYZ23456789", 6);
const playerIdGen = customAlphabet("abcdefghijklmnopqrstuvwxyz0123456789", 12);

export type Player = {
  id: string;
  socketId: string | null;
  nickname: string;
  filled: Map<number, string>;
  finishedAt: number | null;
  joinedAt: number;
};

export type Room = {
  code: string;
  hostId: string;
  status: RoomStatus;
  difficulty: Difficulty;
  players: Map<string, Player>;
  puzzle: Puzzle | null;
  startsAt: number | null;
  startedAt: number | null;
};

const rooms = new Map<string, Room>();
const socketToPlayer = new Map<string, { code: string; playerId: string }>();

function newPlayerId(): string {
  return playerIdGen();
}

export function createRoom(socketId: string, nickname: string, providedPlayerId?: string): { room: Room; playerId: string } {
  let code = codeGen();
  while (rooms.has(code)) code = codeGen();
  const playerId = providedPlayerId || newPlayerId();
  const room: Room = {
    code,
    hostId: playerId,
    status: "lobby",
    difficulty: "medium",
    players: new Map(),
    puzzle: null,
    startsAt: null,
    startedAt: null,
  };
  room.players.set(playerId, {
    id: playerId,
    socketId,
    nickname: nickname || "Player",
    filled: new Map(),
    finishedAt: null,
    joinedAt: Date.now(),
  });
  rooms.set(code, room);
  socketToPlayer.set(socketId, { code, playerId });
  return { room, playerId };
}

export function getRoom(code: string): Room | undefined {
  return rooms.get(code.toUpperCase());
}

export function joinRoom(
  code: string,
  socketId: string,
  nickname: string,
  providedPlayerId?: string
):
  | { ok: true; room: Room; playerId: string; isReconnect: boolean }
  | { ok: false; error: string } {
  const room = rooms.get(code.toUpperCase());
  if (!room) return { ok: false, error: "Room not found" };

  if (providedPlayerId && room.players.has(providedPlayerId)) {
    const existing = room.players.get(providedPlayerId)!;
    existing.socketId = socketId;
    if (nickname) existing.nickname = nickname;
    socketToPlayer.set(socketId, { code: room.code, playerId: providedPlayerId });
    return { ok: true, room, playerId: providedPlayerId, isReconnect: true };
  }

  if (room.status !== "lobby") return { ok: false, error: "Race already in progress" };
  if (room.players.size >= 16) return { ok: false, error: "Room full" };

  const playerId = providedPlayerId || newPlayerId();
  room.players.set(playerId, {
    id: playerId,
    socketId,
    nickname: nickname || "Player",
    filled: new Map(),
    finishedAt: null,
    joinedAt: Date.now(),
  });
  socketToPlayer.set(socketId, { code: room.code, playerId });
  return { ok: true, room, playerId, isReconnect: false };
}

export function handleDisconnect(socketId: string): Room | null {
  const ref = socketToPlayer.get(socketId);
  if (!ref) return null;
  socketToPlayer.delete(socketId);
  const room = rooms.get(ref.code);
  if (!room) return null;
  const player = room.players.get(ref.playerId);
  if (!player) return null;

  if (player.socketId === socketId) {
    player.socketId = null;
  }

  if (room.status === "lobby") {
    room.players.delete(ref.playerId);
    if (room.players.size === 0) {
      rooms.delete(room.code);
      return null;
    }
    if (room.hostId === ref.playerId) {
      room.hostId = room.players.keys().next().value!;
    }
  } else {
    const anyConnected = [...room.players.values()].some((p) => p.socketId != null);
    if (!anyConnected) {
      rooms.delete(room.code);
      return null;
    }
  }
  return room;
}

export function setDifficulty(
  code: string,
  playerId: string,
  difficulty: Difficulty
): { ok: true; room: Room } | { ok: false; error: string } {
  const room = rooms.get(code);
  if (!room) return { ok: false, error: "Room not found" };
  if (room.hostId !== playerId) return { ok: false, error: "Only host can change difficulty" };
  if (room.status !== "lobby") return { ok: false, error: "Cannot change during race" };
  if (!["easy", "medium", "hard", "expert"].includes(difficulty))
    return { ok: false, error: "Invalid difficulty" };
  room.difficulty = difficulty;
  return { ok: true, room };
}

export function startGame(
  code: string,
  playerId: string
): { ok: true; room: Room } | { ok: false; error: string } {
  const room = rooms.get(code);
  if (!room) return { ok: false, error: "Room not found" };
  if (room.hostId !== playerId) return { ok: false, error: "Only host can start" };
  if (room.status !== "lobby" && room.status !== "finished") {
    return { ok: false, error: "Race in progress" };
  }
  const puzzle = generate(room.difficulty);
  room.puzzle = puzzle;
  room.status = "countdown";
  room.startsAt = Date.now() + 3000;
  room.startedAt = null;
  for (const p of room.players.values()) {
    p.filled = new Map();
    p.finishedAt = null;
  }
  return { ok: true, room };
}

export function markRacing(code: string): Room | undefined {
  const room = rooms.get(code);
  if (room && room.status === "countdown") {
    room.status = "racing";
    room.startedAt = Date.now();
  }
  return room;
}

export function recordCell(
  code: string,
  playerId: string,
  row: number,
  col: number,
  value: string | null
):
  | { ok: true; room: Room; player: Player }
  | { ok: false; error: string } {
  const room = rooms.get(code);
  if (!room) return { ok: false, error: "Room not found" };
  if (room.status !== "racing") return { ok: false, error: "Race not active" };
  const player = room.players.get(playerId);
  if (!player) return { ok: false, error: "Not in room" };
  if (player.finishedAt != null) return { ok: false, error: "Already finished" };
  if (row < 0 || row > 8 || col < 0 || col > 8) return { ok: false, error: "Bad cell" };
  const puzzle = room.puzzle!;
  const idx = indexOf(row, col);
  if (!isBlank(puzzle.puzzle[idx])) return { ok: false, error: "Given cell" };

  if (value == null) {
    player.filled.delete(idx);
  } else {
    if (!/^[1-9]$/.test(value)) return { ok: false, error: "Bad value" };
    player.filled.set(idx, value);
  }

  return { ok: true, room, player };
}

export function submitBoard(
  code: string,
  playerId: string
):
  | { ok: true; solved: true; room: Room; player: Player; finishedAt: number; elapsedMs: number }
  | { ok: true; solved: false }
  | { ok: false; error: string } {
  const room = rooms.get(code);
  if (!room) return { ok: false, error: "Room not found" };
  if (room.status !== "racing") return { ok: false, error: "Race not active" };
  const player = room.players.get(playerId);
  if (!player) return { ok: false, error: "Not in room" };
  if (player.finishedAt != null) return { ok: false, error: "Already finished" };
  const puzzle = room.puzzle!;
  if (player.filled.size < puzzle.totalBlanks) return { ok: true, solved: false };
  const solved = isFullySolved(puzzle.puzzle, puzzle.solution, player.filled);
  if (!solved) return { ok: true, solved: false };
  const now = Date.now();
  player.finishedAt = now;
  const elapsedMs = room.startedAt ? now - room.startedAt : 0;

  const allDone = [...room.players.values()].every((p) => p.finishedAt != null || p.socketId == null);
  if (allDone) room.status = "finished";

  return { ok: true, solved: true, room, player, finishedAt: now, elapsedMs };
}

export function endRace(
  code: string,
  playerId: string
): { ok: true; room: Room } | { ok: false; error: string } {
  const room = rooms.get(code);
  if (!room) return { ok: false, error: "Room not found" };
  if (room.hostId !== playerId) return { ok: false, error: "Only host can end race" };
  if (room.status !== "racing") return { ok: false, error: "Race not active" };
  room.status = "finished";
  return { ok: true, room };
}

export function toPublicState(room: Room): RoomStatePayload {
  const players: PlayerPublic[] = [];
  for (const p of room.players.values()) {
    players.push({
      id: p.id,
      nickname: p.nickname,
      filledCount: p.filled.size,
      finishedAt: p.finishedAt,
      connected: p.socketId != null,
    });
  }
  return {
    code: room.code,
    hostId: room.hostId,
    status: room.status,
    difficulty: room.difficulty,
    players,
    totalBlanks: room.puzzle?.totalBlanks ?? 0,
    startedAt: room.startedAt,
  };
}

export function standingsFor(room: Room) {
  const startedAt = room.startedAt;
  return [...room.players.values()]
    .sort((a, b) => {
      if (a.finishedAt && b.finishedAt) return a.finishedAt - b.finishedAt;
      if (a.finishedAt) return -1;
      if (b.finishedAt) return 1;
      return b.filled.size - a.filled.size;
    })
    .map((p) => ({
      playerId: p.id,
      nickname: p.nickname,
      filledCount: p.filled.size,
      finishedAt: p.finishedAt,
      elapsedMs: p.finishedAt && startedAt ? p.finishedAt - startedAt : null,
    }));
}
