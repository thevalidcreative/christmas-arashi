import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, renameSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import type { Plugin } from 'vite';

const VIRTUAL = 'virtual:asset-names', FOLDER = 'assets';

/**
 * Puts a fingerprint of its contents in the name of every file from public/assets in the finished
 * build. Browsers and the offline store keep these files for good, so changed artwork must have a
 * new address; otherwise new code is drawn with old pictures. During development names stay plain.
 */
export function hashedAssets(): Plugin {
  const names: Record<string, string> = {};
  let out = '', building = false;
  const point = (text: string) => text.replace(/\/assets\/([\w./-]+)/g, (all, path: string) => (names[path] ? `/${FOLDER}/${names[path]}` : all));
  return {
    name: 'hashed-assets',
    enforce: 'pre',
    configResolved(config) {
      out = join(config.root, config.build.outDir, FOLDER);
      building = config.command === 'build';
      if (!building) return;
      const from = join(config.publicDir, FOLDER);
      for (const entry of readdirSync(from, { recursive: true, withFileTypes: true })) {
        if (!entry.isFile() || entry.name.startsWith('.')) continue;
        const file = join(entry.parentPath, entry.name), path = relative(from, file).split(sep).join('/');
        names[path] = path.replace(/(\.\w+)$/, `.${createHash('sha256').update(readFileSync(file)).digest('hex').slice(0, 10)}$1`);
      }
    },
    resolveId: (id) => (id === VIRTUAL ? `\0${VIRTUAL}` : null),
    load: (id) => (id === `\0${VIRTUAL}` ? `export default ${JSON.stringify(names)}` : null),
    transform: (code, id) => (building && /\.css$/.test(id) ? { code: point(code), map: null } : null),
    transformIndexHtml: { order: 'pre', handler: (html) => (building ? point(html) : html) },
    // The plain copies are in place by now, and the offline list has not been made yet.
    writeBundle() { for (const [path, name] of Object.entries(names)) renameSync(join(out, path), join(out, name)); },
  };
}
