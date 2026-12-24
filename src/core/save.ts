/** Saved progress and settings. Reading never throws: bad data falls back to defaults. */
import type { Skill } from '../logic/PlayerController.ts';
import { SKILLS } from '../config/skills.ts';

export type Quality = 'auto' | 'high' | 'low';
export interface Settings { music: number; sfx: number; quality: Quality; vibration: boolean; buttonSize: number }
export interface LevelRecord { stars: number; gifts: number; totalGifts: number; seconds: number; score: number }
export interface SaveData {
  version: number;
  /** How many levels are open, from the first. */
  unlocked: number;
  levels: Record<string, LevelRecord>;
  settings: Settings;
  /** Learned with stars. */
  skills: Skill[];
  /** The install hint was closed; do not show it again by itself. */
  installHintSeen: boolean;
}

export const LEVEL_COUNT = 10;
export const SAVE_KEY = 'christmas-arashi-save';
const OLD_AUDIO_KEY = 'christmas-arashi-audio';
const VERSION = 1;

const defaults = (): SaveData => ({
  version: VERSION, unlocked: 1, levels: {}, skills: [], installHintSeen: false,
  settings: { music: 0.7, sfx: 0.9, quality: 'auto', vibration: true, buttonSize: 1 },
});

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const number = (v: unknown, min: number, max: number, fallback: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
const parse = (text: string | null): unknown => { try { return JSON.parse(text ?? 'null'); } catch { return null; } };

/** Keep every valid part of what was stored and replace the rest. */
export function readSave(text: string | null, oldAudio: string | null = null): SaveData {
  const save = defaults(), raw = parse(text);
  if (!isObject(raw)) {
    // The first version only stored two switches.
    const old = parse(oldAudio);
    if (isObject(old)) {
      if (old.musicOn === false) save.settings.music = 0;
      if (old.soundOn === false) save.settings.sfx = 0;
    }
    return save;
  }
  save.unlocked = Math.round(number(raw.unlocked, 1, LEVEL_COUNT, 1));
  save.installHintSeen = raw.installHintSeen === true;
  if (isObject(raw.levels)) {
    for (const [id, r] of Object.entries(raw.levels)) {
      if (!isObject(r)) continue;
      const totalGifts = number(r.totalGifts, 0, 999, 0);
      save.levels[id] = {
        totalGifts, stars: Math.round(number(r.stars, 1, 3, 1)), gifts: number(r.gifts, 0, totalGifts, 0),
        seconds: number(r.seconds, 0, 86400, 0), score: number(r.score, 0, 1e7, 0),
      };
    }
  }
  // Skills cost stars; keep only what the earned stars can pay for.
  if (Array.isArray(raw.skills)) for (const { id } of SKILLS) if (raw.skills.includes(id)) learn(save, id);
  if (isObject(raw.settings)) {
    const s = raw.settings, d = save.settings;
    save.settings = {
      music: number(s.music, 0, 1, d.music), sfx: number(s.sfx, 0, 1, d.sfx),
      quality: s.quality === 'high' || s.quality === 'low' ? s.quality : 'auto',
      vibration: s.vibration !== false, buttonSize: number(s.buttonSize, 0.8, 1.3, d.buttonSize),
    };
  }
  return save;
}

const costOf = (id: Skill) => SKILLS.find((s) => s.id === id)?.cost ?? 0;
export const starsEarned = (save: SaveData) => Object.values(save.levels).reduce((n, r) => n + r.stars, 0);
/** Stars not yet spent on skills. */
export const starsLeft = (save: SaveData) => starsEarned(save) - save.skills.reduce((n, id) => n + costOf(id), 0);
export function learn(save: SaveData, id: Skill): boolean {
  if (save.skills.includes(id) || starsLeft(save) < costOf(id)) return false;
  save.skills.push(id);
  return true;
}

/** Keep the best of each number across attempts. */
export function recordWin(save: SaveData, index: number, id: string, run: LevelRecord): { newBest: boolean } {
  const old = save.levels[id];
  save.levels[id] = old ? {
    totalGifts: run.totalGifts, stars: Math.max(old.stars, run.stars), gifts: Math.max(old.gifts, run.gifts),
    seconds: Math.min(old.seconds, run.seconds), score: Math.max(old.score, run.score),
  } : { ...run };
  save.unlocked = Math.min(LEVEL_COUNT, Math.max(save.unlocked, index + 2));
  return { newBest: !!old && run.score > old.score };
}

class SaveStore {
  data: SaveData;
  constructor() {
    let text: string | null = null, old: string | null = null;
    try { text = localStorage.getItem(SAVE_KEY); old = localStorage.getItem(OLD_AUDIO_KEY); } catch { /* Storage can be blocked. */ }
    this.data = readSave(text, old);
  }
  write() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.data)); } catch { /* Progress lasts until the page closes. */ }
  }
  clearProgress() { this.data.unlocked = 1; this.data.levels = {}; this.data.skills = []; this.write(); }
}

let store: SaveStore | null = null;
export const saves = () => (store ??= new SaveStore());
