import Phaser from 'phaser';
import { DEPTH, FX_DENSITY } from '../config/art.ts';
import { TRAPS } from '../config/enemies.ts';
import { view } from '../core/view.ts';
import type { WindZone } from '../levels/catalog.ts';
import { TILE } from '../logic/Level.ts';

const STREAKS = 16;

/** Gusts that come and go in marked parts of a level, with streaks as a warning. */
export class Wind {
  /** Speed the wind adds to the player right now. */
  force = 0;
  private time = 0;
  private strength = 0;
  private direction = 1;
  private readonly zones: { left: number; right: number; force: number }[];
  private readonly streaks: { image: Phaser.GameObjects.Image; x: number; y: number; pace: number }[] = [];
  private readonly onGust: () => void;
  private warned = false;

  constructor(scene: Phaser.Scene, zones: WindZone[], onGust: () => void) {
    this.onGust = onGust;
    this.zones = zones.map((z) => ({ left: z.from * TILE, right: z.to * TILE, force: z.force }));
    if (!zones.length) return;
    for (let i = 0; i < STREAKS; i++) {
      this.streaks.push({
        x: Math.random() * 700, y: (i + Math.random()) / STREAKS, pace: 0.7 + Math.random() * 0.7,
        image: scene.add.image(0, 0, 'fx', 'streak').setScrollFactor(0).setDepth(DEPTH.snowFront).setScale(1.3 / FX_DENSITY).setAlpha(0),
      });
    }
  }

  step(dt: number, x: number) {
    const zone = this.zones.find((z) => x > z.left && x < z.right), { calm, warn, blow } = TRAPS.wind;
    this.time = (this.time + dt) % (calm + warn + blow);
    const warning = zone !== undefined && this.time >= calm, blowing = zone !== undefined && this.time >= calm + warn;
    if (warning && !this.warned) this.onGust();
    this.warned = warning;
    if (zone) this.direction = Math.sign(zone.force);
    this.strength += ((blowing ? 1 : warning ? 0.35 : 0) - this.strength) * Math.min(1, dt * 7);
    this.force = blowing ? zone.force * this.strength : 0;
  }

  /** For the snow: a signed strength from -1 to 1. */
  get gust() { return this.strength * this.direction; }

  update(deltaMs: number) {
    if (!this.streaks.length) return;
    const { w, h } = view.world, wide = w + 80;
    for (const s of this.streaks) {
      s.x += this.direction * 620 * s.pace * this.strength * (deltaMs / 1000);
      s.image.setPosition((((s.x % wide) + wide) % wide) - 40, s.y * h).setAlpha(this.strength > 0.05 ? this.strength * 0.5 * s.pace : 0);
    }
  }
}

/** A circle of light around the player in dark places. */
export class Darkness {
  private readonly image: Phaser.GameObjects.Image | null;

  constructor(scene: Phaser.Scene, amount: number) {
    // The texture is 256 across with a hole of about 34; the hole shrinks as it gets darker.
    this.image = amount > 0 ? scene.add.image(0, 0, 'dark').setDepth(DEPTH.dark).setAlpha(Math.min(0.94, 0.45 + amount * 0.55)).setScale(9.5 - amount * 3.6) : null;
  }

  update(x: number, y: number) { this.image?.setPosition(x, y); }
}
