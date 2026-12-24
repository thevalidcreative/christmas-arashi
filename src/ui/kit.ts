import Phaser from 'phaser';
import { view } from '../core/view.ts';
import { audioOf } from '../systems/Audio.ts';

const ONE = 1 / 3;
export const COLOUR = { gold: '#f3d08a', snow: '#e9f0ff', mist: '#a9b8da', red: '#ff8a78', ink: '#0a1024' };
type Align = 'left' | 'center' | 'right';

interface TextLook { size?: number; colour?: string; title?: boolean; align?: Align; wrap?: number }
export function text(scene: Phaser.Scene, x: number, y: number, words: string, { size = 11, colour = COLOUR.snow, title = false, align = 'center', wrap }: TextLook = {}) {
  return scene.add.text(x, y, words, {
    fontFamily: title ? 'Cinzel, serif' : '"Barlow Condensed", sans-serif', fontStyle: title ? '700' : '600', fontSize: `${size}px`, color: colour, align,
    wordWrap: wrap ? { width: wrap } : undefined, padding: { x: 2, y: 2 },
  }).setResolution(view.scale).setOrigin(align === 'left' ? 0 : align === 'right' ? 1 : 0.5, 0.5).setShadow(0, 1, 'rgba(3,6,18,0.75)', 3, false, true);
}

export const icon = (scene: Phaser.Scene, x: number, y: number, name: string, size = 1) => scene.add.image(x, y, 'ui', `icon-${name}`).setScale(ONE * size);
export const flourish = (scene: Phaser.Scene, x: number, y: number, size = 1) => scene.add.image(x, y, 'ui', 'flourish').setScale(ONE * size);

/** A framed panel that stretches without distorting its corners. */
export function panel(scene: Phaser.Scene, x: number, y: number, w: number, h: number, texture: 'panel' | 'card' | 'button' | 'buttonHot' = 'panel') {
  return scene.add.nineslice(x, y, texture, undefined, w / ONE, h / ONE, 30, 30, 30, 30).setScale(ONE);
}

export function shade(scene: Phaser.Scene, alpha: number) {
  return scene.add.rectangle(0, 0, view.w, view.h, 0x040816, alpha).setOrigin(0).setInteractive();
}

export interface Item { setFocus(on: boolean): void; press(): void; adjust?(by: number): void; readonly x: number; readonly y: number }

/** Arrow keys and Enter for any set of buttons; the nearest one in that direction takes focus. */
export class Focus {
  private items: Item[] = [];
  private index = -1;
  private readonly scene: Phaser.Scene;

  constructor(scene: Phaser.Scene, onBack?: () => void) {
    this.scene = scene;
    const keys = scene.input.keyboard;
    const on = (names: string[], act: () => void) => { for (const name of names) keys?.addKey(name).on('down', act); };
    on(['UP', 'W'], () => this.move(0, -1));
    on(['DOWN', 'S'], () => this.move(0, 1));
    on(['LEFT', 'A'], () => this.move(-1, 0));
    on(['RIGHT', 'D'], () => this.move(1, 0));
    on(['ENTER', 'SPACE', 'J', 'X'], () => this.items[this.index]?.press());
    if (onBack) on(['ESC'], onBack);
  }

  add<T extends Item>(item: T, first = false): T {
    this.items.push(item);
    if (first) this.select(this.items.length - 1, true);
    return item;
  }

  hover(item: Item) { const i = this.items.indexOf(item); if (i !== this.index) this.select(i, false); }

  private move(dx: number, dy: number) {
    const from = this.items[this.index];
    if (!from) { if (this.items.length) this.select(0, false); return; }
    if (dx && from.adjust) { from.adjust(dx); return; }
    let best = -1, bestScore = Infinity;
    this.items.forEach((item, i) => {
      const x = item.x - from.x, y = item.y - from.y, along = x * dx + y * dy, across = Math.abs(x * dy) + Math.abs(y * dx);
      if (i === this.index || along < 4) return;
      const score = along + across * 2.2;
      if (score < bestScore) { best = i; bestScore = score; }
    });
    if (best >= 0) this.select(best, false);
  }

  private select(index: number, silent: boolean) {
    this.items[this.index]?.setFocus(false);
    this.index = index;
    this.items[index]?.setFocus(true);
    if (!silent) audioOf(this.scene).play('uiMove');
  }
}

/** Gives any object the same press, hover and sound behaviour. */
function pressable(scene: Phaser.Scene, hit: Phaser.GameObjects.GameObject, item: Item, focus: Focus | null, squash: (down: boolean) => void) {
  hit.setInteractive({ useHandCursor: true });
  hit.on('pointerover', (p: Phaser.Input.Pointer) => { if (!p.wasTouch) focus?.hover(item); });
  hit.on('pointerdown', () => squash(true));
  hit.on('pointerout', () => squash(false));
  hit.on('pointerup', () => { squash(false); item.press(); });
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => hit.removeAllListeners());
}

