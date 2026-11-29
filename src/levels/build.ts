import { encodeGrid } from "./codec";
import { CELL_SIZE, type DecodedGrid, type GridPoint, type LevelData, levelDataSchema } from "./schema";

export const PIPELINE_VERSION = "vision-0.1.0";

/** Pipeline/editör çıktısından doğrulanmış LevelData üretir. Bitiş yoksa hata fırlatır. */
export function buildLevel(input: {
  grid: DecodedGrid;
  spawn: GridPoint;
  goal: GridPoint | null;
  title?: string;
  processingMs?: number;
  edits?: number;
}): LevelData {
  if (!input.goal) throw new Error("Bitiş noktası olmadan bölüm oluşturulamaz.");
  return levelDataSchema.parse({
    version: 1,
    title: input.title ?? "İsimsiz bölüm",
    createdAt: new Date().toISOString(),
    grid: {
      cols: input.grid.cols,
      rows: input.grid.rows,
      cellSize: CELL_SIZE,
      encoding: "rle-v1",
      data: encodeGrid(input.grid),
    },
    spawn: input.spawn,
    goal: input.goal,
    theme: "default",
    source: { pipeline: PIPELINE_VERSION, processingMs: Math.round(input.processingMs ?? 0), edits: input.edits ?? 0 },
  });
}
