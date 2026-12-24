import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readSave, recordWin, type LevelRecord } from '../src/core/save.ts';

const run = (over: Partial<LevelRecord> = {}): LevelRecord => ({ stars: 2, gifts: 8, totalGifts: 10, seconds: 60, score: 2000, ...over });

test('missing, broken or foreign data gives a fresh save', () => {
  for (const text of [null, '', '{', 'null', '[]', '7', '"x"']) {
    const save = readSave(text);
    assert.equal(save.unlocked, 1);
    assert.deepEqual(save.levels, {});
    assert.equal(save.settings.music, 0.7);
  }
});

test('valid parts survive next to damaged ones', () => {
  const save = readSave(JSON.stringify({ unlocked: 99, levels: { a: run(), b: 5, c: { stars: 'x', gifts: 50, totalGifts: 4 } }, settings: { music: -3, sfx: 'loud', quality: 'ultra', buttonSize: 9 } }));
  assert.equal(save.unlocked, 10);
  assert.deepEqual(save.levels.a, run());
  assert.equal(save.levels.b, undefined);
  assert.deepEqual([save.levels.c.stars, save.levels.c.gifts], [1, 4]);
  assert.deepEqual(save.settings, { music: 0, sfx: 0.9, quality: 'auto', vibration: true, buttonSize: 1.3 });
});

test('a save survives being written and read', () => {
  const save = readSave(null);
  recordWin(save, 0, 'a', run());
  save.settings.vibration = false;
  assert.deepEqual(readSave(JSON.stringify(save)), save);
});

test('the first version\'s sound switches carry over', () => {
  const { settings } = readSave(null, '{"musicOn":false,"soundOn":true}');
  assert.deepEqual([settings.music, settings.sfx], [0, 0.9]);
});

test('winning opens the next level and keeps the best of each number', () => {
  const save = readSave(null);
  assert.equal(recordWin(save, 0, 'a', run()).newBest, false);
  assert.equal(save.unlocked, 2);
  assert.equal(recordWin(save, 0, 'a', run({ stars: 1, gifts: 10, seconds: 90, score: 2500 })).newBest, true);
  assert.deepEqual(save.levels.a, run({ gifts: 10, score: 2500 }));
  assert.equal(recordWin(save, 9, 'z', run()).newBest, false);
  assert.equal(save.unlocked, 10);
  recordWin(save, 0, 'a', run());
  assert.equal(save.unlocked, 10, 'replaying an early level never locks later ones');
});
