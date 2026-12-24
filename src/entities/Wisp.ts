import Phaser from 'phaser';
import { CHARACTERS, DEPTH } from '../config/art.ts';
import { WISP } from '../config/enemies.ts';
import type { Level } from '../logic/Level.ts';
import { WispController } from '../logic/WispController.ts';
import type { Cues } from '../systems/Cues.ts';
import { ACTIVE_DISTANCE, type Foe } from './Foe.ts';
import type { Player } from './Player.ts';

const SCALE = 1 / CHARACTERS.wisp.density;

/** A flying frost spirit. It passes through platforms but not through walls. */
export class Wisp implements Foe {
  readonly controller: WispController;
  readonly box = { left: 0, right: 0, top: 0, bottom: 0 };
  private readonly sprite: Phaser.GameObjects.Sprite;
  private readonly home: { x: number; y: number };
  private readonly level: Level;
  private readonly cues: Cues;
  private x: number;
  private y: number;
  private fade = 0;

  constructor(scene: Phaser.Scene, level: Level, cues: Cues, x: number, y: number) {
    this.level = level;
    this.cues = cues;
    this.home = { x, y };
    this.x = x;
    this.y = y;
    this.controller = new WispController(x, y);
    this.sprite = scene.add.sprite(x, y, 'wisp', 'idle0').setOrigin(...CHARACTERS.wisp.origin).setScale(SCALE).setDepth(DEPTH.enemy);
    this.sprite.play('wisp-idle');
    this.place();
  }

  get isDead() { return this.controller.isDead; }
  get hittable() { return !this.isDead; }

  step(dt: number, player: Player) {
    const { controller, sprite } = this, { center } = player.body;
    if (controller.isDead) { this.fade = Math.max(0, this.fade - dt); return; }
    const dx = center.x - this.x, dy = center.y - this.y;
    sprite.setVisible(Math.abs(dx) < ACTIVE_DISTANCE);
    if (!sprite.visible) return;
    const was = controller.state;
    const { vx, vy } = controller.step(dt, this.x, this.y, player.isDead ? null : { dx, dy });
    if (was !== 'tell' && controller.state === 'tell') this.cues.play('wisp', this.x, this.y);
    const nx = this.x + vx * dt, ny = this.y + vy * dt;
    if (controller.state === 'dive' && this.level.solidAt(nx, ny + 6)) controller.goHome();
    else { this.x = nx; this.y = ny; }
    this.place();
    const { body } = player, { box } = this;
    if (box.left < body.right && box.right > body.left && box.top < body.bottom && box.bottom > body.top
      && player.takeDamage(1, this.x) !== 'ignored') controller.goHome();
  }

  syncView() {
    const { sprite, controller } = this;
    sprite.setPosition(this.x, this.y).setFlipX(controller.facing < 0);
    if (controller.isDead) { sprite.setVisible(this.fade > 0); return; }
    const anim = controller.state === 'tell' ? 'wisp-windup' : controller.state === 'dive' ? 'wisp-attack' : 'wisp-idle';
    if (sprite.anims.currentAnim?.key !== anim) sprite.play(anim);
  }

  takeHit() {
    this.controller.die();
    this.fade = 0.35;
    this.sprite.play('wisp-death');
    this.cues.play('enemyDown', this.x, this.y);
    return 'hit' as const;
  }

  reset() {
    if (this.isDead) return;
    this.controller.reset();
    this.x = this.home.x;
    this.y = this.home.y;
    this.place();
  }

  /** Called spirits vanish with their master. */
  dismiss() { if (!this.isDead) this.takeHit(); }

  private place() {
    const r = WISP.radius - 2, { box } = this;
    box.left = this.x - r; box.right = this.x + r; box.top = this.y - r; box.bottom = this.y + r;
  }
}
