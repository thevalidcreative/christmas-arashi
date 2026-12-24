/** Enemy behaviour values. Distances in units, times in seconds. */
export interface EnemyTuning {
  health: number;
  body: { width: number; height: number };
  patrolSpeed: number;
  /** Zero means it holds its ground instead of chasing. */
  chaseSpeed: number;
  patrolRange: number;
  sightRange: number;
  sightHeight: number;
  /** How close the player must be before it attacks. */
  attackRange: number;
  loseTime: number;
  noticeTime: number;
  windupTime: number;
  strikeTime: number;
  recoverTime: number;
  hurtTime: number;
  knockback: number;
  /** Delay before it can turn to face someone behind it. */
  turnTime?: number;
  /** Steps back when the player is closer than this. */
  keepAway?: number;
  /** Carries a shield that stops blows from the front while it is on guard. */
  blocks?: boolean;
  /** Too heavy to be interrupted. */
  steady?: boolean;
  /** Reach of a melee strike from the centre of the body, facing right. */
  strike?: { offsetX: number; offsetY: number; width: number; height: number };
  shoots?: 'snowball' | 'dart';
}

export type WalkerKind = 'guard' | 'snowman' | 'elf' | 'sentinel' | 'brute';

export const ENEMIES: Record<WalkerKind, EnemyTuning> = {
  guard: {
    health: 2, body: { width: 14, height: 28 },
    patrolSpeed: 32, chaseSpeed: 88, patrolRange: 56, sightRange: 120, sightHeight: 44, attackRange: 34, loseTime: 1.2,
    noticeTime: 0.3, windupTime: 0.42, strikeTime: 0.14, recoverTime: 0.6, hurtTime: 0.3, knockback: 130,
    strike: { offsetX: 4, offsetY: -18, width: 30, height: 30 },
  },
  snowman: {
    health: 1, body: { width: 18, height: 32 },
    patrolSpeed: 16, chaseSpeed: 0, patrolRange: 20, sightRange: 210, sightHeight: 60, attackRange: 210, loseTime: 1,
    noticeTime: 0.3, windupTime: 0.55, strikeTime: 0.12, recoverTime: 1.35, hurtTime: 0.25, knockback: 60, shoots: 'snowball',
  },
  elf: {
    health: 1, body: { width: 13, height: 27 },
    patrolSpeed: 40, chaseSpeed: 74, patrolRange: 48, sightRange: 200, sightHeight: 70, attackRange: 165, loseTime: 1.2,
    noticeTime: 0.25, windupTime: 0.5, strikeTime: 0.12, recoverTime: 1.0, hurtTime: 0.25, knockback: 140, keepAway: 58, shoots: 'dart',
  },
  sentinel: {
    health: 3, body: { width: 16, height: 33 },
    patrolSpeed: 24, chaseSpeed: 58, patrolRange: 48, sightRange: 130, sightHeight: 48, attackRange: 36, loseTime: 1.4,
    noticeTime: 0.35, windupTime: 0.5, strikeTime: 0.16, recoverTime: 0.95, hurtTime: 0.34, knockback: 90, turnTime: 0.42, blocks: true,
    strike: { offsetX: 4, offsetY: -20, width: 33, height: 34 },
  },
  brute: {
    health: 5, body: { width: 22, height: 40 },
    patrolSpeed: 22, chaseSpeed: 52, patrolRange: 48, sightRange: 150, sightHeight: 56, attackRange: 46, loseTime: 1.5,
    noticeTime: 0.4, windupTime: 0.68, strikeTime: 0.18, recoverTime: 1.15, hurtTime: 0.3, knockback: 60, turnTime: 0.25, steady: true,
    strike: { offsetX: 6, offsetY: -24, width: 46, height: 46 },
  },
};

export const WISP = {
  health: 1, radius: 9, bob: 7, sightX: 135, sightUp: 40, sightDown: 130,
  tellTime: 0.55, diveSpeed: 205, diveTime: 0.95, returnSpeed: 62, restTime: 0.9,
} as const;

export const KING = {
  health: 24, body: { width: 32, height: 62 },
  walkSpeed: 46, chargeSpeed: 235, reach: 74,
  roarTime: 1.7, tellTime: 0.62, windupTime: 0.72, strikeTime: 0.2,
  /** Openings: after a slam he is stuck, after a charge he is stunned. */
  stuckTime: 1.35, stunTime: 3.2, hitsPerOpening: 6, idleTime: 0.75,
  /** After an opening, touching him is harmless for this long: the sword's lunge leaves the player right beside him. */
  mercyTime: 0.6,
  rainTime: 1.5, rainCount: 5, contactDamage: 1,
} as const;

/** Things that fly. `rise` limits how steeply they are aimed. */
export const SHOTS = {
  snowball: { speed: 150, radius: 5, life: 2.4, rise: 0.35 },
  dart: { speed: 235, radius: 3.5, life: 1.4, rise: 0.2 },
  star: { speed: 330, radius: 5, life: 0.75, rise: 0.25 },
} as const;
export type ShotKind = keyof typeof SHOTS;

export const TRAPS = {
  icicle: { triggerX: 22, lead: 0.6, shakeTime: 0.4, gravity: 900, maxFall: 380, regrowTime: 2.6 },
  bauble: { swing: 1.05, period: 2.6, radius: 11, clearance: 12 },
  vent: { offTime: 1.5, warnTime: 0.55, onTime: 1.0, height: 54, halfWidth: 7 },
  crumble: { shakeTime: 0.55, goneTime: 2.4 },
  raft: { speed: 46, pause: 0.5 },
  saw: { speed: 62, radius: 9 },
  crusher: { wait: 1.5, warn: 0.45, gravity: 1500, rest: 0.55, rise: 58, height: 30, halfWidth: 12 },
  wind: { calm: 2.3, warn: 0.7, blow: 1.9 },
} as const;
