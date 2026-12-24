/** Plays with real touch events on an emulated phone: node tests/touch.ts (dev server on port 5180). */
import assert from 'node:assert/strict';
import { withPage, type Page } from './browser.ts';

process.env.TOUCH = '1';
type Finger = { id: number; x: number; y: number };
const send = (page: Page, type: string, touchPoints: Finger[]) => page.send('Input.dispatchTouchEvent', { type, touchPoints });

await withPage(async (page) => {
  const passed: string[] = [], check = (name: string, ok: unknown, detail: unknown = '') => { assert.ok(ok, `${name} ${JSON.stringify(detail)}`); passed.push(name); };
  await page.open();
  await page.eval(`await import('/tests/dev-tools.js'); await harness.wait(() => game.scene.isActive('Menu')); await harness.load(0); return true`);
  /** Where a control really is, in CSS pixels. */
  const at = async (name: string) => page.eval(`const { view } = await import('/src/core/view.ts'); const hud = game.scene.getScene('Hud'), box = game.canvas.getBoundingClientRect();
    const c = ${name === 'pause' ? `{ x: view.w - 21, y: view.portrait ? 25 : 21 }` : `hud.touch.controls.find((k) => k.action === '${name}')`}; return { x: box.left + c.x / view.w * box.width, y: box.top + c.y / view.h * box.height, r: (c.radius ?? 15) / view.w * box.width }`);
  const state = (frames = 1) => page.eval(`harness.step(${frames}); const c = harness.c, b = harness.b; return { x: b.center.x, vx: b.velocity.x, vy: b.velocity.y, ground: c.grounded, swing: c.swingId, ready: c.throwReady, held: game.scene.getScene('Hud').touch.controls.filter((k) => k.held).map((k) => k.action).join('+'), scenes: harness.active() }`);
  const [left, right, jump, attack, star, dash, pause] = await Promise.all(['left', 'right', 'jump', 'attack', 'throw', 'dash', 'pause'].map(at));
  const f = (id: number, p: Finger | any): Finger => ({ id, x: p.x, y: p.y });

  check('buttons are at least 44 pixels wide to a finger', [left, right, jump, attack, star].every((b) => b.r * 1.36 * 2 >= 44), [left.r, star.r]);
  await send(page, 'touchStart', [f(1, right)]);
  let s = await state(20);
  check('holding right runs', s.vx > 120 && s.held === 'right', s);
  await send(page, 'touchStart', [f(1, right), f(2, jump)]);
  s = await state(4);
  check('second finger jumps while the first still runs', s.vy < -100 && s.vx > 120 && s.held === 'right+jump', s);
  await send(page, 'touchEnd', [f(2, jump)]); // Lists the fingers that lift; none means all.
  await state(8);
  await send(page, 'touchStart', [f(1, right), f(3, jump)]);
  s = await state(2);
  check('jump again in the air for a double jump', s.vy < -200, s);
  const swings = s.swing;
  await send(page, 'touchStart', [f(1, right), f(3, jump), f(4, attack)]);
  s = await state(3);
  check('third finger attacks', s.swing === swings + 1 && s.held === 'right+jump+attack', s);
  await state(15);
  await send(page, 'touchStart', [f(1, right), f(3, jump), f(4, attack), f(5, attack)]);
  s = await state(30);
  check('a second finger on a held button still counts as a press', s.swing === swings + 2, s);
  await send(page, 'touchEnd', []);
  s = await state(60);
  check('lifting every finger stops', s.held === '' && Math.abs(s.vx) < 1, s);

  await send(page, 'touchStart', [f(5, right)]); await state(10);
  await send(page, 'touchMove', [f(5, left)]);
  s = await state(20);
  check('sliding from right to left turns round', s.held === 'left' && s.vx < -100, s);
  await send(page, 'touchCancel', []);
  s = await state(30);
  check('a cancelled touch lets go', s.held === '' && Math.abs(s.vx) < 1, s);

  await send(page, 'touchStart', [f(6, star)]); s = await state(3); await send(page, 'touchEnd', []);
  check('star button throws', s.ready < 0.2, s);

  await send(page, 'touchStart', [f(11, left)]); await state(6);
  await send(page, 'touchStart', [f(11, left), f(12, dash)]);
  s = await state(3);
  check('dashing while a direction is held', s.vx < -300, s);
  await send(page, 'touchEnd', []); await state(40);
  const apart = await page.eval(`const c = game.scene.getScene('Hud').touch.controls; let least = 9; for (const a of c) for (const b of c) if (a !== b) least = Math.min(least, Math.hypot(a.x - b.x, a.y - b.y) / (a.radius + b.radius)); return least`);
  check('no two buttons overlap', apart >= 1, apart);

  await send(page, 'touchStart', [f(7, right)]); await state(5);
  await page.eval(`window.dispatchEvent(new Event('blur')); return 1`);
  s = await state(5);
  check('losing the window lets go and pauses', s.held === '' && s.scenes.includes('Pause'), s);
  await send(page, 'touchEnd', []);
  await page.eval(`harness.tap('esc'); harness.step(5); return 1`);
  s = await state(30);
  check('nothing stays held after resuming', s.scenes === 'Game+Hud' && Math.abs(s.vx) < 1, s);

  await send(page, 'touchStart', [f(8, pause)]); await state(2); await send(page, 'touchEnd', []);
  s = await state(3);
  check('pause button pauses', s.scenes.includes('Pause') && !s.scenes.includes('Game'), s);
  await page.eval(`harness.tap('esc'); harness.step(5); return 1`);

  // Turn the phone upright.
  await page.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true, screenOrientation: { type: 'portraitPrimary', angle: 0 } });
  await new Promise((r) => setTimeout(r, 500));
  s = await state(5);
  const shown = await page.eval(`return getComputedStyle(document.getElementById('rotate')).display`);
  check('turning upright pauses and asks to rotate', shown !== 'none' && s.scenes.includes('Pause'), { shown, s });
  if (process.env.OUT) await page.shot('rotate');
  const go = await page.eval(`const b = document.getElementById('upright').getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }`);
  await send(page, 'touchStart', [f(9, go)]); await send(page, 'touchEnd', []);
  await new Promise((r) => setTimeout(r, 400));
  check('"Continue upright" closes it', await page.eval(`return getComputedStyle(document.getElementById('rotate')).display === 'none'`));
  await page.eval(`harness.tap('esc'); harness.step(5); return 1`);
  const up = await at('right');
  await send(page, 'touchStart', [f(10, up)]);
  s = await state(20);
  check('the controls work upright', s.vx > 120, s);
  await send(page, 'touchEnd', []);
  // Phaser tries to cancel every touch event; the browser only notes that this one cannot be.
  const wrong = page.logs.filter((line) => !line.includes('Ignored attempt to cancel a touchcancel'));
  check('no page errors', wrong.length === 0, wrong);
  console.log(passed.map((p) => `ok  ${p}`).join('\n'));
});
