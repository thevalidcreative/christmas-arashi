import Phaser from 'phaser';
import { HeroFigure } from '../rig/HeroFigure.ts';
import { restartOnResize, useUnits, view } from '../core/view.ts';
import { audioOf } from '../systems/Audio.ts';
import { Button, COLOUR, Focus, flourish, shade, text } from '../ui/kit.ts';
import type { GameScene } from './GameScene.ts';
import { openMenu } from './routes.ts';

const LINES = ['The snow covers your tracks.', 'The night is long. Get up.', 'The gifts are still waiting.', 'Even the wind held its breath.'];

export class GameOverScene extends Phaser.Scene {
  constructor() { super('GameOver'); }

  create(data: { index: number; line?: number }) {
    useUnits(this);
    this.scene.setVisible(false, 'Hud').pause('Hud');
    audioOf(this).setQuiet(true);
    data.line ??= Phaser.Math.Between(0, LINES.length - 1);
    const { w, h } = view, x = w / 2, middle = h / 2, focus = new Focus(this);
    const dark = shade(this, 0.84).setAlpha(0);
    const glow = this.add.image(x, middle - 62, 'fx', 'glow').setTint(0xb02030).setBlendMode(Phaser.BlendModes.ADD).setScale(1.7).setAlpha(0);
    const hero = new HeroFigure(this, x + 6, middle - 28, 1.9, 1, { still: true, stance: { lean: 87, head: -2, nt: -80, ns: -88, ft: -86, fs: -92, nu: 74, nh: 88, fu: 84, fh: 92, sword: 88, hip: 2.6, air: 1 } });
    hero.close();
    hero.fade(0);
    const title = text(this, x, middle + 4, 'You have fallen', { title: true, size: 25, colour: '#ff9a86' });
    const rest = [title, flourish(this, x, middle + 25, 0.9), text(this, x, middle + 43, LINES[data.line], { size: 12.5, colour: COLOUR.mist })];
    const game = this.scene.get('Game') as GameScene;
    const retry = () => {
      audioOf(this).setQuiet(false);
      this.scene.setVisible(true, 'Hud').resume('Hud');
      this.scene.resume('Game');
      game.continueFromCheckpoint();
      this.scene.stop();
    };
    const buttons = [
      new Button(this, focus, x - 78, middle + 80, 'Retry', retry, { main: true, symbol: 'retry', w: 146, h: 32, size: 14 }).root,
      new Button(this, focus, x + 78, middle + 80, 'Levels', () => openMenu(this, 'Levels'), { symbol: 'levels', w: 146, h: 32, size: 14 }).root,
    ];
    this.tweens.add({ targets: dark, alpha: 1, duration: 420 });
    this.tweens.add({ targets: glow, alpha: { from: 0, to: 0.8 }, duration: 700, delay: 120, onUpdate: () => hero.fade(glow.alpha) });
    this.tweens.add({ targets: [...rest, ...buttons], alpha: { from: 0, to: 1 }, y: '-=5', duration: 420, delay: 260 });
    restartOnResize(this, () => data);
  }
}