/** Wide labelled button. */
export class Button implements Item {
  readonly root: Phaser.GameObjects.Container;
  private readonly plate: Phaser.GameObjects.NineSlice;
  private readonly glow: Phaser.GameObjects.NineSlice;
  private readonly scene: Phaser.Scene;
  private readonly action: () => void;
  private used = false;

  constructor(scene: Phaser.Scene, focus: Focus | null, x: number, y: number, label: string, action: () => void,
    { w = 132, h = 30, symbol, main = false, size = 13, again = false }: { w?: number; h?: number; symbol?: string; main?: boolean; size?: number; again?: boolean } = {}) {
    this.scene = scene;
    this.action = () => { if (this.used) return; this.used = !again; action(); };
    this.plate = panel(scene, 0, 0, w, h, main ? 'buttonHot' : 'button');
    this.glow = panel(scene, 0, 0, w + 3, h + 3, 'buttonHot').setAlpha(0).setTint(0xffe0b0);
    const words = text(scene, symbol ? 9 : 0, 0, label, { size, colour: main ? '#fff2d8' : COLOUR.snow });
    const parts: Phaser.GameObjects.GameObject[] = [this.glow, this.plate, words];
    if (symbol) parts.push(icon(scene, 9 - words.width / 2 - 11, 0, symbol, 0.44));
    this.root = scene.add.container(x, y, parts);
    pressable(scene, this.plate, this, focus, (down) => this.root.setScale(down ? 0.95 : 1));
    focus?.add(this, main);
  }

  get x() { return this.root.x; }
  get y() { return this.root.y; }
  setFocus(on: boolean) { this.scene.tweens.add({ targets: this.glow, alpha: on ? 0.75 : 0, duration: 120 }); }
  press() { audioOf(this.scene).play('uiSelect'); this.action(); }
}

/** A line of a menu: plain words, with a brushstroke behind the chosen one. */
export class MenuLine implements Item {
  readonly root: Phaser.GameObjects.Container;
  private readonly brush: Phaser.GameObjects.Image;
  private readonly inside: Phaser.GameObjects.Container;
  private readonly words: Phaser.GameObjects.Text;
  private readonly scene: Phaser.Scene;
  private readonly action: () => void;
  private readonly wide: number;

  constructor(scene: Phaser.Scene, focus: Focus, x: number, y: number, label: string, symbol: string, action: () => void, { w = 190, h = 34, size = 18, first = false } = {}) {
    this.scene = scene;
    this.action = action;
    this.wide = w / 230 * ONE;
    this.brush = scene.add.image(-10, 0, 'ui', 'stroke').setOrigin(0, 0.5).setScale(0, (h * 1.12) / 40 * ONE);
    this.words = text(scene, 30, 0, label, { size, align: 'left', title: true });
    const hit = scene.add.zone(w / 2 - 6, 0, w + 12, h).setInteractive({ useHandCursor: true });
    this.inside = scene.add.container(0, 0, [icon(scene, 15, 0, symbol, size / 34), this.words]);
    this.root = scene.add.container(x, y, [this.brush, this.inside, hit]);
    hit.on('pointerover', (p: Phaser.Input.Pointer) => { if (!p.wasTouch) focus.hover(this); });
    hit.on('pointerdown', () => { focus.hover(this); this.inside.setScale(0.96); });
    hit.on('pointerout', () => this.inside.setScale(1));
    hit.on('pointerup', () => { this.inside.setScale(1); this.press(); });
    focus.add(this, first);
  }

  get x() { return this.root.x; }
  get y() { return this.root.y; }
  setFocus(on: boolean) {
    this.words.setColor(on ? '#fff6e2' : '#c3cfe8');
    this.scene.tweens.add({ targets: this.brush, scaleX: on ? this.wide : 0, duration: on ? 210 : 120, ease: 'Cubic.out' });
    this.scene.tweens.add({ targets: this.inside, x: on ? 7 : 0, duration: 160, ease: 'Cubic.out' });
  }
  press() { audioOf(this.scene).play('uiSelect'); this.action(); }
}

/** The developer's website, opened in a new tab. */
export const SITE = 'thevalidcreative.com';
export class SiteLink implements Item {
  readonly words: Phaser.GameObjects.Text;
  private readonly scene: Phaser.Scene;

