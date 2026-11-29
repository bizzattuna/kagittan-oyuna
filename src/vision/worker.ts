/// <reference lib="webworker" />
import * as Comlink from "comlink";
import { defaultVisionConfig } from "./config";
import { renderPhoto, sampleSpec } from "./dev/synthetic";
import { processImage } from "./pipeline";
import type { CV, ProcessOptions, RawImage, VisionResult } from "./types";
import { unwrapCv } from "./unwrapCv";

let cvPromise: Promise<CV> | null = null;

/** OpenCV.js'i bir kez indirir ve başlatır. Kamera ekranı açılırken çağrılırsa deklanşöre hazır olur. */
function loadCv(): Promise<CV> {
  if (!cvPromise) {
    cvPromise = (async () => {
      const res = await fetch("/opencv/opencv.js");
      if (!res.ok) throw new Error(`opencv.js indirilemedi (${res.status})`);
      const code = await res.text();
      // UMD betiği global kapsamda çalışmalı ki self.cv tanımlansın (dolaylı eval).
      (0, eval)(code);
      return unwrapCv((self as unknown as { cv: unknown }).cv);
    })();
  }
  return cvPromise;
}

function transferables(r: VisionResult): Transferable[] {
  const out: Transferable[] = [r.grid.cells.buffer as ArrayBuffer];
  for (const img of Object.values(r.debug ?? {})) if (img) out.push(img.data.buffer as ArrayBuffer);
  return out;
}

const api = {
  async warmup(): Promise<number> {
    const t = performance.now();
    await loadCv();
    return Math.round(performance.now() - t);
  },

  /** Fotoğrafı küçültüp pipeline'dan geçirir. bitmap bu çağrıyla worker'a devredilir. */
  async process(bitmap: ImageBitmap, opts: ProcessOptions = {}): Promise<VisionResult> {
    const cv = await loadCv();
    const t = performance.now();
    const scale = Math.min(1, defaultVisionConfig.maxLongEdge / Math.max(bitmap.width, bitmap.height));
    const w = Math.round(bitmap.width * scale);
    const h = Math.round(bitmap.height * scale);
    const canvas = new OffscreenCanvas(w, h);
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    ctx.drawImage(bitmap, 0, 0, w, h);
    bitmap.close();
    const img = ctx.getImageData(0, 0, w, h);
    const decodeMs = Math.round(performance.now() - t);
    const r = processImage(cv, img, opts);
    r.timings = { resize: decodeMs + (r.timings.resize ?? 0), ...r.timings };
    r.totalMs += decodeMs;
    return Comlink.transfer(r, transferables(r));
  },

  /** Kağıt fotoğrafı yokken denemek için sentetik bir "çekilmiş fotoğraf" üretir. */
  async samplePhoto(hard = false): Promise<RawImage> {
    const cv = await loadCv();
    const img = renderPhoto(
      cv,
      sampleSpec,
      hard ? { warmth: 0.6, vignette: 0.35, shadow: 0.35, noise: 8 } : { warmth: 0.85 },
    );
    return Comlink.transfer(img, [img.data.buffer as ArrayBuffer]);
  },
};

Comlink.expose(api);
export type VisionWorkerApi = typeof api;
