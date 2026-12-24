import Phaser from 'phaser';
import { restartOnResize, useUnits, view } from '../core/view.ts';
import { Button, COLOUR, Focus, SITE, SiteLink, flourish, panel, text } from '../ui/kit.ts';

const LINES: [string, string][] = [
  ['Created and developed by', SITE],
  ['Village and fortress theme', '“Shchedryk”, Mykola Leontovych'],
  ['Menu theme', '“God Rest Ye Merry, Gentlemen”, traditional'],
  ['Frost theme', '“In the Bleak Midwinter”, Gustav Holst'],
  ['Shadow theme', '“Coventry Carol”, traditional'],
  ['Ending', '“Joy to the World”, Lowell Mason'],
  ['Typefaces', 'Cinzel, Barlow Condensed (Open Font License)'],
  ['Game engine', 'Phaser'],
];

export class CreditsScene extends Phaser.Scene {
  constructor() { super('Credits'); }

  create() {
    useUnits(this);
    const { w, h, portrait } = view, back = () => this.scene.start('Menu'), focus = new Focus(this, back), sky = this.add.image(w / 2, h / 2, 'scenery-village-0').setAlpha(0.6);
    sky.setScale(Math.max(w / sky.width, h / sky.height));
    const wide = !portrait, pw = Math.min(400, w - 20), step = wide ? 18.5 : 32, ph = 92 + LINES.length * step, top = (h - ph) / 2;
    panel(this, w / 2, h / 2, pw, ph);
    text(this, w / 2, top + 20, 'Credits', { title: true, size: 18, colour: COLOUR.gold });
    flourish(this, w / 2, top + 34, 0.7);
    LINES.forEach(([what, who], i) => {
      const y = top + 54 + i * step;
      // The right column is the longer one, so the pair sits a little left of the middle.
      if (wide) { text(this, w / 2 - 32, y, what, { align: 'right', size: 11, colour: COLOUR.mist }); if (who === SITE) new SiteLink(this, focus, w / 2 - 24, y, { align: 'left' }); else text(this, w / 2 - 24, y, who, { align: 'left', size: 11 }); }
      else { text(this, w / 2, y - 6, what, { size: 11, colour: COLOUR.mist }); if (who === SITE) new SiteLink(this, focus, w / 2, y + 7, { size: 12 }); else text(this, w / 2, y + 7, who, { size: 12 }); }
    });
    new Button(this, focus, w / 2, top + ph - 22, 'Back', back, { main: true, w: 110, h: 27 });
    restartOnResize(this);
  }
}
