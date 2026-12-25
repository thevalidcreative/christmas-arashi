/** Checks the finished build in `dist`: saving, damaged saves, offline play, updates and installing. Run `npm run build` first. */
import assert from 'node:assert/strict';
import { appendFileSync, cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
import { withPage, type Page } from './browser.ts';

const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.woff': 'font/woff' };
const site = mkdtempSync(join(tmpdir(), 'arashi-site-')), PORT = 5190, URL_ = `http://localhost:${PORT}/`;
cpSync('dist', site, { recursive: true });
const missing: string[] = [];
const server = createServer((req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url!, URL_).pathname)), file = join(site, path === '/' ? 'index.html' : path);
  if (!existsSync(file)) { missing.push(path); res.writeHead(404).end(); return; }
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache' }).end(readFileSync(file));
});
const online = () => new Promise<void>((done) => server.listen(PORT, done));
const offline = () => new Promise<void>((done) => { server.close(() => done()); server.closeAllConnections(); });

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
const until = async (page: Page, code: string, ms = 15000) => { for (let t = 0; t < ms; t += 100) { if (await page.eval(`return !!(${code})`).catch(() => false)) return true; await pause(100); } return false; };
const load = async (page: Page) => { await page.send('Page.navigate', { url: 'about:blank' }); await page.send('Page.navigate', { url: URL_ }); const ok = await until(page, `document.getElementById('splash')?.classList.contains('gone')`); await pause(1200); return ok; };
const CODES: Record<string, number> = { Enter: 13, Escape: 27, ArrowDown: 40, ArrowLeft: 37, ArrowRight: 39, ArrowUp: 38 };
const key = async (page: Page, name: string) => { for (const type of ['keyDown', 'keyUp']) { await page.send('Input.dispatchKeyEvent', { type, key: name, code: name, windowsVirtualKeyCode: CODES[name] }); await pause(90); } };
const click = async (page: Page, x: number, y: number) => { for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) { await page.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }); await pause(90); } };
const playing = (page: Page, ms = 15000) => until(page, `document.body.classList.contains('playing')`, ms);
const save = (page: Page) => page.eval(`return JSON.parse(localStorage.getItem('christmas-arashi-save'))`);
const SAVE = { version: 1, unlocked: 3, levels: { '01-village': { stars: 2, gifts: 9, totalGifts: 12, seconds: 50, score: 2500 } }, settings: { music: 0.7, sfx: 0.9, quality: 'auto', vibration: true, buttonSize: 1 } };
const store = (page: Page, text: string) => page.eval(`localStorage.setItem('christmas-arashi-save', ${JSON.stringify(text)}); return 1`);

// Browsers keep these files for good, so a changed file must have a changed name. Otherwise an update draws new code with old pictures.
const plain = readdirSync(join(site, 'assets'), { recursive: true, withFileTypes: true }).filter((e) => e.isFile() && !/[.-][\w-]{8,}\.\w+$/.test(e.name)).map((e) => e.name);
assert.deepEqual(plain, [], 'every file in assets has a fingerprint in its name');
console.log('ok  every asset has a fingerprint in its name');

