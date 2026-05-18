import { getSudoku } from "sudoku-gen";
import type { Difficulty } from "./events";

export type Puzzle = {
  puzzle: string;
  solution: string;
  totalBlanks: number;
  difficulty: Difficulty;
};

export function generate(difficulty: Difficulty = "medium"): Puzzle {
  const s = getSudoku(difficulty);
  const puzzle = normalize(s.puzzle);
  const solution = s.solution;
  let totalBlanks = 0;
  for (const ch of puzzle) if (ch === ".") totalBlanks++;
  return { puzzle, solution, totalBlanks, difficulty };
}

function normalize(p: string): string {
  return p.replace(/-/g, ".");
}

export function indexOf(row: number, col: number): number {
  return row * 9 + col;
}

export function isBlank(ch: string): boolean {
  return ch === "." || ch === "-" || ch === "0";
}

export function isFullySolved(
  puzzle: string,
  solution: string,
  filled: Map<number, string>
): boolean {
  for (let idx = 0; idx < 81; idx++) {
    if (!isBlank(puzzle[idx])) continue;
    const v = filled.get(idx);
    if (v == null) return false;
    if (solution[idx] !== v) return false;
  }
  return true;
}
