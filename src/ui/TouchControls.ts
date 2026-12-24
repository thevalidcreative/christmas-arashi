import Phaser from 'phaser';
import { saves } from '../core/save.ts';
import { view } from '../core/view.ts';
import type { Action } from '../systems/PlayerInput.ts';
import { UiEvent, vibrate } from './device.ts';

interface Control { action: Action; icon: string; radius: number; x: number; y: number; ring: Phaser.GameObjects.Image; symbol: Phaser.GameObjects.Image; held: boolean }

const LAYOUT: [action: Action, icon: string, radiusCss: number][] = [
  ['left', 'left', 33], ['right', 'right', 33], ['jump', 'jump', 39], ['attack', 'sword', 33], ['throw', 'star', 25],
];
/** Fingers are imprecise: a touch counts this much outside the drawn circle. */
const REACH = 1.42;

/**
 * On-screen buttons, driven by browser pointer events so every finger is tracked by its own
 * id. A finger may slide from one button to another, and any lost or cancelled finger lets go.
 */
export class TouchControls {
  private readonly controls: Control[];
  private readonly fingers = new Map<number, Action | null>();
  private readonly scene: Phaser.Scene;
  private readonly cooldown: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.controls = LAYOUT.map(([action, icon]) => ({
      action, icon, radius: 0, x: 0, y: 0, held: false,
      ring: scene.add.image(0, 0, 'ui', 'ring-idle'), symbol: scene.add.image(0, 0, 'ui', `icon-${icon}`).setAlpha(0.88),
    }));
    this.cooldown = scene.add.graphics();
    this.layout();
    const { canvas } = scene.game;
    const down = (e: PointerEvent) => { if (e.pointerType !== 'mouse' || e.button === 0) this.touch(e, true); };
    const move = (e: PointerEvent) => { if (this.fingers.has(e.pointerId)) this.touch(e, false); };
    const lift = (e: PointerEvent) => { this.fingers.delete(e.pointerId); this.refresh(); };
    canvas.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    for (const type of ['pointerup', 'pointercancel'] as const) window.addEventListener(type, lift);
    const forget = () => this.releaseAll();
    window.addEventListener('blur', forget);
    document.addEventListener('visibilitychange', forget);
    scene.events.on(Phaser.Scenes.Events.PAUSE, forget);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.releaseAll();
      canvas.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      for (const type of ['pointerup', 'pointercancel'] as const) window.removeEventListener(type, lift);
      window.removeEventListener('blur', forget);
      document.removeEventListener('visibilitychange', forget);
    });
  }

  /** Sizes follow the real size of the screen, so buttons suit thumbs on any phone. */
  layout() {
    const { w, h, perCss, portrait } = view, size = saves().data.settings.buttonSize;
    const fit = Math.min(1, (h / perCss) / 330, (w / perCss) / (portrait ? 330 : 560)) * size * perCss;
    const gap = 13 * fit, floor = h - (portrait ? h * 0.07 : 14 * fit);
    const place = (action: Action, x: number, y: number) => {
      const c = this.controls.find((k) => k.action === action)!;
      c.radius = LAYOUT.find((l) => l[0] === action)![2] * fit;
      c.x = x; c.y = y;
      c.ring.setPosition(x, y).setScale(c.radius / 32 / 3);
      c.symbol.setPosition(x, y).setScale(c.radius / 32 / 3 * 1.12);
    };
    const side = 33 * fit, jump = 39 * fit, star = 25 * fit;
    place('left', gap + side, floor - side);
    place('right', gap * 1.9 + side * 3, floor - side);
    place('jump', w - gap - jump, floor - jump);
    place('attack', w - gap * 1.8 - jump * 2 - side, floor - side * 0.95);
    place('throw', w - gap * 1.5 - jump * 1.9 - star * 0.3, floor - side * 2 - star * 1.25);
  }

  /** Fill the star button as the next star becomes ready, 0 to 1. */
  showCooldown(ready: number) {
    this.cooldown.clear();
    const c = this.controls[4];
    c.symbol.setAlpha(ready >= 1 ? 0.88 : 0.35);
    if (ready < 1) this.cooldown.lineStyle(1.6, 0xf3d08a, 0.9).beginPath().arc(c.x, c.y, c.radius * 0.93, -Math.PI / 2, -Math.PI / 2 + ready * Math.PI * 2).strokePath();
  }

  private touch(e: PointerEvent, isNew: boolean) {
    const box = this.scene.game.canvas.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * view.w, y = ((e.clientY - box.top) / box.height) * view.h;
    let best: Control | null = null, nearest = REACH;
    for (const c of this.controls) {
      const d = Math.hypot(x - c.x, y - c.y) / c.radius;
      if (d < nearest) { nearest = d; best = c; }
    }
    if (isNew && !best) return; // A tap elsewhere is not ours.
    if (isNew && this.scene.scene.isActive()) vibrate(9);
    const again = isNew && best?.held;
    this.fingers.set(e.pointerId, best?.action ?? null);
    this.refresh();
    // Two thumbs drumming on one button: every tap counts, even while the other is still down.
    if (again && this.scene.scene.isActive()) this.scene.game.events.emit(UiEvent.PRESS, best!.action);
  }

  private refresh() {
    const active = this.scene.scene.isActive(), { events } = this.scene.game;
    for (const c of this.controls) {
      let down = false;
      if (active) for (const action of this.fingers.values()) if (action === c.action) down = true;
      if (down === c.held) continue;
      c.held = down;
      c.ring.setFrame(down ? 'ring-held' : 'ring-idle');
      const to = c.radius / 32 / 3 * (down ? 0.9 : 1);
      this.scene.tweens.add({ targets: c.ring, scale: to, duration: 70 });
      this.scene.tweens.add({ targets: c.symbol, scale: to * 1.12, duration: 70 });
      events.emit(down ? UiEvent.PRESS : UiEvent.RELEASE, c.action);
    }
  }

  private releaseAll() { this.fingers.clear(); this.refresh(); }
}
