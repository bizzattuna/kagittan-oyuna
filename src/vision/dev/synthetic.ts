import { Cell, type DecodedGrid, type GridPoint } from "@/levels/schema";
import type { CV, RawImage } from "@/vision/types";

/**
 * Hücre biriminde tanımlı yapay bir bölüm "çizer", sonra onu masa üstünde, eğik, sarı ışıkta
 * ve gölgeli çekilmiş bir fotoğrafa dönüştürür. Beklenen grid de aynı tanımdan üretilir.
 */
export interface SyntheticSpec {
  /** Dolu siyah dikdörtgenler (hücre birimi). */
  solids: { col: number; row: number; w: number; h: number }[];
  /** İnce kalem çizgisiyle çizilmiş yatay platformlar (tek hücre satırı). */
  lines: { col: number; row: number; w: number }[];
  traps: { col: number; row: number; w: number; h: number }[];
  spawn: GridPoint;
  goal: GridPoint;
}

export const sampleSpec: SyntheticSpec = {
  solids: [
    { col: 0, row: 30, w: 20, h: 2 },
    { col: 26, row: 30, w: 22, h: 2 },
    { col: 40, row: 18, w: 3, h: 12 },
  ],
  lines: [
    { col: 6, row: 25, w: 10 },
    { col: 18, row: 20, w: 9 },
    { col: 30, row: 15, w: 12 },
  ],
  traps: [
    { col: 20, row: 30, w: 6, h: 2 },
    { col: 33, row: 29, w: 3, h: 1 },
  ],
  spawn: { col: 3, row: 27 },
  goal: { col: 36, row: 13 },
};

export function expectedGrid(spec: SyntheticSpec, cols = 48, rows = 32): DecodedGrid {
  const cells = new Uint8Array(cols * rows);
  const fill = (c: number, r: number, w: number, h: number, v: number) => {
    for (let y = r; y < r + h; y++) for (let x = c; x < c + w; x++) cells[y * cols + x] = v;
  };
  spec.solids.forEach((s) => fill(s.col, s.row, s.w, s.h, Cell.Solid));
  spec.lines.forEach((l) => fill(l.col, l.row, l.w, 1, Cell.Solid));
  spec.traps.forEach((t) => fill(t.col, t.row, t.w, t.h, Cell.Trap));
  return { cols, rows, cells };
}

export interface PhotoOptions {
  /** Sarı ışık: mavi kanal çarpanı (1 = yok). */
  warmth?: number;
  /** Sol-üstten sağ-alta parlaklık düşüşü (0–1). */
  vignette?: number;
  /** Yarım gölge: sağ yarının karartma oranı (0–1). */
  shadow?: number;
  /** Kağıt köşelerinin rastgele kayması (piksel). */
  tilt?: number;
  noise?: number;
  /** Telefon dik tutulmuş gibi fotoğrafı 90° döndür ("cw" saat yönü). */
  portrait?: "cw" | "ccw";
}

/** Kalem rengi: gerçek keçeli kalemlere yakın, tam doygun olmayan tonlar. */
const INK = {
  black: [35, 35, 40, 255],
  red: [205, 45, 50, 255],
  green: [40, 150, 70, 255],
  blue: [35, 80, 190, 255],
};

