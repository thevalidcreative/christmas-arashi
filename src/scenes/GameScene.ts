import Phaser from 'phaser';
import { DEPTH } from '../config/art.ts';
import { ENEMIES } from '../config/enemies.ts';
import { FEEL, PLAYER_TUNING } from '../config/tuning.ts';
import { CameraRig } from '../systems/CameraRig.ts';
import { view, VIEW_CHANGED } from '../core/view.ts';
import { Enemy } from '../entities/Enemy.ts';
import type { Foe } from '../entities/Foe.ts';
import { Crumble, Raft } from '../entities/Movers.ts';
import { Checkpoint, Crate, Exit, Gift } from '../entities/Pickups.ts';
import { Player, type Surroundings } from '../entities/Player.ts';
import { Crusher, Saw } from '../entities/Machines.ts';
import { Shots } from '../entities/Shots.ts';
import { Bauble, Icicle, Vent } from '../entities/Traps.ts';
import { Wisp } from '../entities/Wisp.ts';
import { LEVELS, mapOf, type LevelInfo } from '../levels/catalog.ts';
import { TILE, type Level, type Spawn } from '../logic/Level.ts';
import type { PlayerEvent } from '../logic/PlayerController.ts';
import { RunStats } from '../logic/RunStats.ts';
import { audioOf } from '../systems/Audio.ts';
import { Cues } from '../systems/Cues.ts';
import { PlayerInput } from '../systems/PlayerInput.ts';
import { COLOUR, text } from '../ui/kit.ts';
import { UiEvent, usesTouch, vibrate } from '../ui/device.ts';
import { Darkness, Wind } from '../world/Air.ts';
import { BossFight } from '../world/BossFight.ts';
import { Ground } from '../world/Ground.ts';
import { Powers } from '../world/Powers.ts';
import { Scenery } from '../world/Scenery.ts';
import { Targets } from '../world/Targets.ts';
import { Weather } from '../world/Weather.ts';

const centreX = (s: Spawn) => s.x * TILE + TILE / 2;
const feetY = (s: Spawn) => (s.y + 1) * TILE;
const isWalker = (kind: string): kind is keyof typeof ENEMIES => kind in ENEMIES;

/** Plays any level: builds what its map and catalogue entry describe and applies the rules between things. */
export class GameScene extends Phaser.Scene {
  index = 0;
  info!: LevelInfo;
  level!: Level;
  player!: Player;
  stats!: RunStats;
  foes: Foe[] = [];
  shots!: Shots;
  finished = false;
  boss: BossFight | null = null;
  private traps: (Icicle | Bauble | Saw | Crusher)[] = [];
  private powers!: Powers;
  private vents: { vent: Vent; x: number }[] = [];
  private movers: (Raft | Crumble)[] = [];
  private gifts: Gift[] = [];
  private checkpoints: Checkpoint[] = [];
  private exit!: Exit;
  private respawnAt = { x: 0, y: 0 };
  private cues!: Cues;
  private targets!: Targets;
  private rig!: CameraRig;
  private scenery!: Scenery;
  private weather!: Weather;
  private ground!: Ground;
  private wind!: Wind;
  private darkness!: Darkness;
  private readonly around: Surroundings = { grip: 1, wind: 0, carried: false, prey: null };
  private clock = 0;
  /** Advice that fades in as the player comes near. */
  private hints: Phaser.GameObjects.Container[] = [];

  constructor() { super('Game'); }

