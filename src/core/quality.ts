import Phaser from 'phaser';
import { saves } from './save.ts';

export const QUALITY_CHANGED = 'quality-changed';
const SLOW_MS = 21, WINDOW = 150, STEPS = [1, 0.8, 0.64];

/** In automatic mode, draw fewer pixels when frames stay slow while playing. */
export function watchFrameTime(game: Phaser.Game, onChange: (slowdown: number) => void) {
  let step = 0, total = 0, count = 0, skip = 60;
  game.events.on(QUALITY_CHANGED, () => { step = 0; skip = 60; total = count = 0; onChange(1); });
  game.events.on(Phaser.Core.Events.POST_STEP, (_time: number, delta: number) => {
    if (saves().data.settings.quality !== 'auto' || step >= STEPS.length - 1) return;
    if (!game.scene.isActive('Game') || document.hidden || !document.hasFocus()) { skip = 60; total = count = 0; return; }
    if (skip > 0) { skip--; return; } // Ignore the first moments after loading.
    total += Math.min(delta, 100);
    if (++count < WINDOW) return;
    if (total / count > SLOW_MS) { onChange(STEPS[++step]); skip = 60; }
    total = count = 0;
  });
}
