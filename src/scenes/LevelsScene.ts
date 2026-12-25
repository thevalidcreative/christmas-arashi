import Phaser from 'phaser';
import { LEVEL_COUNT, saves } from '../core/save.ts';
import { asset } from '../core/asset.ts';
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
    const picture = scene.add.image(0, 0, cardKey(info.id)), zoom = Math.max((w - 7) / picture.width, (h - 7) / picture.height), cropW = (w - 7) / zoom, cropH = (h - 7) / zoom;
    picture.setScale(zoom).setCrop((picture.width - cropW) / 2, (picture.height - cropH) / 2, cropW, cropH);
    const foot = scene.add.graphics();
    foot.fillGradientStyle(0x050918, 0x050918, 0x050918, 0x050918, 0, 0, 0.96, 0.96).fillRect(-w / 2 + 3.5, -h * 0.12, w - 7, h * 0.4).fillStyle(0x050918, 0.96).fillRect(-w / 2 + 3.5, h * 0.279, w - 7, h * 0.221 - 3.5);
    const parts: Phaser.GameObjects.GameObject[] = [this.frame, picture, foot];
    const name = text(scene, -w / 2 + 8, h * 0.2, info.name.replace(/^The /, ''), { size: 11.5, align: 'left', colour: this.open ? COLOUR.snow : '#7383a8' }), tight = w < 90;
    parts.push(name.setScale(Math.min(1, (w - 14) / name.width)));
    if (this.open) {
      parts.push(...stars(scene, -w / 2 + (tight ? 16 : 20), h * 0.36, record?.stars ?? 0, tight ? 0.3 : 0.44));
      parts.push(text(scene, w / 2 - 8, h * 0.36, record ? `${record.gifts} / ${record.totalGifts}` : 'New', { size: tight ? 8 : 9.5, align: 'right', colour: record ? COLOUR.gold : COLOUR.red }));
    } else {
      picture.setTint(0x2c3654);
      parts.push(icon(scene, 0, -h * 0.12, 'lock', 0.62), text(scene, -w / 2 + 9, h * 0.36, 'Locked', { size: 9.5, align: 'left', colour: '#7383a8' }));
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
  setFocus(on: boolean) { this.frame.setTint(on ? 0xffd58a : 0xffffff); this.scene.tweens.add({ targets: this.root, scale: on ? 1.045 : 1, duration: 130, ease: 'Cubic.out' }); if (on) this.root.parentContainer ?? this.scene.children.bringToTop(this.root); }
  press() {
    if (this.open) { audioOf(this.scene).play('uiSelect'); this.action(); return; }
    audioOf(this.scene).play('block', 0.5);
    this.scene.tweens.add({ targets: this.root, x: this.root.x + 2, duration: 45, yoyo: true, repeat: 2 });
  }
}

export class LevelsScene extends Phaser.Scene {
  constructor() { super('Levels'); }

  preload() {
    for (const { id } of LEVELS) if (!this.textures.exists(cardKey(id))) this.load.image(cardKey(id), asset(`ui/cards/${id}.webp`));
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
