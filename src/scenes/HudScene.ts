import Phaser from 'phaser';
import { VIEW_CHANGED, useUnits, view } from '../core/view.ts';
import { saves } from '../core/save.ts';
import { LEVELS, mapOf } from '../levels/catalog.ts';
import type { Action } from '../systems/PlayerInput.ts';
import { Cooldown } from '../ui/Cooldown.ts';
import { UiEvent, usesTouch } from '../ui/device.ts';
import { COLOUR, RoundButton, icon, text } from '../ui/kit.ts';
import { TouchControls } from '../ui/TouchControls.ts';

const ONE = 1 / 3, TRACK = 108;
interface Slot { action: Action; wait: Cooldown; x: number; y: number; symbol: Phaser.GameObjects.Image }

/** Health, gifts, progress, skills, boss health and touch buttons. Reads the registry; never touches gameplay. */
export class HudScene extends Phaser.Scene {
  private hearts: Phaser.GameObjects.Image[] = [];
  private face!: Phaser.GameObjects.Image;
  private gifts!: Phaser.GameObjects.Text;
  private giftIcon!: Phaser.GameObjects.Image;
  private touch: TouchControls | null = null;
  private slots: Slot[] = [];
  private marker!: Phaser.GameObjects.Image;
  private track = 0;
  private bossBar: { root: Phaser.GameObjects.Container; fill: Phaser.GameObjects.NineSlice; width: number; shown: number } | null = null;
  private health = 0;

  constructor() { super('Hud'); }

