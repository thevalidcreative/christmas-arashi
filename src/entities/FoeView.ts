import Phaser from 'phaser';
import { CHARACTERS, DEPTH, FX_DENSITY } from '../config/art.ts';
import type { WalkerKind } from '../config/enemies.ts';
import type { EnemyState } from '../logic/EnemyController.ts';
import { FiendMotion } from '../rig/fiend.ts';
import { Rig } from '../rig/Rig.ts';

/** What a view needs to know about its enemy this frame. */
export interface Seen { x: number; feet: number; vx: number; facing: -1 | 1; state: EnemyState; flash: boolean; fade: number }
export interface FoeView { sync(s: Seen, dt: number): void; show(on: boolean): void; hit(): void }

/** Common to both kinds of view: the mark overhead and the give of a body that has been struck. */
abstract class Base {
  private readonly mark: Phaser.GameObjects.Image;
  private readonly tall: number;
  private markLeft = 0;
  private was: EnemyState = 'patrol';
  protected give = 0;

  constructor(scene: Phaser.Scene, tall: number) {
    this.tall = tall;
    this.mark = scene.add.image(0, 0, 'fx', 'alert').setScale(1 / FX_DENSITY).setDepth(DEPTH.spark - 1).setVisible(false);
  }

  hit() { this.give = 1; }
  protected overhead({ x, feet, state }: Seen, dt: number) {
    if (state !== this.was) {
      if (state === 'notice') { this.mark.setFrame('alert'); this.markLeft = 0.75; }
      else if (state === 'patrol' && this.was === 'chase') { this.mark.setFrame('lost'); this.markLeft = 1.1; }
      else if (state === 'dead' || state === 'hurt') this.markLeft = 0;
      this.was = state;
    }
    this.give = Math.max(0, this.give - dt * 6);
    this.markLeft -= dt;
    const on = this.markLeft > 0;
    this.mark.setVisible(on);
    if (on) this.mark.setPosition(x, feet - this.tall - 6 - 3 * Math.min(1, this.markLeft * 4)).setAlpha(Math.min(1, this.markLeft * 5));
  }
  protected hide() { this.mark.setVisible(false); }
}

class JointedView extends Base implements FoeView {
  private readonly rig: Rig;
  private readonly motion: FiendMotion;
  private readonly archer: boolean;

  constructor(scene: Phaser.Scene, kind: Exclude<WalkerKind, 'snowman'>, x: number, feet: number) {
    super(scene, kind === 'brute' ? 52 : 36);
    this.rig = new Rig(scene, kind, DEPTH.enemy);
    this.motion = new FiendMotion(kind);
    this.archer = kind === 'elf';
    this.rig.place(x, feet, -1, 0);
  }

  sync(s: Seen, dt: number) {
    this.overhead(s, dt);
    const { rig, motion, give } = this;
    rig.aim(motion.step(s.state, s.vx, s.state !== 'patrol', dt), motion.rate, dt);
    rig.place(s.x, s.feet + 0.8, s.facing, dt, { vx: s.vx, sx: 1 - 0.14 * give, sy: 1 + 0.1 * give });
    if (this.archer) rig.nock(s.state === 'windup');
    rig.shut(s.state === 'dead');
    rig.paint(s.flash ? 0xffffff : s.state === 'frozen' ? 0x9adcff : null, s.flash);
    if (s.state === 'dead') rig.fade(Phaser.Math.Clamp(s.fade * 2, 0, 1));
  }
  show(on: boolean) { this.rig.show(on); if (!on) this.hide(); }
}

class PaintedView extends Base implements FoeView {
  private readonly sprite: Phaser.GameObjects.Sprite;
  private readonly kind: string;
  private readonly scale: number;
  private anim = '';

  constructor(scene: Phaser.Scene, kind: 'snowman', x: number, feet: number) {
    super(scene, 40);
    const art = CHARACTERS[kind];
    this.kind = kind;
    this.scale = 1 / art.density;
    this.sprite = scene.add.sprite(x, feet, kind, 'idle0').setOrigin(...art.origin).setScale(this.scale).setDepth(DEPTH.enemy);
  }

  sync(s: Seen, dt: number) {
    this.overhead(s, dt);
    const { sprite, scale, give } = this, moving = Math.abs(s.vx) > 5;
    sprite.setPosition(s.x, s.feet + 1).setFlipX(s.facing < 0).setScale(scale * (1 + 0.16 * give), scale * (1 - 0.14 * give));
    const names: Record<EnemyState, string> = { patrol: moving ? 'walk' : 'idle', chase: moving ? 'walk' : 'idle', notice: 'idle', windup: 'windup', strike: 'attack', recover: 'idle', hurt: 'hurt', frozen: 'idle', dead: 'death' };
    const name = names[s.state];
    if (name !== this.anim && !(name === 'idle' && this.anim === 'attack' && sprite.anims.isPlaying)) { this.anim = name; sprite.play(`${this.kind}-${name}`); }
    sprite.anims.timeScale = s.state === 'frozen' ? 0 : 1;
    if (s.flash) sprite.setTintFill(0xffffff); else if (s.state === 'frozen') sprite.setTint(0x9adcff); else if (sprite.isTinted) sprite.clearTint();
    if (s.state === 'dead') sprite.setAlpha(Phaser.Math.Clamp(s.fade * 2, 0, 1));
  }
  show(on: boolean) { this.sprite.setVisible(on); if (!on) this.hide(); }
}

export const viewOf = (scene: Phaser.Scene, kind: WalkerKind, x: number, feet: number): FoeView => (kind === 'snowman' ? new PaintedView(scene, kind, x, feet) : new JointedView(scene, kind, x, feet));
