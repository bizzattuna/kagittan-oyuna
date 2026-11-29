import type { DecodedGrid } from "./schema";

/**
 * Satır satır çalışma uzunluğu kodlaması.
 * Biçim: satırlar ";" ile, koşular "," ile ayrılır; koşu = "<uzunluk>x<değer>".
 * Örnek: "48x0;6x0,10x1,32x0"
 */
export function encodeGrid(grid: DecodedGrid): string {
  const rows: string[] = [];
  for (let r = 0; r < grid.rows; r++) {
    const runs: string[] = [];
    let prev = grid.cells[r * grid.cols];
    let len = 0;
    for (let c = 0; c < grid.cols; c++) {
      const v = grid.cells[r * grid.cols + c];
      if (v === prev) len++;
      else {
        runs.push(`${len}x${prev}`);
        prev = v;
        len = 1;
      }
    }
    runs.push(`${len}x${prev}`);
    rows.push(runs.join(","));
  }
  return rows.join(";");
}

export function decodeGrid(data: string, cols: number, rows: number): DecodedGrid {
  const cells = new Uint8Array(cols * rows);
  const lines = data.split(";");
  if (lines.length !== rows) throw new Error(`RLE satır sayısı ${lines.length}, beklenen ${rows}`);
  lines.forEach((line, r) => {
    let c = 0;
    for (const run of line.split(",")) {
      const m = /^(\d+)x(\d+)$/.exec(run);
      if (!m) throw new Error(`Geçersiz RLE koşusu: "${run}"`);
      const len = Number(m[1]);
      const v = Number(m[2]);
      if (c + len > cols) throw new Error(`Satır ${r} taşıyor`);
      cells.fill(v, r * cols + c, r * cols + c + len);
      c += len;
    }
    if (c !== cols) throw new Error(`Satır ${r} uzunluğu ${c}, beklenen ${cols}`);
  });
  return { cols, rows, cells };
}
