import Phaser from 'phaser';
import { DEPTH, FX_DENSITY } from '../config/art.ts';
import { KING } from '../config/enemies.ts';
import { King } from '../entities/King.ts';
import type { Player } from '../entities/Player.ts';
import { IceRain } from '../entities/Traps.ts';
import { Wisp } from '../entities/Wisp.ts';
import type { KingEvent } from '../logic/KingController.ts';
import { TILE, type Level } from '../logic/Level.ts';
import { audioOf } from '../systems/Audio.ts';
import type { CameraRig } from '../systems/CameraRig.ts';
import type { Cues } from '../systems/Cues.ts';
import type { Targets } from './Targets.ts';

/** The arena: its gate, the king, the ice he calls down and the spirits he summons. */
export class BossFight {
  readonly king: King;
  private readonly rain: IceRain;
  private readonly spirits: Wisp[] = [];
  private readonly gate: Phaser.GameObjects.Image;
  private readonly arena: { left: number; right: number };
  private readonly floor: number;
  private started = false;
  private readonly scene: Phaser.Scene;
  private readonly level: Level;
  private readonly cues: Cues;
  private readonly targets: Targets;
  private readonly player: Player;
  private readonly rig: CameraRig;
  private readonly onWon: () => void;

  constructor(scene: Phaser.Scene, level: Level, cues: Cues, targets: Targets, player: Player, rig: CameraRig, onWon: () => void) {
    this.scene = scene; this.level = level; this.cues = cues; this.targets = targets; this.player = player; this.rig = rig; this.onWon = onWon;
    const spawn = level.all('king')[0], row = spawn.y - 1;
    let left = spawn.x, right = spawn.x;
    while (!level.solid(left - 1, row) && !level.solid(left - 1, 0)) left--;
    while (!level.solid(right + 1, row)) right++;
    this.arena = { left: left * TILE, right: (right + 1) * TILE };
    this.floor = (spawn.y + 1) * TILE;
    this.king = new King(scene, cues, spawn.x * TILE, this.floor, this.arena, (event) => this.onKing(event));
    this.rain = new IceRain(scene, cues, this.floor);
    this.gate = scene.add.image(this.arena.left + 6, this.floor - 150, 'fx', 'gate').setOrigin(0.5, 1).setScale(1 / FX_DENSITY).setDepth(DEPTH.props).setVisible(false);
    targets.all.push(this.king);
  }

  get active() { return this.started && !this.king.isDead; }

  step(dt: number) {
    const { player, king, arena } = this, { body } = player;
    if (!this.started && !player.isDead && body.left > arena.left + 58) this.begin();
    king.step(dt, player);
    this.rain.step(dt, player);
    if (this.active) this.scene.registry.set('boss', this.health);
    for (const spirit of this.spirits) spirit.step(dt, player);
    if (this.active && body.left < arena.left + 12) { body.position.x = arena.left + 12; body.velocity.x = Math.max(0, body.velocity.x); body.updateCenter(); }
  }

  syncView(deltaMs: number) { this.king.syncView(deltaMs); for (const spirit of this.spirits) spirit.syncView(); }

  get foes() { return [this.king, ...this.spirits]; }

  /** The player fell; let them walk in again. */
  reset() {
    if (this.king.isDead) return;
    this.started = false;
    this.king.reset();
    this.rain.clear();
    this.dismissSpirits(false);
    this.rig.arena = null;
    this.gate.setVisible(false);
    this.scene.registry.set('boss', null);
    audioOf(this.scene).playMusic('dark');
  }

  private begin() {
    this.started = true;
    this.rig.arena = { left: this.arena.left - 6, right: this.arena.right + 6 };
    this.gate.setVisible(true).setY(this.floor - 150);
    this.scene.tweens.add({ targets: this.gate, y: this.floor + 2, duration: 300, ease: 'Quad.in', onComplete: () => this.cues.play('crash', this.gate.x, this.floor) });
    audioOf(this.scene).playMusic('boss');
    this.king.controller.wake();
    this.scene.registry.set('boss', 1);
  }

  private onKing(event: KingEvent) {
    const { controller } = this.king, { center } = this.player.body;
    if (event === 'rain' || event === 'summon') {
      this.cues.play('roar', center.x, center.y);
      this.rain.start(KING.rainCount + (controller.phase === 3 ? 2 : 0), center.x, this.arena.left, this.arena.right);
    }
    if (event === 'summon') this.summon();
    if (event === 'died') this.won();
  }

  /** At most two at a time. */
  private summon() {
    const alive = this.spirits.filter((s) => !s.isDead).length;
    for (let i = alive; i < 2; i++) {
      const spirit = new Wisp(this.scene, this.level, this.cues, i ? this.arena.right - 90 : this.arena.left + 90, this.floor - 128);
      this.spirits.push(spirit);
      this.targets.all.push(spirit);
    }
  }

  private dismissSpirits(loud: boolean) {
    for (const spirit of this.spirits) if (!spirit.isDead) { if (loud) spirit.dismiss(); else { spirit.controller.die(); } }
  }

  private won() {
    const { scene, king } = this, { center } = king.body;
    this.dismissSpirits(true);
    this.rain.clear();
    this.rig.arena = null;
    scene.registry.set('boss', 0);
    audioOf(scene).setQuiet(true);
    // The world slows for a moment, then he bursts into light.
    scene.physics.world.timeScale = 2.6;
    for (let i = 0; i < 7; i++) scene.time.delayedCall(i * 170, () => this.cues.play(i % 2 ? 'enemyDown' : 'hit', center.x + Phaser.Math.Between(-24, 24), center.y + Phaser.Math.Between(-28, 24)));
    scene.time.delayedCall(1300, () => {
      scene.physics.world.timeScale = 1;
      this.cues.play('checkpoint', center.x, center.y);
      this.gate.setVisible(false);
      audioOf(scene).playMusic('ending');
      this.onWon();
    });
  }

  /** Remaining health from 0 to 1, for the bar. */
  get health() { return this.king.controller.health / KING.health; }
}
