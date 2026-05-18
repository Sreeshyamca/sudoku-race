"use client";

type Props = {
  onValue: (value: string | null) => void;
  disabled?: boolean;
};

export default function NumberPad({ onValue, disabled }: Props) {
  const nums = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];
  return (
    <div style={{ display: "grid", gap: 6 }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 6 }}>
        {nums.slice(0, 5).map((n) => (
          <button key={n} disabled={disabled} onClick={() => onValue(n)} style={{ padding: "14px 0", fontSize: 18 }}>
            {n}
          </button>
        ))}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 6 }}>
        {nums.slice(5).map((n) => (
          <button key={n} disabled={disabled} onClick={() => onValue(n)} style={{ padding: "14px 0", fontSize: 18 }}>
            {n}
          </button>
        ))}
        <button disabled={disabled} onClick={() => onValue(null)} style={{ padding: "14px 0" }}>
          ⌫
        </button>
      </div>
    </div>
  );
}
