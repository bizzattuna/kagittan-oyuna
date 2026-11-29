import type { MatScope } from "../mats";
import type { CV, Point } from "../types";

type Mat = InstanceType<CV["Mat"]>;

/**
 * Köşeleri width × height tuvale düzleştirir. Hedef köşeler kenar payı kadar dışarı itilir;
 * böylece kağıt kenarı ve masa çıktıda görünmez.
 */
export function warpPaper(
  cv: CV,
  rgb: Mat,
  corners: Point[],
  width: number,
  height: number,
  margin: number,
  rotate180: boolean,
  scope: MatScope,
): Mat {
  const mx = width * margin;
  const my = height * margin;
  const dst = [
    { x: -mx, y: -my },
    { x: width + mx, y: -my },
    { x: width + mx, y: height + my },
    { x: -mx, y: height + my },
  ];
  const src = rotate180 ? [corners[2], corners[3], corners[0], corners[1]] : corners;
  const srcMat = scope.track(cv.matFromArray(4, 1, cv.CV_32FC2, src.flatMap((p) => [p.x, p.y])));
  const dstMat = scope.track(cv.matFromArray(4, 1, cv.CV_32FC2, dst.flatMap((p) => [p.x, p.y])));
  const M = scope.track(cv.getPerspectiveTransform(srcMat, dstMat));
  const out = scope.mat();
  cv.warpPerspective(rgb, out, M, new cv.Size(width, height), cv.INTER_LINEAR, cv.BORDER_REPLICATE);
  return out;
}
