import type Phaser from 'phaser';

/** The dark wedge that shrinks over a skill until it is ready, with a flash when it is. */
export class Cooldown {
  private readonly pen: Phaser.GameObjects.Graphics;
  private readonly glow: Phaser.GameObjects.Image;
  private shown = 1;
  private readonly scene: Phaser.Scene;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.pen = scene.add.graphics();
    this.glow = scene.add.image(0, 0, 'fx', 'glow').setBlendMode('ADD').setTint(0xbfe4ff).setAlpha(0);
  }

  draw(ready: number, x: number, y: number, radius: number) {
    if (ready === this.shown) return;
    if (ready >= 1 && this.shown < 1) this.scene.tweens.add({ targets: this.glow.setPosition(x, y).setScale((radius * 2.6) / 96 / 2), alpha: { from: 0.9, to: 0 }, duration: 420 });
    this.shown = ready;
    this.pen.clear();
    if (ready >= 1) return;
    const from = -Math.PI / 2 + ready * Math.PI * 2;
    this.pen.fillStyle(0x040814, 0.62).slice(x, y, radius * 0.95, from, Math.PI * 1.5, false).fillPath();
    this.pen.lineStyle(1.4, 0xf3d08a, 0.95).beginPath().arc(x, y, radius * 0.96, -Math.PI / 2, from).strokePath();
  }
}
