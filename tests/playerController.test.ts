import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PLAYER_TUNING as T } from '../src/config/tuning.ts';
import { PlayerController, type PlayerEvent, type PlayerIntent } from '../src/logic/PlayerController.ts';

const DT = 1 / 60;

/** Minimal world: a flat floor at y = 0 that can be removed. */
class Sim {
  c = new PlayerController(T);
  x = 0; y = 0; vx = 0; vy = 0; gravity = 1000; floor = true;
  events: PlayerEvent[] = [];

  step(intent: Partial<PlayerIntent> = {}, n = 1) {
    for (let i = 0; i < n; i++) {
      this.vy += this.gravity * DT;
      this.x += this.vx * DT;
      this.y += this.vy * DT;
      const onFloor = this.floor && this.y >= 0;
      if (onFloor) { this.y = 0; this.vy = 0; }
      const out = this.c.step(DT, {
        moveX: 0, jumpHeld: false, ...intent,
        jumpPressed: i === 0 && !!intent.jumpPressed, attackPressed: i === 0 && !!intent.attackPressed,
      }, { vx: this.vx, vy: this.vy, onFloor });
      ({ vx: this.vx, vy: this.vy, gravity: this.gravity } = out);
      this.events.push(...this.c.drainEvents());
    }
    return this;
  }
  count(type: PlayerEvent['type']) { return this.events.filter((e) => e.type === type).length; }
  peak(intent: Partial<PlayerIntent>, n = 60) {
    let top = this.y;
    for (let i = 0; i < n; i++) { this.step(i ? { ...intent, jumpPressed: false } : intent); top = Math.min(top, this.y); }
    return -top;
  }
}
const ready = () => new Sim().step({}, 3);
const JUMP = { jumpPressed: true, jumpHeld: true };

test('accelerates to top speed, then stops quickly', () => {
  const s = ready().step({ moveX: 1 });
  assert.ok(s.vx > 0 && s.vx < T.run.speed);
  s.step({ moveX: 1 }, 10);
  assert.equal(s.vx, T.run.speed);
  assert.equal(s.c.state, 'run');
  s.step({}, 6);
  assert.equal(s.vx, 0);
  assert.equal(s.c.state, 'idle');
});

test('turning is quicker than stopping and flips facing', () => {
  const s = ready().step({ moveX: 1 }, 12).step({ moveX: -1 }, 4);
  assert.ok(s.vx < 0);
  assert.equal(s.c.facing, -1);
});

test('holding jump goes higher than tapping it', () => {
  const high = ready().peak(JUMP), low = ready().peak({ jumpPressed: true, jumpHeld: false });
  assert.ok(high > 55 && high < 75, `held ${high}`);
  assert.ok(low < high * 0.5, `tapped ${low}`);
});

test('allows exactly one double jump, restored on landing', () => {
  const s = ready().step(JUMP, 15).step(JUMP, 10);
  assert.equal(s.c.state, 'doubleJump');
  s.step(JUMP, 5);
  assert.equal(s.count('jump'), 1);
  assert.equal(s.count('doubleJump'), 1);
  s.step({}, 90).step(JUMP, 10).step(JUMP, 5);
  assert.equal(s.count('doubleJump'), 2);
});

test('late jump after a ledge is a ground jump; later uses the double jump', () => {
  const s = ready(); s.floor = false;
  s.step({}, 4).step(JUMP);
  assert.equal(s.count('jump'), 1);
  const late = ready(); late.floor = false;
  late.step({}, 10).step(JUMP, 5).step(JUMP, 5);
  assert.equal(late.count('jump'), 0);
  assert.equal(late.count('doubleJump'), 1);
});

test('jump pressed just before landing fires on landing', () => {
  const s = ready().step(JUMP, 10).step(JUMP, 10);
  while (!(s.vy > 0 && s.y > -20)) s.step();
  s.step(JUMP, 6);
  assert.equal(s.count('jump'), 2);
});

