import type { MatScope } from "../mats";
import type { CV } from "../types";

type Mat = InstanceType<CV["Mat"]>;

/**
 * Flat-field ışık normalizasyonu. Her kanal için "boş kağıt" parlaklığı tahmin edilir
 * (küçük ölçekte büyük çekirdekli dilate = çizgileri siler, sonra yumuşatma) ve görüntü
 * bu arka plana bölünür. Sarı ışık ve gölge kanal bazında söner, kağıt ~beyaz olur.
 */
export function normalizeLight(cv: CV, rgb: Mat, bgScale: number, bgKernel: number, scope: MatScope): Mat {
  const small = scope.mat();
  const sw = Math.max(8, Math.round(rgb.cols / bgScale));
  const sh = Math.max(8, Math.round(rgb.rows / bgScale));
  cv.resize(rgb, small, new cv.Size(sw, sh), 0, 0, cv.INTER_AREA);
  const k = scope.track(cv.getStructuringElement(cv.MORPH_ELLIPSE, new cv.Size(bgKernel, bgKernel)));
  cv.dilate(small, small, k);
  cv.GaussianBlur(small, small, new cv.Size(0, 0), bgKernel / 3);
  const bg = scope.mat();
  cv.resize(small, bg, new cv.Size(rgb.cols, rgb.rows), 0, 0, cv.INTER_LINEAR);
  const out = scope.mat();
  cv.divide(rgb, bg, out, 255);
  return out;
}