  create(data: { index: number }) {
    useUnits(this);
    const { w, portrait } = view, info = LEVELS[data.index], top = portrait ? 24 : 20;
    if (portrait) {
      const { world } = view, below = world.y + world.h;
      this.add.rectangle(0, below, w, view.h - below, 0x070c1c).setOrigin(0).setDepth(-2);
      this.add.rectangle(0, below, w, 1, 0xf3d08a, 0.4).setOrigin(0).setDepth(-1);
      this.add.rectangle(0, 0, w, world.y, 0x070c1c).setOrigin(0).setDepth(-2);
    }
    // Hero, hearts and gifts on one dark sweep of the brush.
    this.add.image(8, top + 1, 'ui', 'strokeDark').setOrigin(0, 0.5).setScale(ONE * 0.78, ONE * 0.92).setAlpha(0.78);
    this.face = this.add.image(23, top, 'ui', 'medallion').setScale(ONE * 0.92);
    this.health = this.registry.get('health');
    const most: number = this.registry.get('maxHealth') ?? 3;
    this.hearts = Array.from({ length: most }, (_, i) => this.add.image(52 + i * 16, top - 5, 'ui', i < this.health ? 'heart' : 'heartEmpty').setScale(ONE * 0.68));
    this.giftIcon = this.add.image(51, top + 9, 'fx', 'gift0').setScale(ONE * 0.52);
    this.gifts = text(this, 59, top + 9, '', { align: 'left', size: 11, colour: COLOUR.gold });
    new RoundButton(this, null, w - 21, top + 1, 'pause', () => this.game.events.emit(UiEvent.PAUSE), 14);

    this.makeTrack(data.index, info.name, portrait);
    this.bossBar = info.boss ? this.makeBossBar() : null;
    this.touch = usesTouch() ? new TouchControls(this) : null;
    this.slots = this.touch ? [] : this.makeSlots();

    this.showGifts();
    const again = () => this.scene.restart(data), { events } = this.registry;
    const onHealth = (_: unknown, value: number) => this.showHealth(value);
    const onGifts = () => { this.showGifts(); this.tweens.add({ targets: this.giftIcon, scale: { from: ONE * 0.95, to: ONE * 0.52 }, duration: 260 }); };
    events.on('changedata-health', onHealth);
    events.on('changedata-gifts', onGifts);
    this.game.events.on(VIEW_CHANGED, again);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      events.off('changedata-health', onHealth);
      events.off('changedata-gifts', onGifts);
      this.game.events.off(VIEW_CHANGED, again);
    });
  }

  update(_time: number, delta: number) {
    const ready = (action: Action): number => this.registry.get(`${action}Ready`) ?? 1;
    this.touch?.showWaits(ready);
    for (const { action, wait, x, y, symbol } of this.slots) { const r = ready(action); wait.draw(r, x, y, 11.5); symbol.setAlpha(r >= 1 ? 1 : 0.55); }
    this.marker.x = this.track + TRACK * Phaser.Math.Clamp(this.registry.get('progress') ?? 0, 0, 1);
    if (!this.bossBar) return;
    const { root, fill, width } = this.bossBar, health: number | null = this.registry.get('boss') ?? null, showing = health !== null && health > 0;
    root.setAlpha(Phaser.Math.Clamp(root.alpha + (showing ? delta : -delta) / 500, 0, 1));
    this.bossBar.shown += ((health ?? 1) - this.bossBar.shown) * Math.min(1, delta / 120);
    fill.setSize(Math.max(8, width * this.bossBar.shown) / ONE, 24);
  }

  /** How far through the level, with its shrines. */
  private makeTrack(index: number, name: string, portrait: boolean) {
    const { w } = view, y = portrait ? 58 : 13, x = this.track = portrait ? (w - TRACK) / 2 : w - 46 - TRACK, level = mapOf(LEVELS[index]);
    this.add.rectangle(x, y + 10, TRACK, 1.4, 0xdfe9ff, 0.32).setOrigin(0, 0.5);
    for (const { x: tx } of level.all('checkpoint')) this.add.rectangle(x + TRACK * tx / level.width, y + 10, 3, 3, 0xf3d08a, 0.85).setAngle(45);
    this.marker = this.add.image(x, y + 9.4, 'ui', 'knob').setScale(ONE * 0.42);
    const label = text(this, portrait ? w / 2 : x + TRACK, y, name, { align: portrait ? 'center' : 'right', size: 11.5, colour: COLOUR.snow });
    this.tweens.add({ targets: label, alpha: 0.6, delay: 3500, duration: 900 });
  }

  /** Skills with their keys, for players without a touch screen. */
  private makeSlots(): Slot[] {
    const { h } = view, { skills } = saves().data;
    const all: [Action, string, string][] = [['attack', 'sword', 'J'], ['throw', skills.includes('starFan') ? 'fan' : 'star', 'K'], ['dash', 'dash', 'L'], ['cloak', 'cloak', 'Q'], ['storm', 'storm', 'E']];
    return all.filter(([action]) => (action !== 'cloak' && action !== 'storm') || skills.includes(action)).map(([action, symbol, key], i) => {
      const x = 24 + i * 30, y = h - 25;
      this.add.image(x, y, 'ui', 'ring-idle').setScale(ONE * 0.39);
      const image = icon(this, x, y, symbol, 0.44), wait = new Cooldown(this);
      text(this, x, y + 17, key, { size: 9.5, colour: COLOUR.mist });
      return { action, wait, x, y, symbol: image };
    });
  }

  private makeBossBar() {
    const { w, world, portrait } = view, width = Math.min(230, w - 60), y = portrait ? world.y + 18 : 48;
    const strip = (frame: string) => this.add.nineslice(-width / 2, 9, 'ui', frame, width / ONE, 24, 12, 12, 0, 0).setOrigin(0, 0.5).setScale(ONE);
    const fill = strip('fillRed');
    const root = this.add.container(w / 2, y, [strip('track'), fill, text(this, 0, -3, 'The Krampus King', { title: true, size: 12, colour: COLOUR.gold })]).setAlpha(0);
    root.moveUp(fill);
    return { root, fill, width, shown: 1 };
  }

  private showHealth(health: number) {
    if (health < this.health) {
      const lost = this.hearts[Math.max(0, health)];
      if (lost) this.tweens.add({ targets: lost, scale: { from: ONE * 1.5, to: ONE * 0.68 }, duration: 320, ease: 'Quad.out' });
      this.face.setTintFill(0xff5040);
      this.time.delayedCall(110, () => this.face.clearTint());
      this.tweens.add({ targets: this.face, x: { from: 19, to: 23 }, duration: 260, ease: 'Elastic.out' });
    }
    this.health = health;
    this.hearts.forEach((heart, i) => heart.setFrame(i < health ? 'heart' : 'heartEmpty'));
    // The last heart beats.
    this.tweens.killTweensOf(this.hearts[0]);
    this.hearts[0].setScale(ONE * 0.68);
    if (health === 1) this.tweens.add({ targets: this.hearts[0], scale: ONE * 0.86, duration: 340, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  }

  private showGifts() { this.gifts.setText(`${this.registry.get('gifts')} / ${this.registry.get('totalGifts')}`); }
}
