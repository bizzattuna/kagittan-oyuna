import { describe, expect, it } from "vitest";
import { buildLevel } from "@/levels/build";
import { decodeGrid, encodeGrid } from "@/levels/codec";
import { greedyMesh } from "@/levels/mesh";
import { Cell, levelDataSchema } from "@/levels/schema";
import { validateLevel } from "@/vision/validate";
import { expectedGrid, sampleSpec } from "@/vision/dev/synthetic";

describe("RLE codec", () => {
  it("gidiş-dönüş kayıpsız", () => {
    const g = expectedGrid(sampleSpec);
    const s = encodeGrid(g);
    expect(decodeGrid(s, g.cols, g.rows).cells).toEqual(g.cells);
    expect(s.length).toBeLessThan(2048);
  });
  it("bozuk veriyi reddeder", () => {
    expect(() => decodeGrid("3x0", 4, 1)).toThrow();
    expect(() => decodeGrid("4x0;4x0", 4, 1)).toThrow();
    expect(() => decodeGrid("2y0,2x0", 4, 1)).toThrow();
  });
});

describe("greedy mesh", () => {
  it("dolu hücreleri eksiksiz ve çakışmasız kapsar", () => {
    const g = expectedGrid(sampleSpec);
    const rects = greedyMesh(g, Cell.Solid);
    const covered = new Uint8Array(g.cells.length);
    for (const r of rects)
      for (let y = r.row; y < r.row + r.h; y++)
        for (let x = r.col; x < r.col + r.w; x++) covered[y * g.cols + x]++;
    for (let i = 0; i < g.cells.length; i++) expect(covered[i]).toBe(g.cells[i] === Cell.Solid ? 1 : 0);
    expect(rects.length).toBeLessThan(15);
  });
});

describe("doğrulama", () => {
  it("zeminin içindeki başlangıcı yukarı iter", () => {
    const g = expectedGrid(sampleSpec);
    const v = validateLevel(g, { col: 2, row: 31 }, { col: 36, row: 10 });
    expect(v.spawn).toEqual({ col: 2, row: 29 });
    expect(v.warnings.length).toBe(1);
  });
  it("bitiş yoksa uyarır ve buildLevel reddeder", () => {
    const g = expectedGrid(sampleSpec);
    const v = validateLevel(g, null, null);
    expect(v.goal).toBeNull();
    expect(v.warnings.length).toBe(2);
    expect(() => buildLevel({ grid: g, spawn: v.spawn, goal: v.goal })).toThrow();
  });
  it("buildLevel şemaya uygun JSON üretir", () => {
    const g = expectedGrid(sampleSpec);
    const lvl = buildLevel({ grid: g, spawn: sampleSpec.spawn, goal: sampleSpec.goal });
    expect(levelDataSchema.parse(JSON.parse(JSON.stringify(lvl)))).toEqual(lvl);
    expect(JSON.stringify(lvl).length).toBeLessThan(2500);
  });
});
