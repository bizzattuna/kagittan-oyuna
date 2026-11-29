import { z } from "zod";

/** Hücre kodları. v2'de 3 = trambolin eklenecek. */
export const Cell = {
  Empty: 0,
  Solid: 1,
  Trap: 2,
} as const;
export type CellValue = (typeof Cell)[keyof typeof Cell];

export const GRID_COLS = 48;
export const GRID_ROWS = 32;
export const CELL_SIZE = 24;

const point = z.object({
  col: z.number().int().min(0),
  row: z.number().int().min(0),
});

export const levelDataSchema = z.object({
  version: z.literal(1),
  id: z.string().min(1).max(32).optional(),
  title: z.string().max(60).default("İsimsiz bölüm"),
  createdAt: z.string(),
  grid: z.object({
    cols: z.number().int().min(8).max(128),
    rows: z.number().int().min(8).max(128),
    cellSize: z.number().int().min(8).max(64),
    encoding: z.literal("rle-v1"),
    data: z.string(),
  }),
  spawn: point,
  goal: point,
  theme: z.string().default("default"),
  physics: z
    .object({
      gravity: z.number(),
      jumpVelocity: z.number(),
      runSpeed: z.number(),
    })
    .default({ gravity: 1400, jumpVelocity: -650, runSpeed: 220 }),
  source: z
    .object({
      pipeline: z.string(),
      processingMs: z.number(),
      edits: z.number().int(),
    })
    .optional(),
});

export type LevelData = z.infer<typeof levelDataSchema>;
export type GridPoint = z.infer<typeof point>;

/** Bellekte kullanılan açık grid: satır-öncelikli Uint8Array. */
export interface DecodedGrid {
  cols: number;
  rows: number;
  cells: Uint8Array;
}
