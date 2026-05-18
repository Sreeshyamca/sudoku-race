"use client";

import { useEffect } from "react";

type Props = {
  puzzle: string;
  filled: Map<number, string>;
  selected: number | null;
  onSelect: (idx: number | null) => void;
  onCell: (row: number, col: number, value: string | null) => void;
  disabled?: boolean;
};

export default function SudokuBoard({
  puzzle,
  filled,
  selected,
  onSelect,
  onCell,
  disabled,
}: Props) {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (selected == null || disabled) return;
      if (e.key >= "1" && e.key <= "9") {
        const row = Math.floor(selected / 9);
        const col = selected % 9;
        if (puzzle[selected] !== ".") return;
        onCell(row, col, e.key);
      } else if (e.key === "Backspace" || e.key === "Delete" || e.key === "0") {
        const row = Math.floor(selected / 9);
        const col = selected % 9;
        if (puzzle[selected] !== ".") return;
        onCell(row, col, null);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        onSelect(Math.max(0, selected - 9));
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        onSelect(Math.min(80, selected + 9));
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        onSelect(Math.max(0, selected - 1));
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        onSelect(Math.min(80, selected + 1));
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selected, puzzle, onCell, onSelect, disabled]);

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(9, var(--cell, 44px))",
        gridTemplateRows: "repeat(9, var(--cell, 44px))",
        gap: 0,
        background: "#3a3f4b",
        padding: 2,
        borderRadius: 6,
        userSelect: "none",
        touchAction: "manipulation",
      }}
    >
      {Array.from({ length: 81 }).map((_, idx) => {
        const row = Math.floor(idx / 9);
        const col = idx % 9;
        const isGiven = puzzle[idx] !== ".";
        const value = isGiven ? puzzle[idx] : filled.get(idx) ?? "";
        const isSelected = selected === idx;
        const borderRight = (col + 1) % 3 === 0 && col !== 8 ? "2px solid #5a6072" : "1px solid #2a2f3b";
        const borderBottom = (row + 1) % 3 === 0 && row !== 8 ? "2px solid #5a6072" : "1px solid #2a2f3b";
        return (
          <div
            key={idx}
            onClick={() => !disabled && onSelect(idx)}
            style={{
              background: isSelected ? "#3a4a7a" : isGiven ? "#1c1f27" : "#23272f",
              color: isGiven ? "#9aa0ac" : "#e8eaed",
              fontWeight: isGiven ? 600 : 500,
              fontSize: 22,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: disabled || isGiven ? "default" : "pointer",
              borderRight,
              borderBottom,
            }}
          >
            {value}
          </div>
        );
      })}
    </div>
  );
}
