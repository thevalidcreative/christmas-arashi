import Phaser from 'phaser';
import { DEPTH, FX_DENSITY } from '../config/art.ts';
import type { Cues } from '../systems/Cues.ts';
import { overlaps, type Box, type Target } from '../world/Targets.ts';
import type { Player } from './Player.ts';

const ONE = 1 / FX_DENSITY;
const glow = (scene: Phaser.Scene, x: number, y: number, tint: number, size: number, alpha: number) =>
  scene.add.image(x, y, 'fx', 'glow').setBlendMode(Phaser.BlendModes.ADD).setTint(tint).setAlpha(alpha).setScale(size * ONE).setDepth(DEPTH.glow);

/** Something that reacts once when the player touches it. */
abstract class Touchable {
  protected done = false;
  private readonly area: Box;

  constructor(x: number, feetY: number, width: number, height: number) {
    this.area = { left: x - width / 2, right: x + width / 2, top: feetY - height, bottom: feetY };
  }

  /** True on the single step when the player first touches it. */
  check(player: Player): boolean {
    if (this.done || player.isDead || !overlaps(this.area, player.body)) return false;
    this.done = true;
    this.collected();
    return true;
  }

  protected abstract collected(): void;
}

export class Gift extends Touchable {
  readonly x: number;
  readonly y: number;
  private readonly image: Phaser.GameObjects.Image;
  private readonly halo: Phaser.GameObjects.Image;
  private readonly scene: Phaser.Scene;
  private readonly phase: number;

  constructor(scene: Phaser.Scene, x: number, feetY: number, index: number) {
    super(x, feetY + 2, 20, 22);
    this.scene = scene;
    this.x = x;
    this.y = feetY - 9;
    this.phase = index * 0.9;
    this.halo = glow(scene, x, this.y, 0xffc870, 0.62, 0.4);
    this.image = scene.add.image(x, this.y, 'fx', `gift${index % 3}`).setScale(ONE * 0.9).setDepth(DEPTH.pickup);
  }

  update(time: number, left: number, right: number) {
    if (this.done) return;
    const seen = this.x > left - 30 && this.x < right + 30;
    this.image.setVisible(seen);
    this.halo.setVisible(seen);
    if (seen) this.image.setY(this.y - 1.5 + Math.sin(time * 3 + this.phase) * 1.8).setAngle(Math.sin(time * 1.6 + this.phase) * 4);
  }

  protected collected() {
    this.halo.setVisible(false);
    this.scene.tweens.add({ targets: this.image, y: this.y - 24, alpha: 0, scale: ONE * 1.4, duration: 280, ease: 'Quad.out', onComplete: () => this.image.setVisible(false) });
  }
}

export class Checkpoint extends Touchable {
  readonly x: number;
  readonly feetY: number;
  private readonly lit: Phaser.GameObjects.Image;
  private readonly halo: Phaser.GameObjects.Image;
  private readonly scene: Phaser.Scene;

  constructor(scene: Phaser.Scene, x: number, feetY: number) {
    // Tall enough that nobody can leap over a checkpoint without lighting it.
    super(x, feetY, 26, 260);
    this.scene = scene;
    this.x = x;
    this.feetY = feetY;
    this.halo = glow(scene, x, feetY - 30, 0xffc060, 2.6, 0);
    scene.add.image(x, feetY + 2, 'fx', 'treeDark').setOrigin(0.5, 1).setScale(ONE).setDepth(DEPTH.props);
    this.lit = scene.add.image(x, feetY + 2, 'fx', 'treeLit').setOrigin(0.5, 1).setScale(ONE).setDepth(DEPTH.props).setAlpha(0);
  }

  protected collected() {
    this.scene.tweens.add({ targets: this.lit, alpha: 1, duration: 260 });
    this.scene.tweens.add({ targets: this.halo, alpha: 0.6, duration: 500 });
  }
}

export class Exit extends Touchable {
  private open: boolean;
  private readonly parts: Phaser.GameObjects.Image[];

  constructor(scene: Phaser.Scene, x: number, feetY: number, open: boolean) {
    super(x, feetY, 44, 64);
    this.open = open;
    const halo = glow(scene, x, feetY - 28, 0xffc860, 3, 0.7);
    scene.tweens.add({ targets: halo, alpha: 0.42, duration: 1100, yoyo: true, repeat: -1 });
    this.parts = [halo, scene.add.image(x, feetY + 3, 'fx', 'sack').setOrigin(0.5, 1).setScale(ONE).setDepth(DEPTH.props)];
    for (const part of this.parts) part.setVisible(open);
  }

  /** Appears once the boss has fallen. */
  reveal() { this.open = true; for (const part of this.parts) part.setVisible(true); }
  check(player: Player) { return this.open && super.check(player); }
  protected collected() { /* The scene ends the level. */ }
}

/** Break it with a sword or star to find the gift inside. */
export class Crate implements Target {
  readonly box: Box;
  broken = false;
  private readonly x: number;
  private readonly feetY: number;
  private readonly image: Phaser.GameObjects.Image;
  private readonly cues: Cues;
  private readonly onBreak: (x: number, feetY: number) => void;

  constructor(scene: Phaser.Scene, cues: Cues, x: number, feetY: number, onBreak: (x: number, feetY: number) => void) {
    this.x = x;
    this.feetY = feetY;
    this.cues = cues;
    this.onBreak = onBreak;
    this.box = { left: x - 9, right: x + 9, top: feetY - 18, bottom: feetY };
    this.image = scene.add.image(x, feetY + 2, 'fx', 'crate').setOrigin(0.5, 1).setScale(ONE).setDepth(DEPTH.pickup);
  }

  get hittable() { return !this.broken; }
  takeHit() {
    this.broken = true;
    this.image.setVisible(false);
    this.cues.play('crate', this.x, this.feetY - 9);
    this.onBreak(this.x, this.feetY);
    return 'hit' as const;
  }
}
