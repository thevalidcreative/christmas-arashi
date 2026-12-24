import { PLAYER_TUNING } from '../config/tuning.ts';
import type { Player } from '../entities/Player.ts';

export interface Box { left: number; right: number; top: number; bottom: number }
export type HitResult = 'hit' | 'blocked';

/** Anything the player's weapons can strike. */
export interface Target {
  readonly box: Box;
  readonly hittable: boolean;
  takeHit(damage: number, direction: -1 | 1): HitResult;
}

export const overlaps = (a: Box, b: Box) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

/** Applies the sword to every target, at most once per swing. */
export class Targets {
  readonly all: Target[] = [];
  private readonly struck = new Set<Target>();
  private swing = -1;
  private readonly player: Player;
  private readonly onHit: (x: number, y: number, result: HitResult, silent: boolean) => void;

  constructor(player: Player, onHit: (x: number, y: number, result: HitResult, silent: boolean) => void) {
    this.player = player;
    this.onHit = onHit;
  }

  step() {
    const blade = this.player.blade, { controller } = this.player;
    if (!blade) return;
    if (controller.swingId !== this.swing) { this.swing = controller.swingId; this.struck.clear(); }
    for (const target of this.all) {
      if (!target.hittable || this.struck.has(target) || !overlaps(blade, target.box)) continue;
      this.struck.add(target);
      const { damage } = PLAYER_TUNING.attack, silent = controller.cloakBroken || (target as { unaware?: boolean }).unaware === true;
      this.strike(target, controller.cloakBroken ? 9 : damage * (controller.skills.has('keenEdge') ? 2 : 1), controller.facing, (blade.top + blade.bottom) / 2, silent);
    }
  }

  /** The first target a thrown star touches, if any. */
  at(box: Box): Target | null {
    for (const target of this.all) if (target.hittable && overlaps(box, target.box)) return target;
    return null;
  }

  strike(target: Target, damage: number, direction: -1 | 1, y: number, silent = false) {
    const { box } = target, x = (box.left + box.right) / 2;
    const at = Math.min(box.bottom - 4, Math.max(box.top + 4, y));
    const result = target.takeHit(damage, direction);
    this.onHit(result === 'blocked' ? (direction > 0 ? box.left : box.right) : x, at, result, silent && result === 'hit');
  }
}
