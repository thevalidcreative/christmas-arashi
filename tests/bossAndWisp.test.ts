import assert from 'node:assert/strict';
import { test } from 'node:test';
import { KING, WISP } from '../src/config/enemies.ts';
import { PLAYER_TUNING } from '../src/config/tuning.ts';
import { KingController, type KingEvent } from '../src/logic/KingController.ts';
import { WispController } from '../src/logic/WispController.ts';

const DT = 1 / 60;
/** Step until a test passes; returns the seconds it took and the events seen. */
function until(king: KingController, done: () => boolean, sense = { dx: -200, hitWall: false }) {
  const events: KingEvent[] = [];
  let seconds = 0;
  while (!done()) {
    king.step(DT, sense); events.push(...king.drainEvents()); seconds += DT;
    assert.ok(seconds < 20, `stuck in ${king.state}`);
  }
  return { seconds, events };
}
const awake = () => { const king = new KingController(); king.wake(); return king; };
const stunned = (king: KingController) => { until(king, () => king.state === 'charge'); until(king, () => king.state === 'stunned', { dx: -200, hitWall: true }); };

test('the king sleeps until woken and warns before a charge', () => {
  const king = new KingController();
  for (let i = 0; i < 300; i++) king.step(DT, { dx: -50, hitWall: false });
  assert.equal(king.state, 'sleep');
  assert.equal(king.isDangerous, false);
  king.wake();
  until(king, () => king.state === 'tell');
  assert.ok(until(king, () => king.state === 'charge').seconds >= KING.tellTime - DT);
});

test('up close he slams, and is then stuck', () => {
  const king = awake();
  const { events } = until(king, () => king.state === 'stuck', { dx: -50, hitWall: false });
  assert.ok(events.includes('slam') && !events.includes('charge'));
});

test('armour stops every blow except in an opening, and openings are limited', () => {
  const king = awake();
  assert.equal(king.takeHit(1), 'blocked');
  assert.equal(king.health, KING.health);
  stunned(king);
  for (let i = 0; i < KING.hitsPerOpening; i++) assert.equal(king.takeHit(1), 'hit');
  assert.equal(king.isOpen, false);
  assert.equal(king.takeHit(1), 'blocked');
});

test('touching him is harmless during an opening and for a moment after', () => {
  const king = awake();
  stunned(king);
  king.step(DT, { dx: -10, hitWall: true });
  assert.equal(king.isDangerous, false);
  until(king, () => !king.isOpen);
  assert.equal(king.isDangerous, false);
  assert.ok(Math.abs(until(king, () => king.isDangerous, { dx: -10, hitWall: true }).seconds - KING.mercyTime) < 0.1);
});

test('the stun is long enough to run most of the arena', () => {
  // He covers 43 tiles; a player who jumped over him still has about 24 to go when he hits the wall.
  assert.ok(KING.stunTime * PLAYER_TUNING.run.speed > 24 * 16 + 60);
});

test('he calls ice in the second phase, spirits in the third, and falls at zero', () => {
  const king = awake(), seen = new Set<KingEvent>();
  for (let guard = 0; !king.isDead && guard < 40; guard++) {
    const { events } = until(king, () => king.isOpen, { dx: -50, hitWall: true });
    events.forEach((e) => seen.add(e));
    if (king.phase === 1) assert.ok(!seen.has('rain'));
    while (king.isOpen) king.takeHit(1);
  }
  assert.ok(king.isDead && king.phase === 3);
  assert.ok(seen.has('rain') && seen.has('summon') && king.drainEvents().includes('died'));
  king.reset();
  assert.deepEqual([king.state, king.health, king.phase], ['sleep', KING.health, 1]);
});

function fly(wisp: WispController, seconds: number, at: { x: number; y: number }, player: { x: number; y: number } | null) {
  const states: string[] = [];
  for (let i = 0; i < seconds * 60; i++) {
    const v = wisp.step(DT, at.x, at.y, player && { dx: player.x - at.x, dy: player.y - at.y });
    at.x += v.vx * DT; at.y += v.vy * DT;
    if (states.at(-1) !== wisp.state) states.push(wisp.state);
  }
  return states;
}

test('a wisp hovers near home, and warns before it dives', () => {
  const at = { x: 100, y: 100 };
  assert.deepEqual(fly(new WispController(100, 100), 5, at, null), ['hover']);
  assert.ok(Math.abs(at.x - 100) < 20 && Math.abs(at.y - 100) < 12);
  const wisp = new WispController(100, 100);
  assert.deepEqual(fly(wisp, 6, { x: 100, y: 100 }, { x: 60, y: 160 }).slice(0, 3), ['tell', 'dive', 'return']);
});

test('a wisp dives where the player was, so moving away avoids it', () => {
  const wisp = new WispController(100, 100), at = { x: 100, y: 100 };
  while (wisp.state !== 'dive') fly(wisp, DT, at, { x: 60, y: 160 });
  let nearest = Infinity;
  while (wisp.state === 'dive') { fly(wisp, DT, at, { x: 180, y: 160 }); nearest = Math.min(nearest, Math.hypot(at.x - 180, at.y - 160)); }
  assert.ok(nearest > 60);
  assert.ok(WISP.tellTime > 0.4);
});

test('a dead wisp stays dead', () => {
  const wisp = new WispController(0, 0);
  wisp.die(); wisp.goHome();
  assert.deepEqual(fly(wisp, 2, { x: 0, y: 0 }, { x: 5, y: 40 }), ['dead']);
});
