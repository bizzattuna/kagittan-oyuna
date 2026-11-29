import type { LevelData } from "@/levels/schema";
import type { TouchInput } from "./input";
import type { PlayCallbacks } from "./scenes/PlayScene";

/**
 * Phaser'ı yalnızca tarayıcıda, ihtiyaç anında yükler (SSR'da window yok, paket ~1 MB).
 * Dönen fonksiyon oyunu yok eder.
 */
export async function createGame(
  parent: HTMLElement,
  level: LevelData,
  touch: TouchInput,
  callbacks: PlayCallbacks = {},
): Promise<{ destroy: () => void; restart: () => void }> {
  const Phaser = await import("phaser");
  const { PlayScene } = await import("./scenes/PlayScene");
  const { cols, rows, cellSize } = level.grid;
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: cols * cellSize,
    height: rows * cellSize,
    backgroundColor: "#fdfcf7",
    pixelArt: false,
    physics: { default: "arcade", arcade: { debug: false } },
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    input: { activePointers: 3 },
    banner: false,
  });
  const data = { level, touch, callbacks };
  game.scene.add("play", PlayScene, true, data);
  return {
    destroy: () => game.destroy(true),
    restart: () => game.scene.getScene("play")?.scene.restart(data),
  };
}
