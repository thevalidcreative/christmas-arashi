import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ENEMIES } from '../src/config/enemies.ts';
import { SKILLS } from '../src/config/skills.ts';
import { PLAYER_TUNING as T } from '../src/config/tuning.ts';
import { learn, readSave, starsLeft } from '../src/core/save.ts';
import { EnemyController } from '../src/logic/EnemyController.ts';
import { Level } from '../src/logic/Level.ts';
import { PlayerController, type BodySense, type PlayerIntent, type Skill } from '../src/logic/PlayerController.ts';

const DT = 1 / 60;
/** The rules without a world: speed follows commands, and the test says what surrounds the player. */
class Rig {
  readonly c: PlayerController;
  vx = 0; vy = 0; x = 0; y = 0;
  readonly events: string[] = [];
  constructor(skills: Skill[] = []) { this.c = new PlayerController(T, skills); }
  step(intent: Partial<PlayerIntent> = {}, sense: Partial<BodySense> = {}, frames = 1) {
    for (let i = 0; i < frames; i++) {
      const once = i === 0 ? {} : { jumpPressed: false, attackPressed: false, dashPressed: false, cloakPressed: false, stormPressed: false, throwPressed: false };
      const out = this.c.step(DT, { moveX: 0, jumpPressed: false, jumpHeld: false, attackPressed: false, ...intent, ...once }, { vx: this.vx, vy: this.vy, onFloor: false, ...sense });
      this.vx = out.vx; this.vy = out.vy + (sense.onFloor ? 0 : out.gravity * DT);
      this.x += this.vx * DT; this.y += this.vy * DT;
      this.events.push(...this.c.drainEvents().map((e) => e.type));
    }
    return this;
  }
}
const floor = { onFloor: true };

test('pressing into a wall while falling slides slowly; letting go falls', () => {
  const r = new Rig(); r.vy = 200;
  r.step({ moveX: 1 }, { wall: 1 }, 5);
  assert.equal(r.c.state, 'wallSlide');
  assert.ok(r.vy <= T.wall.slideSpeed + T.gravity.fall * DT + 1);
  r.step({}, { wall: 1 }, 12);
  assert.equal(r.c.state, 'fall');
  assert.ok(r.vy > 200);
});

test('a wall jump kicks away and up, and gives the air jump back', () => {
  const r = new Rig(); r.vy = 120;
  r.step({ moveX: 1 }, { wall: 1 }, 4).step({ moveX: 1, jumpPressed: true, jumpHeld: true }, { wall: 1 });
  assert.ok(r.events.includes('wallJump'));
  assert.ok(r.vx < -150 && r.vy < -300, `${r.vx} ${r.vy}`);
  assert.equal(r.c.facing, -1);
  r.step({ moveX: 1, jumpHeld: true }, {}, 5);
  assert.ok(r.vx < 0, 'still leaving, even while the stick points at the wall');
  r.step({ jumpPressed: true, jumpHeld: true }, {}, 1);
  assert.ok(r.events.includes('doubleJump'));
});

test('jumping just after leaving the wall still counts', () => {
  const r = new Rig(); r.vy = 120;
  r.step({ moveX: 1 }, { wall: 1 }, 4).step({ moveX: -1 }, {}, 4).step({ moveX: -1, jumpPressed: true, jumpHeld: true });
  assert.ok(r.events.includes('wallJump'));
});

test('beside a wall but rising or standing, a jump is an ordinary jump', () => {
  const r = new Rig().step({}, floor, 2).step({ moveX: 1, jumpPressed: true, jumpHeld: true }, { ...floor, wall: 1 }).step({ moveX: 1, jumpHeld: true }, { wall: 1 }, 6).step({ moveX: 1, jumpPressed: true, jumpHeld: true }, { wall: 1 });
  assert.deepEqual(r.events.filter((e) => /ump/.test(e)), ['jump', 'doubleJump']);
});

test('a dash is fast, level, untouchable, and has to recover', () => {
  const r = new Rig().step({}, floor, 2).step({ dashPressed: true }, floor);
  assert.equal(r.c.state, 'dash');
  assert.equal(r.vx, T.dash.speed);
  assert.equal(r.c.takeDamage(1, 0, 5), 'ignored');
  const from = r.x; r.step({}, floor, 12);
  assert.ok(r.x - from > 50 && r.x - from < 90, `${r.x - from}`);
  assert.notEqual(r.c.state, 'dash');
  r.step({ dashPressed: true }, floor);
  assert.equal(r.events.filter((e) => e === 'dash').length, 1);
  r.step({}, floor, 60).step({ dashPressed: true }, floor);
  assert.equal(r.events.filter((e) => e === 'dash').length, 2);
});

