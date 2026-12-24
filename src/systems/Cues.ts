import Phaser from 'phaser';
import { DEPTH, FX_DENSITY, type EffectName } from '../config/art.ts';
import { FEEL } from '../config/tuning.ts';
import { view } from '../core/view.ts';
import { HitStop } from './HitStop.ts';

/** Everything that happens in the world worth seeing or hearing. */
export type Cue =
  | 'jump' | 'doubleJump' | 'land' | 'slash' | 'hit' | 'enemyDown' | 'notice' | 'enemySwing' | 'throw' | 'snowburst' | 'hurt' | 'died'
  | 'gift' | 'checkpoint' | 'crack' | 'shatter' | 'victory' | 'block' | 'star' | 'crate' | 'vent' | 'gust' | 'wisp' | 'roar' | 'slam' | 'crash'
  | 'dash' | 'wallGrab' | 'wallJump' | 'execute' | 'silent' | 'cloak' | 'storm' | 'crush';

type Emitter = Phaser.GameObjects.Particles.ParticleEmitter;
const POOL = 14;

/** Light, shake, freeze and particles for each cue. Gameplay only names what happened. */
export class Cues {
  readonly hitStop: HitStop;
  private readonly scene: Phaser.Scene;
  private readonly onCue: (cue: Cue) => void;
  /** Reused sprites, so effects create nothing while playing. */
  private readonly sprites: Phaser.GameObjects.Sprite[];
  private next = 0;
  private readonly sparks: Emitter;
  private readonly shards: Emitter;
  private readonly embers: Emitter;
  private readonly glitter: Emitter;
  private readonly dust: Emitter;
  private readonly wash: Phaser.GameObjects.Rectangle;

  constructor(scene: Phaser.Scene, onCue: (cue: Cue) => void) {
    this.scene = scene;
    this.onCue = onCue;
    this.hitStop = new HitStop(scene);
    this.sprites = Array.from({ length: POOL }, () => {
      const sprite = scene.add.sprite(0, 0, 'fx', 'dot').setVisible(false).setDepth(DEPTH.spark).setBlendMode(Phaser.BlendModes.ADD);
      sprite.on(Phaser.Animations.Events.ANIMATION_COMPLETE, () => sprite.setVisible(false));
      return sprite;
    });
    this.wash = scene.add.rectangle(-60, -40, 10, 10, 0xffffff).setOrigin(0).setScrollFactor(0).setAlpha(0).setDepth(DEPTH.vignette);
    const one = 1 / FX_DENSITY, add = Phaser.BlendModes.ADD;
    this.sparks = scene.add.particles(0, 0, 'fx', {
      frame: 'dot', blendMode: add, speed: { min: 70, max: 230 }, scaleX: { start: one * 0.9, end: 0 }, scaleY: { start: one * 0.35, end: 0 },
      rotate: { onEmit: (p) => Phaser.Math.RadToDeg(Math.atan2(p!.velocityY, p!.velocityX)) }, lifespan: { min: 130, max: 320 }, gravityY: 240,
      tint: [0xffffff, 0xffe28a, 0xff9a5a], emitting: false, maxAliveParticles: 70,
    }).setDepth(DEPTH.spark);
    this.embers = scene.add.particles(0, 0, 'fx', {
      frame: 'emberShard', speed: { min: 60, max: 190 }, scale: { start: one * 0.8, end: 0 }, rotate: { start: 0, end: 260 },
      lifespan: { min: 300, max: 650 }, gravityY: 380, emitting: false, maxAliveParticles: 50,
    }).setDepth(DEPTH.shot);
    this.shards = scene.add.particles(0, 0, 'fx', {
      frame: 'shard', speed: { min: 40, max: 170 }, scale: { start: one * 0.75, end: 0 }, rotate: { start: 0, end: 300 },
      lifespan: { min: 300, max: 700 }, gravityY: 420, emitting: false, maxAliveParticles: 70,
    }).setDepth(DEPTH.shot);
    this.glitter = scene.add.particles(0, 0, 'fx', {
      frame: 'dot', blendMode: add, speed: { min: 15, max: 95 }, scale: { start: one * 0.55, end: 0 }, lifespan: { min: 350, max: 900 },
      gravityY: -50, tint: [0xffe28a, 0xffffff, 0xff7a68, 0x8fe0b0], emitting: false, maxAliveParticles: 90,
    }).setDepth(DEPTH.spark);
    this.dust = scene.add.particles(0, 0, 'fx', {
      frame: 'smoke1', speedX: { min: -50, max: 50 }, speedY: { min: -26, max: -4 }, scale: { start: one * 0.35, end: one * 0.9 },
      alpha: { start: 0.55, end: 0 }, lifespan: { min: 260, max: 520 }, emitting: false, maxAliveParticles: 40,
    }).setDepth(DEPTH.player - 1);
  }

  /** Sparks from a blade on its rail. */
  grind(x: number, y: number) { this.sparks.explode(1, x, y); }

