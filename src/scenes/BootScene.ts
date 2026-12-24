import Phaser from 'phaser';
import { useUnits, view } from '../core/view.ts';
import { createAudio } from '../systems/Audio.ts';
import { queueCommon, registerAnims } from '../systems/assets.ts';

const FONTS = ['700 20px Cinzel', '600 20px "Barlow Condensed"'];

/** Loads what every screen needs. The page itself shows the first splash. */
export class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }

  preload() {
    useUnits(this);
    const x = view.w / 2 - 60, y = view.h * 0.86;
    this.add.rectangle(x, y, 120, 2, 0x26345c).setOrigin(0, 0.5);
    const bar = this.add.rectangle(x, y, 120, 2, 0xf3d08a).setOrigin(0, 0.5).setScale(0, 1);
    this.load.on('progress', (v: number) => bar.setScale(v, 1));
    queueCommon(this.load);
  }

  create() {
    createAudio(this);
    registerAnims(this);
    const start = () => { document.getElementById('splash')?.classList.add('gone'); this.scene.start('Menu'); };
    // Phaser draws text once, so the fonts must be ready before the first screen.
    Promise.race([Promise.all(FONTS.map((f) => document.fonts.load(f))), new Promise((done) => setTimeout(done, 3000))]).then(start, start);
  }
}
