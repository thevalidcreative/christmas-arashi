import Phaser from 'phaser';
import { DEPTH, FX_DENSITY } from '../config/art.ts';
import { view } from '../core/view.ts';
import { saves } from '../core/save.ts';

export interface WeatherSpec { snow: number; fog: number; fogTint: number; embers?: boolean }
interface Flake { image: Phaser.GameObjects.Image; x: number; y: number; near: number; fall: number; phase: number }

const FLAKES = 78, FOG_W = 1024, MARGIN = 12;

/**
 * Snow and fog. Flakes are a fixed set of images that wrap around the view: near ones
 * are bigger, faster and move more with the camera, so the air itself has depth.
 */
export class Weather {
  private readonly flakes: Flake[] = [];
  private readonly fog: { images: Phaser.GameObjects.Image[]; factor: number; drift: number; y: number }[] = [];
  private time = 0;
  private gust = 0;
  private readonly rising: boolean;

  constructor(scene: Phaser.Scene, spec: WeatherSpec, size: { w: number; h: number }) {
    this.rising = spec.embers === true;
    const share = saves().data.settings.quality === 'low' ? 0.45 : 1;
    const count = Math.round(FLAKES * spec.snow * share);
    for (let i = 0; i < count; i++) {
      const near = Math.pow(i / count, 2.2); // Many small and far, a few large and close.
      const image = scene.add.image(0, 0, 'fx', near > 0.75 ? 'flake' : 'dot').setScrollFactor(0)
        .setDepth(near > 0.35 ? DEPTH.snowFront : DEPTH.snowBack).setScale((0.1 + near * 0.62) / FX_DENSITY * (this.rising ? 0.8 : 1.35))
        .setAlpha(near > 0.75 ? 0.5 : 0.4 + near * 0.5);
      if (this.rising) image.setTint(i % 3 ? 0xff8a40 : 0xffd080);
      this.flakes.push({ image, near, x: Math.random() * size.w, y: Math.random() * size.h, fall: 14 + near * 62 + Math.random() * 8, phase: Math.random() * 6 });
    }
    if (spec.fog > 0) {
      const layer = (depth: number, factor: number, drift: number, y: number, alpha: number, scale: number) => this.fog.push({
        factor, drift, y, images: [0, 1].map(() => scene.add.image(0, 0, 'fog').setOrigin(0, 0.5).setScrollFactor(0).setDepth(depth)
          .setTint(spec.fogTint).setAlpha(Math.min(1, alpha * spec.fog)).setScale(1, scale)),
      });
      layer(DEPTH.fogBack, 0.28, 5, 0.66, 0.55, 0.85);
      layer(DEPTH.fogFront, 1.12, 13, 0.86, 0.34, 0.7);
    }
  }

  /** `wind` pushes everything sideways. */
  update(deltaMs: number, scrollX: number, scrollY: number, w = view.world.w, h = view.world.h, wind = 0) {
    const dt = Math.min(0.05, deltaMs / 1000), width = w + MARGIN * 2, height = h + MARGIN * 2;
    this.time += dt;
    this.gust += (wind - this.gust) * Math.min(1, dt * 3);
    for (const f of this.flakes) {
      const speed = 0.35 + f.near * 0.95;
      f.x += (this.gust * 4 * speed - 9 * speed + Math.sin(this.time * 1.1 + f.phase) * 9) * dt;
      f.y += (this.rising ? -0.7 : 1) * f.fall * dt;
      const x = f.x - scrollX * speed, y = f.y - scrollY * speed;
      f.image.setPosition(x - Math.floor(x / width) * width - MARGIN, y - Math.floor(y / height) * height - MARGIN);
    }
    for (const { images, factor, drift, y } of this.fog) {
      const x = scrollX * factor + this.time * (drift + this.gust * 1.5), left = -(((x % FOG_W) + FOG_W) % FOG_W);
      images[0].setPosition(left, h * y);
      images[1].setPosition(left + FOG_W, h * y).setVisible(left + FOG_W < w);
    }
  }
}
