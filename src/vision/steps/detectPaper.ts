import type { MatScope } from "../mats";
import type { CV, Point } from "../types";

type Mat = InstanceType<CV["Mat"]>;

/** Dört noktayı sol-üst, sağ-üst, sağ-alt, sol-alt sırasına dizer. */
export function orderCorners(pts: Point[]): Point[] {
  const sum = (p: Point) => p.x + p.y;
  const diff = (p: Point) => p.y - p.x;
  const tl = pts.reduce((a, b) => (sum(b) < sum(a) ? b : a));
  const br = pts.reduce((a, b) => (sum(b) > sum(a) ? b : a));
  const tr = pts.reduce((a, b) => (diff(b) < diff(a) ? b : a));
  const bl = pts.reduce((a, b) => (diff(b) > diff(a) ? b : a));
  return [tl, tr, br, bl];
}

const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/**
 * Kağıdın uzun kenarı her zaman yatay olsun diye köşe sırasını döndürür.
 * Dikey kağıt saat yönünde 90° çevrilir.
 */
export function landscapeCorners(c: Point[]): Point[] {
  const [tl, tr, br, bl] = c;
  const horiz = dist(tl, tr) + dist(bl, br);
  const vert = dist(tl, bl) + dist(tr, br);
  if (horiz >= vert) return c;
  return [bl, tl, tr, br];
}

function quadFromBinary(cv: CV, bin: Mat, imgArea: number, minAreaRatio: number, scope: MatScope): { pts: Point[]; area: number } | null {
  const contours = scope.track(new cv.MatVector());
  const hierarchy = scope.mat();
  cv.findContours(bin, contours, hierarchy, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE);
  let best: Mat | null = null;
  let bestArea = 0;
  for (let i = 0; i < contours.size(); i++) {
    const c = scope.track(contours.get(i));
    const a = cv.contourArea(c);
    if (a > bestArea) {
      bestArea = a;
      best = c;
    }
  }
  // Kontur görüntünün neredeyse tamamıysa kağıt kadrajı dolduruyor ya da eşik başarısız; köşe yok.
  if (!best || bestArea < imgArea * minAreaRatio || bestArea > imgArea * 0.97) return null;

  const hull = scope.mat();
  cv.convexHull(best, hull, false, true);
  const peri = cv.arcLength(hull, true);
  for (const eps of [0.02, 0.03, 0.04, 0.06]) {
    const approx = scope.mat();
    cv.approxPolyDP(hull, approx, eps * peri, true);
    if (approx.rows === 4) {
      const pts: Point[] = [];
      for (let i = 0; i < 4; i++) pts.push({ x: approx.data32S[i * 2], y: approx.data32S[i * 2 + 1] });
      return { pts: orderCorners(pts), area: cv.contourArea(approx) };
    }
  }
  const rect = cv.minAreaRect(best);
  const pts = (cv.RotatedRect as unknown as { points(r: unknown): Point[] }).points(rect);
  return { pts: orderCorners(pts.map((p) => ({ x: p.x, y: p.y }))), area: rect.size.width * rect.size.height };
}

/**
 * Kağıdı bulur. İki aday üretilir ve alanı büyük olan seçilir:
 *  a) Otsu eşik (kağıt masadan parlak),
 *  b) Canny kenarları (sert gölge kağıdı ikiye bölse bile dış kenar sürekli kalır).
 * İkisi de başarısızsa null döner.
 */
export function detectPaper(cv: CV, rgb: Mat, scope: MatScope, minAreaRatio: number): Point[] | null {
  const imgArea = rgb.rows * rgb.cols;
  const gray = scope.mat();
  cv.cvtColor(rgb, gray, cv.COLOR_RGB2GRAY);
  cv.GaussianBlur(gray, gray, new cv.Size(7, 7), 0);
  const k = scope.track(cv.getStructuringElement(cv.MORPH_RECT, new cv.Size(15, 15)));

  const otsu = scope.mat();
  cv.threshold(gray, otsu, 0, 255, cv.THRESH_BINARY + cv.THRESH_OTSU);
  cv.morphologyEx(otsu, otsu, cv.MORPH_CLOSE, k);
  const a = quadFromBinary(cv, otsu, imgArea, minAreaRatio, scope);

  const edges = scope.mat();
  cv.Canny(gray, edges, 25, 75);
  cv.dilate(edges, edges, scope.track(cv.getStructuringElement(cv.MORPH_RECT, new cv.Size(5, 5))));
  cv.morphologyEx(edges, edges, cv.MORPH_CLOSE, k);
  const b = quadFromBinary(cv, edges, imgArea, minAreaRatio, scope);

  const best = [a, b].filter((x): x is NonNullable<typeof x> => !!x).sort((x, y) => y.area - x.area)[0];
  return best ? best.pts : null;
}
