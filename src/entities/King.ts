import Phaser from 'phaser';
import { CHARACTERS, DEPTH, FX_DENSITY } from '../config/art.ts';
import { KING } from '../config/enemies.ts';
import { KingController, type KingEvent } from '../logic/KingController.ts';
import type { Cues } from '../systems/Cues.ts';
import type { Foe } from './Foe.ts';
import type { Player } from './Player.ts';

const SCALE = 1 / CHARACTERS.king.density;
const WAVE = { speed: 165, life: 1.5, halfWidth: 9, height: 20 };

/** The Krampus King, with the shockwaves his hammer sends along the floor. */
export class King implements Foe {
  readonly controller = new KingController();
  readonly hull: Phaser.GameObjects.Zone;
  readonly body: Phaser.Physics.Arcade.Body;
  private readonly sprite: Phaser.GameObjects.Sprite;
  private readonly waves: { sprite: Phaser.GameObjects.Sprite; life: number; vx: number }[];
  private readonly spawn: { x: number; y: number };
  private readonly arena: { left: number; right: number };
  private readonly cues: Cues;
  private readonly onEvent: (event: KingEvent) => void;
  private anim = 'idle';
  private flash = 0;

  constructor(scene: Phaser.Scene, cues: Cues, x: number, feetY: number, arena: { left: number; right: number }, onEvent: (event: KingEvent) => void) {
    this.cues = cues;
    this.arena = arena;
    this.onEvent = onEvent;
    this.spawn = { x, y: feetY - KING.body.height / 2 };
    this.hull = scene.add.zone(x, this.spawn.y, KING.body.width, KING.body.height);
    scene.physics.add.existing(this.hull);
    this.body = this.hull.body as Phaser.Physics.Arcade.Body;
    this.sprite = scene.add.sprite(x, feetY, 'king', 'idle0').setOrigin(...CHARACTERS.king.origin).setScale(SCALE).setDepth(DEPTH.enemy - 1);
    this.sprite.play('king-idle');
    this.waves = Array.from({ length: 6 }, () => ({
      life: 0, vx: 0, sprite: scene.add.sprite(0, feetY + 2, 'fx', 'wave0').setOrigin(0.5, 1).setScale(1 / FX_DENSITY).setDepth(DEPTH.shot).setVisible(false),
    }));
  }

  get box() { return this.body; }
  get isDead() { return this.controller.isDead; }
  get hittable() { return !this.isDead && this.controller.state !== 'sleep'; }

  step(dt: number, player: Player) {
    const { body, controller } = this, { center } = this.body;
    this.flash = Math.max(0, this.flash - dt);
    const hitWall = (controller.facing < 0 && body.left <= this.arena.left + 3) || (controller.facing > 0 && body.right >= this.arena.right - 3);
    const vx = controller.step(dt, { dx: player.body.center.x - center.x, hitWall });
    const blocked = (vx < 0 && body.left <= this.arena.left + 2) || (vx > 0 && body.right >= this.arena.right - 2);
    body.setVelocityX(blocked ? 0 : vx);
    for (const event of controller.drainEvents()) this.react(event);
    if (controller.isDangerous && this.touches(player, body.left + 5, body.right - 5, body.top + 8, body.bottom)) player.takeDamage(KING.contactDamage, center.x);
    this.stepWaves(dt, player);
  }

  syncView() {
    const { body, controller, sprite } = this;
    sprite.setPosition(body.center.x, body.bottom + 1).setFlipX(controller.facing < 0);
    const moving = Math.abs(body.velocity.x) > 5;
    const names = {
      sleep: 'idle', roar: 'roar', rain: 'roar', stalk: moving ? 'walk' : 'idle', windup: 'windup', slam: 'attack', stuck: 'stun',
      tell: 'windup', charge: 'charge', stunned: 'stun', dead: 'death',
    } as const;
    const name = names[controller.state];
    if (name !== this.anim) { this.anim = name; sprite.play(`king-${name}`); }
    // He glows while he can be hurt, so the opening is easy to read.
    if (this.flash > 0) sprite.setTintFill(0xffffff);
    else if (controller.isOpen) sprite.setTint(0xffd9a0);
    else if (sprite.isTinted) sprite.clearTint();
  }

  takeHit(damage: number) {
    const result = this.controller.takeHit(damage);
    if (result === 'hit') this.flash = 0.08;
    return result;
  }

  reset() {
    if (this.isDead) return;
    this.controller.reset();
    this.body.reset(this.spawn.x, this.spawn.y);
    for (const wave of this.waves) { wave.life = 0; wave.sprite.setVisible(false); }
  }

  private react(event: KingEvent) {
    const { center, bottom } = this.body, { facing, phase } = this.controller;
    if (event === 'roar') this.cues.play('roar', center.x, center.y);
    if (event === 'slam') {
      const x = center.x + facing * 36;
      this.cues.play('slam', x, bottom - 6);
      this.wave(x, facing);
      this.wave(x, -facing);
      if (phase === 3) this.wave(x, facing, 0.66);
    }
    if (event === 'crash') this.cues.play('crash', center.x + facing * 14, center.y);
    if (event === 'died') { for (const wave of this.waves) { wave.life = 0; wave.sprite.setVisible(false); } }
    this.onEvent(event);
  }

  private wave(x: number, side: number, pace = 1) {
    const wave = this.waves.find((w) => w.life <= 0);
    if (!wave) return;
    wave.life = WAVE.life;
    wave.vx = side * WAVE.speed * pace;
    wave.sprite.setPosition(x, this.body.bottom + 2).setVisible(true).play({ key: 'fx-wave', repeat: -1 });
  }

  private stepWaves(dt: number, player: Player) {
    for (const wave of this.waves) {
      if (wave.life <= 0) continue;
      const { sprite } = wave;
      wave.life -= dt;
      sprite.x += wave.vx * dt;
      sprite.setAlpha(Math.min(1, wave.life * 3));
      if (wave.life <= 0 || sprite.x < this.arena.left || sprite.x > this.arena.right) { wave.life = 0; sprite.setVisible(false); continue; }
      if (this.touches(player, sprite.x - WAVE.halfWidth, sprite.x + WAVE.halfWidth, sprite.y - WAVE.height, sprite.y)) player.takeDamage(1, sprite.x - wave.vx);
    }
  }

  private touches(player: Player, left: number, right: number, top: number, bottom: number) {
    const p = player.body;
    return p.right > left && p.left < right && p.bottom > top && p.top < bottom;
  }
}
