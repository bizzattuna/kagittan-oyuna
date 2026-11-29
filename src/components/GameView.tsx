"use client";
import { useEffect, useRef, useState } from "react";
import { createGame } from "@/game/createGame";
import { createTouchInput } from "@/game/input";
import type { LevelData } from "@/levels/schema";
import styles from "./game.module.css";
import { TouchControls } from "./TouchControls";

export function GameView({ level, onClose }: { level: LevelData; onClose: () => void }) {
  const host = useRef<HTMLDivElement>(null);
  const [input] = useState(createTouchInput);
  const [result, setResult] = useState<{ ms: number; deaths: number } | null>(null);
  const gameRef = useRef<{ destroy: () => void; restart: () => void } | null>(null);

  useEffect(() => {
    let disposed = false;
    createGame(host.current!, level, input, { onFinish: (ms, deaths) => setResult({ ms, deaths }) }).then((g) => {
      if (disposed) g.destroy();
      else gameRef.current = g;
    });
    return () => {
      disposed = true;
      gameRef.current?.destroy();
      gameRef.current = null;
    };
  }, [level, input]);

  return (
    <div className={styles.overlay}>
      <div ref={host} className={styles.canvasHost} />
      <div className={styles.topBar}>
        <button className={styles.small} onClick={onClose}>
          ✕ Kapat
        </button>
        <button
          className={styles.small}
          onClick={() => {
            setResult(null);
            gameRef.current?.restart();
          }}
        >
          ↻ Baştan
        </button>
        {result && (
          <span className={styles.result}>
            {(result.ms / 1000).toFixed(2)} sn · {result.deaths} ölüm
          </span>
        )}
      </div>
      <TouchControls input={input} />
    </div>
  );
}