await online();
try {
  await withPage(async (page) => {
    const check = (name: string, ok: unknown, detail: unknown = '') => { assert.ok(ok, `${name} ${JSON.stringify(detail)} ${page.logs}`); console.log(`ok  ${name}`); };
    check('the build starts', await load(page));
    const manifest = await page.send('Page.getAppManifest'), blockers = (await page.send('Page.getInstallabilityErrors')).result?.installabilityErrors ?? [];
    check('the manifest is valid', manifest.result?.url && manifest.result.errors.length === 0, manifest.result?.errors);
    check('the browser finds nothing against installing', blockers.filter((e: { errorId: string }) => e.errorId !== 'in-incognito').length === 0, blockers);
    check('the offline copy is stored', await until(page, `(await navigator.serviceWorker.getRegistration())?.active`, 30000));

    // Settings: menu, three down, Enter; then the first slider.
    for (let i = 0; i < 3; i++) await key(page, 'ArrowDown');
    await key(page, 'Enter'); await pause(600);
    await key(page, 'ArrowUp'); await key(page, 'ArrowUp'); await key(page, 'ArrowUp'); await key(page, 'ArrowLeft'); await key(page, 'ArrowLeft'); await key(page, 'Escape'); await pause(500);
    const saved = await save(page);
    check('changed settings are saved', saved && saved.settings.music < 0.65, saved);
    await load(page);
    check('settings are still there after a reload', (await save(page)).settings.music === saved.settings.music);

    for (const bad of ['{broken', '[]', '{"unlocked":"many","levels":7,"settings":null}']) {
      await store(page, bad);
      check(`starts with a damaged save: ${bad}`, await load(page));
    }
    await key(page, 'Enter');
    check('and can be played', await playing(page));

    await store(page, JSON.stringify(SAVE));
    await load(page); await key(page, 'Enter'); // Continue: level 3.
    check('Continue opens the furthest level', await playing(page));
    await until(page, `(await (await caches.open('levels-2')).keys()).some((r) => r.url.includes('03-river'))`);
    await pause(1500);

    await offline();
    check('starts with no connection', await load(page));
    await key(page, 'Enter');
    check('a level played before works offline', await playing(page));
    await store(page, JSON.stringify({ ...SAVE, unlocked: 1, levels: {} }));
    await load(page); await key(page, 'Enter');
    check('level 1 works offline', await playing(page));
    await store(page, JSON.stringify({ ...SAVE, unlocked: 5 }));
    await load(page); await key(page, 'Enter');
    check('a level never opened does not start offline', !(await playing(page, 5000)));
    if (process.env.OUT) await page.shot('offline-level');

    await online();
    await load(page);
    appendFileSync(join(site, 'sw.js'), '\n// A newer version.\n');
    await page.eval(`document.dispatchEvent(new Event('visibilitychange')); return 1`);
    check('a new version is offered', await until(page, `!document.getElementById('update').hidden`, 60000)); // The browser takes its time to look.
    if (process.env.OUT) await page.shot('update');
    await page.eval(`window.oldPage = true; document.querySelector('#update .now').click(); return 1`);
    check('Update reloads into it', await until(page, `!window.oldPage && document.getElementById('splash')?.classList.contains('gone')`));
    check('and keeps the save', (await save(page)).unlocked === 5);

    await page.eval(`window.asked = 0; window.dispatchEvent(Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt: async () => { window.asked++; }, userChoice: Promise.resolve({ outcome: 'accepted' }) })); return 1`);
    await pause(400);
    const { width, scale } = await page.eval(`const b = document.querySelector('canvas').getBoundingClientRect(); return { width: b.width, scale: b.height / 270 }`);
    await click(page, width - 26 * scale, 26 * scale); await pause(300);
    check('the install button opens the browser\'s own prompt', await page.eval('return window.asked === 1'));

    await page.send('Emulation.setUserAgentOverride', { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' });
    // Safari never offers its own prompt.
    await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.addEventListener('beforeinstallprompt', (e) => { e.stopImmediatePropagation(); e.preventDefault(); }, true)` });
    await load(page);
    await click(page, width - 26 * scale, 26 * scale); await pause(300);
    check('on an iPhone it explains Add to Home Screen', await page.eval(`return document.getElementById('install').open`));
    if (process.env.OUT) await page.shot('install-iphone');
    await page.eval(`document.querySelector('#install button').click(); return 1`);
    check('and closes again', await page.eval(`return !document.getElementById('install').open`));

    const wrong = page.logs.filter((line) => !/ERR_CONNECTION_REFUSED|ERR_FAILED|Failed to (fetch|load|process)|no-response|Local data/i.test(line));
    check('no page errors apart from the lost connection', wrong.length === 0 && missing.length === 0, { wrong, missing });
  });
} finally {
  server.close(); server.closeAllConnections();
  rmSync(site, { recursive: true, force: true });
}