test('fall speed is capped', () => {
  const s = ready(); s.floor = false; s.step({}, 120);
  assert.equal(s.vy, T.gravity.maxFall);
  assert.equal(s.c.state, 'fall');
});

test('blade is active only in its window, then the state ends', () => {
  const s = ready().step({ attackPressed: true });
  assert.equal(s.c.state, 'attack');
  assert.equal(s.c.isAttackActive, false);
  let active = 0;
  for (let i = 0; i < 20; i++) { s.step(); if (s.c.isAttackActive) active++; }
  assert.ok(active >= 5 && active <= 7, `active for ${active} steps`);
  assert.equal(s.c.isAttacking, false);
});

test('second swing chains; mashing cannot restart a swing early', () => {
  const s = ready().step({ attackPressed: true }, 5).step({ attackPressed: true }, 2);
  assert.equal(s.count('attack'), 1);
  s.step({}, 2).step({ attackPressed: true }, 8);
  assert.deepEqual(s.events.filter((e) => e.type === 'attack').map((e) => 'combo' in e && e.combo), [0, 1]);
});

test('can attack in the air and jump during an attack', () => {
  const air = ready().step(JUMP, 8).step({ attackPressed: true, jumpHeld: true }, 2);
  assert.equal(air.c.state, 'attack');
  const s = ready().step({ attackPressed: true }, 3).step(JUMP);
  assert.equal(s.count('jump'), 1);
});

test('damage knocks away, locks control, then grants invulnerability', () => {
  const s = ready();
  assert.equal(s.c.takeDamage(1, 100, 120), 'hurt');
  s.step({ moveX: 1, ...JUMP });
  assert.ok(s.vx < 0 && s.vy < 0);
  assert.equal(s.c.state, 'hurt');
  assert.equal(s.count('jump'), 0);
  assert.equal(s.c.takeDamage(1, 100, 120), 'ignored');
  assert.equal(s.c.health.current, 2);
  s.step({}, 20);
  assert.notEqual(s.c.state, 'hurt');
  assert.equal(s.c.takeDamage(1, 0, 0), 'ignored');
  s.step({}, 70);
  assert.equal(s.c.takeDamage(1, 0, 0), 'hurt');
});

test('damage interrupts an attack', () => {
  const s = ready().step({ attackPressed: true }, 4);
  assert.equal(s.c.isAttackActive, true);
  s.c.takeDamage(1, 0, 10);
  assert.equal(s.c.isAttackActive, false);
});

test('third hit kills; the dead ignore input; reset restores', () => {
  const s = ready();
  for (let i = 0; i < 3; i++) { s.c.takeDamage(1, 0, 10); s.step({}, 90); }
  assert.equal(s.c.state, 'dead');
  assert.equal(s.count('died'), 1);
  s.step({ moveX: 1, attackPressed: true, ...JUMP }, 10);
  assert.equal(s.vx, 0);
  assert.equal(s.count('jump') + s.count('attack'), 0);
  s.c.reset();
  assert.equal(s.c.health.current, 3);
  assert.equal(s.step({}, 2).c.state, 'idle');
});

test('pits kill even while invulnerable', () => {
  const s = ready();
  s.c.takeDamage(1, 0, 10);
  assert.equal(s.c.kill(), 'died');
});

test('a throwing star needs time before the next', () => {
  const s = ready().step({ throwPressed: true }, 2);
  assert.equal(s.count('throw'), 1);
  assert.ok(s.c.throwReady < 0.1);
  s.step({ throwPressed: true }, 30);
  assert.equal(s.count('throw'), 1);
  s.step({}, 40).step({ throwPressed: true }, 1);
  assert.equal(s.count('throw'), 2);
});

test('no throwing in the middle of a sword swing or while reeling', () => {
  const s = ready().step({ attackPressed: true }, 3).step({ throwPressed: true }, 1);
  assert.equal(s.count('throw'), 0);
  const hurt = ready();
  hurt.c.takeDamage(1, 0, 10);
  hurt.step({ throwPressed: true }, 5);
  assert.equal(hurt.count('throw'), 0);
});
