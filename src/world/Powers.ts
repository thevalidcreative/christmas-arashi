import Phaser from 'phaser';
import { DEPTH, FX_DENSITY } from '../config/art.ts';
import { PLAYER_TUNING } from '../config/tuning.ts';
import type { Enemy } from '../entities/Enemy.ts';
import type { Foe } from '../entities/Foe.ts';
import type { Player } from '../entities/Player.ts';
import type { Shots } from '../entities/Shots.ts';
import type { Level } from '../logic/Level.ts';
import type { Cues } from '../systems/Cues.ts';

const middle = ({ box }: Foe) => ({ x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2 });

/** The hero's special moves, applied to the enemies around: Speed Kill, silent kills and the Blizzard. */
export class Powers {
  /** The enemy the next Speed Kill would strike, relative to the player. Reused every step. */
  private readonly offset = { dx: 0, dy: 0 };
  private prey: Foe | null = null;
  private victim: Foe | null = null;
  private readonly mark: Phaser.GameObjects.Image;
  private spin = 0;
  private readonly foes: () => readonly Foe[];
  private readonly player: Player;
  private readonly level: Level;
  private readonly cues: Cues;
  private readonly shots: Shots;

  constructor(scene: Phaser.Scene, player: Player, level: Level, cues: Cues, shots: Shots, foes: () => readonly Foe[]) {
    this.player = player; this.level = level; this.cues = cues; this.shots = shots; this.foes = foes;
    this.mark = scene.add.image(0, 0, 'fx', 'target').setScale(1 / FX_DENSITY).setDepth(DEPTH.spark - 1).setVisible(false);
  }

  /** The best enemy in reach: in front first, then nearest, with nothing solid between. */
  find(): { dx: number; dy: number } | null {
    const { controller, body } = this.player, { range, height } = PLAYER_TUNING.speedKill, { x, y } = body.center;
    this.prey = null;
    if (this.player.isDead || controller.dashReady < 1 || controller.isLunging) return null;
    let best = Infinity;
    for (const foe of this.foes()) {
      if (!foe.hittable) continue;
      const at = middle(foe), dx = at.x - x, dy = at.y - y, far = Math.hypot(dx, dy);
      if (Math.abs(dx) > range || Math.abs(dy) > height || far < 6 || !this.open(x, y, dx, dy)) continue;
      const score = far + (Math.sign(dx) === controller.facing ? 0 : 60);
      if (score < best) { best = score; this.prey = foe; this.offset.dx = dx; this.offset.dy = dy; }
    }
    return this.prey ? this.offset : null;
  }

  begin() { this.victim = this.prey; }

  /** The blade reaches the enemy. */
  execute() {
    const { victim, player } = this;
    this.victim = null;
    if (!victim?.hittable) return;
    const at = middle(victim), { facing } = player.controller;
    const result = victim.takeHit(PLAYER_TUNING.speedKill.damage, facing);
    this.cues.play(result === 'hit' ? 'execute' : 'block', at.x, at.y, facing);
  }

  storm() {
    const { radius, damage, freeze } = PLAYER_TUNING.storm, { x, y } = this.player.body.center;
    this.cues.play('storm', x, y);
    this.shots.clear();
    for (const foe of this.foes()) {
      if (!foe.hittable) continue;
      const at = middle(foe);
      if (Math.hypot(at.x - x, at.y - y) > radius) continue;
      foe.takeHit(damage, at.x < x ? -1 : 1);
      if (!foe.isDead) (foe as Enemy).freeze?.(freeze);
      this.cues.effect('frostBurst', at.x, at.y, { size: 1.1 });
    }
  }

  draw(deltaMs: number) {
    const { prey, mark } = this;
    this.spin += deltaMs / 1000;
    const on = prey !== null && prey.hittable;
    mark.setVisible(on);
    if (!on) return;
    const at = middle(prey), pulse = 1 + 0.08 * Math.sin(this.spin * 9);
    mark.setPosition(at.x, at.y).setRotation(this.spin * 1.1).setScale((pulse * 0.86) / FX_DENSITY).setAlpha(0.85);
  }

  /** Nothing solid on the straight line there. */
  private open(x: number, y: number, dx: number, dy: number) {
    const steps = Math.ceil(Math.hypot(dx, dy) / 7);
    for (let i = 1; i < steps; i++) if (this.level.solidAt(x + (dx * i) / steps, y + (dy * i) / steps)) return false;
    return true;
  }
}
