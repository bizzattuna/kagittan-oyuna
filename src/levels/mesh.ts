import type { DecodedGrid } from "./schema";

export interface CellRect {
  col: number;
  row: number;
  w: number;
  h: number;
  value: number;
}

/**
 * Greedy meshing: aynı değerdeki komşu hücreleri en az sayıda dikdörtgene birleştirir.
 * Önce yatay koşu, sonra aynı genişlikte aşağı doğru büyütme.
 * Tilemap ile gerekmez; Matter.js'e geçişte ve çizim optimizasyonunda kullanılır.
 */
export function greedyMesh(grid: DecodedGrid, value: number): CellRect[] {
  const { cols, rows, cells } = grid;
  const used = new Uint8Array(cells.length);
  const out: CellRect[] = [];
  const hit = (c: number, r: number) => cells[r * cols + c] === value && !used[r * cols + c];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (!hit(c, r)) continue;
      let w = 1;
      while (c + w < cols && hit(c + w, r)) w++;
      let h = 1;
      outer: while (r + h < rows) {
        for (let x = c; x < c + w; x++) if (!hit(x, r + h)) break outer;
        h++;
      }
      for (let y = r; y < r + h; y++) used.fill(1, y * cols + c, y * cols + c + w);
      out.push({ col: c, row: r, w, h, value });
    }
  }
  return out;
}
