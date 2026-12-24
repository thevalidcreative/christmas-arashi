import Phaser from 'phaser';
import { DEPTH, FX_DENSITY } from '../config/art.ts';
import { TRAPS } from '../config/enemies.ts';
import { TILE, type Level } from '../logic/Level.ts';
import type { Cues } from '../systems/Cues.ts';
import type { Player } from './Player.ts';

const ONE = 1 / FX_DENSITY;

/** A spinning snowflake blade that runs back and forth along a rail. */
export class Saw {
  private time = 0;
  private spark = 0;
  private readonly from: number;
  private readonly length: number;
  readonly y: number;
  private readonly image: Phaser.GameObjects.Image;
  private readonly glow: Phaser.GameObjects.Image;
  private readonly cues: Cues;

  constructor(scene: Phaser.Scene, cues: Cues, path: { x1: number; x2: number; y: number }) {
    this.cues = cues;
    this.from = path.x1 * TILE + TILE / 2;
    this.length = (path.x2 - path.x1) * TILE;
    this.y = (path.y + 1) * TILE - 5;
    this.time = (path.x1 % 5) * 0.4;
    const rail = scene.add.tileSprite(this.from - 6, this.y, (this.length + 12) * FX_DENSITY, 4 * FX_DENSITY, 'fx', 'rail').setOrigin(0, 0.5).setScale(ONE).setDepth(DEPTH.trap - 1);
    rail.setName('rail');
    this.glow = scene.add.image(0, this.y, 'fx', 'glow').setTint(0x8fdcff).setBlendMode(Phaser.BlendModes.ADD).setScale(ONE * 0.85).setAlpha(0.35).setDepth(DEPTH.glow);
    this.image = scene.add.image(0, this.y, 'fx', 'saw').setScale(ONE).setDepth(DEPTH.trap);
  }

  /** Where the blade is, now or some seconds ahead. It slows into each turn. */
  at(ahead = 0) { return this.from + this.length * (0.5 - 0.5 * Math.cos(((this.time + ahead) * TRAPS.saw.speed * Math.PI) / this.length)); }

  step(dt: number, player: Player) {
    this.time += dt;
    const x = this.at(), p = player.body, seen = Math.abs(x - p.center.x) < 420;
    this.image.setPosition(x, this.y).setVisible(seen).rotation += dt * 17 * Math.sign(this.at(0.05) - x || 1);
    this.glow.setX(x).setVisible(seen);
    if (seen && (this.spark -= dt) <= 0) { this.spark = 0.09; this.cues.grind(x, this.y + 5); }
    const nx = Phaser.Math.Clamp(x, p.left, p.right) - x, ny = Phaser.Math.Clamp(this.y, p.top, p.bottom) - this.y;
    if (nx * nx + ny * ny < TRAPS.saw.radius ** 2) player.takeDamage(1, x);
  }
}

/** A frozen iron bell that drops on whatever passes below, then is hauled up again. */
export class Crusher {
  private time: number;
  private landed = false;
  readonly x: number;
  private readonly top: number;
  private readonly fall: number;
  private readonly bell: Phaser.GameObjects.Image;
  private readonly links: Phaser.GameObjects.Image[];
  private readonly cues: Cues;

  constructor(scene: Phaser.Scene, level: Level, cues: Cues, x: number, y: number) {
    this.cues = cues;
    this.x = x;
    this.top = y;
    this.fall = level.floorBelow(x, y) - y - TRAPS.crusher.height;
    this.time = ((x / TILE) % 4) * 0.55;
    this.links = Array.from({ length: Math.ceil(this.fall / 11) + 1 }, () => scene.add.image(x, y, 'fx', 'chain').setScale(ONE).setDepth(DEPTH.trap));
    this.bell = scene.add.image(x, y, 'fx', 'crusher').setOrigin(0.5, 0).setScale(ONE).setDepth(DEPTH.trap + 1);
  }

  private get dropTime() { return Math.sqrt((2 * this.fall) / TRAPS.crusher.gravity); }
  private get cycle() { const t = TRAPS.crusher; return t.wait + this.dropTime + t.rest + this.fall / t.rise; }

  /** How far it hangs below its hook, now or some seconds ahead. */
  drop(ahead = 0) {
    const t = TRAPS.crusher, { dropTime, fall } = this;
    let u = (this.time + ahead) % this.cycle;
    if (u < t.wait) return 0;
    u -= t.wait;
    if (u < dropTime) return 0.5 * t.gravity * u * u;
    u -= dropTime;
    return u < t.rest ? fall : Math.max(0, fall - (u - t.rest) * t.rise);
  }
  /** It only crushes on the way down. */
  falling(ahead = 0) { const u = (this.time + ahead) % this.cycle; return u >= TRAPS.crusher.wait && u < TRAPS.crusher.wait + this.dropTime + 0.05; }

  step(dt: number, player: Player) {
    this.time += dt;
    const t = TRAPS.crusher, u = this.time % this.cycle, y = this.top + this.drop(), p = player.body, near = Math.abs(p.center.x - this.x) < 300;
    const shake = u > t.wait - t.warn && u < t.wait ? (Math.floor(this.time * 45) % 2 ? 0.9 : -0.9) : 0;
    this.bell.setPosition(this.x + shake, y);
    this.links.forEach((link, i) => link.setPosition(this.x, y - 5 - i * 11).setVisible(y - 11 - i * 11 > this.top - 12));
    const down = u >= t.wait + this.dropTime && u < t.wait + this.dropTime + t.rest;
    if (down && !this.landed && near) this.cues.play('crush', this.x, y + t.height - 2);
    this.landed = down;
    if (this.falling() && p.right > this.x - t.halfWidth && p.left < this.x + t.halfWidth && p.bottom > y + 4 && p.top < y + t.height) player.takeDamage(1, this.x);
  }
}
