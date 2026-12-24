import Phaser from 'phaser';
import { HeroFigure } from '../rig/HeroFigure.ts';
import { saves } from '../core/save.ts';
import { restartOnResize, useUnits, view } from '../core/view.ts';
import { LEVELS } from '../levels/catalog.ts';
import { audioOf } from '../systems/Audio.ts';
import { queueMusic } from '../systems/assets.ts';
import { Button, COLOUR, Focus, SiteLink, fadeTo, flourish, text } from '../ui/kit.ts';
import { Scenery } from '../world/Scenery.ts';
import { Weather } from '../world/Weather.ts';
import { openMenu, playLevel } from './routes.ts';

const STORY = [
  'The hammer fell, and the halls went quiet.',
  'By first light, every sack was on its way home.',
  'And in the frozen village, the windows began to glow.',
];

/** The gifts come home: the village lit up, a short story, then the totals. */
export class EndingScene extends Phaser.Scene {
  private scenery!: Scenery;
  private weather!: Weather;
  private drift = 0;

  constructor() { super('Ending'); }
  preload() { queueMusic(this.load, 'music-ending'); }

  create(data: { told?: boolean }) {
    useUnits(this);
    const { w, h, portrait } = view, ground = portrait ? h * 0.6 : h - 26, audio = audioOf(this);
    audio.playAmbience(null);
    audio.playMusic('ending');
    this.scenery = new Scenery(this, 'village', !portrait);
    this.weather = new Weather(this, { snow: 1.3, fog: 0.5, fogTint: 0xffe0c0 }, { w, h });
    const prop = (frame: string, x: number, size: number) => this.add.image(x, ground + 4, 'fx', frame).setOrigin(0.5, 1).setScale(size / 3).setDepth(5);
    const glow = (x: number, y: number, size: number, tint = 0xffc060) => {
      const g = this.add.image(x, y, 'fx', 'glow').setBlendMode(Phaser.BlendModes.ADD).setTint(tint).setScale(size).setAlpha(0.5).setDepth(6);
      this.tweens.add({ targets: g, alpha: 0.75, duration: 1300, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    };
    const cx = portrait ? w / 2 : w * 0.7;
    this.add.ellipse(cx, ground + 7, 260, 16, 0xb9cbef, 0.9).setDepth(4);
    prop('treeLit', cx + 26, 2.3); glow(cx + 26, ground - 80, 2.1);
    prop('sack', cx - 52, 1.05); glow(cx - 52, ground - 34, 1.3);
    [-104, -20, 74, 98].forEach((dx, i) => prop(`gift${i % 3}`, cx + dx, 1.1));
    new HeroFigure(this, cx - 12, ground + 3, 1.9, 7, { facing: -1, wind: 20 });

    const x = portrait ? w / 2 : w * 0.29, mid = portrait ? h * 0.79 : h / 2, wrap = portrait ? w - 40 : w * 0.46;
    const wash = this.add.graphics().setDepth(30);
    if (portrait) wash.fillStyle(0x050918, 0.78).fillRect(0, h * 0.64, w, h * 0.36);
    else wash.fillGradientStyle(0x050918, 0x050918, 0x050918, 0x050918, 0.86, 0, 0.86, 0).fillRect(0, 0, w * 0.68, h);
    if (data.told) this.finale(x, mid, wrap);
    else {
      STORY.forEach((line, i) => {
        const words = text(this, x, mid, line, { size: 17, colour: COLOUR.snow, wrap }).setDepth(31).setAlpha(0);
        this.tweens.add({ targets: words, alpha: 1, duration: 700, delay: 500 + i * 3300, hold: 1900, yoyo: true });
      });
      const skip = () => { this.tweens.killAll(); this.scene.restart({ told: true }); };
      this.time.delayedCall(500 + STORY.length * 3300, skip);
      this.input.once('pointerup', skip);
      this.input.keyboard?.once('keydown', skip);
    }
    restartOnResize(this, () => data);
    this.cameras.main.fadeIn(data.told ? 200 : 1200, 255, 244, 220);
  }

  update(_time: number, delta: number) {
    this.drift += delta * 0.006;
    this.scenery.update(this.drift, 0, view.w, view.h);
    this.weather.update(delta, this.drift, 0, view.w, view.h);
  }

  private finale(x: number, mid: number, wrap: number) {
    const records = Object.values(saves().data.levels), sum = (pick: (r: (typeof records)[number]) => number) => records.reduce((n, r) => n + pick(r), 0);
    const focus = new Focus(this);
    const parts = [
      text(this, x, mid - 80, 'Merry Christmas', { title: true, size: Math.min(27, x * 0.194), colour: COLOUR.gold }),
      flourish(this, x, mid - 56),
      text(this, x, mid - 34, sum((r) => r.gifts) >= sum((r) => r.totalGifts) && records.length === LEVELS.length ? 'You brought every gift home.' : 'The stolen gifts are home.', { size: 14.5, wrap }),
    ];
    const totals: [string, string][] = [
      ['Levels', `${records.length} of ${LEVELS.length}`], ['Stars', `${sum((r) => r.stars)} of ${LEVELS.length * 3}`],
      ['Gifts', `${sum((r) => r.gifts)} of ${sum((r) => r.totalGifts)}`], ['Total score', sum((r) => r.score).toLocaleString('en')],
    ];
    totals.forEach(([label, value], i) => parts.push(
      text(this, x - 70, mid - 9 + i * 16, label, { align: 'left', size: 13, colour: COLOUR.mist }) as never,
      text(this, x + 70, mid - 9 + i * 16, value, { align: 'right', size: 13.5 }) as never,
    ));
    for (const part of parts) part.setDepth(31);
    this.tweens.add({ targets: parts, alpha: { from: 0, to: 1 }, duration: 700, delay: this.tweens.stagger(70, {}) });
    const bw = Math.min(116, x - 12), side = bw / 2 + 4;
    new Button(this, focus, x - side, mid + 80, 'Play again', () => fadeTo(this, () => playLevel(this, 0)), { w: bw, h: 29, main: true }).root.setDepth(32);
    new Button(this, focus, x + side, mid + 80, 'Levels', () => fadeTo(this, () => openMenu(this, 'Levels')), { w: bw, h: 29 }).root.setDepth(32);
    new SiteLink(this, focus, x, mid + 108, { before: 'A game by ' }).words.setDepth(32);
  }
}
