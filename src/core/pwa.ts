import { registerSW } from 'virtual:pwa-register';
import { saves } from './save.ts';

interface InstallPrompt extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }

let waiting: InstallPrompt | null = null;
const listeners = new Set<() => void>();
const changed = () => { for (const listener of listeners) listener(); };

const isInstalled = () => window.matchMedia('(display-mode: standalone), (display-mode: fullscreen) and (not (pointer: fine))').matches && !document.fullscreenElement
  || (navigator as Navigator & { standalone?: boolean }).standalone === true;
const isApple = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/** Whether to offer the Install button at all. */
export const canInstall = () => !isInstalled() && (waiting !== null || isApple());
export function onInstallChange(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; }

/** The browser's own prompt where there is one; otherwise show how to do it on an iPhone or iPad. */
export async function install() {
  if (waiting) {
    const prompt = waiting;
    waiting = null; // Each prompt can only be used once.
    await prompt.prompt();
    await prompt.userChoice;
    changed();
  } else if (isApple()) (document.getElementById('install') as HTMLDialogElement).showModal();
}

export function startPwa() {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); waiting = e as InstallPrompt; changed(); });
  window.addEventListener('appinstalled', () => { waiting = null; saves().data.installHintSeen = true; saves().write(); changed(); });
  const dialog = document.getElementById('install') as HTMLDialogElement;
  dialog.addEventListener('click', (e) => { if (e.target === dialog || (e.target as Element).closest('button')) dialog.close(); });

  if (import.meta.env.DEV) return;
  void globalThis.caches?.delete('levels').catch(() => {}); // Files kept by versions whose names did not change with their contents.
  const bar = document.getElementById('update')!;
  const update = registerSW({
    onNeedRefresh() { bar.hidden = false; },
    onRegisteredSW(_url, registration) {
      // An installed game can stay open for days; look for a new version when it comes back.
      document.addEventListener('visibilitychange', () => { if (!document.hidden) registration?.update().catch(() => {}); });
    },
  });
  bar.querySelector('.now')!.addEventListener('click', () => { void update(true); });
  bar.querySelector('.later')!.addEventListener('click', () => { bar.hidden = true; });
}

/** The update bar must not cover the controls mid-level. */
export function keepUpdateQuiet(playing: boolean) { document.body.classList.toggle('playing', playing); }
