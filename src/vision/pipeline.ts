import { defaultVisionConfig, type VisionConfig } from "./config";
import { MatScope } from "./mats";
import { classifyColors } from "./steps/classifyColors";
import { denoiseMask } from "./steps/denoise";
import { detectPaper, landscapeCorners } from "./steps/detectPaper";
import { normalizeLight } from "./steps/normalizeLight";
import { toGrid } from "./steps/toGrid";
import { warpPaper } from "./steps/warp";
import type { CV, Point, ProcessOptions, RawImage, StepName, VisionResult } from "./types";
import { validateLevel } from "./validate";

type Mat = InstanceType<CV["Mat"]>;

const now = () => (typeof performance !== "undefined" ? performance.now() : Date.now());

function toRaw(cv: CV, rgb: Mat, scope: MatScope): RawImage {
  const rgba = scope.mat();
  cv.cvtColor(rgb, rgba, cv.COLOR_RGB2RGBA);
  return { width: rgba.cols, height: rgba.rows, data: new Uint8ClampedArray(rgba.data) };
}

/** Sınıf maskelerini tek renkli görüntüde birleştirir (hata ayıklama için). */
function classesImage(masks: { black: Mat; red: Mat; green: Mat; blue: Mat }): RawImage {
  const w = masks.black.cols;
  const h = masks.black.rows;
  const out = new Uint8ClampedArray(w * h * 4).fill(255);
  const paint = (m: Mat, r: number, g: number, b: number) => {
    const d = m.data;
    for (let i = 0; i < d.length; i++)
      if (d[i]) {
        out[i * 4] = r;
        out[i * 4 + 1] = g;
        out[i * 4 + 2] = b;
      }
  };
  paint(masks.black, 30, 30, 30);
  paint(masks.red, 230, 50, 50);
  paint(masks.green, 40, 180, 80);
  paint(masks.blue, 40, 100, 230);
  return { width: w, height: h, data: out };
}

function looksUpsideDown(g: VisionResult["grid"]): boolean {
  const third = Math.floor(g.rows / 3);
  let top = 0;
  let bottom = 0;
  for (let r = 0; r < third; r++)
    for (let c = 0; c < g.cols; c++) {
      if (g.cells[r * g.cols + c]) top++;
      if (g.cells[(g.rows - 1 - r) * g.cols + c]) bottom++;
    }
  return top > bottom * 1.5 && top - bottom > g.cols / 2;
}

function flipExtraction(ex: ReturnType<typeof toGrid>) {
  const { cols, rows } = ex.grid;
  ex.grid.cells.reverse();
  const flip = (p: { col: number; row: number } | null) => (p ? { col: cols - 1 - p.col, row: rows - 1 - p.row } : null);
  ex.spawn = flip(ex.spawn);
  ex.goal = flip(ex.goal);
}

/**
 * Fotoğraf → oyun grid'i. Saf fonksiyon: cv dışarıdan verilir, böylece hem Web Worker'da
 * hem Node testlerinde aynı kod çalışır.
 */
export function processImage(
  cv: CV,
  input: RawImage,
  opts: ProcessOptions = {},
  cfg: VisionConfig = defaultVisionConfig,
): VisionResult {
  const scope = new MatScope(cv);
  const timings: Partial<Record<StepName, number>> = {};
  const t0 = now();
  let t = t0;
  const lap = (name: StepName) => {
    const n = now();
    timings[name] = Math.round(n - t);
    t = n;
  };

  try {
    // 1. Giriş ve küçültme
    const rgba = scope.track(cv.matFromImageData(input as ImageData));
    const rgbFull = scope.mat();
    cv.cvtColor(rgba, rgbFull, cv.COLOR_RGBA2RGB);
    const scale = Math.min(1, cfg.maxLongEdge / Math.max(rgbFull.cols, rgbFull.rows));
    let rgb = rgbFull;
    if (scale < 1) {
      rgb = scope.mat();
      cv.resize(rgbFull, rgb, new cv.Size(Math.round(rgbFull.cols * scale), Math.round(rgbFull.rows * scale)), 0, 0, cv.INTER_AREA);
    }
    lap("resize");

    // 2. Kağıdı bulma
    const warnings: string[] = [];
    let corners: Point[] | null = opts.corners ?? detectPaper(cv, rgb, scope, cfg.paperMinAreaRatio);
    const paperFound = !!corners;
    if (!corners) {
      warnings.push("Kağıt kenarları bulunamadı; tüm fotoğraf kullanıldı. Köşeleri elle ayarlayabilirsin.");
      corners = [
        { x: 0, y: 0 },
        { x: rgb.cols, y: 0 },
        { x: rgb.cols, y: rgb.rows },
        { x: 0, y: rgb.rows },
      ];
    }
    const ordered = landscapeCorners(corners);
    const wasPortrait = ordered[0] !== corners[0];
    corners = ordered;
    lap("detectPaper");

    // 3. Perspektif düzeltme
    const W = cfg.cols * cfg.cellSize;
    const H = cfg.rows * cfg.cellSize;
    const warped = warpPaper(cv, rgb, corners, W, H, paperFound ? cfg.cropMargin : 0, !!opts.rotate180, scope);
    lap("warp");

    // 4. Işık normalizasyonu
    const norm = normalizeLight(cv, warped, cfg.bgScale, cfg.bgKernel, scope);
    lap("normalizeLight");

    // 5–6. HSV sınıflandırma + siyah için adaptif eşik
    const masks = classifyColors(cv, norm, cfg, scope);
    lap("classify");

    // 7. Gürültü temizleme
    const minArea = W * H * cfg.minBlobAreaRatio;
    denoiseMask(cv, masks.black, minArea, true, scope);
    denoiseMask(cv, masks.red, minArea, false, scope);
    denoiseMask(cv, masks.green, minArea, false, scope);
    denoiseMask(cv, masks.blue, minArea, false, scope);
    lap("denoise");

    // 8. Grid'e indirgeme
    const ex = toGrid(cv, masks, cfg, scope);
    // Dikey çekilmiş kağıtta 90°'nin yönü belirsiz. Zemin genelde altta çizilir:
    // üst üçte birde alt üçte birden belirgin şekilde fazla zemin varsa 180° çevir.
    if (wasPortrait && !opts.rotate180 && looksUpsideDown(ex.grid)) {
      flipExtraction(ex);
      warnings.push("Kağıt ters algılandı ve otomatik çevrildi. Yanlışsa \"Döndür\" ile düzelt.");
    }
    lap("toGrid");

    // 9. Doğrulama
    const v = validateLevel(ex.grid, ex.spawn, ex.goal);
    warnings.push(...v.warnings);
    lap("validate");

    const totalMs = Math.round(now() - t0);
    const result: VisionResult = {
      grid: ex.grid,
      spawn: v.spawn,
      goal: v.goal,
      corners,
      paperFound,
      warnings,
      timings,
      totalMs,
    };
    if (opts.debug) {
      result.debug = {
        input: toRaw(cv, rgb, scope),
        warped: toRaw(cv, warped, scope),
        normalized: toRaw(cv, norm, scope),
        classes: classesImage(masks),
      };
    }
    return result;
  } finally {
    scope.dispose();
  }
}
