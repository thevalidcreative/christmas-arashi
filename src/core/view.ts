import Phaser from 'phaser';
import type { Quality } from './save.ts';

/**
 * The game is laid out in units, not pixels. Landscape is always 270 units tall, so
 * jumps look the same everywhere; `scale` is how many real pixels make one unit.
 */
export const view = {
  w: 480, h: 270, scale: 2, portrait: false,
  /** Units per CSS pixel, for sizing things to fingers. */
  perCss: 0.7,
  /** The part of the screen that shows the level. */
  world: { x: 0, y: 0, w: 480, h: 270, zoom: 1 },
};

export const VIEW_CHANGED = 'view-changed';
const CLOSE = 1.16;
const MAX_SCALE: Record<Quality, number> = { auto: 3, high: 3.5, low: 1.5 };

/** Fit the view to the element that holds the game. Returns true if anything changed. */
export function measure(cssW: number, cssH: number, quality: Quality, slowdown = 1): boolean {
  const before = JSON.stringify(view);
  const width = Math.max(1, cssW), height = Math.max(1, cssH);
  view.portrait = height > width * 1.05;
  if (view.portrait) {
    view.w = 330;
    view.h = Math.round(Phaser.Math.Clamp((330 * height) / width, 360, 760));
    const top = Math.round(view.h * 0.1), h = Math.min(300, Math.round(view.h * 0.56));
    view.world = { x: 0, y: top, w: view.w, h, zoom: 1 };
  } else {
    view.h = 270;
    view.w = Math.round(Phaser.Math.Clamp((270 * width) / height, 340, 640));
    // The level is drawn a little closer than the interface, so the fighters stand large on a small screen.
    view.world = { x: 0, y: 0, w: view.w / CLOSE, h: view.h / CLOSE, zoom: CLOSE };
  }
  view.perCss = view.h / height;
  const wanted = (height * Math.min(3, window.devicePixelRatio || 1)) / view.h;
  view.scale = Math.round(Phaser.Math.Clamp(wanted, 1.25, MAX_SCALE[quality]) * slowdown * 20) / 20;
  return JSON.stringify(view) !== before;
}

/** Make a scene's camera work in units over the whole screen. */
export function useUnits(scene: Phaser.Scene) {
  scene.cameras.main.setOrigin(0, 0).setViewport(0, 0, Math.ceil(view.w * view.scale), Math.ceil(view.h * view.scale)).setZoom(view.scale);
}

/** Menus rebuild themselves when the screen changes shape. */
export function restartOnResize(scene: Phaser.Scene, data?: () => object) {
  const restart = () => scene.scene.restart(data?.());
  scene.game.events.on(VIEW_CHANGED, restart);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.game.events.off(VIEW_CHANGED, restart));
}