export function renderPhoto(cv: CV, spec: SyntheticSpec, o: PhotoOptions = {}, cell = 24, cols = 48, rows = 32): RawImage {
  const W = cols * cell;
  const H = rows * cell;
  const mx = Math.round(W * 0.02);
  const my = Math.round(H * 0.02);
  const paper = new cv.Mat(H + 2 * my, W + 2 * mx, cv.CV_8UC4, new cv.Scalar(246, 244, 238, 255));
  const rect = (c: number, r: number, w: number, h: number, color: number[]) =>
    cv.rectangle(
      paper,
      new cv.Point(mx + c * cell, my + r * cell),
      new cv.Point(mx + (c + w) * cell - 1, my + (r + h) * cell - 1),
      new cv.Scalar(...color),
      cv.FILLED,
    );
  spec.solids.forEach((s) => rect(s.col, s.row, s.w, s.h, INK.black));
  spec.traps.forEach((t) => rect(t.col, t.row, t.w, t.h, INK.red));
  spec.lines.forEach((l) => {
    const y = my + l.row * cell + cell / 2;
    cv.line(paper, new cv.Point(mx + l.col * cell + 3, y), new cv.Point(mx + (l.col + l.w) * cell - 4, y), new cv.Scalar(...INK.black), 6);
  });
  const dot = (p: GridPoint, color: number[]) =>
    cv.circle(paper, new cv.Point(mx + p.col * cell + cell / 2, my + p.row * cell + cell / 2), cell * 0.8, new cv.Scalar(...color), cv.FILLED);
  dot(spec.spawn, INK.blue);
  dot(spec.goal, INK.green);

  // Masa + perspektif
  const PW = 1600;
  const PH = 1200;
  const t = o.tilt ?? 40;
  const jitter = (k: number) => ((Math.sin(k * 12.9898) * 43758.5453) % 1) * t;
  const dst = [
    [160 + jitter(1), 170 + jitter(2)],
    [1440 + jitter(3), 130 + jitter(4)],
    [1490 + jitter(5), 1060 + jitter(6)],
    [120 + jitter(7), 1020 + jitter(8)],
  ];
  const src = cv.matFromArray(4, 1, cv.CV_32FC2, [0, 0, paper.cols, 0, paper.cols, paper.rows, 0, paper.rows]);
  const dstM = cv.matFromArray(4, 1, cv.CV_32FC2, dst.flat());
  const M = cv.getPerspectiveTransform(src, dstM);
  const photo = new cv.Mat(PH, PW, cv.CV_8UC4, new cv.Scalar(120, 95, 75, 255));
  cv.warpPerspective(paper, photo, M, new cv.Size(PW, PH), cv.INTER_LINEAR, cv.BORDER_TRANSPARENT);

  // Işık: sıcak ton, eğimli aydınlatma, yarım gölge, gürültü
  const d = photo.data;
  const warm = o.warmth ?? 1;
  const vig = o.vignette ?? 0;
  const sh = o.shadow ?? 0;
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 2;
  for (let y = 0; y < PH; y++)
    for (let x = 0; x < PW; x++) {
      const i = (y * PW + x) * 4;
      let k = 1 - vig * ((x / PW + y / PH) / 2);
      if (x > PW * 0.55) k *= 1 - sh;
      const n = (o.noise ?? 0) * rnd();
      d[i] = Math.max(0, Math.min(255, d[i] * k + n));
      d[i + 1] = Math.max(0, Math.min(255, d[i + 1] * k * (warm < 1 ? (1 + warm) / 2 : 1) + n));
      d[i + 2] = Math.max(0, Math.min(255, d[i + 2] * k * warm + n));
    }
  let final = photo;
  if (o.portrait) {
    final = new cv.Mat();
    cv.rotate(photo, final, o.portrait === "cw" ? cv.ROTATE_90_CLOCKWISE : cv.ROTATE_90_COUNTERCLOCKWISE);
  }
  const out: RawImage = { width: final.cols, height: final.rows, data: new Uint8ClampedArray(final.data) };
  [paper, src, dstM, M, photo].forEach((m) => m.delete());
  if (final !== photo) final.delete();
  return out;
}

export function cellAccuracy(a: DecodedGrid, b: DecodedGrid) {
  let same = 0;
  for (let i = 0; i < a.cells.length; i++) if (a.cells[i] === b.cells[i]) same++;
  return same / a.cells.length;
}

/** Yalnızca dolu (zemin veya tuzak) hücreler üzerinden isabet: boş alan oranı şişirmesin. */
export function occupiedAccuracy(actual: DecodedGrid, expected: DecodedGrid) {
  let tp = 0;
  let total = 0;
  for (let i = 0; i < expected.cells.length; i++) {
    if (expected.cells[i] || actual.cells[i]) {
      total++;
      if (expected.cells[i] === actual.cells[i]) tp++;
    }
  }
  return total ? tp / total : 1;
}

export function gridToAscii(g: DecodedGrid) {
  const ch = [".", "#", "^"];
  let s = "";
  for (let r = 0; r < g.rows; r++) {
    for (let c = 0; c < g.cols; c++) s += ch[g.cells[r * g.cols + c]] ?? "?";
    s += "\n";
  }
  return s;
}
