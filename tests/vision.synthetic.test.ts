import { beforeAll, describe, expect, it } from "vitest";
import { processImage } from "@/vision/pipeline";
import type { CV } from "@/vision/types";
import { loadCv } from "./loadCv";
import { expectedGrid, gridToAscii, occupiedAccuracy, type PhotoOptions, renderPhoto, sampleSpec } from "@/vision/dev/synthetic";

/**
 * Sentetik "altın" set: aynı çizim farklı ışık ve açılarda fotoğraflanmış gibi üretilir.
 * Gerçek kağıt fotoğrafları tests/fixtures/photos altına eklendikçe aynı ölçütlerle test edilecek.
 */
const scenarios: [string, PhotoOptions, number][] = [
  ["temiz ışık", {}, 0.97],
  ["sarı ampul", { warmth: 0.6 }, 0.97],
  ["sarı ışık + gölge + gürültü", { warmth: 0.6, vignette: 0.35, shadow: 0.35, noise: 8 }, 0.95],
  ["sert koşullar", { warmth: 0.5, vignette: 0.5, shadow: 0.45, noise: 14, tilt: 90 }, 0.9],
  ["dik telefon (saat yönü)", { portrait: "cw" }, 0.95],
  ["dik telefon (ters yön)", { portrait: "ccw" }, 0.95],
];

describe("vision pipeline (sentetik fotoğraflar)", () => {
  let cv: CV;
  beforeAll(async () => {
    cv = await loadCv();
  });

  it.each(scenarios)("%s", (_name, photo, minAcc) => {
    const img = renderPhoto(cv, sampleSpec, photo);
    const r = processImage(cv, img);
    const exp = expectedGrid(sampleSpec);
    const acc = occupiedAccuracy(r.grid, exp);
    if (acc < minAcc) console.log(gridToAscii(r.grid));
    expect(r.paperFound).toBe(true);
    expect(acc).toBeGreaterThanOrEqual(minAcc);
    expect(r.goal).not.toBeNull();
    expect(Math.abs(r.spawn.col - sampleSpec.spawn.col)).toBeLessThanOrEqual(1);
    expect(Math.abs(r.spawn.row - sampleSpec.spawn.row)).toBeLessThanOrEqual(1);
    expect(Math.abs(r.goal!.col - sampleSpec.goal.col)).toBeLessThanOrEqual(1);
    expect(Math.abs(r.goal!.row - sampleSpec.goal.row)).toBeLessThanOrEqual(1);
  });

  it("50 ardışık işlemde WASM belleği büyümüyor", () => {
    const img = renderPhoto(cv, sampleSpec, { warmth: 0.7 });
    const heap = () => (cv as unknown as { HEAP8: Int8Array }).HEAP8.length;
    processImage(cv, img);
    const before = heap();
    for (let i = 0; i < 50; i++) processImage(cv, img, { debug: i % 10 === 0 });
    expect(heap()).toBe(before);
  });

  it("kağıt kadrajı dolduruyorsa tüm fotoğrafı kullanıp uyarır", () => {
    const blank = { width: 640, height: 480, data: new Uint8ClampedArray(640 * 480 * 4).fill(245) };
    const r = processImage(cv, blank);
    expect(r.paperFound).toBe(false);
    expect(r.warnings.join(" ")).toMatch(/Kağıt kenarları bulunamadı/);
    expect(r.goal).toBeNull();
  });
});
