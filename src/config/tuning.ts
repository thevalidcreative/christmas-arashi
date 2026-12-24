/** Every number that shapes how the player feels. Distances in pixels, times in seconds. */
export const PLAYER_TUNING = {
  run: {
    speed: 150,
    accel: 1500,
    decel: 1900,
    /** Used when reversing direction, so turns snap instead of sliding. */
    turnAccel: 3000,
    airAccel: 1150,
    airDecel: 600,
  },
  jump: {
    speed: 345,
    airSpeed: 310,
    airJumps: 1,
    /** Still allows a ground jump this long after walking off a ledge. */
    coyoteTime: 0.09,
    /** Remembers a jump pressed this long before landing. */
    bufferTime: 0.12,
    /** Upward speed kept when the button is released early. */
    cutMultiplier: 0.45,
  },
  gravity: {
    rise: 1000,
    fall: 1500,
    /** Lighter gravity near the top of a held jump, for a little hang time. */
    apex: 620,
    apexSpeed: 45,
    maxFall: 420,
  },
  attack: {
    duration: 0.3,
    activeFrom: 0.05,
    activeTo: 0.15,
    /** Next swing, or a turn, may cut the recovery short from this point. */
    chainFrom: 0.21,
    bufferTime: 0.16,
    lungeSpeed: 170,
    groundSpeedMultiplier: 0.5,
    damage: 1,
    /** Hitbox relative to the centre of the body, facing right. */
    hitbox: { offsetX: 4, offsetY: -20, width: 32, height: 34 },
  },
  /** Pressing into a wall while falling slows the fall; a jump from there kicks away from it. */
  wall: { slideSpeed: 58, coyoteTime: 0.11, jumpX: 185, jumpY: 338, lockTime: 0.15 },
  /** A burst of speed through danger. */
  dash: { speed: 430, time: 0.17, cooldown: 1.0, quickCooldown: 0.6, exitSpeed: 170 },
  /** The same button near an enemy: cross to it and cut it down. */
  speedKill: { range: 118, height: 58, speed: 760, past: 20, cooldown: 1.9, quickCooldown: 1.2, damage: 4, pose: 0.26 },
  /** Learned skills. */
  cloak: { time: 4, cooldown: 14 },
  storm: { radius: 128, damage: 2, freeze: 2.2, cooldown: 16, pose: 0.42 },
  /** Throwing stars: the secondary attack. */
  throwing: { cooldown: 1.1, pose: 0.24, speed: 330, life: 0.75, damage: 1 },
  /** Fraction of normal acceleration and braking on ice. */
  iceGrip: 0.16,
  damage: {
    maxHealth: 3,
    knockbackX: 170,
    knockbackY: 210,
    controlLock: 0.26,
    invulnerability: 1.3,
  },
} as const;

export type PlayerTuning = typeof PLAYER_TUNING;

/** Collision body. Deliberately unrelated to the sprite's frame size. */
export const PLAYER_BODY = { width: 12, height: 26 } as const;

export const FEEL = {
  hitStop: 0.055,
  hurtStop: 0.09,
  killStop: 0.1,
  respawnDelay: 1.3,
} as const;
