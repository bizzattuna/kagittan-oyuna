import { CELL_SIZE, GRID_COLS, GRID_ROWS } from "@/levels/schema";

/**
 * Pipeline'ın tüm ayarları tek yerde. /debug sayfası bunları canlı değiştirebilir.
 * HSV değerleri OpenCV ölçeğinde: H 0–180, S ve V 0–255.
 */
export const defaultVisionConfig = {
  /** Girdi bu uzun kenara küçültülür. */
  maxLongEdge: 1280,
  cols: GRID_COLS,
  rows: GRID_ROWS,
  cellSize: CELL_SIZE,
  /** Düzleştirilmiş kağıdın kenarlarından kırpılacak pay (oran). */
  cropMargin: 0.02,
  /** Kağıt konturu görüntünün en az bu oranı kadar olmalı. */
  paperMinAreaRatio: 0.2,
  /** Işık normalizasyonu: arka plan tahmini 1/bgScale ölçekte, bu çekirdekle yapılır. */
  bgScale: 8,
  bgKernel: 21,
  /** Renkli mürekkep için doygunluk eşiği, kağıt istatistiğinden hesaplanır ve bu aralığa sıkıştırılır. */
  sMinFloor: 35,
  sMinCeil: 90,
  black: { sMax: 90, vMax: 95, vStrong: 60 },
  red: { hLow: [0, 10] as [number, number], hHigh: [165, 180] as [number, number], vMin: 60 },
  green: { h: [38, 85] as [number, number], vMin: 60 },
  blue: { h: [95, 130] as [number, number], vMin: 60 },
  adaptive: { blockSize: 31, C: 12 },
  /** Bu orandan küçük lekeler gürültü sayılır (görüntü alanına oranla). */
  minBlobAreaRatio: 0.0005,
  /** Hücre doluluk eşikleri. */
  fill: { solid: 0.12, trap: 0.2 },
};

export type VisionConfig = typeof defaultVisionConfig;
