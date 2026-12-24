import Phaser from 'phaser';
import { CHARACTERS, DEPTH } from '../config/art.ts';
import { ENEMIES, type EnemyTuning, type WalkerKind } from '../config/enemies.ts';
import { EnemyController } from '../logic/EnemyController.ts';
import { TILE, type Level } from '../logic/Level.ts';
import type { Cues } from '../systems/Cues.ts';
import { ACTIVE_DISTANCE, type Foe } from './Foe.ts';
import type { Player } from './Player.ts';
import type { Shots } from './Shots.ts';

type EnemyAnim = 'idle' | 'walk' | 'windup' | 'attack' | 'hurt' | 'death';

/** Any enemy that walks. Its kind decides tuning and artwork; the rules are shared. */
export class Enemy implements Foe {
  readonly hull: Phaser.GameObjects.Zone;
  readonly body: Phaser.Physics.Arcade.Body;
  readonly controller: EnemyController;
  readonly kind: WalkerKind;
  private readonly t: EnemyTuning;
  private readonly sprite: Phaser.GameObjects.Sprite;
  private readonly spawn: { x: number; y: number };
  private readonly scale: number;
  private readonly level: Level;
  private readonly cues: Cues;
  private readonly shots: Shots;
  private anim: EnemyAnim = 'idle';
  private flash = 0;
  private fade = 0;

  constructor(scene: Phaser.Scene, level: Level, cues: Cues, shots: Shots, kind: WalkerKind, x: number, feetY: number) {
    this.level = level;
    this.cues = cues;
    this.shots = shots;
    this.kind = kind;
    this.t = ENEMIES[kind];
    const { body } = this.t, art = CHARACTERS[kind];
    this.spawn = { x, y: feetY - body.height / 2 };
    this.controller = new EnemyController(this.t, x);
    this.hull = scene.add.zone(x, this.spawn.y, body.width, body.height);
    scene.physics.add.existing(this.hull);
    this.body = this.hull.body as Phaser.Physics.Arcade.Body;
    this.body.setMaxVelocityY(420);
    this.scale = 1 / art.density;
    this.sprite = scene.add.sprite(x, feetY, kind, 'idle0').setOrigin(...art.origin).setScale(this.scale).setDepth(DEPTH.enemy);
    this.sprite.play({ key: `${kind}-idle`, startFrame: Math.floor(x) % 8 });
  }

  get box() { return this.body; }
  get isDead() { return this.controller.isDead; }
  get hittable() { return !this.isDead && this.body.enable; }

  step(dt: number, player: Player) {
    const { body, controller } = this;
    const dx = player.body.center.x - body.center.x;
    const awake = Math.abs(dx) < ACTIVE_DISTANCE && !(controller.isDead && this.fade <= 0);
    if (body.enable !== awake) body.enable = awake;
    this.sprite.setVisible(awake);
    if (!awake) return;
    this.flash = Math.max(0, this.flash - dt);
    if (controller.isDead) this.fade -= dt;

    const vx = controller.step(dt, {
      x: body.center.x,
      vx: body.velocity.x,
      player: player.isDead ? null : { dx, dy: player.body.center.y - body.center.y },
      clearView: this.level.clearBetween(body.center.x, player.body.center.x, body.top + 8),
      canWalk: { left: this.canWalk(-1), right: this.canWalk(1) },
    });
    body.setVelocityX(vx);

    for (const event of controller.drainEvents()) {
      if (event === 'notice') this.cues.play('notice', body.center.x, body.top);
      else if (event === 'strike') this.strike(dx, player.body.center.y);
      else if (event === 'windup') this.show('windup', true);
      else if (event === 'hurt') this.flash = 0.09;
      else if (event === 'died') {
        this.flash = 0.09;
        this.fade = 1.5;
        this.cues.play('enemyDown', body.center.x, body.center.y);
      }
    }
    if (this.t.strike && controller.isStriking && this.weaponTouches(player)) player.takeDamage(1, body.center.x);
  }

  syncView() {
    const { body, controller, sprite } = this;
    if (!sprite.visible) return;
    sprite.setPosition(body.center.x, body.bottom + 1).setFlipX(controller.facing < 0);
    const moving = Math.abs(body.velocity.x) > 5;
    switch (controller.state) {
      case 'patrol': case 'chase': this.show(moving ? 'walk' : 'idle'); break;
      case 'notice': this.show('idle'); break;
      case 'hurt': this.show('hurt'); break;
      case 'dead': this.show('death'); sprite.setAlpha(Phaser.Math.Clamp(this.fade * 2, 0, 1)); break;
    }
    sprite.anims.timeScale = controller.state === 'chase' ? 1.6 : 1;
    if (this.flash > 0) sprite.setTintFill(0xffffff); else if (sprite.isTinted) sprite.clearTint();
  }

  takeHit(damage: number, direction: -1 | 1) { return this.controller.takeHit(damage, direction); }

  reset() {
    if (this.isDead) return;
    this.controller.reset();
    this.body.reset(this.spawn.x, this.spawn.y);
  }

  private canWalk(direction: -1 | 1) {
    const x = this.body.center.x + direction * (this.body.width / 2 + 5), feet = this.body.bottom;
    return this.level.standable(x, feet + 4) && !this.level.solidAt(x, feet - TILE / 2) && !this.level.spikes(Math.floor(x / TILE), Math.floor((feet - 4) / TILE));
  }

  private weaponTouches(player: Player) {
    const { offsetX, offsetY, width, height } = this.t.strike!, { center } = this.body;
    const left = this.controller.facing > 0 ? center.x + offsetX : center.x - offsetX - width, top = center.y + offsetY;
    const p = player.body;
    return p.right > left && p.left < left + width && p.bottom > top && p.top < top + height;
  }

  private strike(dx: number, playerY: number) {
    const { center, top } = this.body, { facing } = this.controller;
    this.show('attack', true);
    if (!this.t.shoots) { this.cues.play('enemySwing', center.x, center.y, facing); return; }
    this.cues.play('throw', center.x, top + 8);
    this.shots.fire(this.t.shoots, center.x + facing * 12, top + 9, dx, playerY - (top + 9));
  }

  private show(name: EnemyAnim, restart = false) {
    if (this.anim === name && !restart) return;
    this.anim = name;
    this.sprite.play(`${this.kind}-${name}`);
  }
}
