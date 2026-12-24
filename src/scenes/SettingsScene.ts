import Phaser from 'phaser';
import { QUALITY_CHANGED } from '../core/quality.ts';
import { saves, type Quality } from '../core/save.ts';
import { restartOnResize, useUnits, view } from '../core/view.ts';
import { audioOf } from '../systems/Audio.ts';
import { usesTouch } from '../ui/device.ts';
import { Button, COLOUR, Focus, Slider, flourish, panel, text } from '../ui/kit.ts';

const QUALITIES: [Quality, string][] = [['auto', 'Automatic'], ['high', 'High'], ['low', 'Battery saver']];
const SIZES: [number, string][] = [[0.85, 'Small'], [1, 'Medium'], [1.2, 'Large']];

/** Opened from the menu, or over a paused level. */
export class SettingsScene extends Phaser.Scene {
  constructor() { super('Settings'); }

  create(data: { from: 'Menu' | 'Pause'; index?: number }) {
    useUnits(this);
    const store = saves(), { settings } = store.data, { w, h } = view, audio = audioOf(this);
    this.add.rectangle(0, 0, w, h, 0x050918, data.from === 'Menu' ? 1 : 0.82).setOrigin(0).setInteractive();
    if (data.from === 'Menu') { const sky = this.add.image(w / 2, h / 2, 'scenery-village-0').setAlpha(0.6); sky.setScale(Math.max(w / sky.width, h / sky.height)); }
    const back = () => { store.write(); if (data.from === 'Menu') this.scene.start('Menu'); else { this.scene.stop(); this.scene.wake('Pause'); } };
    const focus = new Focus(this, back), x = w / 2, pw = Math.min(310, w - 24), rows = usesTouch() ? 5 : 3, step = 31, ph = 96 + rows * step, top = (h - ph) / 2;
    panel(this, x, h / 2, pw, ph);
    text(this, x, top + 20, 'Settings', { title: true, size: 18, colour: COLOUR.gold });
    flourish(this, x, top + 34, 0.7);
    let row = 0;
    const line = (label: string) => { const y = top + 58 + row++ * step; text(this, x - pw / 2 + 20, y, label, { align: 'left', size: 13 }); return y; };
    const right = x + pw / 2 - 78;
    new Slider(this, focus, right, line('Music'), 116, settings.music, (v) => { settings.music = v; audio.refresh(); });
    new Slider(this, focus, right, line('Sound effects'), 116, settings.sfx, (v) => { settings.sfx = v; audio.refresh(); });
    const choice = <T,>(label: string, options: [T, string][], get: () => T, set: (v: T) => void) => {
      const y = line(label), at = () => Math.max(0, options.findIndex(([v]) => v === get()));
      new Button(this, focus, right, y, options[at()][1], () => { set(options[(at() + 1) % options.length][0]); store.write(); this.scene.restart(data); }, { w: 126, h: 25, size: 12 });
    };
    choice('Graphics', QUALITIES, () => settings.quality, (v) => { settings.quality = v; this.game.events.emit(QUALITY_CHANGED); });
    if (usesTouch()) {
      choice('Button size', SIZES, () => settings.buttonSize, (v) => { settings.buttonSize = v; });
      choice('Vibration', [[true, 'On'], [false, 'Off']], () => settings.vibration, (v) => { settings.vibration = v; });
    }
    new Button(this, focus, x, top + ph - 24, 'Done', back, { main: true, w: 110, h: 28 });
    restartOnResize(this, () => data);
  }
}
