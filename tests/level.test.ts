import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { Level } from '../src/logic/Level.ts';

test('bad levels are rejected with a clear message', () => {
  assert.throws(() => new Level('P..\n##'), /row 2/);
  assert.throws(() => new Level('P?.\n###'), /Unknown level character/);
  assert.throws(() => new Level('...\n###'), /start/);
  assert.throws(() => new Level('P.H.\n####'), /no end/);
});

test('the painted terrain was made from the current maps', () => {
  const maps = new URL('../src/levels/maps/', import.meta.url);
  for (const file of readdirSync(maps)) {
    const hash = createHash('sha1').update(readFileSync(new URL(file, maps))).digest('hex').slice(0, 12);
    const art = JSON.parse(readFileSync(new URL(`../public/assets/levels/${file.replace('.txt', '')}/map.json`, import.meta.url), 'utf8'));
    assert.equal(art.hash, hash, `${file} changed: run python3 tools/art/terrain.py ${file.replace('.txt', '')}`);
  }
});
