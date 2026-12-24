import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { Level, TILE } from '../src/logic/Level.ts';
import { explore } from './levelSolver.ts';

const MAPS = new URL('../src/levels/maps/', import.meta.url);

/** Checks one share of the levels, so several test files can work in parallel. */
export function checkLevels(share: number, of: number) {
  for (const file of readdirSync(MAPS).sort().filter((_, i) => i % of === share)) {
    const level = new Level(readFileSync(new URL(file, MAPS), 'utf8'));

    test(`${file}: every gift, checkpoint and the exit can be reached`, () => {
      const { touched, visited } = explore(level);
      const missed = level.spawns
        .filter((s) => ['gift', 'crate', 'checkpoint', 'exit'].includes(s.kind) && !touched.has(`${s.x},${s.y}`))
        .map((s) => `${s.kind} at ${s.x},${s.y}`);
      assert.deepEqual(missed, [], `explored ${visited} positions`);
    });

    test(`${file}: things that stand have floor; things that hang have a ceiling`, () => {
      for (const s of level.spawns) {
        if (['start', 'exit', 'checkpoint', 'crate', 'guard', 'snowman', 'elf', 'sentinel', 'brute', 'king', 'vent', 'lantern'].includes(s.kind)) {
          assert.ok(level.standable(s.x * TILE, (s.y + 1) * TILE), `${s.kind} at ${s.x},${s.y} floats`);
        }
        if (s.kind === 'icicle' || s.kind === 'bauble' || s.kind === 'crusher') assert.ok(level.solid(s.x, s.y - 1), `${s.kind} at ${s.x},${s.y} hangs from nothing`);
      }
    });
  }
}
