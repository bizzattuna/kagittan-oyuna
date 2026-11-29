import type { CV } from "./types";

type Mat = InstanceType<CV["Mat"]>;

/**
 * OpenCV.js nesneleri JS çöp toplayıcısına bırakılamaz; elle delete() edilmeli.
 * Pipeline her Mat'ı bir izleyiciye kaydeder ve sonunda hepsini tek seferde siler.
 */
export class MatScope {
  private items: { delete(): void }[] = [];
  constructor(private cv: CV) {}

  mat(): Mat {
    return this.track(new this.cv.Mat());
  }

  track<T extends { delete(): void }>(m: T): T {
    this.items.push(m);
    return m;
  }

  dispose() {
    for (const m of this.items.reverse()) {
      try {
        m.delete();
      } catch {
        /* zaten silinmiş */
      }
    }
    this.items = [];
  }
}
