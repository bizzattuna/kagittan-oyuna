import type { MatScope } from "../mats";
import type { CV } from "../types";

type Mat = InstanceType<CV["Mat"]>;

/** Alanı minArea'dan küçük bağlı bileşenleri siler (yerinde). */
export function removeSmallBlobs(cv: CV, mask: Mat, minArea: number, scope: MatScope) {
  const labels = scope.mat();
  const stats = scope.mat();
  const cents = scope.mat();
  const count = cv.connectedComponentsWithStats(mask, labels, stats, cents, 8, cv.CV_32S);
  const keep = new Uint8Array(count);
  for (let i = 1; i < count; i++) keep[i] = stats.intAt(i, cv.CC_STAT_AREA) >= minArea ? 1 : 0;
  const ld = labels.data32S;
  const md = mask.data;
  for (let i = 0; i < ld.length; i++) if (ld[i] && !keep[ld[i]]) md[i] = 0;
}

/**
 * OPEN 3×3 (toz, kalem sıçraması), CLOSE 5×5 (kesik çizgileri birleştir),
 * küçük lekeleri at. thicken: ince kalem çizgisi için ek bir dilate.
 */
export function denoiseMask(cv: CV, mask: Mat, minArea: number, thicken: boolean, scope: MatScope) {
  const k3 = scope.track(cv.getStructuringElement(cv.MORPH_RECT, new cv.Size(3, 3)));
  const k5 = scope.track(cv.getStructuringElement(cv.MORPH_ELLIPSE, new cv.Size(5, 5)));
  cv.morphologyEx(mask, mask, cv.MORPH_OPEN, k3);
  cv.morphologyEx(mask, mask, cv.MORPH_CLOSE, k5);
  removeSmallBlobs(cv, mask, minArea, scope);
  if (thicken) cv.dilate(mask, mask, k3);
}

/** En büyük bileşenin ağırlık merkezi (piksel) ya da null. */
export function largestBlobCentroid(cv: CV, mask: Mat, scope: MatScope): { x: number; y: number } | null {
  const labels = scope.mat();
  const stats = scope.mat();
  const cents = scope.mat();
  const count = cv.connectedComponentsWithStats(mask, labels, stats, cents, 8, cv.CV_32S);
  let best = 0;
  let bestArea = 0;
  for (let i = 1; i < count; i++) {
    const a = stats.intAt(i, cv.CC_STAT_AREA);
    if (a > bestArea) {
      bestArea = a;
      best = i;
    }
  }
  if (!best) return null;
  return { x: cents.doubleAt(best, 0), y: cents.doubleAt(best, 1) };
}
