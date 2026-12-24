import Phaser from 'phaser';
import { CHARACTERS, DEPTH } from '../config/art.ts';
import { PLAYER_TUNING } from '../config/tuning.ts';
import type { PlayerController, PlayerEvent } from '../logic/PlayerController.ts';
import type { Cues } from '../systems/Cues.ts';

type PlayerAnim = 'idle' | 'run' | 'jump' | 'doubleJump' | 'fall' | 'attack1' | 'attack2' | 'throw' | 'hurt' | 'death';
const ART = CHARACTERS.player, SCALE = 1 / ART.density, GHOSTS = 4;

/** Draws the player. Reads the controller but never changes it or the physics body. */
export class PlayerView {
  readonly sprite: Phaser.GameObjects.Sprite;
  private readonly cues: Cues;
  /** Fading copies left behind by the double jump. */
  private readonly ghosts: Phaser.GameObjects.Image[];
  private ghostTime = 0;
  private nextGhost = 0;
  private stretchX = 1;
  private stretchY = 1;
  private anim: PlayerAnim = 'idle';
  private blink = 0;
  private slash: Phaser.GameObjects.Sprite | null = null;

  constructor(scene: Phaser.Scene, cues: Cues) {
    this.cues = cues;
    this.ghosts = Array.from({ length: GHOSTS }, () => scene.add.image(0, 0, 'player', 'idle0').setOrigin(...ART.origin).setScale(SCALE)
      .setTint(0x5aa0ff).setAlpha(0).setDepth(DEPTH.player - 1));
    this.sprite = scene.add.sprite(0, 0, 'player', 'idle0').setOrigin(...ART.origin).setScale(SCALE).setDepth(DEPTH.player);
    this.sprite.play('player-idle');
  }

  onEvent(event: PlayerEvent, x: number, feetY: number, facing: number) {
    switch (event.type) {
      case 'jump': this.stretch(0.86, 1.14); this.cues.puff(5, x, feetY); break;
      case 'doubleJump': this.stretch(0.9, 1.1); break;
      case 'land':
        if (event.impact <= 120) break;
        this.stretch(1 + Math.min(0.2, event.impact / 2100), 1 - Math.min(0.2, event.impact / 2100));
        this.cues.puff(Math.round(event.impact / 55), x, feetY);
        break;
      case 'attack':
        this.play(event.combo === 0 ? 'attack1' : 'attack2', true);
        this.slash = this.cues.effect(event.combo === 0 ? 'slash' : 'slashUp', x, feetY - 15, { flip: facing < 0, size: 0.94 });
        break;
      case 'throw': this.play('throw', true); break;
      case 'hurt': case 'died': this.stretch(1.12, 0.92); this.slash?.setVisible(false); break;
    }
  }

  /** Call after physics has settled for the frame. */
  sync(player: PlayerController, x: number, feetY: number, vx: number, deltaMs: number) {
    const { sprite } = this, flip = player.facing < 0, ease = 1 - Math.exp(-deltaMs / 60);
    this.stretchX += (1 - this.stretchX) * ease;
    this.stretchY += (1 - this.stretchY) * ease;
    sprite.setPosition(x, feetY + 1).setFlipX(flip).setScale(SCALE * this.stretchX, SCALE * this.stretchY);

    if (player.state === 'attack') {
      if (this.slash?.visible) this.slash.setPosition(x + player.facing * 7, feetY - 15);
    } else if (!player.isThrowing || player.state === 'hurt' || player.state === 'dead') this.play(player.state === 'dead' ? 'death' : player.state);
    sprite.anims.timeScale = this.anim === 'run' ? Phaser.Math.Clamp(Math.abs(vx) / PLAYER_TUNING.run.speed, 0.5, 1.15) : 1;

    this.blink += deltaMs;
    const blinking = player.health.isInvulnerable && player.state !== 'hurt';
    sprite.setAlpha(blinking && this.blink % 140 < 70 ? 0.35 : 1);
    this.trail(player.state === 'doubleJump', deltaMs);
  }

  private trail(active: boolean, deltaMs: number) {
    for (const ghost of this.ghosts) if (ghost.alpha > 0) ghost.setAlpha(Math.max(0, ghost.alpha - deltaMs / 420));
    this.ghostTime -= deltaMs;
    if (!active || this.ghostTime > 0) return;
    this.ghostTime = 55;
    const { sprite } = this;
    this.ghosts[this.nextGhost].setFrame(sprite.frame.name).setPosition(sprite.x, sprite.y).setFlipX(sprite.flipX).setAlpha(0.45);
    this.nextGhost = (this.nextGhost + 1) % GHOSTS;
  }

  private stretch(x: number, y: number) { this.stretchX = x; this.stretchY = y; }

  private play(name: PlayerAnim, restart = false) {
    if (this.anim === name && !restart) return;
    this.anim = name;
    this.sprite.play(`player-${name}`);
  }
}