  create(data: { index: number }) {
    this.index = data.index;
    this.info = LEVELS[data.index];
    this.level = mapOf(this.info);
    const { level, info } = this, width = level.width * TILE, height = level.height * TILE;
    const audio = audioOf(this);
    this.finished = false;
    this.clock = 0;
    this.hints = [];
    this.stats = new RunStats(level.all('gift').length + level.all('crate').length);

    this.scenery = new Scenery(this, info.scenery);
    this.weather = new Weather(this, info.weather, view.world);
    this.ground = new Ground(this, info, level);
    this.cues = new Cues(this, (cue) => audio.play(cue));
    this.wind = new Wind(this, info.wind ?? [], () => this.cues.play('gust', this.player.body.center.x, 0));
    this.darkness = new Darkness(this, info.darkness ?? 0);
    for (const hint of info.hints ?? []) this.addHint(hint.x * TILE, hint.y * TILE, usesTouch() ? hint.touch : hint.keys);
    this.physics.world.setBounds(0, -600, width, height + 1000);

    const start = level.all('start')[0];
    this.respawnAt = { x: centreX(start), y: feetY(start) };
    this.player = new Player(this, level, new PlayerInput(this), this.cues, this.respawnAt.x, this.respawnAt.y, (e) => this.onPlayerEvent(e));
    this.player.body.setCollideWorldBounds(true);
    this.targets = new Targets(this.player, (x, y, result, silent) => { this.cues.play(silent ? 'silent' : result === 'hit' ? 'hit' : 'block', x, y, this.player.controller.facing); if (result === 'hit') vibrate(14); });
    this.shots = new Shots(this, level, this.cues);
    this.shots.targets = this.targets;

    this.movers = level.rafts.map((path) => new Raft(this, path, info.raft));
    for (let y = 0; y < level.height; y++) for (let x = 0; x < level.width; x++) if (level.crumbling(x, y)) this.movers.push(new Crumble(this, this.cues, x * TILE, y * TILE));
    this.gifts = level.all('gift').map((s, i) => new Gift(this, centreX(s), feetY(s), i));
    this.checkpoints = level.all('checkpoint').map((s) => new Checkpoint(this, centreX(s), feetY(s)));
    this.exit = new Exit(this, centreX(level.all('exit')[0]), feetY(level.all('exit')[0]), !info.boss);
    this.traps = [
      ...level.all('icicle').map((s) => new Icicle(this, level, this.cues, centreX(s), s.y * TILE)),
      ...level.all('bauble').map((s) => new Bauble(this, level, centreX(s), s.y * TILE)),
      ...level.saws.map((path) => new Saw(this, this.cues, path)),
      ...level.all('crusher').map((s) => new Crusher(this, level, this.cues, centreX(s), s.y * TILE)),
    ];
    this.vents = level.all('vent').map((s) => ({ x: centreX(s), vent: new Vent(this, this.cues, centreX(s), feetY(s)) }));

    const walkers = level.spawns.flatMap((s) => (isWalker(s.kind) ? [new Enemy(this, level, this.cues, this.shots, s.kind, centreX(s), feetY(s))] : []));
    this.foes = [...walkers, ...level.all('wisp').map((s) => new Wisp(this, level, this.cues, centreX(s), s.y * TILE + TILE / 2))];
    const crates = level.all('crate').map((s) => new Crate(this, this.cues, centreX(s), feetY(s), (x, y) => this.gifts.push(new Gift(this, x, y, this.gifts.length))));
    this.targets.all.push(...this.foes, ...crates, ...this.shots.all);
    const bodies = walkers.map((e) => e.hull);

    this.rig = new CameraRig(this.cameras.main, width, height);
    this.boss = info.boss ? new BossFight(this, level, this.cues, this.targets, this.player, this.rig, () => this.exit.reveal()) : null;
    if (this.boss) bodies.push(this.boss.king.hull);
    this.powers = new Powers(this, this.player, level, this.cues, this.shots, () => (this.boss?.active ? [...this.foes, ...this.boss.foes] : this.foes));
    this.physics.add.collider(this.player.hull, this.ground.collision, undefined, Ground.oneWay);
    this.physics.add.collider(bodies, this.ground.collision, undefined, Ground.oneWay);
    this.rig.snap(this.player.hull.x, this.player.hull.y);
    this.listen();

    this.publish();
    this.scene.launch('Hud', { index: this.index });
    audio.playMusic(info.music);
    audio.playAmbience(info.ambience);
    this.draw(0);
    this.cameras.main.fadeIn(500, 4, 7, 18);
  }

  update(_time: number, delta: number) {
    this.cues.hitStop.update(delta);
    const { center } = this.player.body;
    this.rig.follow(center.x, center.y, this.player.controller.facing, delta);
    this.draw(delta);
  }

