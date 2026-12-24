import Phaser from 'phaser';
import { LEVEL_COUNT, saves } from '../core/save.ts';
import { restartOnResize, useUnits, view } from '../core/view.ts';
import { LEVELS, type LevelInfo } from '../levels/catalog.ts';
import { audioOf } from '../systems/Audio.ts';
import { cardKey } from '../systems/assets.ts';
import { COLOUR, Focus, RoundButton, fadeTo, icon, panel, stars, text, type Item } from '../ui/kit.ts';
import { enterFullscreen } from '../ui/device.ts';
import { openMenu, playLevel } from './routes.ts';

/** One level on the map screen: its picture, name, stars and gifts, or a lock. */
class Card implements Item {
  readonly root: Phaser.GameObjects.Container;
  private readonly frame: Phaser.GameObjects.NineSlice;
  private readonly scene: Phaser.Scene;
  private readonly open: boolean;
  private readonly action: () => void;

  constructor(scene: Phaser.Scene, focus: Focus, index: number, info: LevelInfo, x: number, y: number, w: number, h: number, action: () => void) {
    const { data } = saves(), record = data.levels[info.id], current = index === data.unlocked - 1 && !record;
    this.scene = scene;
    this.action = action;
    this.open = index < data.unlocked;
    this.frame = panel(scene, 0, 0, w, h, 'card');
    const picture = scene.add.image(0, -h / 2 + 3, cardKey(info.id)).setOrigin(0.5, 0), pictureH = h * 0.62;
    const zoom = Math.max((w - 6) / picture.width, pictureH / picture.height);
    const cropW = (w - 6) / zoom, cropH = pictureH / zoom;
    picture.setScale(zoom).setCrop((picture.width - cropW) / 2, (picture.height - cropH) * 0.6, cropW, cropH).setY(-h / 2 + 3 - (picture.height - cropH) * 0.6 * zoom);
    const parts: Phaser.GameObjects.GameObject[] = [this.frame, picture];
    const name = text(scene, 0, h * 0.235, info.name.replace(/^The /, ''), { size: Math.min(11, w / 8.6), colour: this.open ? COLOUR.snow : '#7383a8' });
    parts.push(name);
    if (this.open) {
      parts.push(...stars(scene, -w * 0.2, h * 0.39, record?.stars ?? 0, 0.42));
      parts.push(record ? text(scene, w / 2 - 6, h * 0.39, `${record.gifts}/${record.totalGifts}`, { size: 9.5, align: 'right', colour: COLOUR.gold })
        : text(scene, w / 2 - 6, h * 0.39, 'New', { size: 9.5, align: 'right', colour: COLOUR.red }));
      if (record) parts.push(icon(scene, w / 2 - 10, -h / 2 + 11, 'check', 0.42));
    } else {
      picture.setTint(0x3a4668).setAlpha(0.6);
      parts.push(scene.add.rectangle(0, -h / 2 + 3 + pictureH / 2, w - 6, pictureH, 0x070c1c, 0.45), icon(scene, 0, -h / 2 + 3 + pictureH / 2, 'lock', 0.72), text(scene, 0, h * 0.39, 'Locked', { size: 9.5, colour: '#7383a8' }));
    }
    const badge = scene.add.image(-w / 2 + 11, -h / 2 + 11, 'ui', current ? 'ring-held' : 'ring-idle').setScale(0.1);
    parts.push(badge, text(scene, -w / 2 + 11, -h / 2 + 11, `${index + 1}`, { size: 10.5, colour: '#ffffff' }));
    this.root = scene.add.container(x, y, parts);
    if (current) scene.tweens.add({ targets: badge, scale: 0.118, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.inOut' });

    this.frame.setInteractive({ useHandCursor: this.open });
    this.frame.on('pointerover', (p: Phaser.Input.Pointer) => { if (!p.wasTouch) focus.hover(this); });
    this.frame.on('pointerdown', () => this.root.setScale(0.96));
    this.frame.on('pointerout', () => this.root.setScale(1));
    this.frame.on('pointerup', () => { this.root.setScale(1); this.press(); });
    focus.add(this, index === Math.min(data.unlocked, LEVEL_COUNT) - 1);
  }

  get x() { return this.root.x; }
  get y() { return this.root.y; }
  setFocus(on: boolean) { this.frame.setTint(on ? 0xffd58a : 0xffffff); }
  press() {
    if (this.open) { audioOf(this.scene).play('uiSelect'); this.action(); return; }
    audioOf(this.scene).play('block', 0.5);
    this.scene.tweens.add({ targets: this.root, x: this.root.x + 2, duration: 45, yoyo: true, repeat: 2 });
  }
}

export class LevelsScene extends Phaser.Scene {
  constructor() { super('Levels'); }

  preload() {
    for (const { id } of LEVELS) if (!this.textures.exists(cardKey(id))) this.load.image(cardKey(id), `assets/ui/cards/${id}.webp`);
  }

  create() {
    useUnits(this);
    const { w, h, portrait } = view, { levels } = saves().data;
    this.cameras.main.setBackgroundColor(0x070c1e);
    const sky = this.add.image(w / 2, h / 2, 'scenery-village-0').setAlpha(0.75);
    sky.setScale(Math.max(w / sky.width, h / sky.height));
    this.add.rectangle(0, 0, w, h, 0x050918, 0.42).setOrigin(0);

    const back = () => fadeTo(this, () => openMenu(this, 'Menu'), 180), focus = new Focus(this, back), head = portrait ? 34 : 22;
    new RoundButton(this, focus, 25, head, 'back', back, 15);
    text(this, w / 2, head, 'Choose a level', { title: true, size: portrait ? 19 : 17, colour: COLOUR.gold });
    const done = Object.values(levels), got = done.reduce((n, r) => n + r.stars, 0);
    this.add.image(w - 44, head, 'fx', 'star').setScale(0.17);
    text(this, w - 12, head, `${got}/${LEVELS.length * 3}`, { size: 13, align: 'right', colour: COLOUR.snow });

    const columns = portrait ? 2 : 5, rows = LEVELS.length / columns, gap = portrait ? 8 : 7, top = portrait ? 62 : 44, bottom = portrait ? 24 : 9;
    const cw = Math.min((w - 20 - gap * (columns - 1)) / columns, portrait ? 160 : 112), ch = Math.min((h - top - bottom - gap * (rows - 1)) / rows, cw * 1.02);
    const left = (w - (cw * columns + gap * (columns - 1))) / 2, start = top + (h - top - bottom - (ch * rows + gap * (rows - 1))) / 2;
    LEVELS.forEach((info, i) => {
      const x = left + cw / 2 + (i % columns) * (cw + gap), y = start + ch / 2 + Math.floor(i / columns) * (ch + gap);
      const card = new Card(this, focus, i, info, x, y, cw, ch, () => { enterFullscreen(); fadeTo(this, () => playLevel(this, i)); });
      card.root.setAlpha(0);
      this.tweens.add({ targets: card.root, alpha: 1, duration: 260, delay: i * 28 });
    });
    audioOf(this).playMusic('menu');
    restartOnResize(this);
    this.cameras.main.fadeIn(260, 4, 7, 18);
  }
}
