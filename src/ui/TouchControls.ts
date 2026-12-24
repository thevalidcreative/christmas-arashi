import Phaser from 'phaser';
import { saves } from '../core/save.ts';
import { view } from '../core/view.ts';
import type { Action } from '../systems/PlayerInput.ts';
import { Cooldown } from './Cooldown.ts';
import { UiEvent, vibrate } from './device.ts';

interface Control { action: Action; icon: string; radius: number; wait: Cooldown | null; x: number; y: number; ring: Phaser.GameObjects.Image; symbol: Phaser.GameObjects.Image; held: boolean }

const LAYOUT: [action: Action, icon: string, radiusCss: number, tint: number][] = [
  ['left', 'left', 34, 0xffffff], ['right', 'right', 34, 0xffffff], ['jump', 'jump', 40, 0xffffff], ['attack', 'sword', 35, 0xffb4a4], ['dash', 'dash', 30, 0x9fdcff],
  ['throw', 'star', 25, 0xffe2a6], ['cloak', 'cloak', 23, 0xc2d4ff], ['storm', 'storm', 23, 0xa8ecff],
];
/** Fingers are imprecise: a touch counts this much outside the drawn circle. */
const REACH = 1.36;

const WAITS: Action[] = ['throw', 'dash', 'cloak', 'storm'];

/**
 * On-screen buttons, driven by browser pointer events so every finger is tracked by its own
 * id. A finger may slide from one button to another, and any lost or cancelled finger lets go.
 */
export class TouchControls {
  private readonly controls: Control[];
  private readonly fingers = new Map<number, Action | null>();
  private readonly scene: Phaser.Scene;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    // Skills not learned yet have no button.
    const { skills } = saves().data, known = LAYOUT.filter(([action]) => (action !== 'cloak' && action !== 'storm') || skills.includes(action));
    this.controls = known.map(([action, icon, , tint]) => ({
      action, icon, radius: 0, x: 0, y: 0, held: false, wait: null,
      ring: scene.add.image(0, 0, 'ui', 'ring-idle').setTint(tint), symbol: scene.add.image(0, 0, 'ui', `icon-${icon}`).setAlpha(0.88),
    }));
    for (const c of this.controls) if (WAITS.includes(c.action)) c.wait = new Cooldown(scene);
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
    const fit = Math.min(1, (h / perCss) / 330, (w / perCss) / (portrait ? 372 : 600)) * size * perCss;
    const gap = 13 * fit, floor = h - (portrait ? h * 0.07 : 14 * fit);
    const place = (action: Action, x: number, y: number) => {
      const c = this.controls.find((k) => k.action === action);
      if (!c) return;
      c.radius = LAYOUT.find((l) => l[0] === action)![2] * fit;
      c.x = x; c.y = y;
      c.ring.setPosition(x, y).setScale(c.radius / 32 / 3);
      c.symbol.setPosition(x, y).setScale(c.radius / 32 / 3 * 1.12);
    };
    const side = 34 * fit, jump = 40 * fit, jx = w - gap - jump, jy = floor - jump;
    place('left', gap + side, floor - side);
    place('right', gap * 1.9 + side * 3, floor - side);
    // Everything for the right thumb lies on arcs around the jump button.
    place('jump', jx, jy);
    const arc = (action: Action, degrees: number, reach: number) => place(action, jx - Math.cos(degrees * Math.PI / 180) * reach * fit, jy - Math.sin(degrees * Math.PI / 180) * reach * fit);
    arc('attack', -4, 86);
    arc('dash', 50, 84);
    arc('throw', 98, 80);
    arc('cloak', 27, 137);
    arc('storm', 66, 144);
  }

  /** Show how soon each skill can be used again, 0 to 1. */
  showWaits(ready: (action: Action) => number) {
    for (const c of this.controls) if (c.wait) { const r = ready(c.action); c.wait.draw(r, c.x, c.y, c.radius); c.symbol.setAlpha(r >= 1 ? 0.92 : 0.5); }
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