  /** Return to the last lit tree with full health. Collected gifts stay collected. */
  continueFromCheckpoint() {
    this.shots.clear();
    this.boss?.reset();
    for (const foe of this.foes) foe.reset();
    this.player.respawn(this.respawnAt.x, this.respawnAt.y);
    this.publish();
    this.rig.snap(this.player.hull.x, this.player.hull.y);
    this.cameras.main.fadeIn(300, 4, 7, 18);
  }

  /** One physics step, after collisions. The order here is the order things happen in. */
  private step(dt: number) {
    const { player, level, around } = this, { body } = player;
    around.carried = false;
    for (const mover of this.movers) if (mover.step(dt, body)) around.carried = true;
    this.wind.step(dt, body.center.x);
    around.wind = this.wind.force;
    around.grip = level.icy(body.center.x, body.bottom + 2) ? PLAYER_TUNING.iceGrip : 1;
    around.prey = this.powers.find();
    player.step(dt, around);
    this.targets.step();
    if (this.finished) return; // Nothing can hurt the player once the gifts are safe.
    this.stats.seconds += dt;

    let fallen = 0;
    for (const foe of this.foes) {
      foe.step(dt, player);
      if (foe.isDead) fallen++;
    }
    this.stats.kills = fallen;
    this.boss?.step(dt);
    for (const trap of this.traps) trap.step(dt, player);
    for (const { vent, x } of this.vents) vent.step(dt, player, Math.abs(x - body.center.x) < 260);
    this.shots.step(dt, player);

    if (this.touchingSpikes()) player.takeDamage(1, body.center.x + player.controller.facing);
    if (body.top > level.height * TILE + 24) player.controller.kill();
    this.collect();
  }

  private collect() {
    const { player } = this;
    for (const gift of this.gifts) {
      if (!gift.check(player)) continue;
      this.stats.gifts++;
      this.cues.play('gift', gift.x, gift.y);
      this.publish();
    }
    for (const checkpoint of this.checkpoints) {
      if (!checkpoint.check(player)) continue;
      this.respawnAt = { x: checkpoint.x, y: checkpoint.feetY };
      player.controller.health.heal();
      this.cues.play('checkpoint', checkpoint.x, checkpoint.feetY - 30);
      this.publish();
    }
    if (this.exit.check(player)) this.finish();
  }

  /** Everything that only affects what is seen. */
  private draw(delta: number) {
    const { scrollX, scrollY } = this.cameras.main, { w, h } = view.world;
    this.clock += delta / 1000;
    this.scenery.update(scrollX, this.rig.climb, w, h);
    this.weather.update(delta, scrollX, scrollY, w, h, this.wind.gust * 60);
    this.wind.update(delta);
    this.ground.update(delta, scrollX, scrollX + w);
    for (const gift of this.gifts) gift.update(this.clock, scrollX, scrollX + w);
    this.darkness.update(this.player.body.center.x, this.player.body.center.y);
    for (const hint of this.hints) hint.alpha += (Phaser.Math.Clamp(1.6 - Math.abs(hint.x - this.player.body.center.x) / 130, 0, 1) - hint.alpha) * Math.min(1, delta / 160);
    this.powers.draw(delta);
    const { controller } = this.player;
    this.registry.set('throwReady', controller.throwReady);
    this.registry.set('dashReady', controller.dashReady);
    this.registry.set('cloakReady', controller.cloakReady);
    this.registry.set('stormReady', controller.stormReady);
    this.registry.set('progress', this.player.body.center.x / (this.level.width * TILE));
  }

  private syncViews(_time: number, delta: number) {
    this.player.syncView(delta);
    for (const foe of this.foes) foe.syncView(delta);
    this.boss?.syncView(delta);
  }

