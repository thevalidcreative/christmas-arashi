import Phaser from 'phaser';
import { CHARACTERS, EFFECTS, type CharacterKey } from '../config/art.ts';
import type { LevelInfo } from '../levels/catalog.ts';
import { TILE, type Level, type SpawnKind } from '../logic/Level.ts';
import { SOUNDS, audioOf } from './Audio.ts';

/** Every scenery layer: sky, three distances and the dark foreground. */
const LAYERS = 5;
/** The painted ground is cut into pieces this many units wide. */
export const GROUND_CHUNK = 512;
export interface GroundArt { hash: string; chunks: number; lights: [x: number, y: number, tint: number, size: number][] }

export const sceneryKey = (scenery: string, layer: number) => `scenery-${scenery}-${layer}`;
export const groundKey = (id: string, chunk: number) => `ground-${id}-${chunk}`;
export const cardKey = (id: string) => `card-${id}`;

const once = (loader: Phaser.Loader.LoaderPlugin, key: string, add: () => void) => { if (!loader.scene.textures.exists(key)) add(); };

export function loadAtlas(loader: Phaser.Loader.LoaderPlugin, key: string, path: string) {
  once(loader, key, () => loader.atlas(key, `assets/${path}.webp`, `assets/${path}.json`));
}

/** Needed everywhere; loaded once at the start. */
export function queueCommon(loader: Phaser.Loader.LoaderPlugin) {
  loadAtlas(loader, 'ui', 'ui/ui');
  loadAtlas(loader, 'fx', 'fx/fx');
  loadAtlas(loader, 'player', 'chars/player');
  loadAtlas(loader, 'hero', 'ui/hero');
  for (const name of ['logo', 'button', 'buttonHot', 'panel', 'card']) loader.image(name, `assets/ui/${name}.webp`);
  for (const name of ['vignette', 'dark', 'fog']) loader.image(name, `assets/fx/${name}.webp`);
  for (const name of SOUNDS) loader.audio(name, `assets/audio/${name}.mp3`);
  queueScenery(loader, 'village');
  queueMusic(loader, 'music-menu');
}

export function queueScenery(loader: Phaser.Loader.LoaderPlugin, scenery: string) {
  for (let i = 0; i < LAYERS; i++) {
    const key = sceneryKey(scenery, i);
    once(loader, key, () => loader.image(key, `assets/scenery/${scenery}_${i}.webp`));
  }
}

export function queueMusic(loader: Phaser.Loader.LoaderPlugin, key: string) {
  if (!loader.scene.cache.audio.exists(key)) loader.audio(key, `assets/audio/${key}.mp3`);
}

const WHO: Partial<Record<SpawnKind, CharacterKey>> = {
  guard: 'guard', snowman: 'snowman', elf: 'elf', sentinel: 'sentinel', brute: 'brute', wisp: 'wisp', king: 'king',
};

/** Only what this level shows. */
export function queueLevel(loader: Phaser.Loader.LoaderPlugin, info: LevelInfo, level: Level) {
  once(loader, cardKey(info.id), () => loader.image(cardKey(info.id), `assets/ui/cards/${info.id}.webp`));
  queueScenery(loader, info.scenery);
  const kinds = new Set(level.spawns.flatMap((s) => WHO[s.kind] ?? []));
  if (info.boss) kinds.add('wisp');
  for (const kind of kinds) loadAtlas(loader, kind, `chars/${kind}`);
  queueMusic(loader, `music-${info.music}`);
  queueMusic(loader, `amb-${info.ambience}`);
  if (info.boss) queueMusic(loader, 'music-boss');
  const map = `map-${info.id}`, chunks = Math.ceil((level.width * TILE) / GROUND_CHUNK);
  if (!loader.scene.cache.json.exists(map)) loader.json(map, `assets/levels/${info.id}/map.json`);
  for (let i = 0; i < chunks; i++) { const key = groundKey(info.id, i); once(loader, key, () => loader.image(key, `assets/levels/${info.id}/${i}.webp`)); }
}

/** Free a level's large textures and decoded music when a different level or the menu takes over. */
export function unloadLevels(scene: Phaser.Scene, keep: LevelInfo | null) {
  for (const key of scene.textures.getTextureKeys()) {
    const mine = keep && (key.startsWith(`ground-${keep.id}-`) || key.startsWith(`scenery-${keep.scenery}-`));
    if ((key.startsWith('ground-') || (key.startsWith('scenery-') && !key.startsWith('scenery-village-'))) && !mine) scene.textures.remove(key);
  }
  const audio = audioOf(scene);
  for (const key of scene.cache.audio.getKeys()) {
    const wanted = key === 'music-menu' || (keep && (key === `music-${keep.music}` || key === `amb-${keep.ambience}` || (keep.boss && key === 'music-boss')));
    if ((key.startsWith('music-') || key.startsWith('amb-')) && !wanted && !audio.uses(key)) scene.cache.audio.remove(key);
  }
}

/** Create animations for every atlas that has arrived. Safe to call again. */
export function registerAnims(scene: Phaser.Scene) {
  const add = (key: string, texture: string, prefix: string, frames: number, fps: number, loop = false) => {
    if (scene.anims.exists(key)) return;
    scene.anims.create({ key, frameRate: fps, repeat: loop ? -1 : 0, frames: Array.from({ length: frames }, (_, i) => ({ key: texture, frame: `${prefix}${i}` })) });
  };
  for (const [who, art] of Object.entries(CHARACTERS)) {
    if (!scene.textures.exists(who)) continue;
    for (const [name, a] of Object.entries(art.anims)) add(`${who}-${name}`, who, name, a.frames, a.fps, a.loop);
  }
  add('hero-idle', 'hero', 'idle', 12, 9, true);
  for (const [name, fps] of Object.entries(EFFECTS)) add(`fx-${name}`, 'fx', name, 6, fps, name === 'flame');
}
