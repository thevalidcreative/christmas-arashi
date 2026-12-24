/**
 * Runs scripts against the game in a private, headless Chrome with an empty profile.
 *   node tests/browser.ts play 0 1 2     finish these levels with the bot
 *   node tests/browser.ts run file.js    evaluate a file; `shot(name)` saves a picture
 * One browser at a time: several at once starve the graphics processor.
 * Options: CHROME (browser program), LIMIT (seconds, 90), BASE (page address), SIZE=844x390, TOUCH=1, DPR=2, OUT=folder for pictures.
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME = process.env.CHROME ?? (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : 'google-chrome');
const BASE = process.env.BASE ?? 'http://localhost:5180/';
const OUT = process.env.OUT ?? join(tmpdir(), 'arashi-shots');

type Reply = Record<string, any>;
export class Page {
  readonly logs: string[] = [];
  private next = 1;
  private readonly waiting = new Map<number, (reply: Reply) => void>();
  private readonly socket: WebSocket;
  constructor(socket: WebSocket) {
    this.socket = socket;
    socket.onmessage = ({ data }) => {
      const m = JSON.parse(data as string);
      if (m.id) { this.waiting.get(m.id)?.(m); this.waiting.delete(m.id); }
      if (m.method === 'Runtime.exceptionThrown') this.logs.push(`EXCEPTION ${m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text}`);
      if (m.method === 'Runtime.consoleAPICalled' && /error|warn/.test(m.params.type)) this.logs.push(`${m.params.type} ${m.params.args.map((a: Reply) => a.value ?? a.description).join(' ')}`);
      if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') this.logs.push(`log ${m.params.entry.text} ${m.params.entry.url ?? ''}`);
      if (m.method === 'Debugger.paused') console.error('Stopped in:', m.params.callFrames.slice(0, 9).map((f: Reply) => `${f.functionName || '(anonymous)'} ${f.url.split('/').pop()}:${f.location.lineNumber + 1}`).join(' < '));
      if (m.method === 'Runtime.bindingCalled') void this.shot(m.params.payload).then(() => this.eval('window.__shot()'));
    };
  }
  send(method: string, params: object = {}): Promise<Reply> {
    const id = this.next++;
    return new Promise((done) => { this.waiting.set(id, done); this.socket.send(JSON.stringify({ id, method, params })); });
  }
  async eval(code: string): Promise<any> {
    const r = await this.send('Runtime.evaluate', { expression: `(async () => { ${code.includes('return') ? code : `return (${code.replace(/;\s*$/, '')})`} })()`, awaitPromise: true, returnByValue: true, userGesture: true });
    const failed = r.result?.exceptionDetails;
    if (failed) throw new Error(failed.exception?.description ?? failed.text);
    return r.result?.result?.value;
  }
  async shot(name: string) {
    const r = await this.send('Page.captureScreenshot', { format: 'jpeg', quality: 82 });
    mkdirSync(OUT, { recursive: true });
    writeFileSync(join(OUT, `${name}.jpg`), Buffer.from(r.result!.data, 'base64'));
  }
  async open(url = BASE) {
    await this.send('Page.navigate', { url });
    for (let i = 0; i < 200; i++) {
      await new Promise((r) => setTimeout(r, 100));
      if (await this.eval(`return !!window.game && document.readyState === 'complete'`).catch(() => false)) break;
    }
  }
  close() { this.socket.close(); }
}

export async function withPage(work: (page: Page) => Promise<void>) {
  const profile = mkdtempSync(join(tmpdir(), 'arashi-chrome-'));
  const [w, h] = (process.env.SIZE ?? '844x390').split('x').map(Number), touch = !!process.env.TOUCH;
  const chrome: ChildProcess = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--mute-audio', '--disable-background-timer-throttling', '--enable-unsafe-swiftshader', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  let stuck: Page | null = null;
  const limit = setTimeout(() => { console.error('Time limit reached', stuck?.logs); void stuck?.send('Debugger.pause'); setTimeout(() => { chrome.kill('SIGKILL'); process.exit(1); }, 1500); }, Number(process.env.LIMIT ?? 90) * 1000);
  try {
    const port = await new Promise<string>((done, fail) => {
      let text = '';
      chrome.stderr!.on('data', (d) => { text += d; const m = text.match(/ws:\/\/[^:]+:(\d+)/); if (m) done(m[1]); });
      chrome.on('exit', () => fail(new Error(`Chrome did not start: ${text}`)));
    });
    const tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json() as { type: string; webSocketDebuggerUrl: string }[];
    const socket = new WebSocket(tabs.find((t) => t.type === 'page')!.webSocketDebuggerUrl);
    await new Promise((done) => { socket.onopen = done; });
    const page = stuck = new Page(socket);
    for (const domain of ['Page', 'Runtime', 'Log', 'Network', 'Debugger']) await page.send(`${domain}.enable`);
    await page.send('Runtime.addBinding', { name: '__shoot' });
    await page.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: Number(process.env.DPR ?? 2), mobile: touch, screenOrientation: w > h ? { type: 'landscapePrimary', angle: 90 } : { type: 'portraitPrimary', angle: 0 } });
    await page.send('Emulation.setFocusEmulationEnabled', { enabled: true });
    if (touch) await page.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    await work(page);
    page.close();
  } finally {
    clearTimeout(limit);
    const gone = new Promise((done) => chrome.once('exit', done));
    chrome.kill();
    await gone;
    try { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* A helper process is still writing; the system clears its own temporary folder. */ }
  }
}

const began = Date.now(), say = (text: string) => console.error(`[${((Date.now() - began) / 1000).toFixed(1)}s] ${text}`);
const TOOLS = `await import('/tests/dev-tools.js'); window.shot = (name) => new Promise((done) => { window.__shot = done; window.__shoot(String(name)); });
  await harness.wait(() => game.scene.isActive('Menu')); harness.step(50); return true`;

if (import.meta.main) {
  const [command, ...rest] = process.argv.slice(2);
  await withPage(async (page) => {
    await page.open();
    say('page open');
    await page.eval(TOOLS);
    say('menu ready');
    if (command === 'play') for (const level of rest) console.log(JSON.stringify(await page.eval(`await harness.load(${level}); return await playthrough(${process.env.BUDGET ?? 60000})`)));
    else for (const file of rest) if (file) console.log(JSON.stringify(await page.eval(`${readFileSync(file, 'utf8')}\n;return globalThis.result`), null, 1));
    say('done');
    if (page.logs.length) console.log('PAGE LOG:', [...new Set(page.logs)].slice(0, 12).join('\n'));
  });
}
