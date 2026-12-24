import Phaser from 'phaser';
import { DEPTH, FX_DENSITY } from '../config/art.ts';
import { SHOTS, type ShotKind } from '../config/enemies.ts';
import type { Level } from '../logic/Level.ts';
import type { Cues } from '../systems/Cues.ts';
import type { Target, Targets } from '../world/Targets.ts';
import type { Player } from './Player.ts';

const FRAMES: Record<ShotKind, string> = { snowball: 'snowball', dart: 'dart', star: 'shuriken' };

/** Something in flight. Reused for every shot, so firing creates nothing. */
class Shot implements Target {
  readonly image: Phaser.GameObjects.Image;
  readonly box = { left: 0, right: 0, top: 0, bottom: 0 };
  kind: ShotKind = 'snowball';
  alive = false;
  life = 0;
  vx = 0;
  vy = 0;
  private readonly onSliced: (shot: Shot) => void;

  constructor(scene: Phaser.Scene, onSliced: (shot: Shot) => void) {
    this.onSliced = onSliced;
    this.image = scene.add.image(0, 0, 'fx', 'snowball').setScale(1 / FX_DENSITY).setDepth(DEPTH.shot).setVisible(false);
  }

  /** The sword can cut enemy shots out of the air. */
  get hittable() { return this.alive && this.kind !== 'star'; }
  takeHit() { this.onSliced(this); return 'hit' as const; }

  place(x: number, y: number) {
    const { radius } = SHOTS[this.kind], { box } = this;
    this.image.setPosition(x, y);
    box.left = x - radius; box.right = x + radius; box.top = y - radius; box.bottom = y + radius;
  }
}

/** A fixed pool of snowballs, darts and throwing stars. */
export class Shots {
  private readonly pool: Shot[];
  private readonly cues: Cues;
  private readonly level: Level;
  targets: Targets | null = null;

  constructor(scene: Phaser.Scene, level: Level, cues: Cues, size = 16) {
    this.level = level;
    this.cues = cues;
    this.pool = Array.from({ length: size }, () => new Shot(scene, (shot) => this.end(shot)));
  }

  get all(): readonly Target[] { return this.pool; }
  /** Enemy shots still flying near a point; used by the test bot. */
  threatens(x: number, y: number, range: number) {
    return this.pool.find((s) => s.hittable && Math.abs(s.image.x - x) < range && Math.abs(s.image.y - y) < 26)?.image ?? null;
  }

  /** `dx`, `dy` point at the target; the climb is limited so shots can always be jumped. */
  fire(kind: ShotKind, x: number, y: number, dx: number, dy: number) {
    const shot = this.pool.find((s) => !s.alive);
    if (!shot) return;
    const { speed, life, rise } = SHOTS[kind], side = Math.sign(dx) || 1;
    const slope = Phaser.Math.Clamp(dy / Math.max(40, Math.abs(dx)), -rise, rise);
    shot.kind = kind;
    shot.alive = true;
    shot.life = life;
    shot.vx = side * speed;
    shot.vy = slope * speed;
    shot.image.setFrame(FRAMES[kind]).setVisible(true).setFlipX(side < 0).setRotation(kind === 'dart' ? slope * side : 0);
    shot.place(x, y);
  }

  step(dt: number, player: Player) {
    for (const shot of this.pool) {
      if (!shot.alive) continue;
      shot.life -= dt;
      shot.place(shot.image.x + shot.vx * dt, shot.image.y + shot.vy * dt);
      if (shot.kind !== 'dart') shot.image.rotation += Math.sign(shot.vx) * dt * (shot.kind === 'star' ? 28 : 7);
      const { x, y } = shot.image;
      if (shot.life <= 0 || this.level.solidAt(x, y)) { this.end(shot); continue; }
      if (shot.kind === 'star') {
        const target = this.targets?.at(shot.box);
        if (!target) continue;
        this.targets!.strike(target, SHOTS.star.life ? 1 : 0, shot.vx > 0 ? 1 : -1, y);
        shot.alive = false;
        shot.image.setVisible(false);
      } else {
        const { body } = player;
        const hit = !player.isDead && shot.box.left < body.right && shot.box.right > body.left && shot.box.top < body.bottom && shot.box.bottom > body.top;
        if (hit && player.takeDamage(1, x - shot.vx) !== 'ignored') this.end(shot);
      }
    }
  }

  clear() { for (const shot of this.pool) { shot.alive = false; shot.image.setVisible(false); } }

  private end(shot: Shot) {
    if (!shot.alive) return;
    shot.alive = false;
    shot.image.setVisible(false);
    this.cues.play(shot.kind === 'star' ? 'block' : 'snowburst', shot.image.x, shot.image.y);
  }
}
