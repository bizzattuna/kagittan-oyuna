import type { CV } from "./types";

/**
 * OpenCV.js modülü hazır olduğunda gerçek `cv` nesnesini döndürür.
 * Emscripten modülü kendisiyle çözülen bir `then` taşır; doğrudan `await` edilirse sonsuz
 * döngüye girer. Bu yüzden `then` çağrılıp silinir.
 */
export function unwrapCv(mod: unknown): Promise<CV> {
  const m = mod as Record<string, unknown> & { then?: (cb: (x: unknown) => void) => void };
  if (m instanceof Promise) return (m as Promise<unknown>).then(unwrapCv);
  if (m.Mat) return Promise.resolve(m as unknown as CV);
  return new Promise((resolve) => {
    if (typeof m.then === "function") {
      m.then((ready) => {
        const r = ready as Record<string, unknown>;
        delete r.then;
        resolve(r as unknown as CV);
      });
    } else {
      m.onRuntimeInitialized = () => resolve(m as unknown as CV);
    }
  });
}
