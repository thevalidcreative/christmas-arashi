import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ENEMIES } from '../src/config/enemies.ts';
import { EnemyController, type EnemySense, type EnemyState } from '../src/logic/EnemyController.ts';

const DT = 1 / 60;
const open = { left: true, right: true };
function run(c: EnemyController, seconds: number, sense: (x: number) => Partial<EnemySense>, x = 0) {
  let vx = 0; const states = new Set<EnemyState>(); const events: string[] = []; let min = x, max = x;
  for (let i = 0; i < seconds * 60; i++) {
    vx = c.step(DT, { x, vx, player: null, clearView: true, canWalk: open, ...sense(x) });
    x += vx * DT; min = Math.min(min, x); max = Math.max(max, x);
    states.add(c.state); events.push(...c.drainEvents());
  }
  return { x, states, events, min, max };
}

test('patrols around home and turns at ledges', () => {
  const free = run(new EnemyController(ENEMIES.guard, 0), 12, () => ({}));
  assert.ok(free.min < -50 && free.max > 50 && free.min > -62 && free.max < 62);
  const ledge = run(new EnemyController(ENEMIES.guard, 0), 12, (x) => ({ canWalk: { left: x > -20, right: x < 20 } }));
  assert.ok(ledge.min > -22 && ledge.max < 22);
});

test('guard notices, chases, winds up before striking, then recovers', () => {
  const r = run(new EnemyController(ENEMIES.guard, 0), 4, (x) => ({ player: { dx: -100 - x, dy: 0 } }));
  assert.deepEqual(r.events.slice(0, 3), ['notice', 'windup', 'strike']);
  assert.ok(r.states.has('recover'));
});

test('walls and height block sight', () => {
  for (const s of [{ clearView: false, player: { dx: -50, dy: 0 } }, { player: { dx: -50, dy: 90 } }]) {
    assert.deepEqual([...run(new EnemyController(ENEMIES.guard, 0), 1, () => s).states], ['patrol']);
  }
});

test('chasing guard will not run off a ledge', () => {
  const r = run(new EnemyController(ENEMIES.guard, 0), 5, (x) => ({ player: { dx: -110 - x, dy: 0 }, canWalk: { left: x > -30, right: true } }));
  assert.ok(r.min > -33);
});

test('snowman throws from range without approaching', () => {
  const r = run(new EnemyController(ENEMIES.snowman, 0), 5, (x) => ({ player: { dx: -180 - x, dy: 0 } }));
  assert.ok(r.events.filter((e) => e === 'strike').length >= 2);
  assert.ok(Math.abs(r.x) < 5);
});

test('gives up after losing sight', () => {
  const c = new EnemyController(ENEMIES.guard, 0);
  run(c, 1, () => ({ player: { dx: -100, dy: 0 } }));
  run(c, 3, () => ({ player: { dx: -400, dy: 0 } }));
  assert.equal(c.state, 'patrol');
});

test('a hit interrupts the wind-up; the second hit kills a guard', () => {
  const c = new EnemyController(ENEMIES.guard, 0);
  const near = () => ({ player: { dx: -20, dy: 0 } });
  run(c, 0.5, near);
  assert.equal(c.state, 'windup');
  c.takeHit(1, 1);
  assert.equal(c.state, 'hurt');
  c.takeHit(1, 1);
  assert.equal(c.state, 'dead');
  assert.ok(!run(c, 2, near).events.includes('strike'));
});

test('a sentinel blocks from the front, but not from behind or while recovering', () => {
  const c = new EnemyController(ENEMIES.sentinel, 0); // Faces left.
  assert.equal(c.takeHit(1, 1), 'blocked');
  assert.equal(c.health, 3);
  assert.equal(c.takeHit(1, -1), 'hit');
  const other = new EnemyController(ENEMIES.sentinel, 0);
  while (other.state !== 'recover') other.step(DT, { x: 0, vx: 0, player: { dx: -30, dy: 0 }, clearView: true, canWalk: open });
  assert.equal(other.takeHit(1, 1), 'hit');
});

test('a sentinel is slow to turn, so jumping over it works', () => {
  const c = new EnemyController(ENEMIES.sentinel, 0);
  run(c, 1, () => ({ player: { dx: -100, dy: 0 } }));
  run(c, 0.3, () => ({ player: { dx: 100, dy: 0 } }));
  assert.equal(c.facing, -1);
  run(c, 0.3, () => ({ player: { dx: 100, dy: 0 } }));
  assert.equal(c.facing, 1);
});

test('a brute is hurt but never interrupted', () => {
  const c = new EnemyController(ENEMIES.brute, 0);
  while (c.state !== 'windup') c.step(DT, { x: 0, vx: 0, player: { dx: -30, dy: 0 }, clearView: true, canWalk: open });
  assert.equal(c.takeHit(1, 1), 'hit');
  assert.equal(c.state, 'windup');
  assert.equal(c.health, 4);
});

test('an elf backs away from a player who gets close', () => {
  const r = run(new EnemyController(ENEMIES.elf, 0), 0.7, (x) => ({ player: { dx: -40 - x, dy: 0 } }));
  assert.ok(r.max > 5);
});
