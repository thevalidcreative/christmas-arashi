import Phaser from 'phaser';
import { restartOnResize, useUnits, view } from '../core/view.ts';
import { LEVELS } from '../levels/catalog.ts';
import { audioOf } from '../systems/Audio.ts';
import { Button, COLOUR, Focus, flourish, panel, shade, text } from '../ui/kit.ts';
import { openMenu, playLevel } from './routes.ts';

export class PauseScene extends Phaser.Scene {
  constructor() { super('Pause'); }

  create(data: { index: number }) {
    useUnits(this);
    this.scene.pause('Hud');
    audioOf(this).setQuiet(true);
    const { w, h } = view, x = w / 2, ph = 216, top = (h - ph) / 2, focus = new Focus(this, () => this.resume());
    this.input.keyboard?.addKey('P').on('down', () => this.resume());
    shade(this, 0.66);
    panel(this, x, h / 2, 216, ph);
    text(this, x, top + 21, 'Paused', { title: true, size: 19, colour: COLOUR.gold });
    text(this, x, top + 39, LEVELS[data.index].name, { size: 11.5, colour: COLOUR.mist });
    flourish(this, x, top + 53, 0.7);
    const rows: [string, string, () => void, boolean][] = [
      ['Resume', 'play', () => this.resume(), false],
      ['Restart level', 'retry', () => playLevel(this, data.index), false],
      ['Settings', 'gear', () => { this.scene.sleep(); this.scene.launch('Settings', { from: 'Pause' }); }, true],
      ['Level selection', 'levels', () => openMenu(this, 'Levels'), false],
    ];
    rows.forEach(([label, symbol, act, again], i) => new Button(this, focus, x, top + 78 + i * 34, label, act, { w: 172, h: 29, symbol, main: i === 0, again }));
    restartOnResize(this, () => data);
  }

  private resume() {
    audioOf(this).setQuiet(false);
    this.scene.resume('Hud');
    this.scene.resume('Game');
    this.scene.stop();
  }
}
