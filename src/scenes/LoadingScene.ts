import Phaser from 'phaser';
import { useUnits, view } from '../core/view.ts';
import { LEVELS, mapOf } from '../levels/catalog.ts';
import { cardKey, queueLevel, registerAnims, unloadLevels } from '../systems/assets.ts';
import { audioOf } from '../systems/Audio.ts';
import { Button, COLOUR, flourish, text } from '../ui/kit.ts';
import { openMenu, playLevel } from './routes.ts';

const SHORTEST = 900;

/** Loads one level's artwork and music, and frees the last one's. */
export class LoadingScene extends Phaser.Scene {
  constructor() { super('Loading'); }

  // Not `init`: Phaser resets the loader straight after that.
  create(data: { index: number }) {
    const info = LEVELS[data.index], began = performance.now();
    useUnits(this);
    const { w, h } = view, x = w / 2;
    this.cameras.main.setBackgroundColor(0x060a18);
    const showCard = () => {
      const card = this.add.image(x, h / 2, cardKey(info.id)).setAlpha(0).setDepth(-1);
      card.setScale(Math.max(w / card.width, h / card.height) * 1.04);
      this.tweens.add({ targets: card, alpha: 0.26, duration: 250 });
    };
    if (this.textures.exists(cardKey(info.id))) showCard();
    else this.load.once(`filecomplete-image-${cardKey(info.id)}`, showCard);
    text(this, x, h * 0.36, `Level ${data.index + 1}`, { size: 13, colour: COLOUR.mist });
    text(this, x, h * 0.45, info.name, { size: 25, title: true, colour: COLOUR.gold, wrap: w - 30 });
    flourish(this, x, h * 0.55, 1.1);
    text(this, x, h * 0.63, info.story, { size: 12, colour: COLOUR.snow, wrap: w - 60 });
    this.add.rectangle(x - 70, h * 0.78, 140, 2, 0x26345c).setOrigin(0, 0.5);
    const bar = this.add.rectangle(x - 70, h * 0.78, 140, 2, 0xf3d08a).setOrigin(0, 0.5).setScale(0, 1);
    this.cameras.main.fadeIn(200, 4, 7, 18);

    unloadLevels(this, info);
    let failed = false;
    const progress = (v: number) => bar.setScale(v, 1);
    const wrong = () => {
      if (failed) return;
      failed = true;
      text(this, x, h * 0.78 + 14, 'Part of this level could not be loaded. Check your connection.', { size: 11, colour: COLOUR.red, wrap: w - 40 });
      new Button(this, null, x - 72, h * 0.91, 'Try again', () => playLevel(this, data.index), { main: true });
      new Button(this, null, x + 72, h * 0.91, 'Back', () => openMenu(this, 'Levels'));
    };
    this.load.on('progress', progress);
    this.load.on('loaderror', wrong);
    this.load.once('complete', () => {
      this.load.off('progress', progress);
      this.load.off('loaderror', wrong);
      if (failed) return;
      registerAnims(this);
      this.time.delayedCall(Math.max(0, SHORTEST - (performance.now() - began)), () => {
        audioOf(this).setQuiet(false);
        this.cameras.main.fadeOut(220, 4, 7, 18);
        this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start('Game', { index: data.index }));
      });
    });
    queueLevel(this.load, info, mapOf(info));
    this.load.start();
  }
}
