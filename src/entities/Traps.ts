import Phaser from 'phaser';
import { DEPTH, FX_DENSITY } from '../config/art.ts';
import { TRAPS } from '../config/enemies.ts';
import type { Level } from '../logic/Level.ts';
import type { Cues } from '../systems/Cues.ts';
import type { Player } from './Player.ts';

const ONE = 1 / FX_DENSITY;
const ICICLE = { halfWidth: 4, length: 27 };

/** Shakes as a warning when the player approaches, falls, then grows back. */
export class Icicle {
  private state: 'hang' | 'shake' | 'fall' | 'gone' = 'hang';
  private timer = 0;
  private speed = 0;
  private y: number;
  private readonly x: number;
  private readonly top: number;
  private readonly floor: number;
  private readonly image: Phaser.GameObjects.Image;
  private readonly cues: Cues;

  constructor(scene: Phaser.Scene, level: Level, cues: Cues, x: number, top: number) {
    this.cues = cues;
    this.x = x;
    this.top = this.y = top;
    this.floor = level.floorBelow(x, top);
    this.image = scene.add.image(x, top - 1, 'fx', 'icicle').setOrigin(0.5, 0).setScale(ONE).setDepth(DEPTH.trap);
  }

  step(dt: number, player: Player) {
    const t = TRAPS.icicle, { image } = this;
    this.timer = Math.max(0, this.timer - dt);
    if (this.state === 'hang') {
      if (image.scaleY < ONE) image.scaleY = Math.min(ONE, image.scaleY + dt * ONE * 3);
      const { center, velocity } = player.body, dx = this.x - center.x;
      // Reacts sooner to a runner coming towards it, so speed alone is not safe.
      const lead = velocity.x * dx > 0 ? Math.abs(velocity.x) * t.lead : 0;
      if (Math.abs(dx) < t.triggerX + lead && center.y > this.top && center.y < this.floor) this.drop();
    } else if (this.state === 'shake') {
      image.x = this.x + (Math.floor(this.timer * 40) % 2 ? 0.8 : -0.8);
      if (this.timer === 0) { this.state = 'fall'; this.speed = 0; image.x = this.x; }
    } else if (this.state === 'fall') {
      this.speed = Math.min(t.maxFall, this.speed + t.gravity * dt);
      this.y += this.speed * dt;
      image.y = this.y;
      const p = player.body;
      const touching = p.right > this.x - ICICLE.halfWidth && p.left < this.x + ICICLE.halfWidth && p.bottom > this.y && p.top < this.y + ICICLE.length;
      if ((touching && player.takeDamage(1, this.x) !== 'ignored') || this.y + ICICLE.length >= this.floor) this.shatter();
    } else if (this.timer === 0) {
      this.state = 'hang';
      this.y = this.top;
      image.setPosition(this.x, this.top - 1).setVisible(true).setScale(ONE, 0);
    }
  }

  /** Start the warning shake now. */
  drop() {
    if (this.state !== 'hang') return;
    this.state = 'shake';
    this.timer = TRAPS.icicle.shakeTime;
    this.cues.play('crack', this.x, this.top);
  }

  private shatter() {
    this.cues.play('shatter', this.x, this.y + ICICLE.length - 8);
    this.state = 'gone';
    this.timer = TRAPS.icicle.regrowTime;
    this.image.setVisible(false);
  }
}

/** Ice the Krampus King calls down: a marked spot, then a falling spike. */
export class IceRain {
  private readonly drops: { image: Phaser.GameObjects.Image; mark: Phaser.GameObjects.Image; wait: number; speed: number; active: boolean }[];
  private readonly cues: Cues;
  private readonly floor: number;

  constructor(scene: Phaser.Scene, cues: Cues, floor: number, size = 8) {
    this.cues = cues;
    this.floor = floor;
    this.drops = Array.from({ length: size }, () => ({
      wait: 0, speed: 0, active: false,
      image: scene.add.image(0, 0, 'fx', 'icicle').setOrigin(0.5, 0).setScale(ONE * 1.3).setDepth(DEPTH.trap).setVisible(false),
      mark: scene.add.image(0, floor, 'fx', 'glow').setTint(0x70d8ff).setBlendMode(Phaser.BlendModes.ADD).setScale(ONE * 0.7, ONE * 0.16).setDepth(DEPTH.glow).setVisible(false),
    }));
  }

  /** One aimed at the player, the rest spread around. */
  start(count: number, playerX: number, left: number, right: number) {
    for (let i = 0; i < count; i++) {
      const drop = this.drops.find((d) => !d.active);
      if (!drop) return;
      const x = i === 0 ? playerX : Phaser.Math.Between(left + 12, right - 12);
      drop.active = true;
      drop.wait = 0.75 + i * 0.16;
      drop.speed = 0;
      drop.image.setPosition(x, -40).setVisible(false);
      drop.mark.setX(x).setVisible(true);
    }
  }

