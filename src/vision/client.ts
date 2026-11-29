"use client";
import * as Comlink from "comlink";
import type { VisionWorkerApi } from "./worker";

let remote: Comlink.Remote<VisionWorkerApi> | null = null;

/** Tek bir vision worker'ı tembel olarak başlatır ve paylaşır. */
export function getVisionWorker(): Comlink.Remote<VisionWorkerApi> {
  if (!remote) {
    const worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module", name: "vision" });
    remote = Comlink.wrap<VisionWorkerApi>(worker);
  }
  return remote;
}

/** Dosyayı EXIF yönü düzeltilmiş ImageBitmap'e çevirir. */
export function fileToBitmap(file: Blob): Promise<ImageBitmap> {
  return createImageBitmap(file, { imageOrientation: "from-image" });
}

export function rawToBitmap(img: { width: number; height: number; data: Uint8ClampedArray }): Promise<ImageBitmap> {
  return createImageBitmap(new ImageData(new Uint8ClampedArray(img.data), img.width, img.height));
}