  /** A soft wash of light, never enough to hide the action. */
  private flash(colour: number, alpha: number, ms: number) {
    this.wash.setFillStyle(colour).setAlpha(alpha).setSize(view.world.w * 1.3, view.world.h * 1.3);
    this.scene.tweens.killTweensOf(this.wash);
    this.scene.tweens.add({ targets: this.wash, alpha: 0, duration: ms });
  }

  /** A quick push of the camera towards the action. */
  private punch(amount: number, ms: number) {
    const { cameras: { main }, tweens } = this.scene, base = view.world.zoom * view.scale;
    tweens.killTweensOf(main);
    tweens.add({ targets: main, zoom: { from: base * (1 + amount), to: base }, duration: ms, ease: 'Quad.out' });
  }

  /** Snow kicked up from the ground. */
  puff(count: number, x: number, y: number) { this.dust.explode(count, x, y); }

  effect(name: EffectName, x: number, y: number, { flip = false, size = 1, angle = 0 } = {}) {
    const sprite = this.sprites[this.next];
    this.next = (this.next + 1) % POOL;
    return sprite.setPosition(x, y).setScale(size / FX_DENSITY).setFlipX(flip).setAngle(angle).setVisible(true).play(`fx-${name}`);
  }

  play(cue: Cue, x: number, y: number, facing: -1 | 1 = 1) {
    const { cameras: { main: camera } } = this.scene, spin = Phaser.Math.Between(0, 360);
    switch (cue) {
      case 'hit':
        this.effect('burst', x, y, { angle: spin, size: 0.85 });
        this.sparks.explode(12, x, y);
        this.hitStop.trigger(FEEL.hitStop);
        camera.shake(70, 0.0035);
        break;
      case 'silent': case 'execute':
        this.effect('streakCut', x, y, { flip: facing < 0, size: 1.5, angle: facing * -9 });
        this.effect('burst', x, y, { angle: spin, size: 1.1 });
        this.sparks.explode(26, x, y);
        this.embers.explode(8, x, y);
        this.hitStop.trigger(FEEL.killStop);
        this.punch(0.07, 330);
        camera.shake(130, 0.006);
        this.flash(0xdcebff, 0.2, 110);
        break;
      case 'dash': this.effect('dashLine', x - facing * 14, y, { flip: facing < 0, size: 1.3 }); break;
      case 'wallJump': this.effect('frostBurst', x - facing * 7, y + 6, { angle: spin, size: 0.45 }); break;
      case 'cloak': this.effect('nova', x, y, { size: 0.6 }); this.puff(14, x, y + 10); break;
      case 'storm':
        this.effect('nova', x, y, { size: 1.95 });
        this.shards.explode(46, x, y);
        this.glitter.explode(30, x, y);
        this.hitStop.trigger(FEEL.killStop);
        this.punch(-0.05, 520);
        camera.shake(360, 0.009);
        this.flash(0x9ad4ff, 0.26, 240);
        break;
      case 'crush': this.puff(12, x, y); this.shards.explode(8, x, y); camera.shake(130, 0.005); break;
      case 'block':
        this.effect('burst', x, y, { angle: spin, size: 0.45 });
        this.sparks.explode(8, x, y);
        break;
      case 'enemyDown':
        this.effect('frostBurst', x, y, { angle: spin, size: 1.25 });
        this.shards.explode(12, x, y);
        this.puff(6, x, y + 8);
        camera.shake(110, 0.005);
        break;
      case 'hurt': case 'died':
        this.effect('claw', x, y, { flip: facing > 0, size: 0.7 });
        this.embers.explode(10, x, y);
        this.hitStop.trigger(FEEL.hurtStop);
        camera.shake(140, 0.007);
        break;
      case 'doubleJump': this.effect('frostBurst', x, y + 12, { angle: spin, size: 0.55 }); break;
      case 'enemySwing': this.effect('claw', x + facing * 10, y - 4, { flip: facing < 0, size: 0.8 }); break;
      case 'snowburst': this.effect('frostBurst', x, y, { angle: spin, size: 0.5 }); this.shards.explode(6, x, y); break;
      case 'shatter': this.effect('frostBurst', x, y, { angle: spin, size: 0.75 }); this.shards.explode(14, x, y); break;
      case 'crate': this.embers.explode(12, x, y); this.puff(8, x, y); break;
      case 'gift': this.glitter.explode(12, x, y); break;
      case 'checkpoint': case 'victory': this.glitter.explode(40, x, y); this.effect('burst', x, y, { size: 1.3 }); break;
      case 'slam':
        this.effect('burst', x, y, { angle: spin, size: 2 });
        this.embers.explode(24, x, y);
        this.puff(16, x, y);
        camera.shake(280, 0.013);
        break;
      case 'crash': this.shards.explode(20, x, y); this.puff(14, x, y); camera.shake(320, 0.014); break;
      case 'roar': camera.shake(650, 0.006); break;
    }
    this.onCue(cue);
  }
}
