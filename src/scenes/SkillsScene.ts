import Phaser from 'phaser';
import { SKILLS, type SkillInfo } from '../config/skills.ts';
import { learn, saves, starsLeft } from '../core/save.ts';
import { restartOnResize, useUnits, view } from '../core/view.ts';
import { audioOf } from '../systems/Audio.ts';
import { usesTouch } from '../ui/device.ts';
import { COLOUR, Focus, RoundButton, fadeTo, icon, panel, text, type Item } from '../ui/kit.ts';
import { openMenu } from './routes.ts';

/** One skill: what it does, and what it costs or that it is known. */
class SkillCard implements Item {
  readonly root: Phaser.GameObjects.Container;
  private readonly frame: Phaser.GameObjects.NineSlice;
  private readonly scene: Phaser.Scene;
  private readonly action: () => void;

  constructor(scene: Phaser.Scene, focus: Focus, s: SkillInfo, x: number, y: number, w: number, h: number, first: boolean, action: () => void) {
    const { data } = saves(), known = data.skills.includes(s.id), afford = starsLeft(data) >= s.cost;
    this.scene = scene;
    this.action = action;
    this.frame = panel(scene, 0, 0, w, h, 'card');
    const ix = -w / 2 + 26, left = -w / 2 + 50, ring = scene.add.image(ix, -h * 0.14, 'ui', known ? 'ring-held' : 'ring-idle').setScale(0.2), symbol = icon(scene, ix, -h * 0.14, s.icon, 0.72).setAlpha(known || afford ? 1 : 0.45);
    const parts: Phaser.GameObjects.GameObject[] = [this.frame, ring, symbol,
      text(scene, left, -h / 2 + 14, s.name, { title: true, align: 'left', size: 12.5, colour: known ? COLOUR.gold : COLOUR.snow }),
      text(scene, left, -h / 2 + 24, s.text, { align: 'left', size: 10.5, colour: COLOUR.mist, wrap: w - 58 }).setOrigin(0, 0)];
    if (known) parts.push(icon(scene, ix, h / 2 - 14, 'check', 0.42));
    else parts.push(scene.add.image(ix - 7, h / 2 - 14, 'fx', 'star').setScale(0.13).setAlpha(afford ? 1 : 0.5), text(scene, ix + 3, h / 2 - 14, `${s.cost}`, { align: 'left', size: 12.5, colour: afford ? COLOUR.gold : COLOUR.red }));
    if (s.key && !usesTouch()) parts.push(text(scene, w / 2 - 9, -h / 2 + 14, s.key, { align: 'right', size: 11, colour: COLOUR.mist }));
    this.root = scene.add.container(x, y, parts);
    this.frame.setInteractive({ useHandCursor: !known });
    this.frame.on('pointerover', (p: Phaser.Input.Pointer) => { if (!p.wasTouch) focus.hover(this); });
    this.frame.on('pointerdown', () => { focus.hover(this); this.root.setScale(0.97); });
    this.frame.on('pointerout', () => this.root.setScale(1));
    this.frame.on('pointerup', () => { this.root.setScale(1); this.press(); });
    focus.add(this, first);
  }

  get x() { return this.root.x; }
  get y() { return this.root.y; }
  setFocus(on: boolean) { this.frame.setTint(on ? 0xffdca0 : 0xffffff); }
  press() { this.action(); }
  refuse() { audioOf(this.scene).play('block', 0.5); this.scene.tweens.add({ targets: this.root, x: this.root.x + 3, duration: 45, yoyo: true, repeat: 2 }); }
}

/** Stars earned in levels buy new skills. */
export class SkillsScene extends Phaser.Scene {
  constructor() { super('Skills'); }

  create(data: { at?: number }) {
    useUnits(this);
    const { w, h, portrait } = view, store = saves(), left = starsLeft(store.data);
    this.cameras.main.setBackgroundColor(0x070c1e);
    const sky = this.add.image(w / 2, h / 2, 'scenery-village-0').setAlpha(0.7);
    sky.setScale(Math.max(w / sky.width, h / sky.height));
    this.add.rectangle(0, 0, w, h, 0x050918, 0.45).setOrigin(0);
    const back = () => fadeTo(this, () => openMenu(this, 'Menu'), 180), focus = new Focus(this, back), head = portrait ? 34 : 23;
    new RoundButton(this, focus, 25, head, 'back', back, 15);
    text(this, w / 2, head, 'Skills', { title: true, size: portrait ? 20 : 18, colour: COLOUR.gold });
    this.add.image(w - 34, head, 'fx', 'star').setScale(0.2);
    text(this, w - 12, head, `${left}`, { size: 15, align: 'right' });
    const columns = portrait ? 1 : w > 430 ? 3 : 2, rows = SKILLS.length / columns, gap = 8, top = portrait ? 78 : 52, bottom = 12;
    const cw = Math.min((w - 24 - gap * (columns - 1)) / columns, portrait ? 300 : 190), ch = Math.min((h - top - bottom - gap * (rows - 1)) / rows, portrait ? 84 : 96), x0 = (w - (cw * columns + gap * (columns - 1))) / 2, y0 = top + (h - top - bottom - (ch * rows + gap * (rows - 1))) / 2;
    if (portrait) text(this, w / 2, head + 24, 'Earn stars in levels. Spend them here.', { size: 11.5, colour: COLOUR.mist });
    SKILLS.forEach((s, i) => {
      const x = x0 + cw / 2 + (i % columns) * (cw + gap), y = y0 + ch / 2 + Math.floor(i / columns) * (ch + gap);
      const card = new SkillCard(this, focus, s, x, y, cw, ch, i === (data.at ?? 0), () => {
        if (store.data.skills.includes(s.id)) return;
        if (!learn(store.data, s.id)) { card.refuse(); return; }
        store.write();
        audioOf(this).play('checkpoint');
        this.scene.restart({ at: i });
      });
      if (data.at === undefined) { card.root.setAlpha(0); this.tweens.add({ targets: card.root, alpha: 1, duration: 260, delay: i * 40 }); }
      else if (data.at === i) { const glow = this.add.image(x, y, 'fx', 'glow').setBlendMode('ADD').setTint(0xffd890).setScale(2.4); this.tweens.add({ targets: glow, alpha: 0, scale: 4, duration: 600 }); }
    });
    restartOnResize(this, () => data);
    if (data.at === undefined) this.cameras.main.fadeIn(260, 4, 7, 18);
  }
}
