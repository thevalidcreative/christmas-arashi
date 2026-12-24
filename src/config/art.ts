import type { WalkerKind } from './enemies.ts';
import { PLAYER_TUNING } from './tuning.ts';

/** Pixels per unit in the painted files. */
export const CHAR_DENSITY = 3, KING_DENSITY = 2, BRUTE_DENSITY = 2.5, FX_DENSITY = 3, SCENE_DENSITY = 2;

export interface AnimSpec { frames: number; fps: number; loop?: boolean }
export interface CharacterArt {
  density: number;
  /** Where the feet stand inside an untrimmed frame, 0 to 1. */
  origin: [number, number];
  anims: Record<string, AnimSpec>;
}

const swing = 9 / PLAYER_TUNING.attack.duration;
const soldier = {
  idle: { frames: 8, fps: 9, loop: true }, walk: { frames: 10, fps: 13, loop: true },
  windup: { frames: 5, fps: 13 }, attack: { frames: 6, fps: 17 }, hurt: { frames: 3, fps: 11 }, death: { frames: 9, fps: 14 },
};
const human: [number, number] = [0.5, 66 / 76];

/** Must match the animations in tools/art/figures.py. */
export const CHARACTERS: Record<'player' | WalkerKind | 'wisp' | 'king', CharacterArt> = {
  player: {
    density: CHAR_DENSITY, origin: human,
    anims: {
      idle: { frames: 12, fps: 11, loop: true }, run: { frames: 12, fps: 25, loop: true }, jump: { frames: 5, fps: 16 },
      doubleJump: { frames: 8, fps: 27 }, fall: { frames: 4, fps: 13, loop: true }, attack1: { frames: 9, fps: swing },
      attack2: { frames: 9, fps: swing }, throw: { frames: 6, fps: 25 }, hurt: { frames: 4, fps: 14 }, death: { frames: 12, fps: 16 },
    },
  },
  guard: { density: CHAR_DENSITY, origin: human, anims: soldier },
  elf: { density: CHAR_DENSITY, origin: human, anims: soldier },
  sentinel: { density: CHAR_DENSITY, origin: human, anims: soldier },
  brute: { density: BRUTE_DENSITY, origin: [66 / 140, 94 / 104], anims: { ...soldier, windup: { frames: 5, fps: 8 } } },
  snowman: { density: CHAR_DENSITY, origin: [30 / 64, 56 / 64], anims: { ...soldier, hurt: { frames: 3, fps: 11 } } },
  wisp: {
    density: CHAR_DENSITY, origin: [26 / 48, 23 / 48],
    anims: { idle: { frames: 8, fps: 10, loop: true }, windup: { frames: 4, fps: 14, loop: true }, attack: { frames: 4, fps: 18, loop: true }, death: { frames: 6, fps: 16 } },
  },
  king: {
    density: KING_DENSITY, origin: [104 / 214, 142 / 156],
    anims: {
      ...soldier, windup: { frames: 5, fps: 7 }, charge: { frames: 8, fps: 17, loop: true },
      stun: { frames: 8, fps: 9, loop: true }, roar: { frames: 8, fps: 9 },
    },
  },
};
export type CharacterKey = keyof typeof CHARACTERS;

/** Short effects in the fx atlas, six frames each. */
export const EFFECTS = { slash: 24, slashUp: 24, claw: 22, burst: 24, frostBurst: 22, smoke: 12, flame: 14, wave: 16 } as const;
export type EffectName = keyof typeof EFFECTS;

/** The large hero on the menu and ending. */
export const HERO_DENSITY = 8;

/**
 * Drawing order. Everything additive shares GLOW or SPARK: switching between normal and
 * additive drawing costs a separate draw call, and mixing them ruins the frame rate.
 */
export const DEPTH = {
  sky: -50, fogBack: -20, snowBack: -19, ground: 0, hint: 2, props: 4, pickup: 5, trap: 6, enemy: 8, player: 10, shot: 11,
  glow: 20, spark: 21, fogFront: 24, fore: 25, snowFront: 26, dark: 27, vignette: 28,
} as const;