  step(dt: number, player: Player) {
    for (const drop of this.drops) {
      if (!drop.active) continue;
      drop.wait -= dt;
      drop.mark.setAlpha(0.55 + 0.4 * Math.sin(drop.wait * 26));
      if (drop.wait > 0) continue;
      const { image } = drop, p = player.body;
      drop.speed = Math.min(430, drop.speed + 1000 * dt);
      image.setVisible(true).y += drop.speed * dt;
      const tip = image.y + 36;
      const touching = p.right > image.x - 5 && p.left < image.x + 5 && p.bottom > image.y && p.top < tip;
      if ((touching && player.takeDamage(1, image.x) !== 'ignored') || tip >= this.floor) {
        this.cues.play('shatter', image.x, Math.min(tip, this.floor) - 6);
        this.hide(drop);
      }
    }
  }

  clear() { for (const drop of this.drops) this.hide(drop); }
  private hide(drop: IceRain['drops'][number]) { drop.active = false; drop.image.setVisible(false); drop.mark.setVisible(false); }
}

/** A spiked Christmas bauble swinging on a chain. */
export class Bauble {
  private time = 0;
  private readonly length: number;
  private readonly x: number;
  private readonly y: number;
  private readonly links: Phaser.GameObjects.Image[];
  private readonly ball: Phaser.GameObjects.Image;

  constructor(scene: Phaser.Scene, level: Level, x: number, y: number) {
    this.x = x;
    this.y = y;
    this.length = level.floorBelow(x, y) - y - TRAPS.bauble.clearance - TRAPS.bauble.radius;
    this.links = Array.from({ length: Math.ceil(this.length / 11) }, () => scene.add.image(x, y, 'fx', 'chain').setScale(ONE).setDepth(DEPTH.trap));
    this.ball = scene.add.image(x, y, 'fx', 'bauble').setScale(ONE).setDepth(DEPTH.trap + 1);
  }

  step(dt: number, player: Player) {
    this.time += dt;
    const angle = TRAPS.bauble.swing * Math.sin((this.time * Math.PI * 2) / TRAPS.bauble.period), sx = Math.sin(angle), cy = Math.cos(angle);
    const bx = this.x + sx * this.length, by = this.y + cy * this.length;
    for (let i = 0; i < this.links.length; i++) this.links[i].setPosition(this.x + sx * (i * 11 + 5), this.y + cy * (i * 11 + 5)).setRotation(-angle);
    this.ball.setPosition(bx, by).setRotation(-angle);
    const p = player.body, nx = Phaser.Math.Clamp(bx, p.left, p.right) - bx, ny = Phaser.Math.Clamp(by, p.top, p.bottom) - by;
    if (nx * nx + ny * ny < TRAPS.bauble.radius ** 2) player.takeDamage(1, bx);
  }
}

/** A crack in the ground that breathes freezing fire on a steady beat. */
export class Vent {
  private time: number;
  private on = false;
  private readonly x: number;
  private readonly feetY: number;
  private readonly flame: Phaser.GameObjects.Sprite;
  private readonly glow: Phaser.GameObjects.Image;
  private readonly cues: Cues;

  constructor(scene: Phaser.Scene, cues: Cues, x: number, feetY: number) {
    this.cues = cues;
    this.x = x;
    this.feetY = feetY;
    this.time = (x / 16 % 3) * 0.8; // Neighbouring vents take turns.
    scene.add.image(x, feetY + 2, 'fx', 'vent').setOrigin(0.5, 1).setScale(ONE).setDepth(DEPTH.trap);
    this.glow = scene.add.image(x, feetY - 4, 'fx', 'glow').setTint(0x70d8ff).setBlendMode(Phaser.BlendModes.ADD).setScale(ONE * 0.8).setDepth(DEPTH.glow).setAlpha(0);
    this.flame = scene.add.sprite(x, feetY - 1, 'fx', 'flame0').setOrigin(0.5, 1).setScale(ONE).setDepth(DEPTH.trap + 1).setVisible(false);
    this.flame.play('fx-flame');
  }

  step(dt: number, player: Player, near: boolean) {
    const t = TRAPS.vent;
    this.time = (this.time + dt) % (t.offTime + t.warnTime + t.onTime);
    const warning = this.time >= t.offTime && this.time < t.offTime + t.warnTime, on = this.time >= t.offTime + t.warnTime;
    if (on !== this.on) {
      this.on = on;
      this.flame.setVisible(on);
      if (on && near) this.cues.play('vent', this.x, this.feetY);
    }
    this.glow.setAlpha(on ? 0.8 : warning ? 0.35 + 0.3 * Math.sin(this.time * 40) : 0.12);
    if (!on) return;
    const p = player.body;
    if (p.right > this.x - t.halfWidth && p.left < this.x + t.halfWidth && p.bottom > this.feetY - t.height) {
      if (p.top < this.feetY) player.takeDamage(1, this.x);
    }
  }
}
