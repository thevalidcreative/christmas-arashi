import Phaser from 'phaser';
import { PLAYER_TUNING } from '../config/tuning.ts';
import { useUnits, view, VIEW_CHANGED } from '../core/view.ts';
import { LEVELS } from '../levels/catalog.ts';
import { UiEvent, usesTouch } from '../ui/device.ts';
import { COLOUR, RoundButton, text } from '../ui/kit.ts';
import { TouchControls } from '../ui/TouchControls.ts';

const ONE = 1 / 3;

/** Hearts, gifts, level name, pause, boss health and touch buttons. Reads the registry; never touches gameplay. */
export class HudScene extends Phaser.Scene {
  private hearts: Phaser.GameObjects.Image[] = [];
  private gifts!: Phaser.GameObjects.Text;
  private giftIcon!: Phaser.GameObjects.Image;
  private touch: TouchControls | null = null;
  private bossBar: { root: Phaser.GameObjects.Container; fill: Phaser.GameObjects.NineSlice; width: number; shown: number } | null = null;
  private health = 0;
  private star: { icon: Phaser.GameObjects.Image } | null = null;

  constructor() { super('Hud'); }

  create(data: { index: number }) {
    useUnits(this);
    const { w, portrait } = view, info = LEVELS[data.index], top = portrait ? 22 : 16;
    this.health = this.registry.get('health');
    this.hearts = Array.from({ length: PLAYER_TUNING.damage.maxHealth }, (_, i) =>
      this.add.image(17 + i * 19, top, 'ui', i < this.health ? 'heart' : 'heartEmpty').setScale(ONE * 0.8));
    this.giftIcon = this.add.image(84, top - 1, 'fx', 'gift0').setScale(ONE * 0.74);
    this.gifts = text(this, 94, top, '', { align: 'left', size: 13.5, colour: COLOUR.gold });
    this.star = usesTouch() ? null : { icon: this.add.image(146, top, 'ui', 'icon-star').setScale(ONE * 0.5) };
    new RoundButton(this, null, w - 21, top + 3, 'pause', () => this.game.events.emit(UiEvent.PAUSE), 15);
    const name = text(this, portrait ? w / 2 : w - 44, portrait ? top + 24 : top + 2, `${data.index + 1}  ${info.name}`, { align: portrait ? 'center' : 'right', size: 11.5, colour: COLOUR.mist });
    this.tweens.add({ targets: name, alpha: 0.55, delay: 3500, duration: 900 });
    if (portrait) {
      const { world } = view, below = world.y + world.h;
      this.add.rectangle(0, below, w, view.h - below, 0x070c1c).setOrigin(0).setDepth(-2);
      this.add.rectangle(0, below, w, 1, 0xf3d08a, 0.4).setOrigin(0).setDepth(-1);
      this.add.rectangle(0, 0, w, world.y, 0x070c1c).setOrigin(0).setDepth(-2);
    }
    this.bossBar = info.boss ? this.makeBossBar() : null;
    this.touch = usesTouch() ? new TouchControls(this) : null;

    this.showGifts();
    const again = () => this.scene.restart(data), { events } = this.registry;
    const onHealth = (_: unknown, value: number) => this.showHealth(value);
    const onGifts = () => { this.showGifts(); this.tweens.add({ targets: this.giftIcon, scale: { from: ONE * 1.1, to: ONE * 0.74 }, duration: 260 }); };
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
    const ready: number = this.registry.get('throwReady') ?? 1;
    this.touch?.showCooldown(ready);
    this.star?.icon.setAlpha(ready >= 1 ? 0.95 : 0.15 + ready * 0.4);
    if (!this.bossBar) return;
    const { root, fill, width } = this.bossBar, health: number | null = this.registry.get('boss') ?? null, showing = health !== null && health > 0;
    root.setAlpha(Phaser.Math.Clamp(root.alpha + (showing ? delta : -delta) / 500, 0, 1));
    this.bossBar.shown += ((health ?? 1) - this.bossBar.shown) * Math.min(1, delta / 120);
    fill.setSize(Math.max(8, width * this.bossBar.shown) / ONE, 24);
  }

  private makeBossBar() {
    const { w, world, portrait } = view, width = Math.min(230, w - 60), y = portrait ? world.y + 18 : 42;
    const strip = (frame: string) => this.add.nineslice(-width / 2, 9, 'ui', frame, width / ONE, 24, 12, 12, 0, 0).setOrigin(0, 0.5).setScale(ONE);
    const fill = strip('fillRed');
    const root = this.add.container(w / 2, y, [strip('track'), fill, text(this, 0, -2, 'The Krampus King', { title: true, size: 11.5, colour: COLOUR.gold })]).setAlpha(0);
    root.moveUp(fill);
    return { root, fill, width, shown: 1 };
  }

  private showHealth(health: number) {
    if (health < this.health) {
      const lost = this.hearts[Math.max(0, health)];
      if (lost) this.tweens.add({ targets: lost, scale: { from: ONE * 1.5, to: ONE * 0.8 }, duration: 320, ease: 'Quad.out' });
    }
    this.health = health;
    this.hearts.forEach((heart, i) => heart.setFrame(i < health ? 'heart' : 'heartEmpty'));
  }

  private showGifts() { this.gifts.setText(`${this.registry.get('gifts')}/${this.registry.get('totalGifts')}`); }
}
