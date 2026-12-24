import Phaser from 'phaser';
import { CHARACTERS, HERO_DENSITY } from '../config/art.ts';
import { saves } from '../core/save.ts';
import { restartOnResize, useUnits, view } from '../core/view.ts';
import { LEVELS } from '../levels/catalog.ts';
import { audioOf } from '../systems/Audio.ts';
import { unloadLevels } from '../systems/assets.ts';
import { enterFullscreen } from '../ui/device.ts';
import { Button, COLOUR, Focus, RoundButton, fadeTo, flourish, text } from '../ui/kit.ts';
import { canInstall, install, onInstallChange } from '../core/pwa.ts';
import { Scenery } from '../world/Scenery.ts';
import { Weather } from '../world/Weather.ts';
import { openMenu, playLevel } from './routes.ts';

export class MenuScene extends Phaser.Scene {
  private scenery!: Scenery;
  private weather!: Weather;
  private drift = 0;

  constructor() { super('Menu'); }

  create() {
    useUnits(this);
    unloadLevels(this, null);
    const { w, h, portrait } = view, save = saves().data;
    this.scenery = new Scenery(this, 'village', !portrait);
    this.weather = new Weather(this, { snow: 1.1, fog: 0.7, fogTint: 0xb0c4f0 }, { w, h });
    // A dark side for the text, fading into the picture.
    const side = this.add.graphics().setDepth(30);
    if (portrait) side.fillGradientStyle(0x050918, 0x050918, 0x050918, 0x050918, 0.1, 0.1, 0.82, 0.82).fillRect(0, h * 0.42, w, h * 0.58);
    else side.fillGradientStyle(0x050918, 0x050918, 0x050918, 0x050918, 0.82, 0, 0.82, 0).fillRect(0, 0, w * 0.72, h);

    const x = portrait ? w / 2 : Math.max(118, w * 0.27), logoW = portrait ? Math.min(270, w - 40) : 210;
    const logo = this.add.image(x, portrait ? h * 0.2 : 60, 'logo').setDepth(31);
    logo.setScale(logoW / logo.width);
    if (!portrait) flourish(this, x, 102, 0.9).setDepth(31);

    const size = portrait ? 2.7 : 3.3;
    const hero = this.add.sprite(portrait ? w * 0.52 : w * 0.76, portrait ? h * 0.565 : h - 22, 'hero').setOrigin(...CHARACTERS.player.origin)
      .setScale(size / HERO_DENSITY).setDepth(portrait ? 29 : 24).play('hero-idle');
    this.add.ellipse(hero.x, hero.y + 2, 74, 9, 0x04081a, 0.45).setDepth(hero.depth - 1);

    const focus = new Focus(this), started = Object.keys(save.levels).length > 0 || save.unlocked > 1, next = Math.min(save.unlocked, LEVELS.length) - 1;
    const go = (act: () => void) => () => { enterFullscreen(); fadeTo(this, act); };
    const top = portrait ? h * 0.655 : 134, step = portrait ? 41 : 34, wide = portrait ? 180 : 158, tall = portrait ? 35 : 29;
    const rows: [string, string, () => void][] = [
      [started ? 'Continue' : 'Play', 'play', go(() => playLevel(this, next))],
      ['Levels', 'levels', go(() => openMenu(this, 'Levels'))],
      ['Settings', 'gear', () => this.scene.start('Settings', { from: 'Menu' })],
      ['Credits', 'info', () => this.scene.start('Credits')],
    ];
    rows.forEach(([label, symbol, act], i) => new Button(this, focus, x, top + i * step, label, act, { w: wide, h: tall, symbol, main: i === 0, size: portrait ? 16 : 14 }).root.setDepth(32));
    if (started) text(this, x, top - (portrait ? 28 : 21), `Next: ${LEVELS[next].name}`, { size: portrait ? 12 : 10.5, colour: COLOUR.mist }).setDepth(32);

    const installer = new RoundButton(this, focus, w - 26, 26, 'install', install);
    installer.root.setDepth(32);
    const tag = text(this, w - 48, 26, 'Install game', { size: 11.5, colour: COLOUR.snow, align: 'right' }).setDepth(32);
    const show = () => { installer.root.setVisible(canInstall()); tag.setVisible(canInstall()); };
    show();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, onInstallChange(show));

    audioOf(this).playAmbience(null);
    audioOf(this).playMusic('menu');
    restartOnResize(this);
    this.cameras.main.fadeIn(500, 4, 7, 18);
  }

  update(_time: number, delta: number) {
    this.drift += delta * 0.012;
    this.scenery.update(this.drift, 0, view.w, view.h);
    this.weather.update(delta, this.drift, 0, view.w, view.h);
  }
}
