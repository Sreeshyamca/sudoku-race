export type Difficulty = "easy" | "medium" | "hard" | "expert";

export type PlayerPublic = {
  id: string;
  nickname: string;
  filledCount: number;
  finishedAt: number | null;
  connected: boolean;
};

export type RoomStatus = "lobby" | "countdown" | "racing" | "finished";

export type RoomStatePayload = {
  code: string;
  hostId: string;
  status: RoomStatus;
  difficulty: Difficulty;
  players: PlayerPublic[];
  totalBlanks: number;
  startedAt: number | null;
};

export type CountdownPayload = { startsAt: number };
export type GameStartedPayload = {
  puzzle: string;
  totalBlanks: number;
  startsAt: number;
};
export type ProgressPayload = {
  playerId: string;
  filledCount: number;
  totalBlanks: number;
};
export type PlayerFinishedPayload = {
  playerId: string;
  nickname: string;
  finishedAt: number;
  elapsedMs: number;
};
export type FinishedPayload = {
  standings: {
    playerId: string;
    nickname: string;
    filledCount: number;
    finishedAt: number | null;
    elapsedMs: number | null;
  }[];
};

export type CreateAck =
  | { ok: true; code: string; playerId: string }
  | { ok: false; error: string };

export type JoinAck =
  | { ok: true; playerId: string; isReconnect: boolean }
  | { ok: false; error: string };

export type CellAck = { ok: true } | { ok: false; error: string };

export type SubmitAck =
  | { ok: true; solved: true; finishedAt: number; elapsedMs: number }
  | { ok: true; solved: false }
  | { ok: false; error: string };

export type SetDifficultyAck = { ok: true } | { ok: false; error: string };

export const EV = {
  ROOM_CREATE: "room:create",
  ROOM_JOIN: "room:join",
  ROOM_LEAVE: "room:leave",
  ROOM_STATE: "room:state",
  ROOM_SET_DIFFICULTY: "room:setDifficulty",
  GAME_START: "game:start",
  GAME_COUNTDOWN: "game:countdown",
  GAME_STARTED: "game:started",
  GAME_CELL: "game:cell",
  GAME_PROGRESS: "game:progress",
  GAME_SUBMIT: "game:submit",
  GAME_PLAYER_FINISHED: "game:playerFinished",
  GAME_END: "game:end",
  GAME_FINISHED: "game:finished",
  GAME_PLAY_AGAIN: "game:playAgain",
} as const;
