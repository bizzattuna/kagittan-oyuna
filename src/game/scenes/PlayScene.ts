import * as Phaser from "phaser";
import { decodeGrid } from "@/levels/codec";
import { Cell, type LevelData } from "@/levels/schema";
import type { TouchInput } from "../input";
import { createDefaultTextures, TEX } from "../textures";

export interface PlayCallbacks {
  onFinish?: (timeMs: number, deaths: number) => void;
  onDeath?: (deaths: number) => void;
}

export interface PlaySceneData {
  level: LevelData;
  touch: TouchInput;
  callbacks: PlayCallbacks;
}

const COYOTE_MS = 90;
const JUMP_BUFFER_MS = 110;

/**
 * Tek bölümlük oyun sahnesi: Tilemap + Arcade fizik.
 * Siyah = çarpışan zemin, kırmızı = başlangıca dönüş, yeşil = bitiş.
 */
export class PlayScene extends Phaser.Scene {
  private level!: LevelData;
  private touch!: TouchInput;
  private callbacks!: PlayCallbacks;
  private player!: Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
  private layer!: Phaser.Tilemaps.TilemapLayer;
  private keys!: { left: Phaser.Input.Keyboard.Key[]; right: Phaser.Input.Keyboard.Key[]; jump: Phaser.Input.Keyboard.Key[] };
  private spawnXY = { x: 0, y: 0 };
  private lastGrounded = -Infinity;
  private lastJumpPress = -Infinity;
  private jumpHeld = false;
  private startedAt: number | null = null;
  private finished = false;
  private deaths = 0;
  private hud!: Phaser.GameObjects.Text;

  constructor() {
    super("play");
  }

  init(data: PlaySceneData) {
    this.level = data.level;
    this.touch = data.touch;
    this.callbacks = data.callbacks;
    this.startedAt = null;
    this.finished = false;
    this.deaths = 0;
  }

  create() {
    const { cols, rows, cellSize: cell, data } = this.level.grid;
    const grid = decodeGrid(data, cols, rows);
    createDefaultTextures(this, cell);
    this.cameras.main.setBackgroundColor("#fdfcf7");

    const rows2d: number[][] = [];
    for (let r = 0; r < rows; r++) {
      const line: number[] = [];
      for (let c = 0; c < cols; c++) {
        const v = grid.cells[r * cols + c];
        line.push(v === Cell.Empty ? -1 : v);
      }
      rows2d.push(line);
    }
    const map = this.make.tilemap({ data: rows2d, tileWidth: cell, tileHeight: cell });
    const tileset = map.addTilesetImage(TEX.tiles, TEX.tiles, cell, cell, 0, 0)!;
    this.layer = map.createLayer(0, tileset, 0, 0)!;
    this.layer.setCollision([Cell.Solid]);

    const W = cols * cell;
    const H = rows * cell;
    this.physics.world.setBounds(0, 0, W, H);
    this.physics.world.setBoundsCollision(true, true, true, false);
    this.physics.world.gravity.y = this.level.physics.gravity;

    const goal = this.level.goal;
    const flag = this.physics.add.staticImage(goal.col * cell + cell / 2, goal.row * cell + cell / 2, TEX.flag);

    this.spawnXY = { x: this.level.spawn.col * cell + cell / 2, y: (this.level.spawn.row + 1) * cell - 10 };
    this.player = this.physics.add.sprite(this.spawnXY.x, this.spawnXY.y, TEX.player);
    this.player.setCollideWorldBounds(true);
    this.player.body.setMaxVelocityY(900);
    this.physics.add.collider(this.player, this.layer);
    this.physics.add.overlap(this.player, flag, () => this.finish());

    const kb = this.input.keyboard!;
    const K = Phaser.Input.Keyboard.KeyCodes;
    this.keys = {
      left: [kb.addKey(K.LEFT), kb.addKey(K.A)],
      right: [kb.addKey(K.RIGHT), kb.addKey(K.D)],
      jump: [kb.addKey(K.UP), kb.addKey(K.W), kb.addKey(K.SPACE)],
    };

    this.hud = this.add
      .text(8, 6, "", { fontFamily: "system-ui, sans-serif", fontSize: "18px", color: "#2b2d42" })
      .setScrollFactor(0)
      .setDepth(10);
  }

  private down(keys: Phaser.Input.Keyboard.Key[], touch: boolean) {
    return touch || keys.some((k) => k.isDown);
  }

  update(time: number) {
    if (this.finished) return;
    const body = this.player.body;
    const left = this.down(this.keys.left, this.touch.left);
    const right = this.down(this.keys.right, this.touch.right);
    const jump = this.down(this.keys.jump, this.touch.jump);

    if (this.startedAt === null && (left || right || jump)) this.startedAt = time;

    const speed = this.level.physics.runSpeed;
    body.setVelocityX(left === right ? 0 : left ? -speed : speed);
    if (left !== right) this.player.setFlipX(left);

    const grounded = body.blocked.down;
    if (grounded) this.lastGrounded = time;
    if (jump && !this.jumpHeld) this.lastJumpPress = time;
    // Değişken zıplama yüksekliği: tuş erken bırakılırsa yükseliş kesilir.
    if (!jump && this.jumpHeld && body.velocity.y < 0) body.setVelocityY(body.velocity.y * 0.5);
    this.jumpHeld = jump;

    if (time - this.lastJumpPress <= JUMP_BUFFER_MS && time - this.lastGrounded <= COYOTE_MS) {
      body.setVelocityY(this.level.physics.jumpVelocity);
      this.lastJumpPress = -Infinity;
      this.lastGrounded = -Infinity;
    }

    if (this.touchesTrap() || this.player.y > this.physics.world.bounds.height + 40) this.die();

    const ms = this.startedAt === null ? 0 : time - this.startedAt;
    this.hud.setText(`${(ms / 1000).toFixed(2)} sn   ölüm: ${this.deaths}`);
  }

  private touchesTrap(): boolean {
    const b = this.player.body;
    const tiles = this.layer.getTilesWithinWorldXY(b.x + 2, b.y + 2, b.width - 4, b.height - 4);
    return tiles.some((t) => t.index === Cell.Trap);
  }

  private die() {
    this.deaths++;
    this.callbacks.onDeath?.(this.deaths);
    this.cameras.main.flash(120, 230, 57, 70);
    this.player.setPosition(this.spawnXY.x, this.spawnXY.y);
    this.player.body.setVelocity(0, 0);
  }

  private finish() {
    if (this.finished) return;
    this.finished = true;
    const ms = this.startedAt === null ? 0 : Math.round(this.time.now - this.startedAt);
    this.player.body.setVelocity(0, 0);
    this.player.body.setAllowGravity(false);
    const { width, height } = this.scale;
    this.add
      .text(width / 2, height / 2, `Tamamlandı!\n${(ms / 1000).toFixed(2)} sn`, {
        fontFamily: "system-ui, sans-serif",
        fontSize: "48px",
        color: "#2a9d8f",
        align: "center",
        backgroundColor: "#ffffffdd",
        padding: { x: 24, y: 16 },
      })
      .setOrigin(0.5)
      .setDepth(20);
    this.callbacks.onFinish?.(ms, this.deaths);
  }
}
