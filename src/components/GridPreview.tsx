"use client";
import { useEffect, useRef } from "react";
import { Cell, type DecodedGrid, type GridPoint } from "@/levels/schema";

const COLORS: Record<number, string> = { [Cell.Solid]: "#2b2d42", [Cell.Trap]: "#e63946" };

/** Algılanan grid'i oyundaki renkleriyle gösterir. (Dokunarak düzeltme editörü bunun üstüne kurulacak.) */
export function GridPreview({ grid, spawn, goal }: { grid: DecodedGrid; spawn: GridPoint; goal: GridPoint | null }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const s = 12;
    const c = ref.current!;
    c.width = grid.cols * s;
    c.height = grid.rows * s;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#fdfcf7";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.strokeStyle = "#eee";
    for (let x = 0; x <= grid.cols; x++) ctx.strokeRect(x * s, 0, 0, c.height);
    for (let y = 0; y <= grid.rows; y++) ctx.strokeRect(0, y * s, c.width, 0);
    for (let r = 0; r < grid.rows; r++)
      for (let col = 0; col < grid.cols; col++) {
        const v = grid.cells[r * grid.cols + col];
        if (!v) continue;
        ctx.fillStyle = COLORS[v] ?? "#999";
        ctx.fillRect(col * s, r * s, s, s);
      }
    const dot = (p: GridPoint, color: string) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(p.col * s + s / 2, p.row * s + s / 2, s * 0.7, 0, Math.PI * 2);
      ctx.fill();
    };
    dot(spawn, "#3a86ff");
    if (goal) dot(goal, "#2a9d8f");
  }, [grid, spawn, goal]);
  return (
    <figure style={{ margin: 0 }}>
      <canvas ref={ref} style={{ width: "100%", height: "auto", border: "1px solid #ddd", borderRadius: 6 }} />
      <figcaption style={{ fontSize: 13, color: "#666" }}>5. Oyun grid&apos;i (48 × 32)</figcaption>
    </figure>
  );
}
