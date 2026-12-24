import Phaser from 'phaser';
import { HeroFigure } from '../rig/HeroFigure.ts';
import { SKILLS } from '../config/skills.ts';
import { saves, starsLeft } from '../core/save.ts';
import { restartOnResize, useUnits, view } from '../core/view.ts';
import { LEVELS } from '../levels/catalog.ts';
import { audioOf } from '../systems/Audio.ts';
import { unloadLevels } from '../systems/assets.ts';
import { enterFullscreen } from '../ui/device.ts';
import { COLOUR, Focus, MenuLine, RoundButton, SiteLink, fadeTo, text } from '../ui/kit.ts';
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
    else side.fillGradientStyle(0x050918, 0x050918, 0x050918, 0x050918, 0.86, 0, 0.86, 0).fillRect(0, 0, w * 0.62, h);

    const x = portrait ? 74 : Math.max(26, w * 0.075), logoW = portrait ? Math.min(286, w - 30) : Math.min(236, w * 0.5);
    const logo = this.add.image(portrait ? w / 2 : x + logoW / 2 - 4, portrait ? h * 0.15 : 58, 'logo').setDepth(31).setAlpha(0);
    logo.setScale(logoW / logo.width);
    this.tweens.add({ targets: logo, alpha: 1, y: { from: logo.y - 8, to: logo.y }, duration: 700, ease: 'Cubic.out' });

    // The hero looks out over the valley from a ledge.
    const hx = portrait ? w * 0.6 : w * 0.77, hy = portrait ? h * 0.55 : h - 40, zoom = portrait ? 3 : 3.7;
    this.add.image(portrait ? w * 0.18 : w * 0.54, hy - 9, 'ledge').setOrigin(0, 0).setScale(1 / 3 * 1.35).setDepth(portrait ? 22 : 25);
    const moon = this.add.image(hx + 6, hy - zoom * 24, 'fx', 'glow').setBlendMode(Phaser.BlendModes.ADD).setTint(0x7fa8ff).setScale(portrait ? 2.6 : 3.4).setAlpha(0.42).setDepth(21);
    this.tweens.add({ targets: moon, alpha: 0.28, duration: 2600, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    new HeroFigure(this, hx, hy + 5, zoom, portrait ? 23 : 26);

    const focus = new Focus(this), started = Object.keys(save.levels).length > 0 || save.unlocked > 1, next = Math.min(save.unlocked, LEVELS.length) - 1, spare = starsLeft(save);
    const go = (act: () => void) => () => { enterFullscreen(); fadeTo(this, act); };
    const top = portrait ? h * 0.645 : 122, step = portrait ? 43 : 30;
    const rows: [string, string, () => void][] = [
      [started ? 'Continue' : 'Play', 'play', go(() => playLevel(this, next))],
      ['Levels', 'levels', go(() => openMenu(this, 'Levels'))],
      ['Skills', 'skills', go(() => openMenu(this, 'Skills'))],
      ['Settings', 'gear', () => this.scene.start('Settings', { from: 'Menu' })],
      ['Credits', 'info', () => this.scene.start('Credits')],
    ];
    rows.forEach(([label, symbol, act], i) => {
      const line = new MenuLine(this, focus, x, top + i * step, label, symbol, act, { first: i === 0, w: 176, h: portrait ? 38 : 28, size: portrait ? 19 : i === 0 ? 18 : 15 });
      line.root.setDepth(32).setAlpha(0);
      this.tweens.add({ targets: line.root, alpha: 1, x: { from: x - 16, to: x }, duration: 380, delay: 160 + i * 60, ease: 'Cubic.out' });
    });
    if (spare >= 2 && SKILLS.some((s) => !save.skills.includes(s.id) && s.cost <= spare)) {
      const dot = this.add.image(x + (portrait ? 128 : 104), top + 2 * step, 'fx', 'star').setScale(0.13).setDepth(33);
      this.tweens.add({ targets: dot, scale: 0.17, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    }
    if (started) text(this, x + (portrait ? 168 : 150), top + 1, LEVELS[next].name, { size: portrait ? 11 : 10.5, align: 'left', colour: COLOUR.mist, wrap: 90 }).setDepth(32);

    new SiteLink(this, focus, portrait ? w / 2 : w - 12, h - 11, { before: 'A game by ', align: portrait ? 'center' : 'right' }).words.setDepth(33);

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