test('only one dash in the air', () => {
  const r = new Rig(['quickStep']).step({ dashPressed: true }).step({}, {}, 50).step({ dashPressed: true });
  assert.equal(r.events.filter((e) => e === 'dash').length, 1);
});

test('with an enemy in reach the dash becomes a speed kill that ends just past it', () => {
  const r = new Rig().step({}, floor, 2); r.x = 0;
  r.step({ dashPressed: true }, { ...floor, prey: { dx: -90, dy: 0 } });
  assert.equal(r.c.facing, -1);
  let executed = -1;
  for (let i = 0; i < 20; i++) { r.step({}, floor); if (executed < 0 && r.events.includes('execute')) executed = r.x; }
  assert.ok(Math.abs(executed + 90) < 26, `struck at ${executed}`);
  assert.ok(r.x < -100 && r.x > -145, `ended at ${r.x}`);
  assert.equal(r.events.filter((e) => e === 'execute').length, 1);
});

test('a wound ends a wall slide and a dash cannot start while reeling', () => {
  const r = new Rig(); r.vy = 100;
  r.step({ moveX: 1 }, { wall: 1 }, 3); r.c.takeDamage(1, 0, 5);
  r.step({ dashPressed: true }, { wall: 1 });
  assert.equal(r.c.state, 'hurt');
  assert.ok(!r.events.includes('dash'));
});

test('skills do nothing until learned', () => {
  const none = new Rig().step({ cloakPressed: true, stormPressed: true }, floor);
  assert.equal(none.c.isCloaked || none.c.isStorming, false);
  const both = new Rig(['cloak', 'storm']).step({ cloakPressed: true, stormPressed: true }, floor);
  assert.ok(both.c.isCloaked && both.c.isStorming);
  assert.equal(new Rig(['heart']).c.health.max, 4);
});

test('the cloak wears off, and a sword blow breaks it', () => {
  const r = new Rig(['cloak']).step({ cloakPressed: true }, floor);
  r.step({}, floor, Math.ceil(T.cloak.time * 60) + 2);
  assert.equal(r.c.isCloaked, false);
  const s = new Rig(['cloak']).step({ cloakPressed: true }, floor).step({ attackPressed: true }, floor, 2);
  assert.equal(s.c.isCloaked, false);
  assert.equal(s.c.cloakBroken, true);
});

test('one blow from behind fells an enemy that has seen nothing', () => {
  const brute = new EnemyController(ENEMIES.brute, 0);
  brute.takeHit(1, brute.facing);
  assert.ok(brute.isDead);
  const front = new EnemyController(ENEMIES.brute, 0);
  front.takeHit(1, -front.facing as -1 | 1);
  assert.equal(front.health, 4);
});

test('a frozen enemy stands still, takes double, and thaws', () => {
  const g = new EnemyController(ENEMIES.brute, 0), sense = { x: 0, vx: 0, player: { dx: -40, dy: 0 }, clearView: true, canWalk: { left: true, right: true } };
  g.freeze(1);
  assert.equal(g.step(DT, sense), 0);
  g.takeHit(1, 1);
  assert.equal(g.health, 3);
  assert.equal(g.state, 'frozen');
  for (let i = 0; i < 65; i++) g.step(DT, sense);
  assert.notEqual(g.state, 'frozen');
});

test('stars pay for skills, and a doctored save cannot get them free', () => {
  const save = readSave(null);
  assert.equal(learn(save, 'storm'), false);
  save.levels.a = { stars: 3, gifts: 1, totalGifts: 1, seconds: 1, score: 1 };
  assert.ok(learn(save, 'starFan') && !learn(save, 'starFan'));
  assert.equal(starsLeft(save), 1);
  assert.deepEqual(readSave(JSON.stringify(save)).skills, ['starFan']);
  assert.deepEqual(readSave(JSON.stringify({ ...save, skills: SKILLS.map((s) => s.id) })).skills, ['starFan']);
  assert.ok(SKILLS.reduce((n, s) => n + s.cost, 0) <= 30, 'every skill can be had with every star');
});

test('blades and bells are read from the map', () => {
  const level = new Level('######\n.B....\nP.S.).\n######');
  assert.deepEqual(level.saws, [{ x1: 2, x2: 4, y: 2 }]);
  assert.equal(level.all('crusher').length, 1);
  assert.throws(() => new Level('PS..\n####'), /no end/);
});
