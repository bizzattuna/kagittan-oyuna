import type { VisionConfig } from "../config";
import type { MatScope } from "../mats";
import type { CV } from "../types";

type Mat = InstanceType<CV["Mat"]>;

export interface ColorMasks {
  black: Mat;
  red: Mat;
  green: Mat;
  blue: Mat;
  /** Bu fotoğraf için hesaplanan renkli mürekkep doygunluk eşiği. */
  sMin: number;
}

const inHue = (h: number, [lo, hi]: [number, number]) => h >= lo && h <= hi;

/**
 * Normalize edilmiş RGB'yi HSV'ye çevirip her pikseli siyah / kırmızı / yeşil / mavi / kağıt
 * olarak sınıflar. Doygunluk eşiği sabit değil: kağıt piksellerinin S ortalaması + 4σ.
 * Çok koyu pikseller (V < vStrong) doğrudan siyahtır; orta koyulukta olanlar ayrıca gri görüntüde
 * adaptif eşiklemeyle doğrulanır. Renkli mürekkebin V değeri vStrong'un üstünde olmalı.
 */
export function classifyColors(cv: CV, rgb: Mat, cfg: VisionConfig, scope: MatScope): ColorMasks {
  const hsv = scope.mat();
  cv.cvtColor(rgb, hsv, cv.COLOR_RGB2HSV);

  const gray = scope.mat();
  cv.cvtColor(rgb, gray, cv.COLOR_RGB2GRAY);
  const adaptive = scope.mat();
  cv.adaptiveThreshold(
    gray,
    adaptive,
    255,
    cv.ADAPTIVE_THRESH_GAUSSIAN_C,
    cv.THRESH_BINARY_INV,
    cfg.adaptive.blockSize,
    cfg.adaptive.C,
  );

  const n = rgb.rows * rgb.cols;
  const px = hsv.data;
  const ad = adaptive.data;

  // Kağıt istatistiği: parlak ve soluk pikseller.
  let cnt = 0;
  let sum = 0;
  let sum2 = 0;
  for (let i = 0; i < n; i++) {
    const s = px[i * 3 + 1];
    const v = px[i * 3 + 2];
    if (v > 170 && s < 60) {
      cnt++;
      sum += s;
      sum2 += s * s;
    }
  }
  const mean = cnt ? sum / cnt : 10;
  const std = cnt ? Math.sqrt(Math.max(0, sum2 / cnt - mean * mean)) : 5;
  const sMin = Math.round(Math.min(cfg.sMinCeil, Math.max(cfg.sMinFloor, mean + 4 * std)));

  const mk = () => scope.track(cv.Mat.zeros(rgb.rows, rgb.cols, cv.CV_8UC1));
  const black = mk();
  const red = mk();
  const green = mk();
  const blue = mk();
  const bd = black.data;
  const rd = red.data;
  const gd = green.data;
  const ud = blue.data;

  for (let i = 0; i < n; i++) {
    const h = px[i * 3];
    const s = px[i * 3 + 1];
    const v = px[i * 3 + 2];
    // Çok koyu piksellerde doygunluk güvenilmez (gürültü büyür); her zaman siyah say.
    if (v < cfg.black.vStrong) {
      bd[i] = 255;
      continue;
    }
    if (s >= sMin) {
      if (v >= cfg.red.vMin && (inHue(h, cfg.red.hLow) || inHue(h, cfg.red.hHigh))) {
        rd[i] = 255;
        continue;
      }
      if (v >= cfg.green.vMin && inHue(h, cfg.green.h)) {
        gd[i] = 255;
        continue;
      }
      if (v >= cfg.blue.vMin && inHue(h, cfg.blue.h)) {
        ud[i] = 255;
        continue;
      }
    }
    if (s < cfg.black.sMax && v < cfg.black.vMax && ad[i]) bd[i] = 255;
  }
  return { black, red, green, blue, sMin };
}
