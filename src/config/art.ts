/** Pixels per unit in the painted files. */
export const CHAR_DENSITY = 3, FX_DENSITY = 3, SCENE_DENSITY = 2;

export interface AnimSpec { frames: number; fps: number; loop?: boolean }
export interface CharacterArt {
  density: number;
  /** Where the feet stand inside an untrimmed frame, 0 to 1. */
  origin: [number, number];
  anims: Record<string, AnimSpec>;
}

const soldier = {
  idle: { frames: 8, fps: 9, loop: true }, walk: { frames: 10, fps: 13, loop: true },
  windup: { frames: 5, fps: 13 }, attack: { frames: 6, fps: 17 }, hurt: { frames: 3, fps: 11 }, death: { frames: 9, fps: 14 },
};

/** The two characters without a skeleton. Must match tools/art/figures.py; the rest are in src/rig. */
export const CHARACTERS: Record<'snowman' | 'wisp', CharacterArt> = {
  snowman: { density: CHAR_DENSITY, origin: [30 / 64, 56 / 64], anims: { ...soldier, hurt: { frames: 3, fps: 11 } } },
  wisp: {
    density: CHAR_DENSITY, origin: [26 / 48, 23 / 48],
    anims: { idle: { frames: 8, fps: 10, loop: true }, windup: { frames: 4, fps: 14, loop: true }, attack: { frames: 4, fps: 18, loop: true }, death: { frames: 6, fps: 16 } },
  },
};
export type CharacterKey = keyof typeof CHARACTERS;

/** Short effects in the fx atlas, six frames each. */
export const EFFECTS = { slash: 24, slashUp: 24, claw: 22, burst: 24, frostBurst: 22, smoke: 12, flame: 14, wave: 16, streakCut: 26, nova: 20, dashLine: 26 } as const;
export type EffectName = keyof typeof EFFECTS;

/**
 * Drawing order. Everything additive shares GLOW or SPARK: switching between normal and
 * additive drawing costs a separate draw call, and mixing them ruins the frame rate.
 */
export const DEPTH = {
  sky: -50, fogBack: -20, snowBack: -19, ground: 0, hint: 2, props: 4, pickup: 5, trap: 6, enemy: 8, player: 10, shot: 11,
  glow: 20, spark: 21, fogFront: 24, fore: 25, snowFront: 26, dark: 27, vignette: 28,
} as const;
