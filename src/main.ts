import Phaser from 'phaser';
import '@fontsource/cinzel/latin-700.css';
import '@fontsource/barlow-condensed/latin-600.css';
import './style.css';
import { keepUpdateQuiet, startPwa } from './core/pwa.ts';
import { watchFrameTime } from './core/quality.ts';
import { saves } from './core/save.ts';
import { measure, view, VIEW_CHANGED } from './core/view.ts';
import { BootScene } from './scenes/BootScene.ts';
import { CompleteScene } from './scenes/CompleteScene.ts';
import { CreditsScene } from './scenes/CreditsScene.ts';
import { EndingScene } from './scenes/EndingScene.ts';
import { GameOverScene } from './scenes/GameOverScene.ts';
import { GameScene } from './scenes/GameScene.ts';
import { HudScene } from './scenes/HudScene.ts';
import { LevelsScene } from './scenes/LevelsScene.ts';
import { LoadingScene } from './scenes/LoadingScene.ts';
import { MenuScene } from './scenes/MenuScene.ts';
import { PauseScene } from './scenes/PauseScene.ts';
import { SkillsScene } from './scenes/SkillsScene.ts';
import { SettingsScene } from './scenes/SettingsScene.ts';
import { UiEvent } from './ui/device.ts';

const parent = document.getElementById('app')!;
let slowdown = 1;
const remeasure = () => measure(parent.clientWidth, parent.clientHeight, saves().data.settings.quality, slowdown);
remeasure();
const pixels = () => [Math.ceil(view.w * view.scale), Math.ceil(view.h * view.scale)] as const;

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent,
  backgroundColor: '#050918',
  antialias: true,
  roundPixels: false,
  powerPreference: 'high-performance',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, width: pixels()[0], height: pixels()[1] },
  input: { activePointers: 4, windowEvents: true },
  physics: { default: 'arcade', arcade: { gravity: { x: 0, y: 1000 }, fps: 60 } },
  // Later scenes draw on top of earlier ones.
  scene: [BootScene, MenuScene, LevelsScene, SkillsScene, CreditsScene, LoadingScene, GameScene, HudScene, PauseScene, SettingsScene, GameOverScene, CompleteScene, EndingScene],
});

const refit = () => {
  const changed = remeasure();
  // Read the new parent size first, or Phaser would fit the canvas to the old one.
  game.scale.getParentBounds();
  if (changed) game.scale.setGameSize(...pixels());
  else game.scale.refresh();
  if (changed) game.events.emit(VIEW_CHANGED);
};
// Phones report several sizes while turning; settle on the last.
let settling = 0;
new ResizeObserver(() => { window.clearTimeout(settling); settling = window.setTimeout(refit, 90); }).observe(parent);
watchFrameTime(game, (amount) => { slowdown = amount; refit(); });

// A phone held upright sees a message first, and may carry on anyway.
const upright = window.matchMedia('(orientation: portrait) and (pointer: coarse)');
upright.addEventListener('change', (change) => { if (change.matches && !document.body.classList.contains('upright-ok')) game.events.emit(UiEvent.PAUSE); });
document.getElementById('upright')!.addEventListener('click', () => document.body.classList.add('upright-ok'));

// Stop the browser zooming, scrolling or opening menus over the game.
for (const type of ['gesturestart', 'contextmenu', 'dblclick']) document.addEventListener(type, (e) => e.preventDefault());
document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });

game.events.on(Phaser.Core.Events.STEP, () => keepUpdateQuiet(game.scene.isActive('Game')));
startPwa();

if (import.meta.env.DEV) Object.assign(window, { game });