  private listen() {
    const { events, physics, game, scale } = this, { WORLD_STEP } = Phaser.Physics.Arcade.Events;
    const refit = () => { this.rig.fit(); this.rig.snap(this.player.hull.x, this.player.hull.y); };
    const interruptions = [UiEvent.PAUSE, Phaser.Core.Events.BLUR, Phaser.Core.Events.HIDDEN];
    physics.world.on(WORLD_STEP, this.step, this);
    events.on(Phaser.Scenes.Events.POST_UPDATE, this.syncViews, this);
    game.events.on(VIEW_CHANGED, refit);
    for (const key of ['ESC', 'P']) this.input.keyboard?.addKey(key).on('down', () => this.pause());
    for (const event of interruptions) game.events.on(event, this.pause, this);
    events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      for (const event of interruptions) game.events.off(event, this.pause, this);
      game.events.off(VIEW_CHANGED, refit);
      physics.world?.off(WORLD_STEP, this.step, this);
      events.off(Phaser.Scenes.Events.POST_UPDATE, this.syncViews, this);
      scale.off(Phaser.Scale.Events.RESIZE, refit);
    });
  }

  private onPlayerEvent(event: PlayerEvent) {
    const { center, bottom } = this.player.body, { facing } = this.player.controller;
    if (event.type === 'attack') this.cues.play('slash', center.x, center.y);
    else if (event.type === 'throw') {
      this.cues.play('star', center.x, center.y);
      this.shots.fire('star', center.x + facing * 8, center.y - 3, facing, 0);
      if (this.player.controller.skills.has('starFan')) for (const rise of [-1, 1]) this.shots.fire('star', center.x + facing * 8, center.y - 3, facing * 40, rise * 9);
    } else if (event.type === 'speedKill') { this.powers.begin(); this.cues.play('dash', center.x, center.y, facing); }
    else if (event.type === 'execute') this.powers.execute();
    else if (event.type === 'storm') this.powers.storm();
    else if (event.type !== 'land' || event.impact > 120) this.cues.play(event.type, center.x, event.type === 'land' ? bottom : center.y, facing);
    if (event.type === 'hurt' || event.type === 'died') { vibrate(event.type === 'died' ? 160 : 60); this.publish(); }
    if (event.type === 'died') {
      this.stats.deaths++;
      this.time.delayedCall(FEEL.respawnDelay * 1000, () => { this.scene.launch('GameOver', { index: this.index }); this.scene.pause(); });
    }
  }

  private pause() {
    if (!this.scene.isActive() || this.finished || this.player.isDead) return;
    this.scene.launch('Pause', { index: this.index });
    this.scene.pause();
  }

  private finish() {
    this.finished = true;
    this.cues.play('victory', this.player.body.center.x, this.player.body.top);
    this.time.delayedCall(1200, () => {
      this.scene.launch('Complete', { index: this.index, stats: this.stats });
      this.scene.pause();
    });
  }

  private touchingSpikes() {
    const { left, right, bottom } = this.player.body;
    // Slightly smaller than the art, so near misses go the player's way.
    const ty = Math.floor((bottom - 0.01) / TILE);
    if (bottom - ty * TILE < 7) return false;
    return this.level.spikes(Math.floor((left + 3) / TILE), ty) || this.level.spikes(Math.floor((right - 3) / TILE), ty);
  }

  private addHint(x: number, y: number, words: string) {
    const label = text(this, 0, 0, words, { size: 10.5, colour: COLOUR.snow, wrap: 150 }), w = label.width + 18, h = label.height + 8;
    const plate = this.add.graphics().fillStyle(0x070c1e, 0.72).fillRoundedRect(-w / 2, -h / 2, w, h, 5).lineStyle(0.8, 0xf3d08a, 0.5).strokeRoundedRect(-w / 2, -h / 2, w, h, 5);
    this.hints.push(this.add.container(x, y, [plate, label]).setDepth(DEPTH.hint + 1).setAlpha(0));
  }

  /** Share what the HUD needs, without it knowing about gameplay objects. */
  private publish() {
    this.registry.set('maxHealth', this.player.controller.health.max);
    this.registry.set('health', this.player.controller.health.current);
    this.registry.set('gifts', this.stats.gifts);
    this.registry.set('totalGifts', this.stats.totalGifts);
  }
}
