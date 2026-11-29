import { Cell, type DecodedGrid, type GridPoint } from "@/levels/schema";

const isFree = (g: DecodedGrid, p: GridPoint) => g.cells[p.row * g.cols + p.col] === Cell.Empty;

/** Nokta bir zeminin/tuzağın içindeyse ilk boş hücreye kadar yukarı iter. */
function liftToFree(g: DecodedGrid, p: GridPoint): GridPoint | null {
  for (let r = p.row; r >= 0; r--) if (isFree(g, { col: p.col, row: r })) return { col: p.col, row: r };
  return null;
}

function firstFreeTopLeft(g: DecodedGrid): GridPoint | null {
  for (let c = 0; c < g.cols; c++) for (let r = 0; r < g.rows; r++) if (isFree(g, { col: c, row: r })) return { col: c, row: r };
  return null;
}

function firstFreeTopRight(g: DecodedGrid): GridPoint | null {
  for (let c = g.cols - 1; c >= 0; c--) for (let r = 0; r < g.rows; r++) if (isFree(g, { col: c, row: r })) return { col: c, row: r };
  return null;
}

export interface Validated {
  spawn: GridPoint;
  goal: GridPoint | null;
  warnings: string[];
}

/**
 * Başlangıç ve bitiş noktalarını oynanabilir hale getirir.
 * - Başlangıç yoksa sol üstteki ilk boş hücreye konur (uyarı).
 * - Bitiş yoksa null kalır; kaydetme engellenir (uyarı).
 * - Bir zeminin içindeyse yukarı itilir.
 */
export function validateLevel(grid: DecodedGrid, spawn: GridPoint | null, goal: GridPoint | null): Validated {
  const warnings: string[] = [];
  let s = spawn;
  if (!s) {
    warnings.push("Mavi başlangıç noktası bulunamadı; sol üste kondu.");
    s = firstFreeTopLeft(grid);
  } else if (!isFree(grid, s)) {
    const lifted = liftToFree(grid, s);
    if (lifted) {
      if (lifted.row !== s.row) warnings.push("Başlangıç noktası bir zeminin içindeydi; yukarı taşındı.");
      s = lifted;
    } else s = firstFreeTopLeft(grid);
  }
  let g = goal;
  if (!g) warnings.push("Yeşil bitiş noktası bulunamadı; bölüm kaydedilemez.");
  else if (!isFree(grid, g)) {
    g = liftToFree(grid, g) ?? firstFreeTopRight(grid);
    warnings.push("Bitiş noktası bir zeminin içindeydi; yukarı taşındı.");
  }
  if (s && g && s.col === g.col && s.row === g.row) warnings.push("Başlangıç ve bitiş aynı hücrede.");
  return { spawn: s ?? { col: 0, row: 0 }, goal: g, warnings };
}

export { firstFreeTopRight };
