import { saves } from '../core/save.ts';

/** True on phones and tablets, where on-screen controls are needed. */
export const usesTouch = () => window.matchMedia('(pointer: coarse)').matches;

/** Messages between interface and gameplay, sent through game.events. */
export const UiEvent = { PRESS: 'ui-press', RELEASE: 'ui-release', PAUSE: 'ui-pause' } as const;

export function vibrate(ms: number) {
  if (saves().data.settings.vibration && navigator.userActivation?.hasBeenActive) navigator.vibrate?.(ms);
}

/** Full screen hides the browser bars on Android. Ignored where it is not allowed. */
export function enterFullscreen() {
  if (!usesTouch() || document.fullscreenElement || !navigator.userActivation?.isActive) return;
  if (window.matchMedia('(display-mode: standalone)').matches) return;
  const lock = () => (screen.orientation as ScreenOrientation & { lock?: (way: string) => Promise<void> }).lock?.('landscape').catch(() => {});
  document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).then(lock).catch(() => {});
}
