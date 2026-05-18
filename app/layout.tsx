import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sudoku Race",
  description: "Multiplayer Sudoku race — first to finish wins",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
