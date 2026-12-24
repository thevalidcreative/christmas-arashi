import type Phaser from 'phaser';
import { pose, type Part, type Pose } from './pose.ts';
import { Rig } from './Rig.ts';

/** The hero large on a menu: breathing, scarf streaming, in any pose. */
export class HeroFigure {
  private readonly rig: Rig;
  private readonly base: Pose;
  private readonly now = pose();
  private time = 0;
  private readonly at: { x: number; y: number; facing: number; wind: number };

  constructor(scene: Phaser.Scene, x: number, y: number, zoom: number, depth: number, { facing = 1, wind = 40, stance = {} as Part, still = false } = {}) {
    this.at = { x, y, facing, wind };
    this.base = pose({ lean: 7, nt: 24, ns: -10, ft: -18, fs: -34, nu: -28, nh: 16, fu: 28, fh: 78, sword: -62, ...stance });
    this.rig = new Rig(scene, 'ninja', depth, { texture: 'hero', density: 11, zoom, cloth: !still });
    this.rig.jumpTo(this.base);
    for (let i = 0; i < 40; i++) this.place(1 / 60);
    if (still) return;
    const move = (_: number, delta: number) => this.place(Math.min(0.05, delta / 1000));
    scene.events.on('update', move);
    scene.events.once('shutdown', () => scene.events.off('update', move));
  }

  private place(dt: number) {
    const { rig, base, now, at } = this, b = Math.sin((this.time += dt) * 2);
    Object.assign(now, base, { lean: base.lean + 1.6 * b, head: base.head + b, nt: base.nt + 1.6 * b, ns: base.ns - 1.6 * b, ft: base.ft - 1.4 * b, nh: base.nh + 4 * b, fh: base.fh + 3 * b, sword: base.sword + 2 * b });
    rig.aim(now, 30, dt);
    rig.place(at.x, at.y, at.facing, dt, { wind: -at.facing * at.wind * (1 + 0.5 * Math.sin(this.time * 0.7)) });
  }

  fade(alpha: number) { this.rig.fade(alpha); }
  close() { this.rig.shut(true); }
}
