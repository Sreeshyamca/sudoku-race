"use client";

import { useEffect, useState } from "react";

export default function Countdown({ startsAt }: { startsAt: number }) {
  const [remaining, setRemaining] = useState(() => Math.max(0, startsAt - Date.now()));

  useEffect(() => {
    const id = setInterval(() => {
      setRemaining(Math.max(0, startsAt - Date.now()));
    }, 100);
    return () => clearInterval(id);
  }, [startsAt]);

  const seconds = Math.ceil(remaining / 1000);
  const display = seconds <= 0 ? "Go!" : String(seconds);

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.5)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 50,
        pointerEvents: "none",
      }}
    >
      <div style={{ fontSize: 120, fontWeight: 800 }}>{display}</div>
    </div>
  );
}
