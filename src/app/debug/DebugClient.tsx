"use client";
import * as Comlink from "comlink";
import { useCallback, useEffect, useMemo, useState } from "react";
import { GameView } from "@/components/GameView";
import { GridPreview } from "@/components/GridPreview";
import { RawCanvas } from "@/components/RawCanvas";
import { buildLevel } from "@/levels/build";
import type { LevelData } from "@/levels/schema";
import { fileToBitmap, getVisionWorker, rawToBitmap } from "@/vision/client";
import type { RawImage, VisionResult } from "@/vision/types";
import { firstFreeTopRight } from "@/vision/validate";
import styles from "./debug.module.css";

type Source = { kind: "file"; file: Blob } | { kind: "raw"; image: RawImage };

const STEP_LABELS: Record<string, string> = {
  resize: "Okuma + küçültme",
  detectPaper: "Kağıdı bulma",
  warp: "Perspektif",
  normalizeLight: "Işık normalizasyonu",
  classify: "HSV sınıflandırma",
  denoise: "Gürültü temizleme",
  toGrid: "Grid'e indirgeme",
  validate: "Doğrulama",
};

export function DebugClient() {
  const [cvMs, setCvMs] = useState<number | null>(null);
  const [cvError, setCvError] = useState<string | null>(null);
  const [source, setSource] = useState<Source | null>(null);
  const [rotate180, setRotate180] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<VisionResult | null>(null);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // OpenCV.js'i sayfa açılır açılmaz arka planda yükle.
  useEffect(() => {
    getVisionWorker()
      .warmup()
      .then(setCvMs)
      .catch((e) => setCvError(String(e)));
  }, []);

  const run = useCallback(async (src: Source, rot: boolean) => {
    setBusy(true);
    setError(null);
    try {
      const bitmap = src.kind === "file" ? await fileToBitmap(src.file) : await rawToBitmap(src.image);
      const w = getVisionWorker();
      const r = await w.process(Comlink.transfer(bitmap, [bitmap]), { debug: true, rotate180: rot });
      setResult(r);
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  }, []);

  const onFile = (f: File | undefined) => {
    if (!f) return;
    const s: Source = { kind: "file", file: f };
    setSource(s);
    setRotate180(false);
    run(s, false);
  };

  const onSample = async (hard: boolean) => {
    setBusy(true);
    const img = await getVisionWorker().samplePhoto(hard);
    const s: Source = { kind: "raw", image: img };
    setSource(s);
    setRotate180(false);
    run(s, false);
  };

  const level: { data: LevelData; fallbackGoal: boolean } | null = useMemo(() => {
    if (!result) return null;
    const goal = result.goal ?? firstFreeTopRight(result.grid);
    if (!goal) return null;
    return {
      data: buildLevel({ grid: result.grid, spawn: result.spawn, goal, processingMs: result.totalMs }),
      fallbackGoal: !result.goal,
    };
  }, [result]);

  const json = level ? JSON.stringify(level.data, null, 2) : "";

  return (
    <main className={styles.main}>
      <h1>Görüntü işleme testi</h1>
      <p className={styles.muted}>
        Beyaz kağıda keçeli kalemle çiz: <b>siyah</b> zemin, <b>kırmızı</b> tuzak, <b>yeşil</b> bitiş, <b>mavi</b> başlangıç.
        Kağıdın tamamı kadrajda olsun.
      </p>
      <p className={styles.muted}>
        OpenCV.js:{" "}
        {cvError ? <span className={styles.err}>{cvError}</span> : cvMs === null ? "yükleniyor…" : `hazır (${cvMs} ms)`}
      </p>

      <div className={styles.actions}>
        <label className={styles.primary}>
          📷 Fotoğraf çek / seç
          <input type="file" accept="image/*" capture="environment" hidden onChange={(e) => onFile(e.target.files?.[0])} />
        </label>
        <button onClick={() => onSample(false)} disabled={busy || cvMs === null}>
          Örnek fotoğraf
        </button>
        <button onClick={() => onSample(true)} disabled={busy || cvMs === null}>
          Örnek (sarı ışık + gölge)
        </button>
        {source && (
          <button
            disabled={busy}
            onClick={() => {
              setRotate180(!rotate180);
              run(source, !rotate180);
            }}
          >
            ↻ Döndür
          </button>
        )}
      </div>

      {busy && <p>İşleniyor…</p>}
      {error && <p className={styles.err}>{error}</p>}

      {result && (
        <>
          <section className={styles.summary}>
            <div>
              <b>Toplam: {result.totalMs} ms</b> {result.paperFound ? "· kağıt bulundu" : "· kağıt bulunamadı"}
              <table className={styles.timings}>
                <tbody>
                  {Object.entries(result.timings).map(([k, v]) => (
                    <tr key={k}>
                      <td>{STEP_LABELS[k] ?? k}</td>
                      <td>{v} ms</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div>
              {result.warnings.length > 0 && (
                <ul className={styles.warn}>
                  {result.warnings.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              )}
              {level && (
                <button className={styles.play} onClick={() => setPlaying(true)}>
                  ▶ Oyna
                </button>
              )}
              {level?.fallbackGoal && <p className={styles.muted}>Test için bitiş sağ üste kondu.</p>}
            </div>
          </section>

          <section className={styles.grid}>
            {result.debug?.input && <RawCanvas image={result.debug.input} corners={result.corners} label="1. Girdi ve kağıt köşeleri" />}
            {result.debug?.warped && <RawCanvas image={result.debug.warped} label="2. Perspektif düzeltilmiş" />}
            {result.debug?.normalized && <RawCanvas image={result.debug.normalized} label="3. Işık normalize" />}
            {result.debug?.classes && <RawCanvas image={result.debug.classes} label="4. Renk sınıfları" />}
            <GridPreview grid={result.grid} spawn={result.spawn} goal={result.goal} />
          </section>

          {level && (
            <details className={styles.json}>
              <summary>Bölüm JSON&apos;u ({new Blob([JSON.stringify(level.data)]).size} bayt)</summary>
              <button onClick={() => navigator.clipboard.writeText(json)}>Kopyala</button>
              <pre>{json}</pre>
            </details>
          )}
        </>
      )}

      {playing && level && <GameView level={level.data} onClose={() => setPlaying(false)} />}
    </main>
  );
}
