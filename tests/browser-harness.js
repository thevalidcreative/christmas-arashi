// Dev helper: drives a dev build one frame at a time with real keyboard events,
// against the real physics. Load it in the page, then use window.harness.
window.harness ??= (() => {
  const game = window.game, scene = game.scene.getScene('Game'), codes = {
    left: 37, right: 39, a: 65, d: 68, w: 87, up: 38, space: 32, j: 74, k: 75, l: 76, q: 81, e: 69, x: 88, p: 80, esc: 27, enter: 13, down: 40 };
  game.loop.stop();
  let t = performance.now();
  const send = (type, k) => window.dispatchEvent(new KeyboardEvent(type, { keyCode: codes[k], bubbles: true, cancelable: true }));
  const errors = [];
  window.addEventListener('error', (e) => errors.push(e.message));
  // Lets downloads and promises finish between frames, without waiting for a hidden page's slow timers.
  const breathe = () => new Promise((done) => { const c = new MessageChannel(); c.port1.onmessage = () => done(); c.port2.postMessage(0); });
  // Drawing is most of the work; the bot turns it off while it plays. Physics is unaffected.
  const draw = game.scene.render;
  const h = {
    set drawing(on) { game.scene.render = on ? draw : () => { game.scene.isProcessing = false; }; },
    game, scene, errors, down: (k) => send('keydown', k), up: (k) => send('keyup', k),
    get p() { return scene.player; }, get c() { return scene.player.controller; }, get b() { return scene.player.body; },
    get anim() { return scene.player.view.sprite.anims.currentAnim.key.replace('player-', ''); },
    active: () => game.scene.getScenes(true).map((s) => s.scene.key).join('+'),
    step(n = 1, each) { for (let i = 0; i < n; i++) { t += 1000 / 60; game.step(t, 1000 / 60); each?.(i); } },
    until(fn, max = 300) { let i = 0; while (!fn() && i < max) { h.step(); i++; } return i < max ? i : -1; },
    async wait(fn, ms = 15000) { const from = performance.now(); while (!fn() && performance.now() - from < ms) { h.step(); await breathe(); } return !!fn(); },
    tap(k, frames = 3) { h.down(k); h.step(frames); h.up(k); h.step(2); },
    /** Load a level through the real loading screen. */
    async load(index) {
      const from = game.scene.getScenes(true).find((s) => s.scene.key !== 'Hud');
      for (const k of ['Hud', 'Game', 'Pause', 'GameOver', 'Complete', 'Settings']) if (k !== from.scene.key) from.scene.stop(k);
      from.scene.start('Loading', { index });
      h.step(3);
      const ok = await h.wait(() => scene.scene.isActive() && scene.index === index && !game.scene.isActive('Loading'));
      h.step(40);
      return ok;
    },
    /** Stand on the first floor below this tile. */
    place(tx, from = 0) {
      Object.keys(codes).forEach((k) => send('keyup', k));
      let y = from; while (!scene.level.standable(tx * 16 + 8, y * 16 + 8)) if (++y > scene.level.height) return h.place(tx + 1, from);
      scene.player.respawn(tx * 16 + 8, y * 16); scene.rig.snap(tx * 16 + 8, y * 16); h.step(5);
    },
    resume() { game.loop.start(game.step.bind(game)); },
  };
  return h;
})();
