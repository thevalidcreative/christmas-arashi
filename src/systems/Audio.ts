import Phaser from 'phaser';
import { saves } from '../core/save.ts';
import type { Cue } from './Cues.ts';

export const SOUNDS = [
  'jump', 'doubleJump', 'land', 'slash', 'hit', 'enemyDown', 'notice', 'enemySwing', 'throw', 'snowburst', 'hurt', 'died', 'gift',
  'checkpoint', 'crack', 'shatter', 'victory', 'uiMove', 'uiSelect', 'block', 'star', 'crate', 'vent', 'gust', 'wisp', 'roar', 'slam', 'crash',
  'dash', 'wallGrab', 'wallJump', 'execute', 'silent', 'cloak', 'storm', 'crush',
] as const satisfies readonly (Cue | 'uiMove' | 'uiSelect')[];
export type SoundName = (typeof SOUNDS)[number];
export type MusicName = 'menu' | 'village' | 'frost' | 'dark' | 'boss' | 'ending';
export type AmbienceName = 'wind' | 'cave' | 'fire';

const MUSIC_LEVEL = 0.62, AMBIENCE_LEVEL = 0.4, QUIET = 0.35;
/** These repeat often, so each play is tuned slightly differently. */
const VARIED = new Set<SoundName>(['jump', 'land', 'slash', 'hit', 'enemySwing', 'throw', 'snowburst', 'shatter', 'block', 'star', 'dash', 'wallGrab', 'wallJump']);

interface Track { name: string; sound: Phaser.Sound.BaseSound; level: number }

/** Sound effects, music and ambience. One per game; volumes come from the saved settings. */
export class Audio {
  private music: Track | null = null;
  private ambience: Track | null = null;
  private quiet = false;
  private readonly lastPlayed = new Map<SoundName, number>();
  private readonly sound: Phaser.Sound.BaseSoundManager;
  private readonly game: Phaser.Game;

  constructor(game: Phaser.Game) {
    this.game = game;
    this.sound = game.sound;
    this.sound.pauseOnBlur = true;
  }

  play(name: SoundName, loudness = 1) {
    const volume = saves().data.settings.sfx * loudness;
    // Until the first tap or key press the browser blocks audio; do not queue a backlog.
    if (volume <= 0 || this.sound.locked || !this.has(name)) return;
    const now = performance.now();
    if (now - (this.lastPlayed.get(name) ?? -1000) < 45) return;
    this.lastPlayed.set(name, now);
    this.sound.play(name, { volume, detune: VARIED.has(name) ? Phaser.Math.Between(-120, 120) : 0 });
  }

  playMusic(name: MusicName) { this.quiet = false; this.music = this.swap(this.music, `music-${name}`, MUSIC_LEVEL); this.refresh(); }
  playAmbience(name: AmbienceName | null) { this.ambience = this.swap(this.ambience, name && `amb-${name}`, AMBIENCE_LEVEL); this.refresh(); }

  /** Lower everything behind pause and result screens. */
  setQuiet(quiet: boolean) { this.quiet = quiet; this.refresh(); }

  /** Apply the saved volumes. */
  refresh() {
    const { music, sfx } = saves().data.settings, hush = this.quiet ? QUIET : 1;
    this.apply(this.music, music * hush);
    this.apply(this.ambience, sfx * hush);
  }

  /** Is this loop the one now playing? Used before unloading it. */
  uses(key: string) { return this.music?.name === key || this.ambience?.name === key; }

  private has(key: string) { return this.game.cache.audio.exists(key); }

  private swap(old: Track | null, name: string | null, level: number): Track | null {
    if (old?.name === name) return old;
    old?.sound.destroy();
    return name && this.has(name) ? { name, level, sound: this.sound.add(name, { loop: true }) } : null;
  }

  private apply(track: Track | null, volume: number) {
    if (!track) return;
    const sound = track.sound as Phaser.Sound.WebAudioSound;
    if (volume <= 0) { if (sound.isPlaying) sound.pause(); return; }
    if (sound.isPaused) sound.resume();
    else if (!sound.isPlaying) sound.play({ loop: true });
    sound.setVolume(volume * track.level);
  }
}

const KEY = 'audio';
export const createAudio = (scene: Phaser.Scene) => scene.registry.set(KEY, new Audio(scene.game));
export const audioOf = (scene: Phaser.Scene): Audio => scene.registry.get(KEY);
