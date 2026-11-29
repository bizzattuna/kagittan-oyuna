import type * as Phaser from "phaser";

export const TEX = {
  tiles: "tiles",
  player: "player",
  flag: "flag",
} as const;

/**
 * Varsayılan tema dokuları kodla üretilir; dosya indirmeye gerek yok.
 * Tema sistemi (piksel, neon) aynı anahtarlara farklı dokular yükleyerek çalışacak.
 */
export function createDefaultTextures(scene: Phaser.Scene, cell: number) {
  if (scene.textures.exists(TEX.tiles)) return;
  // Tileset: [0] boş, [1] zemin, [2] tuzak
  const g = scene.add.graphics();
  g.fillStyle(0x2b2d42).fillRect(cell, 0, cell, cell);
  g.fillStyle(0x3d405b).fillRect(cell + 2, 2, cell - 4, 4);
  g.fillStyle(0xe63946).fillRect(cell * 2, 0, cell, cell);
  g.fillStyle(0xffb703);
  for (let x = 0; x < cell; x += cell / 3) g.fillTriangle(cell * 2 + x, cell, cell * 2 + x + cell / 6, cell * 0.45, cell * 2 + x + cell / 3, cell);
  g.generateTexture(TEX.tiles, cell * 3, cell);
  g.clear();

  // Oyuncu: 16×20, mavi gövde, iki göz
  g.fillStyle(0x3a86ff).fillRoundedRect(0, 0, 16, 20, 4);
  g.fillStyle(0xffffff).fillRect(4, 5, 3, 4).fillRect(10, 5, 3, 4);
  g.fillStyle(0x000000).fillRect(5, 6, 2, 2).fillRect(11, 6, 2, 2);
  g.generateTexture(TEX.player, 16, 20);
  g.clear();

  // Bayrak
  g.fillStyle(0x6c757d).fillRect(3, 0, 3, cell);
  g.fillStyle(0x2a9d8f).fillTriangle(6, 2, cell - 2, 7, 6, 12);
  g.generateTexture(TEX.flag, cell, cell);
  g.destroy();
}
