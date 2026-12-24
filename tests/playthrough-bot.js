// Dev helper: finishes the current level with real key events. Load browser-harness.js first.
// It plans each move with the level solver, using where rafts, traps and shots really are.
window.playthrough = async (budgetMs = 30000) => {
  const { MOVES, explore, movesToExit, placeId, simulate } = await import('/tests/levelSolver.ts');
  const h = window.harness, s = h.scene, { level } = s, T = 16, exit = level.all('exit')[0];
  let st = window.bot;
  if (!st || st.level !== s.index || st.stats !== s.stats) {
    st = window.bot = { level: s.index, stats: s.stats, damage: [], deaths: [], frames: 0, hp: 3, moves: 0, stuck: 0, cost: movesToExit(explore(level).edges) };
  }
  const saws = s.traps.filter((t) => t.at), bells = s.traps.filter((t) => t.falling);
  const keys = {}, hold = (k, on) => { if (!!keys[k] !== on) { keys[k] = on; on ? h.down(k) : h.up(k); } };
  const release = () => ['left', 'right', 'space', 'j', 'k', 'l'].forEach((k) => hold(k, false));
  const X = () => h.b.center.x, F = () => h.b.bottom, dead = () => h.c.health.isDead;
  const tick = (n = 1) => { for (let i = 0; i < n; i++) {
    h.step(); st.frames++;
    const hp = h.c.health.current;
    if (hp < st.hp) st.damage.push(`${(X() / T).toFixed(0)}:${F() / T | 0}`);
    st.hp = hp;
  } };
  const costAt = (p) => {
    let best = Infinity;
    for (const dx of [0, -6, 6]) for (const df of [0, -4, 4]) best = Math.min(best, (st.cost.get(placeId({ x: p.x + dx, feet: p.feet + df })) ?? Infinity) + (dx || df ? 0.2 : 0));
    return best;
  };
  // Everything that moves, a number of frames from now.
  const rafts = s.movers.filter((m) => m.length !== undefined), crumbles = s.movers.filter((m) => m.length === undefined);
  const baubles = s.traps.filter((t) => t.links), icicles = s.traps.filter((t) => t.top !== undefined);
  const raftAt = (r, frames) => {
    let { along, heading, wait } = r;
    for (let i = 0; i < frames; i++) { wait -= 1 / 60; if (wait <= 0) { along += heading * 46 / 60 / r.length; if (along >= 1 || along <= 0) { along = along >= 1 ? 1 : 0; heading *= -1; wait = 0.5; } } }
    return { x: r.from.x + (r.to.x - r.from.x) * along, y: r.from.y + (r.to.y - r.from.y) * along };
  };
  const look = () => {
    const cache = new Map();
    return {
      tops(f) {
        if (!cache.has(f)) cache.set(f, [
          ...rafts.filter((r) => Math.abs(r.x - X()) < 400).map((r) => { const at = raftAt(r, f); return { left: at.x, right: at.x + 48, y: at.y }; }),
          ...crumbles.filter((c) => c.state !== 'gone' && Math.abs(c.x - X()) < 300).map((c) => ({ left: c.x, right: c.x + 16, y: c.y }))]);
        return cache.get(f);
      },
      hurts(f, x, feet) {
        for (const { vent, x: vx } of s.vents) if (Math.abs(vx - x) < 16 && feet > vent.feetY - 58 && feet - 26 < vent.feetY && (vent.time + (f + 4) / 60) % 3.05 >= 1.95) return true;
        for (const b of baubles) {
          if (Math.abs(b.x - x) > b.length + 20) continue;
          const a = 1.05 * Math.sin((b.time + f / 60) * Math.PI * 2 / 2.6), bx = b.x + Math.sin(a) * b.length, by = b.y + Math.cos(a) * b.length;
          const nx = Math.max(x - 6, Math.min(bx, x + 6)) - bx, ny = Math.max(feet - 26, Math.min(by, feet)) - by;
          if (nx * nx + ny * ny < 15 ** 2) return true;
        }
        for (const w of saws) { if (Math.abs(w.at(f / 60) - x) < 17 && feet > w.y - 13 && feet - 26 < w.y + 10) return true; }
        for (const b of bells) if (Math.abs(b.x - x) < 21 && [-0.08, 0, 0.08, 0.16].some((e) => b.falling(f / 60 + e)) && feet > b.top) return true;
        for (const i of icicles) if ((i.state === 'shake' || i.state === 'fall') && Math.abs(i.x - x) < 12 && f < 40 && feet > i.y) return true;
        return false;
      },
    };
  };
  const face = (dx) => { if (Math.sign(dx) !== h.c.facing) { const k = dx < 0 ? 'left' : 'right'; hold(k, true); tick(); hold(k, false); } };
  const strike = (dx) => { face(dx); hold('j', true); tick(); hold('j', false); };
  const ground = (x) => (level.standable(x, F() + 4) || rafts.some((r) => Math.abs(r.y - F()) < 3 && x > r.x + 4 && x < r.x + 44)) && !level.solidAt(x, F() - 8) && !level.spikes(Math.floor(x / T), Math.floor((F() - 4) / T))
    && !s.vents.some((v) => Math.abs(v.x - x) < 15 && Math.abs(v.vent.feetY - F()) < 30);
  const go = (dir) => { if (ground(X() + dir * 13)) { const k = dir < 0 ? 'left' : 'right'; hold(k === 'left' ? 'right' : 'left', false); hold(k, true); tick(); hold(k, false); return true; } release(); tick(); return false; };
  const spirits = () => [...s.foes, ...(s.boss?.spirits ?? [])].filter((f) => f.home && !f.isDead && Math.hypot(f.x - X(), f.y - h.b.center.y) < 150 && f.controller.state !== 'float');
  const walkers = () => s.foes.filter((f) => f.kind && !f.isDead && Math.abs(f.body.bottom - F()) < 30 && Math.abs(f.body.center.x - X()) < 150 && level.clearBetween(X(), f.body.center.x, h.b.center.y))
    .sort((a, b) => Math.abs(a.body.center.x - X()) - Math.abs(b.body.center.x - X()));
  /** Double jump clean over something. */
  const jump = (dir) => { hold('space', true); for (let i = 0; i < 26 && !dead(); i++) { hold('left', dir < 0); hold('right', dir > 0); tick(); } hold('space', false); tick(); hold('space', true); for (let i = 0; i < 40 && !dead() && !h.c.grounded; i++) { hold('left', dir < 0); hold('right', dir > 0); tick(); } release(); };
  /** One frame of fighting. False when there is nothing to fight. */
  const fight = () => {
    const shot = s.shots.threatens(X(), h.b.center.y, 58);
    if (shot) { if (Math.abs(shot.x - X()) < 48) strike(shot.x - X()); else tick(); return true; }
    const spirit = spirits()[0];
    if (spirit) { const dx = spirit.x - X(); if (Math.hypot(dx, spirit.y - h.b.center.y) < 40) strike(dx || 1); else tick(); return true; }
    const { prey } = s.around;
    if (prey && h.c.dashReady >= 1 && Math.abs(prey.dy) < 24 && ground(X() + prey.dx + Math.sign(prey.dx) * 26) && ground(X() + prey.dx)) { hold('l', true); tick(); hold('l', false); st.kills = (st.kills ?? 0) + 1; for (let i = 0; i < 30 && h.c.isLunging; i++) tick(); return true; }
    const e = walkers()[0];
    if (!e) return false;
    const dx = e.body.center.x - X(), far = Math.abs(dx), toward = Math.sign(dx) || 1, { state } = e.controller, reach = e.t.strike ? e.t.strike.offsetX + e.t.strike.width + 10 : 0;
    const open = !e.controller.isGuarding || state === 'recover' || state === 'hurt';
    if ((state === 'windup' || state === 'strike') && reach && far < reach) {
      if (!e.t.steady && !e.t.blocks && far < 38) { strike(dx); return true; }
      if (!go(-toward)) jump(toward); // Cornered: over its head, to the side it is not facing.
      return true;
    }
    if (far < 36 && open) { strike(dx); return true; }
    if (h.c.throwReady >= 1 && open && far > 30 && Math.abs(e.body.center.y - h.b.center.y) < 18) { face(dx); hold('k', true); tick(); hold('k', false); return true; }
    if (state === 'recover') return go(toward) || true;
    if (e.t.blocks || e.t.steady) { if (far < reach - 4) return go(-toward) || true; tick(); return true; }
    if (far < 120 && ground(X() + toward * 13)) return go(toward);
    return false;
  };
  const boss = () => {
    const { king } = s.boss, dx = king.body.center.x - X(), far = Math.abs(dx), toward = Math.sign(dx) || 1, { state } = king.controller, { left, right } = s.boss.arena;
    /** Run, even off the end of a platform. */
    const run = (dir) => { hold('left', dir < 0); hold('right', dir > 0); tick(); release(); };
    const mark = s.boss.rain.drops.find((d) => d.active && Math.abs(d.mark.x - X()) < 13);
    const wave = king.waves.find((w) => w.life > 0 && Math.abs(w.sprite.x - X()) < 44 && Math.sign(w.vx) === Math.sign(X() - w.sprite.x));
    if (king.controller.isOpen) { if (wave) return jump(toward); if (far < 40 && F() > king.body.bottom - 8) strike(dx); else run(toward); return; }
    if (wave) return jump(-Math.sign(wave.vx));
    // His warning is time to back off; then go over him while he is still far enough away to clear his crown.
    if (state === 'tell' && far < 230) { if (!go(-toward)) tick(); return; }
    if (state === 'charge' && far < 190 && Math.sign(king.body.velocity.x) === -toward) return jump(far < 130 ? 0 : toward);
    if (state === 'charge' && Math.sign(king.body.velocity.x) === toward && far > 60) return run(toward); // After him: he is about to hit the wall.
    if (mark) { go(X() < mark.mark.x ? -1 : 1); return; }
    if (spirits().length && fight()) return;
    if (state === 'windup' && far < 90) { go(-toward); return; }
    if ((state === 'stalk' || state === 'roar' || state === 'rain') && far < 80) {
      // Get to the side with more room: straight past him while touching him is harmless, over him otherwise.
      const out = king.body.center.x < (left + right) / 2 ? 1 : -1;
      return -toward === out || king.controller.mercy > 0.15 ? run(out) : jump(out);
    }
    tick();
  };
  h.drawing = false;
  const began = performance.now();
  let calm = 0, wait = 0;
  while (performance.now() - began < budgetMs && !s.finished) {
    if (dead()) {
      release(); st.deaths.push(`${X() / T | 0}:${F() / T | 0}`);
      if (st.deaths.length > 25) break;
      for (let i = 0; i < 160 && !h.game.scene.isActive('GameOver'); i++) h.step();
      h.step(50); h.tap('enter'); h.step(20);
      st.hp = h.c.health.current; continue;
    }
    if (s.boss?.active) { boss(); continue; }
    if (!h.c.grounded) { release(); tick(); continue; }
    if (fight() && ++calm < 1500) { wait = 0; continue; }
    release();
    const riding = rafts.some((r) => Math.abs(r.y - F()) < 3 && X() > r.x - 6 && X() < r.x + 54), shaky = crumbles.some((c) => Math.abs(c.y - F()) < 2 && Math.abs(c.x + 8 - X()) < 14);
    if (!riding && Math.abs(h.b.velocity.x) > 1 && ++wait < 40) { tick(); continue; }
    if (s.info.wind && s.wind.zones.some((z) => X() > z.left - 60 && X() < z.right + 60) && (s.wind.time > 1.5)) { tick(); continue; }
    if (wait < 200 && !riding && !shaky && s.shots.threatens(X(), h.b.center.y, 230)) { wait++; tick(); continue; }
    const live = look(), here = costAt({ x: X(), feet: F() });
    live.escaping = [-6, 0, 6].some((d) => level.spikes(Math.floor((X() + d) / T), Math.floor((F() - 1) / T)));
    let best = null, bestCost = riding || live.escaping || wait > 60 ? Infinity : here - 0.1;
    if (wait > 420) { bestCost = Infinity; st.stuck++; }
    for (const move of MOVES) {
      let reaches = false;
      const end = simulate(level, { x: X(), feet: F() }, move, (tx, ty) => { if (tx === exit.x && ty === exit.y) reaches = true; }, live);
      if (!end) continue;
      // Leave room for error: the move must also work from a few units short of here.
      const short = move.dir && !reaches ? simulate(level, { x: X() - move.dir * 5, feet: F() }, move, () => {}, live) : end;
      const risky = !short || Math.abs(short.feet - end.feet) > 3 ? 2.5 : 0;
      const cost = reaches ? -1 : costAt(end) + risky + (st.deaths.length ? Math.random() * 0.6 : 0) + (wait > 420 ? Math.random() * 6 : 0);
      if (cost < bestCost) { best = move; bestCost = cost; }
    }
    if (!best || (riding && wait < 600 && bestCost > (st.boarded ?? Infinity) - 0.5)) { wait++; tick(); if (shaky) wait += 20; continue; }
    wait = 0; calm = 0; st.moves++; st.boarded = bestCost;
    for (let f = 0, aired = false, heading = best.dir; f < (best.wall ? 620 : 200) && !dead() && !s.finished; f++) {
      const kick = best.wall && h.c.state === 'wallSlide';
      if (kick && best.wall === 'zig') heading = -heading;
      const jumping = best.hold > 0, steer = jumping || aired || f < best.run ? heading : 0;
      hold('left', steer < 0); hold('right', steer > 0);
      if (f === best.second || kick) hold('space', false);
      hold('space', (best.wall && f >= 1) || (f >= 1 && f <= best.hold) || (best.second !== null && f >= best.second));
      if (s.shots.threatens(X(), h.b.center.y, 80)) { hold('j', false); hold('j', true); }
      tick(); hold('j', false);
      if (!h.c.grounded) aired = true;
      if (h.c.grounded && f > 2 && (aired || (!jumping && f >= best.run))) break;
    }
    release();
  }
  release();
  h.drawing = true;
  return { name: s.info.name, finished: s.finished, tile: X() / T | 0, cost: costAt({ x: X(), feet: F() }), moves: st.moves, stuck: st.stuck, seconds: +s.stats.seconds.toFixed(1), gifts: `${s.stats.gifts}/${s.stats.totalGifts}`,
    kills: s.stats.kills, damage: st.damage.join(' '), deaths: st.deaths.join(' '), errors: h.errors };
};
