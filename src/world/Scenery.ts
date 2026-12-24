import Phaser from 'phaser';
import { DEPTH, SCENE_DENSITY } from '../config/art.ts';
import { sceneryKey } from '../systems/assets.ts';

const LAYER_W = 1024, LAYER_H = 300;
/** How fast each distance scrolls compared with the ground. */
const FACTORS = [0, 0.07, 0.17, 0.34, 1.28];
/** Which part of each sky to show, so its moon stays in view. */
const SKY_AT: Record<string, number> = {
  village: 0.7, snowfall: 0.3, river: 0.55, abandoned: 0.42, cavern: 0.5, mountains: 0.8, shadow: 0.62, fortress: 0.25, dark: 0.49, throne: 0.5,
};

/** Painted parallax layers. Each repeats, so two copies always cover the view. */
export class Scenery {
  private readonly sky: Phaser.GameObjects.Image;
  private readonly layers: { images: Phaser.GameObjects.Image[]; factor: number; fore: boolean }[] = [];
  private readonly focus: number;

  constructor(scene: Phaser.Scene, scenery: string, foreground = true) {
    const image = (layer: number, depth: number) =>
      scene.add.image(0, 0, sceneryKey(scenery, layer)).setOrigin(0).setScrollFactor(0).setDepth(depth).setScale(1 / SCENE_DENSITY);
    this.focus = SKY_AT[scenery] ?? 0.5;
    this.sky = image(0, DEPTH.sky);
    for (let i = 1; i < (foreground ? 5 : 4); i++) {
      const depth = i === 4 ? DEPTH.fore : DEPTH.sky + i;
      this.layers.push({ images: [image(i, depth), image(i, depth)], factor: FACTORS[i], fore: i === 4 });
    }
  }

  /** `climb` is how far the camera is above its lowest point. */
  update(scrollX: number, climb: number, w: number, h: number) {
    const grow = Math.max(1, (h + 20) / LAYER_H, w / 760) / SCENE_DENSITY, span = LAYER_W * grow * SCENE_DENSITY;
    this.sky.setScale(grow).setPosition(Phaser.Math.Clamp(w * 0.62 - span * this.focus, w - span, 0), h > LAYER_H ? h - LAYER_H * grow * SCENE_DENSITY : 0);
    // Tall menu screens enlarge the whole picture so there is no gap above it.
    const size = Math.max(1, h / (LAYER_H * 1.35)), wide = LAYER_W * size;
    for (const { images, factor, fore } of this.layers) {
      const x = -((((scrollX * factor) % wide) + wide) % wide), y = h - LAYER_H * size + climb * factor * (fore ? 1 : 0.55);
      images[0].setScale(size / SCENE_DENSITY).setPosition(x, y);
      images[1].setScale(size / SCENE_DENSITY).setPosition(x + wide, y).setVisible(x + wide < w);
    }
  }
}