  constructor(scene: Phaser.Scene, focus: Focus, x: number, y: number, { before = '', size = 11, align = 'center' as Align } = {}) {
    this.scene = scene;
    this.words = text(scene, x, y, before + SITE, { size, align, colour: COLOUR.gold });
    const { width, height } = this.words;
    // A little larger than the words, to suit a finger.
    this.words.setInteractive({ hitArea: new Phaser.Geom.Rectangle(-8, -6, width + 16, height + 12), hitAreaCallback: Phaser.Geom.Rectangle.Contains, useHandCursor: true });
    this.words.on('pointerover', (p: Phaser.Input.Pointer) => { if (!p.wasTouch) focus.hover(this); });
    this.words.on('pointerup', () => this.press());
    focus.add(this);
  }

  get x() { return this.words.x; }
  get y() { return this.words.y; }
  setFocus(on: boolean) { this.words.setColor(on ? '#ffffff' : COLOUR.gold); }
  press() { audioOf(this.scene).play('uiSelect'); window.open(`https://${SITE}`, '_blank', 'noopener'); }
}

/** Round glass button with a symbol. */
export class RoundButton implements Item {
  readonly root: Phaser.GameObjects.Container;
  private readonly disc: Phaser.GameObjects.Image;
  private readonly scene: Phaser.Scene;
  private readonly action: () => void;

  constructor(scene: Phaser.Scene, focus: Focus | null, x: number, y: number, symbol: string, action: () => void, radius = 17) {
    this.scene = scene;
    this.action = action;
    this.disc = scene.add.image(0, 0, 'ui', 'ring-idle').setScale(ONE * (radius / 31));
    this.root = scene.add.container(x, y, [this.disc, icon(scene, 0, 0, symbol, radius / 31)]);
    pressable(scene, this.disc, this, focus, (down) => { this.root.setScale(down ? 0.9 : 1); this.disc.setFrame(down ? 'ring-held' : 'ring-idle'); });
    focus?.add(this);
  }

  get x() { return this.root.x; }
  get y() { return this.root.y; }
  setFocus(on: boolean) { this.disc.setFrame(on ? 'ring-held' : 'ring-idle'); }
  press() { audioOf(this.scene).play('uiSelect'); this.action(); }
}

/** Drag, tap or use the arrow keys. Values run from 0 to 1. */
export class Slider implements Item {
  readonly x: number;
  readonly y: number;
  private readonly fill: Phaser.GameObjects.NineSlice;
  private readonly knob: Phaser.GameObjects.Image;
  private readonly left: number;
  private readonly width: number;
  private readonly onChange: (value: number) => void;
  private value: number;

  constructor(scene: Phaser.Scene, focus: Focus, x: number, y: number, width: number, value: number, onChange: (value: number) => void) {
    this.x = x; this.y = y; this.left = x - width / 2; this.width = width; this.value = value; this.onChange = onChange;
    const strip = (frame: string, w: number) => scene.add.nineslice(this.left, y, 'ui', frame, w / ONE, 24, 12, 12, 0, 0).setOrigin(0, 0.5).setScale(ONE);
    strip('track', width);
    this.fill = strip('fill', width);
    this.knob = scene.add.image(x, y, 'ui', 'knob').setScale(ONE);
    const zone = scene.add.zone(x, y, width + 24, 26).setInteractive({ useHandCursor: true });
    const take = (p: Phaser.Input.Pointer) => this.set((p.x / view.scale - this.left) / width);
    let dragging = false;
    zone.on('pointerdown', (p: Phaser.Input.Pointer) => { dragging = true; focus.hover(this); take(p); });
    scene.input.on('pointermove', (p: Phaser.Input.Pointer) => { if (dragging) take(p); });
    const release = () => { if (dragging) { dragging = false; audioOf(scene).play('uiMove'); } };
    scene.input.on('pointerup', release);
    scene.input.on('pointerupoutside', release);
    focus.add(this);
    this.draw();
  }

  adjust(by: number) { this.set(Math.round((this.value + by * 0.1) * 10) / 10); }
  setFocus(on: boolean) { this.knob.setScale(ONE * (on ? 1.25 : 1)); }
  press() { /* Arrow keys change it. */ }
  private set(value: number) { this.value = Phaser.Math.Clamp(value, 0, 1); this.draw(); this.onChange(this.value); }
  private draw() {
    this.knob.setX(this.left + this.width * this.value);
    this.fill.setVisible(this.value > 0.04).setSize(Math.max(8, this.width * this.value) / ONE, 24);
  }
}

/** Three stars, earned ones in gold. */
export function stars(scene: Phaser.Scene, x: number, y: number, earned: number, size = 0.5) {
  return [0, 1, 2].map((i) => scene.add.image(x + (i - 1) * 26 * size * 1.05, y - (i === 1 ? 2.5 * size : 0), 'fx', i < earned ? 'star' : 'starEmpty').setScale(ONE * size));
}

export function fadeTo(scene: Phaser.Scene, next: () => void, ms = 260) {
  scene.input.enabled = false;
  scene.cameras.main.fadeOut(ms, 4, 7, 18);
  scene.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, next);
}
