import Phaser from 'phaser';
import { CHARACTERS } from '../config/art.ts';
import { recordWin, saves } from '../core/save.ts';
import { restartOnResize, useUnits, view } from '../core/view.ts';
import { LEVELS } from '../levels/catalog.ts';
import { clock, type RunStats } from '../logic/RunStats.ts';
import { audioOf } from '../systems/Audio.ts';
import { Button, COLOUR, Focus, flourish, panel, shade, stars, text } from '../ui/kit.ts';
import { openMenu, playLevel } from './routes.ts';

interface Data { index: number; stats: RunStats; saved?: { newBest: boolean } }

/** Results: stars, gifts and score, then on to the next level. */
export class CompleteScene extends Phaser.Scene {
  constructor() { super('Complete'); }

  create(data: Data) {
    useUnits(this);
    this.scene.setVisible(false, 'Hud').pause('Hud');
    const { index, stats } = data, info = LEVELS[index], last = index === LEVELS.length - 1, first = !data.saved, audio = audioOf(this);
    if (!data.saved) {
      data.saved = recordWin(saves().data, index, info.id, { stars: stats.stars, gifts: stats.gifts, totalGifts: stats.totalGifts, seconds: stats.seconds, score: stats.score });
      saves().write();
    }
    audio.setQuiet(true);
    const { w, h, portrait } = view, x = w / 2, pw = Math.min(330, w - 20), ph = 218, top = (h - ph) / 2 + (portrait ? 40 : 0), focus = new Focus(this), delay = first ? 1 : 0;
    shade(this, 0.68);
    panel(this, x, top + ph / 2, pw, ph);
    const tx = x + 36, hx = x - pw / 2 + 54;
    text(this, tx, top + 22, last ? 'Christmas is saved' : 'Level complete', { title: true, size: 19, colour: COLOUR.gold });
    text(this, tx, top + 41, info.name, { size: 12, colour: COLOUR.mist });
    flourish(this, tx, top + 55, 0.7);
    this.add.image(hx, top + 100, 'fx', 'glow').setTint(0xffb858).setAlpha(0.55).setScale(0.9);
    const hero = this.add.sprite(hx, top + 134, 'player').setOrigin(...CHARACTERS.player.origin).setScale(2 / 3).play('player-attack2');
    hero.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => hero.play('player-idle'));

    stars(this, tx, top + 82, 0, 1.2);
    stars(this, tx, top + 82, 3, 1.2).forEach((star, i) => {
      if (i >= stats.stars) { star.setVisible(false); return; }
      const size = star.scale;
      star.setScale(0).setDepth(2);
      this.tweens.add({ targets: star, scale: size, duration: 380 * delay + 1, delay: (350 + i * 260) * delay, ease: 'Back.out', onStart: () => { if (first) audio.play('gift'); } });
    });
    const rows: [string, string][] = [['Gifts', `${stats.gifts} of ${stats.totalGifts}`], ['Time', clock(stats.seconds)], ['Score', stats.score.toLocaleString('en')]];
    rows.forEach(([label, value], i) => {
      text(this, tx - 62, top + 113 + i * 17, label, { align: 'left', size: 13, colour: COLOUR.mist });
      text(this, tx + 62, top + 113 + i * 17, value, { align: 'right', size: 13.5 });
    });
    if (data.saved.newBest) text(this, tx, top + 165, 'New best score', { size: 11, colour: COLOUR.red });
    const go = () => { if (last) { this.scene.stop('Hud'); this.scene.stop('Game'); this.scene.start('Ending'); } else playLevel(this, index + 1); };
    const y = top + ph - 25, half = (pw - 30) / 3;
    new Button(this, focus, x - half - 4, y, 'Levels', () => openMenu(this, 'Levels'), { w: half, h: 29, size: 12.5 });
    new Button(this, focus, x, y, 'Replay', () => playLevel(this, index), { w: half, h: 29, size: 12.5 });
    new Button(this, focus, x + half + 4, y, last ? 'Celebrate' : 'Next level', go, { w: half, h: 29, size: 12.5, main: true });
    restartOnResize(this, () => data);
    if (first) this.confetti();
  }

  private confetti() {
    this.add.particles(0, 0, 'fx', {
      frame: ['flake', 'dot'], x: { min: 0, max: view.w }, y: -8, speedY: { min: 40, max: 95 }, speedX: { min: -14, max: 14 }, lifespan: 5200,
      scale: { min: 0.09, max: 0.26 }, tint: [0xffffff, 0xffe0a0, 0xff9a86], alpha: { start: 0.9, end: 0.2 }, frequency: 70, maxAliveParticles: 70,
    });
  }
}
