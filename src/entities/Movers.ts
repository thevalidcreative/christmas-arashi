import Phaser from 'phaser';
import { DEPTH, FX_DENSITY } from '../config/art.ts';
import { TRAPS } from '../config/enemies.ts';
import { RAFT_TILES, TILE, type Raft as RaftPath } from '../logic/Level.ts';
import type { Cues } from '../systems/Cues.ts';

type Body = Phaser.Physics.Arcade.Body;

/**
 * Stand a falling body on a moving surface and carry it along. `dx`, `dy` are how far
 * the surface moved this step. Returns true while the body is riding.
 */
function ride(body: Body, dt: number, left: number, right: number, top: number, dx: number, dy: number) {
  if (body.velocity.y < 0 || body.right <= left || body.left >= right) return false;
  const feet = body.bottom, before = feet - Math.max(body.velocity.y * dt, 0);
  if (feet < top - 2.5 || before > top - dy + 3) return false;
  body.position.y = top - body.height;
  body.position.x += dx;
  body.velocity.y = 0;
  body.updateCenter();
  return true;
}

/** Glides between two points and waits a moment at each end. */
export class Raft {
  private x: number;
  private y: number;
  private along = 0;
  private heading = 1;
  private wait = 0;
  private readonly from: { x: number; y: number };
  private readonly to: { x: number; y: number };
  private readonly length: number;
  private readonly image: Phaser.GameObjects.Image;

  constructor(scene: Phaser.Scene, path: RaftPath, frame: string) {
    this.from = { x: path.x1 * TILE, y: path.y1 * TILE };
    this.to = { x: path.x2 * TILE, y: path.y2 * TILE };
    this.length = Math.hypot(this.to.x - this.from.x, this.to.y - this.from.y);
    this.x = this.from.x;
    this.y = this.from.y;
    this.image = scene.add.image(this.x, this.y - 2, 'fx', frame).setOrigin(0).setScale(1 / FX_DENSITY).setDepth(DEPTH.props);
  }

  step(dt: number, body: Body): boolean {
    this.wait -= dt;
    if (this.wait <= 0 && this.length > 0) {
      this.along += (this.heading * TRAPS.raft.speed * dt) / this.length;
      if (this.along >= 1 || this.along <= 0) { this.along = this.along >= 1 ? 1 : 0; this.heading *= -1; this.wait = TRAPS.raft.pause; }
    }
    const x = this.from.x + (this.to.x - this.from.x) * this.along, y = this.from.y + (this.to.y - this.from.y) * this.along;
    const dx = x - this.x, dy = y - this.y;
    this.x = x;
    this.y = y;
    this.image.setPosition(x, y - 2);
    return ride(body, dt, x, x + RAFT_TILES * TILE, y, dx, dy);
  }
}

/** One tile that shakes when stood on, falls away, and later grows back. */
export class Crumble {
  private state: 'whole' | 'shaking' | 'gone' = 'whole';
  private timer = 0;
  private readonly x: number;
  private readonly y: number;
  private readonly image: Phaser.GameObjects.Image;
  private readonly cues: Cues;

  constructor(scene: Phaser.Scene, cues: Cues, x: number, y: number) {
    this.cues = cues;
    this.x = x;
    this.y = y;
    this.image = scene.add.image(x + TILE / 2, y - 2, 'fx', 'crumble').setOrigin(0.5, 0).setScale(1 / FX_DENSITY).setDepth(DEPTH.props);
  }

  step(dt: number, body: Body): boolean {
    this.timer = Math.max(0, this.timer - dt);
    if (this.state === 'gone') {
      if (this.timer > 0) return false;
      this.state = 'whole';
      this.image.setPosition(this.x + TILE / 2, this.y - 2).setVisible(true);
    }
    const ridden = ride(body, dt, this.x, this.x + TILE, this.y, 0, 0);
    if (this.state === 'whole' && ridden) { this.state = 'shaking'; this.timer = TRAPS.crumble.shakeTime; this.cues.play('crack', this.x, this.y); }
    if (this.state === 'shaking') {
      this.image.x = this.x + TILE / 2 + (Math.floor(this.timer * 40) % 2 ? 0.7 : -0.7);
      if (this.timer === 0) {
        this.state = 'gone';
        this.timer = TRAPS.crumble.goneTime;
        this.image.setVisible(false);
        this.cues.play('shatter', this.x + TILE / 2, this.y + 4);
        return false;
      }
    }
    return ridden;
  }
}
