import type { Player } from './Player.ts';
import type { Target } from '../world/Targets.ts';

/** What the game scene needs from anything hostile. */
export interface Foe extends Target {
  readonly isDead: boolean;
  step(dt: number, player: Player): void;
  syncView(deltaMs: number): void;
  /** Survivors return to their posts when the player continues from a checkpoint. */
  reset(): void;
}
/** Enemies further than this from the player sleep. */
export const ACTIVE_DISTANCE = 460;
