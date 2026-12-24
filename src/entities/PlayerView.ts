import Phaser from 'phaser';
import { DEPTH } from '../config/art.ts';
import type { PlayerController, PlayerEvent } from '../logic/PlayerController.ts';
import { HeroMotion } from '../rig/hero.ts';
import { Rig } from '../rig/Rig.ts';
import type { Cues } from '../systems/Cues.ts';

const GHOSTS = 5, GHOST_LIFE = 0.26;

/** Draws the player. Reads the controller but never changes it or the physics body. */
export class PlayerView {
  readonly rig: Rig;
  private readonly motion = new HeroMotion();
  private readonly cues: Cues;
  /** After-images left behind by fast moves. */
  private readonly ghosts: { rig: Rig; life: number }[];
  private nextGhost = 0;
  private ghostWait = 0;
  private stretchX = 1;
  private stretchY = 1;
  private springX = 0;
  private blink = 0;
  private puffWait = 0;
  private slash: Phaser.GameObjects.Sprite | null = null;

  constructor(scene: Phaser.Scene, cues: Cues) {
    this.cues = cues;
    this.ghosts = Array.from({ length: GHOSTS }, () => { const rig = new Rig(scene, 'ninja', DEPTH.player - 1, { cloth: false }); rig.paint(0x7cc4ff, true); rig.show(false); return { rig, life: 0 }; });
    this.rig = new Rig(scene, 'ninja', DEPTH.player);
  }

  onEvent(event: PlayerEvent, x: number, feetY: number, facing: number) {
    switch (event.type) {
      case 'jump': this.stretch(0.8, 1.22); this.cues.puff(5, x, feetY); break;
      case 'wallJump': this.stretch(0.82, 1.18); this.cues.puff(6, x + event.side * 6, feetY - 10); break;
      case 'doubleJump': this.stretch(0.88, 1.12); this.motion.flip(); break;
      case 'land':
        if (event.impact <= 120) break;
        this.stretch(1 + Math.min(0.26, event.impact / 1500), 1 - Math.min(0.26, event.impact / 1500));
        this.motion.land(event.impact);
        this.cues.puff(Math.round(event.impact / 50), x, feetY);
        break;
      case 'attack':
        this.slash = this.cues.effect(event.combo === 0 ? 'slash' : 'slashUp', x, feetY - 16, { flip: facing < 0, size: 1.06 });
        break;
      case 'throw': this.motion.thrown(); break;
      case 'dash': case 'speedKill': this.stretch(1.3, 0.8); this.ghostWait = 0; this.cues.puff(7, x, feetY); break;
      case 'execute': this.stretch(1.2, 0.88); break;
      case 'hurt': case 'died': this.stretch(1.16, 0.88); this.slash?.setVisible(false); break;
    }
  }

  /** Call after physics has settled for the frame. */
  sync(player: PlayerController, x: number, feetY: number, vx: number, vy: number, wind: number, deltaMs: number) {
    const dt = Math.min(0.05, deltaMs / 1000), { rig, motion } = this;
    // A damped spring, so stretching settles with one soft bounce.
    const pull = (1 - this.stretchY) * 420 - this.springX * 24;
    this.springX += pull * dt;
    this.stretchY += this.springX * dt;
    this.stretchX = 1 + (1 - this.stretchY) * 0.8;

    rig.aim(motion.step(player, vx, vy, dt), motion.rate, dt);
    rig.place(x, feetY + 0.8, player.facing, dt, { sx: this.stretchX, sy: this.stretchY, vx, wind });
    if (this.slash?.visible && player.state === 'attack') this.slash.setPosition(x + player.facing * 9, feetY - 16);

    this.blink += deltaMs;
    const blinking = player.health.isInvulnerable && player.state !== 'hurt' && !player.health.isDead;
    if (player.isCloaked) { rig.paint(0x86c8ff); rig.fade(player.cloakFading && this.blink % 160 < 80 ? 0.75 : 0.42); }
    else { rig.fade(1); rig.paint(blinking && this.blink % 150 < 60 ? 0xffb0a8 : null, blinking && this.blink % 150 < 60); }

    if (player.state === 'wallSlide' && (this.puffWait -= dt) <= 0) { this.puffWait = 0.07; this.cues.puff(1, x + player.facing * 7, feetY - 4); }
    this.trail(player.isBlurred || player.state === 'doubleJump', player.isBlurred, dt);
  }

  private trail(active: boolean, strong: boolean, dt: number) {
    for (const ghost of this.ghosts) {
      if (ghost.life <= 0) continue;
      ghost.life -= dt;
      ghost.rig.fade(Math.max(0, ghost.life / GHOST_LIFE) * 0.42);
      if (ghost.life <= 0) ghost.rig.show(false);
    }
    this.ghostWait -= dt;
    if (!active || this.ghostWait > 0) return;
    this.ghostWait = strong ? 0.028 : 0.07;
    const ghost = this.ghosts[this.nextGhost];
    this.nextGhost = (this.nextGhost + 1) % GHOSTS;
    ghost.rig.show(true);
    ghost.rig.copy(this.rig);
    ghost.life = GHOST_LIFE * (strong ? 1 : 0.6);
  }

  private stretch(x: number, y: number) { this.stretchX = x; this.stretchY = y; this.springX = 0; }
}
