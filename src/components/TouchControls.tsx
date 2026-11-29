"use client";
import type { TouchInput } from "@/game/input";
import styles from "./game.module.css";

/**
 * Sol, Sağ, Zıpla tuşları. Pointer olaylarıyla çalışır; çoklu dokunma desteklenir
 * (sağa koşarken zıplamak gibi). Parmak tuştan kayarsa tuş bırakılmış sayılır.
 */
export function TouchControls({ input }: { input: TouchInput }) {
  const bind = (key: keyof TouchInput) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
      input[key] = true;
    },
    onPointerUp: () => (input[key] = false),
    onPointerCancel: () => (input[key] = false),
    onLostPointerCapture: () => (input[key] = false),
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });
  return (
    <div className={styles.controls}>
      <div className={styles.dpad}>
        <button aria-label="Sol" className={styles.btn} {...bind("left")}>
          ◀
        </button>
        <button aria-label="Sağ" className={styles.btn} {...bind("right")}>
          ▶
        </button>
      </div>
      <button aria-label="Zıpla" className={`${styles.btn} ${styles.jump}`} {...bind("jump")}>
        ▲
      </button>
    </div>
  );
}
