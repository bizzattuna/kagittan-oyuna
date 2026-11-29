import { Cell, type DecodedGrid, type GridPoint } from "@/levels/schema";
import type { VisionConfig } from "../config";
import type { MatScope } from "../mats";
import type { CV } from "../types";
import type { ColorMasks } from "./classifyColors";
import { largestBlobCentroid } from "./denoise";

type Mat = InstanceType<CV["Mat"]>;

interface CellStats {
  /** Doluluk oranı 0–1. */
  cov: Float32Array;
  /** Mürekkebin kenar şeritlerindeki payı (sol, sağ, üst, alt), 0–1. */
  edge: [Float32Array, Float32Array, Float32Array, Float32Array];
}

/** Her hücre için doluluk ve kenar şeridi istatistiği (tek geçiş, O(piksel)). */
function cellStats(mask: Mat, cols: number, rows: number, strip: number): CellStats {
  const w = mask.cols;
  const h = mask.rows;
  const cw = w / cols;
  const ch = h / rows;
  const n = cols * rows;
  const total = new Float32Array(n);
  const l = new Float32Array(n);
  const r = new Float32Array(n);
  const t = new Float32Array(n);
  const b = new Float32Array(n);
  const d = mask.data;
  for (let y = 0; y < h; y++) {
    const row = Math.min(rows - 1, Math.floor(y / ch));
    const ly = y - row * ch;
    for (let x = 0; x < w; x++) {
      if (!d[y * w + x]) continue;
      const col = Math.min(cols - 1, Math.floor(x / cw));
      const lx = x - col * cw;
      const i = row * cols + col;
      total[i]++;
      if (lx < strip) l[i]++;
      if (lx >= cw - strip) r[i]++;
      if (ly < strip) t[i]++;
      if (ly >= ch - strip) b[i]++;
    }
  }
  const area = cw * ch;
  const cov = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    cov[i] = total[i] / area;
    if (total[i]) {
      l[i] /= total[i];
      r[i] /= total[i];
      t[i] /= total[i];
      b[i] /= total[i];
    }
  }
  return { cov, edge: [l, r, t, b] };
}

/**
 * Hücreyi eşikle doldurur, ama "taşma"yı ayıklar: dolu bir bloğun kenarı perspektif ve
 * bulanıklık yüzünden komşu hücreye birkaç piksel taşar. Düşük dolulukta bir hücrenin
 * mürekkebinin neredeyse tamamı, güçlü dolu bir komşuya bakan kenar şeridindeyse o hücre boş sayılır.
 * İnce kalem çizgileri (hücrenin ortasından geçen) etkilenmez.
 */
function classifyCells(s: CellStats, cols: number, rows: number, threshold: number): Uint8Array {
  const out = new Uint8Array(cols * rows);
  const STRONG = 0.6;
  const WEAK = 0.4;
  const BLEED = 0.8;
  const strong = (c: number, r: number) => c >= 0 && r >= 0 && c < cols && r < rows && s.cov[r * cols + c] >= STRONG;
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      const v = s.cov[i];
      if (v < threshold) continue;
      if (v < WEAK) {
        const [l, rt, t, b] = s.edge;
        const bleed =
          (strong(c - 1, r) && l[i] >= BLEED) ||
          (strong(c + 1, r) && rt[i] >= BLEED) ||
          (strong(c, r - 1) && t[i] >= BLEED) ||
          (strong(c, r + 1) && b[i] >= BLEED);
        if (bleed) continue;
      }
      out[i] = 1;
    }
  return out;
}

export interface GridExtraction {
  grid: DecodedGrid;
  spawn: GridPoint | null;
  goal: GridPoint | null;
}

export function toGrid(cv: CV, masks: ColorMasks, cfg: VisionConfig, scope: MatScope): GridExtraction {
  const { cols, rows } = cfg;
  const strip = Math.max(2, Math.round(cfg.cellSize / 4));
  const solid = classifyCells(cellStats(masks.black, cols, rows, strip), cols, rows, cfg.fill.solid);
  const trap = classifyCells(cellStats(masks.red, cols, rows, strip), cols, rows, cfg.fill.trap);
  const cells = new Uint8Array(cols * rows);
  for (let i = 0; i < cells.length; i++) {
    if (trap[i]) cells[i] = Cell.Trap;
    else if (solid[i]) cells[i] = Cell.Solid;
  }
  const w = masks.black.cols;
  const h = masks.black.rows;
  const toCell = (p: { x: number; y: number } | null): GridPoint | null =>
    p
      ? {
          col: Math.min(cols - 1, Math.max(0, Math.floor((p.x / w) * cols))),
          row: Math.min(rows - 1, Math.max(0, Math.floor((p.y / h) * rows))),
        }
      : null;
  return {
    grid: { cols, rows, cells },
    spawn: toCell(largestBlobCentroid(cv, masks.blue, scope)),
    goal: toCell(largestBlobCentroid(cv, masks.green, scope)),
  };
}
