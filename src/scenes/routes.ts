import type Phaser from 'phaser';
import { LEVELS } from '../levels/catalog.ts';
import { audioOf } from '../systems/Audio.ts';

/** Moving between screens, in one place. */
const PLAY_SCENES = ['Pause', 'GameOver', 'Complete', 'Hud', 'Game'];

const stopPlay = (scene: Phaser.Scene) => { for (const key of PLAY_SCENES) if (key !== scene.scene.key) scene.scene.stop(key); };

/** Load a level and play it, from anywhere. */
export function playLevel(scene: Phaser.Scene, index: number) {
  stopPlay(scene);
  scene.scene.start('Loading', { index: Math.min(index, LEVELS.length - 1) });
}

export function openMenu(scene: Phaser.Scene, key: 'Menu' | 'Levels' | 'Skills') {
  stopPlay(scene);
  audioOf(scene).playAmbience(null);
  scene.scene.start(key);
}
