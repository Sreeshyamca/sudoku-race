"use client";

import { io, Socket } from "socket.io-client";

let socket: Socket | null = null;

export function getSocket(): Socket {
  if (!socket) {
    socket = io({ autoConnect: true, transports: ["websocket", "polling"] });
  }
  return socket;
}

export function resetSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}

const NICK_KEY = "sudokuRace.nickname";
const PID_KEY_PREFIX = "sudokuRace.pid.";

export function setNickname(name: string) {
  try {
    sessionStorage.setItem(NICK_KEY, name);
  } catch {}
}

export function getNickname(): string {
  try {
    return sessionStorage.getItem(NICK_KEY) ?? "";
  } catch {
    return "";
  }
}

export function getPlayerIdFor(code: string): string | undefined {
  try {
    const v = sessionStorage.getItem(PID_KEY_PREFIX + code.toUpperCase());
    return v ?? undefined;
  } catch {
    return undefined;
  }
}

export function setPlayerIdFor(code: string, playerId: string) {
  try {
    sessionStorage.setItem(PID_KEY_PREFIX + code.toUpperCase(), playerId);
  } catch {}
}

export function clearPlayerIdFor(code: string) {
  try {
    sessionStorage.removeItem(PID_KEY_PREFIX + code.toUpperCase());
  } catch {}
}
