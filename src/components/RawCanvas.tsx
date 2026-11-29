"use client";
import { useEffect, useRef } from "react";
import type { Point, RawImage } from "@/vision/types";

/** Pipeline'ın ara görüntüsünü çizer; istenirse kağıt köşelerini üstüne işaretler. */
export function RawCanvas({ image, corners, label }: { image: RawImage; corners?: Point[]; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!;
    c.width = image.width;
    c.height = image.height;
    const ctx = c.getContext("2d")!;
    ctx.putImageData(new ImageData(new Uint8ClampedArray(image.data), image.width, image.height), 0, 0);
    if (corners?.length === 4) {
      ctx.strokeStyle = "#00e5ff";
      ctx.lineWidth = Math.max(3, image.width / 200);
      ctx.beginPath();
      corners.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.closePath();
      ctx.stroke();
      ctx.fillStyle = "#00e5ff";
      ctx.font = `${Math.round(image.width / 30)}px sans-serif`;
      ["SÜ", "SĞÜ", "SĞA", "SA"].forEach((t, i) => ctx.fillText(t, corners[i].x + 6, corners[i].y + 24));
    }
  }, [image, corners]);
  return (
    <figure style={{ margin: 0 }}>
      <canvas ref={ref} style={{ width: "100%", height: "auto", border: "1px solid #ddd", borderRadius: 6 }} />
      <figcaption style={{ fontSize: 13, color: "#666" }}>{label}</figcaption>
    </figure>
  );
}
