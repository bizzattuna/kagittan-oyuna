import type { DecodedGrid, GridPoint } from "@/levels/schema";

export type CV = typeof import("@techstark/opencv-js");

export interface RawImage {
  width: number;
  height: number;
  /** RGBA, satır-öncelikli (ImageData ile aynı). */
  data: Uint8ClampedArray;
}

export interface Point {
  x: number;
  y: number;
}

export type StepName =
  | "resize"
  | "detectPaper"
  | "warp"
  | "normalizeLight"
  | "classify"
  | "denoise"
  | "toGrid"
  | "validate";

export interface VisionResult {
  grid: DecodedGrid;
  spawn: GridPoint;
  goal: GridPoint | null;
  /** Kağıdın küçültülmüş girdideki köşeleri: sol-üst, sağ-üst, sağ-alt, sol-alt. */
  corners: Point[];
  paperFound: boolean;
  warnings: string[];
  timings: Partial<Record<StepName, number>>;
  totalMs: number;
  debug?: Partial<Record<"input" | "warped" | "normalized" | "classes", RawImage>>;
}

export interface ProcessOptions {
  /** Elle verilmiş köşeler (küçültülmüş girdi koordinatında). */
  corners?: Point[];
  /** Ara görüntüleri döndür. */
  debug?: boolean;
  /** Sonucu 180° çevir (kağıt ters çekildiyse). */
  rotate180?: boolean;
}
