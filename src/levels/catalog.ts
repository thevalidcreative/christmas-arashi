import type { MusicName, AmbienceName } from '../systems/Audio.ts';
import { Level } from '../logic/Level.ts';

export interface Hint { x: number; y: number; keys: string; touch: string }
/** Gusts blow between two columns: `force` is the speed they add, positive to the right. */
export interface WindZone { from: number; to: number; force: number }

/** Everything that makes a level different, apart from its map and artwork. */
export interface LevelInfo {
  id: string;
  name: string;
  /** Shown while loading. */
  story: string;
  scenery: string;
  music: MusicName;
  ambience: AmbienceName;
  weather: { snow: number; fog: number; fogTint: number; embers?: boolean };
  raft: 'raftIce' | 'raftWood';
  /** 0 is clear; 1 hides everything beyond a few steps. */
  darkness?: number;
  wind?: WindZone[];
  boss?: boolean;
  hints?: Hint[];
}

const same = (x: number, y: number, text: string): Hint => ({ x, y, keys: text, touch: text });

export const LEVELS: LevelInfo[] = [
  {
    id: '01-village', name: 'The Frozen Village', story: 'The Krampus King has stolen every gift in the north.',
    scenery: 'village', music: 'village', ambience: 'wind', weather: { snow: 0.7, fog: 0.4, fogTint: 0xa8c0f0 }, raft: 'raftWood',
    hints: [
      { x: 6, y: 6, keys: 'Arrow keys to run', touch: 'Hold the arrows to run' },
      { x: 23, y: 6, keys: 'Space to jump.  Again in the air to leap higher', touch: 'Tap jump.  Tap again in the air to leap higher' },
      { x: 37, y: 6, keys: 'J to strike    K to throw a star', touch: 'Strike with the sword, or throw a star' },
      same(54, 5, 'Lit trees save your place and heal you'),
      same(80, 5, 'Break crates to find hidden gifts'),
      { x: 100, y: 5, keys: 'L to dash through danger', touch: 'Dash through danger' },
      { x: 128, y: 5, keys: 'A red mark shows who is in reach. L for a Speed Kill', touch: 'A red mark shows who is in reach. Dash for a Speed Kill' },
      { x: 166, y: 9, keys: 'Fall against a wall to cling. Space to kick off, side to side', touch: 'Fall against a wall to cling. Jump to kick off, side to side' },
    ],
  },
  {
    id: '02-snowfall', name: 'The Snowfall Forest', story: 'Archers watch from the ridges. Keep moving.',
    scenery: 'snowfall', music: 'village', ambience: 'wind', weather: { snow: 1.5, fog: 0.8, fogTint: 0xd0e0ff }, raft: 'raftWood',
    hints: [same(20, 5, 'Strike from behind, unseen, and one blow is enough'), same(107, 6, 'Rafts carry you across'), same(216, 4, 'Press into the wall and jump again to climb')],
  },
  {
    id: '03-river', name: 'The Frozen River', story: 'The ice is thin, and it does not forgive a late turn.',
    scenery: 'river', music: 'frost', ambience: 'wind', weather: { snow: 0.6, fog: 0.6, fogTint: 0xf0dcd8 }, raft: 'raftIce',
    hints: [same(24, 6, 'Ice is slippery. Slow down early')],
  },
  {
    id: '04-abandoned', name: 'The Abandoned Village', story: 'Nobody has lit a lamp here for years. Something else has.',
    scenery: 'abandoned', music: 'dark', ambience: 'wind', weather: { snow: 0.5, fog: 1.2, fogTint: 0x9aa4a8 }, raft: 'raftWood',
    hints: [same(24, 5, 'Shields block the front. Strike from behind or after a swing')],
  },
  {
    id: '05-cavern', name: 'The Ice Cavern', story: 'Listen for the cracking overhead.',
    scenery: 'cavern', music: 'frost', ambience: 'cave', weather: { snow: 0, fog: 0.9, fogTint: 0x70c0e8 }, raft: 'raftIce', darkness: 0.35,
    hints: [same(20, 8, 'Watch the ice above')],
  },
  {
    id: '06-mountains', name: 'The Frozen Mountains', story: 'Wait for the gusts to pass, then climb.',
    scenery: 'mountains', music: 'frost', ambience: 'wind', weather: { snow: 1.2, fog: 0.6, fogTint: 0xc8d8ff }, raft: 'raftIce',
    wind: [{ from: 60, to: 88, force: -62 }, { from: 98, to: 136, force: 58 }, { from: 152, to: 200, force: -66 }],
    hints: [same(66, 22, 'Streaks in the air mean a gust is coming')],
  },
  {
    id: '07-shadow', name: 'The Shadow Forest', story: 'Trust the small circle of light you carry.',
    scenery: 'shadow', music: 'dark', ambience: 'cave', weather: { snow: 0.2, fog: 1.3, fogTint: 0x6a5c9a }, raft: 'raftWood', darkness: 0.85,
  },
  {
    id: '08-fortress', name: 'The Christmas Fortress', story: 'Every wall was built to keep the gifts in.',
    scenery: 'fortress', music: 'village', ambience: 'fire', weather: { snow: 0.6, fog: 0.5, fogTint: 0xc0a0d0 }, raft: 'raftWood',
  },
  {
    id: '09-dark', name: 'The Dark Kingdom', story: 'Nothing here remembers snow. Only ash.',
    scenery: 'dark', music: 'dark', ambience: 'fire', weather: { snow: 0.5, fog: 0.9, fogTint: 0xb04838, embers: true }, raft: 'raftWood', darkness: 0.3,
    wind: [{ from: 112, to: 140, force: 48 }],
  },
  {
    id: '10-battle', name: 'The Final Christmas Battle', story: 'He is waiting on his throne, and he is not afraid of you.',
    scenery: 'throne', music: 'dark', ambience: 'fire', weather: { snow: 0.3, fog: 0.6, fogTint: 0xc86040, embers: true }, raft: 'raftWood', boss: true,
    hints: [same(75, 6, 'His armour only opens when he is stunned or stuck')],
  },
];

const MAPS = import.meta.glob<string>('./maps/*.txt', { query: '?raw', import: 'default', eager: true });
export const mapOf = (info: LevelInfo) => new Level(MAPS[`./maps/${info.id}.txt`]);
