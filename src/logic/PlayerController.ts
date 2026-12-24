import type { PlayerTuning } from '../config/tuning.ts';
import { Health, type DamageResult } from './Health.ts';

export type PlayerState = 'idle' | 'run' | 'jump' | 'doubleJump' | 'fall' | 'wallSlide' | 'dash' | 'strike' | 'attack' | 'hurt' | 'dead';
/** Skills learned with stars. Everything else is known from the start. */
export type Skill = 'quickStep' | 'starFan' | 'cloak' | 'storm' | 'heart' | 'keenEdge';

export type PlayerEvent =
  | { type: 'jump' | 'doubleJump' | 'hurt' | 'died' | 'throw' | 'dash' | 'cloak' | 'storm' }
  | { type: 'wallJump' | 'wallGrab'; side: -1 | 1 }
  /** The leap towards an enemy, and the moment the blade passes through it. */
  | { type: 'speedKill' | 'execute' }
  | { type: 'attack'; combo: 0 | 1 }
  | { type: 'land'; impact: number };

/** What the player is asking for. `*Pressed` is true for a single step. */
export interface PlayerIntent {
  moveX: -1 | 0 | 1;
  jumpPressed: boolean;
  jumpHeld: boolean;
  attackPressed: boolean;
  throwPressed?: boolean;
  dashPressed?: boolean;
  cloakPressed?: boolean;
  stormPressed?: boolean;
}

/** What the physics engine reports after resolving collisions. */
export interface BodySense {
  vx: number; vy: number; onFloor: boolean;
  /** 1 on firm ground, lower on ice. */
  grip?: number;
  /** Sideways speed added by a gust. */
  wind?: number;
  /** Side of a wall within reach, or 0. */
  wall?: -1 | 0 | 1;
  /** An enemy in reach of a speed kill, relative to the player. */
  prey?: { dx: number; dy: number } | null;
}

/** What the physics engine should do next. */
export interface BodyCommand { vx: number; vy: number; gravity: number }

const approach = (value: number, target: number, amount: number) =>
  value < target ? Math.min(value + amount, target) : Math.max(value - amount, target);

/**
 * All player rules: movement, jumping, attacking, damage. Knows nothing about
 * Phaser, so it can be unit tested and reused with any artwork.
 */
export class PlayerController {
  readonly health: Health;
  state: PlayerState = 'idle';
  facing: -1 | 1 = 1;
  grounded = false;
  /** Increases with every swing so a swing can hit each target only once. */
  swingId = 0;
  combo: 0 | 1 = 1;

  private readonly t: PlayerTuning;
  private coyote = 0;
  private jumpBuffer = 0;
  private attackBuffer = 0;
  private airJumpsLeft = 0;
  private canCutJump = false;
  private doubleJumping = false;
  private attackTime = -1;
  private throwWait = 0;
  private throwPose = 0;
  private lockTime = 0;
  private dashTime = 0;
  private dashWait = 0;
  private dashFull: number = 1;
  private airDash = true;
  private lunge: { vx: number; vy: number; hit: number } | null = null;
  private strikePose = 0;
  private slideSide: -1 | 0 | 1 = 0;
  private wallTime = 0;
  private wallSide: -1 | 1 = 1;
  private steerLock = 0;
  private cloakLeft = 0;
  /** This swing came out of hiding. */
  cloakBroken = false;
  private cloakWait = 0;
  private stormWait = 0;
  private stormPose = 0;
  readonly skills: ReadonlySet<Skill>;
  private fallSpeed = 0;
  private knockback: { x: number; y: number } | null = null;
  private events: PlayerEvent[] = [];

  constructor(tuning: PlayerTuning, skills: Iterable<Skill> = []) {
    this.t = tuning;
    this.skills = new Set(skills);
    this.health = new Health(tuning.damage.maxHealth + (this.skills.has('heart') ? 1 : 0), tuning.damage.invulnerability);
  }

  /** 0 just after a throw, 1 when the next star is ready. */
  get throwReady() { return 1 - this.throwWait / this.t.throwing.cooldown; }
  get isThrowing() { return this.throwPose > 0; }
  get dashReady() { return 1 - this.dashWait / this.dashFull; }
  get cloakReady() { return 1 - this.cloakWait / this.t.cloak.cooldown; }
  get stormReady() { return 1 - this.stormWait / this.t.storm.cooldown; }
  /** Enemies cannot see a cloaked player. */
  get isCloaked() { return this.cloakLeft > 0; }
  get cloakFading() { return this.cloakLeft > 0 && this.cloakLeft < 0.9; }
  get isStorming() { return this.stormPose > 0; }
  /** From 1 as the storm is called down to 0. */
  get stormLeft() { return this.stormPose / this.t.storm.pose; }
  get isLunging() { return this.lunge !== null; }
  /** Moving too fast to touch: dashing or crossing to an enemy. */
  get isBlurred() { return this.dashTime > 0 || this.lunge !== null; }

  get isAttacking() { return this.attackTime >= 0; }

  /** True only while the blade should hurt things. */
  get isAttackActive() {
    const { activeFrom, activeTo } = this.t.attack;
    return this.attackTime >= activeFrom && this.attackTime < activeTo;
  }

  /** Advance one fixed physics step. */
  step(dt: number, intent: PlayerIntent, sense: BodySense): BodyCommand {
    const { jump, gravity } = this.t;
    this.health.tick(dt);
    this.lockTime = Math.max(0, this.lockTime - dt);
    this.throwWait = Math.max(0, this.throwWait - dt);
    this.throwPose = Math.max(0, this.throwPose - dt);
    for (const k of ['dashWait', 'dashTime', 'strikePose', 'wallTime', 'steerLock', 'cloakLeft', 'cloakWait', 'stormWait', 'stormPose'] as const) this[k] = Math.max(0, this[k] - dt);
    this.jumpBuffer = intent.jumpPressed ? jump.bufferTime : Math.max(0, this.jumpBuffer - dt);
    this.attackBuffer = intent.attackPressed ? this.t.attack.bufferTime : Math.max(0, this.attackBuffer - dt);

    let { vx, vy } = sense;
    this.senseGround(dt, sense);

    if (this.knockback) {
      vx = this.knockback.x;
      vy = this.knockback.y;
      this.knockback = null;
      this.grounded = false;
      this.coyote = 0;
      this.lunge = null;
      this.dashTime = 0;
    }

    const inControl = !this.health.isDead && this.lockTime === 0;
    if (inControl) this.usePower(intent, sense);
    if (this.lunge) return this.stepLunge(dt);
    if (this.dashTime > 0) {
      if (sense.wall === this.facing) this.dashTime = 0;
      else { this.state = 'dash'; this.fallSpeed = 0; return { vx: this.facing * this.t.dash.speed, vy: 0, gravity: 0 }; }
    }
    if (this.state === 'dash') vx = this.facing * Math.min(Math.abs(vx), this.t.dash.exitSpeed);
    this.senseWall(vy, intent.moveX, sense, inControl);
    if (inControl) {
      if (this.jumpBuffer > 0 && this.wallTime > 0 && !this.grounded && this.coyote === 0) { vx = -this.wallSide * this.t.wall.jumpX; vy = this.wallJump(); }
      vy = this.tryJump(vy);
      vy = this.cutJump(vy, intent.jumpHeld);
    }
    // Just after kicking off, the wall no longer pulls the player back.
    const moveX = this.steerLock > 0 && intent.moveX === this.wallSide ? (-this.wallSide as -1 | 1) : intent.moveX;
    vx = this.updateAttack(dt, vx, moveX, inControl);
    if (inControl && intent.throwPressed && this.throwWait === 0 && !this.isAttacking) {
      if (moveX !== 0) this.facing = moveX;
      this.throwWait = this.t.throwing.cooldown;
      this.throwPose = this.t.throwing.pose;
      this.events.push({ type: 'throw' });
    }
    vx = this.updateRun(dt, vx, inControl ? moveX : 0, inControl, sense);
    if (this.slideSide !== 0) { vy = Math.min(vy, this.t.wall.slideSpeed); vx = this.slideSide * 20; this.facing = this.slideSide; }

    const pull = this.grounded || vy > gravity.apexSpeed ? gravity.fall
      : Math.abs(vy) <= gravity.apexSpeed && intent.jumpHeld && inControl ? gravity.apex
      : vy > 0 ? gravity.fall : gravity.rise;
    vy = Math.min(vy, gravity.maxFall);
    if (!this.grounded) this.fallSpeed = Math.max(0, vy);

    this.state = this.resolveState(vx, vy);
    return { vx, vy, gravity: pull };
  }

  /** Returns what happened, so the caller can add effects. */
  takeDamage(amount: number, playerX: number, sourceX: number): DamageResult {
    const result = this.health.damage(amount);
    if (result === 'ignored') return result;
    const away = playerX === sourceX ? -this.facing : Math.sign(playerX - sourceX);
    this.knockback = { x: away * this.t.damage.knockbackX, y: -this.t.damage.knockbackY };
    this.onHarmed(result);
    return result;
  }

  kill(): DamageResult {
    const result = this.health.kill();
    if (result === 'died') this.onHarmed(result);
    return result;
  }

  drainEvents(): PlayerEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }

  reset() {
    this.health.reset();
    this.state = 'idle';
    this.facing = 1;
    this.grounded = false;
    this.combo = 1;
    this.coyote = this.jumpBuffer = this.attackBuffer = this.lockTime = this.fallSpeed = this.throwWait = this.throwPose = 0;
    this.airJumpsLeft = 0;
    this.canCutJump = this.doubleJumping = false;
    this.attackTime = -1;
    this.dashTime = this.dashWait = this.strikePose = this.wallTime = this.steerLock = this.cloakLeft = this.cloakWait = this.stormWait = this.stormPose = 0;
    this.slideSide = 0;
    this.airDash = true;
    this.lunge = null;
    this.knockback = null;
    this.events = [];
  }

  private onHarmed(result: 'hurt' | 'died') {
    this.attackTime = -1;
    this.attackBuffer = this.jumpBuffer = 0;
    this.cloakLeft = this.stormPose = this.strikePose = 0;
    this.slideSide = 0;
    this.canCutJump = this.doubleJumping = false;
    if (result === 'hurt') this.lockTime = this.t.damage.controlLock;
    this.state = result === 'died' ? 'dead' : 'hurt';
    this.events.push({ type: result });
  }

  private senseGround(dt: number, sense: BodySense) {
    const was = this.grounded;
    // Rising bodies are never grounded, even if last step's contact is still reported.
    this.grounded = sense.onFloor && sense.vy >= 0;
    if (this.grounded) {
      if (!was) this.events.push({ type: 'land', impact: this.fallSpeed });
      this.fallSpeed = 0;
      this.coyote = this.t.jump.coyoteTime;
      this.airJumpsLeft = this.t.jump.airJumps;
      this.airDash = true;
      this.canCutJump = this.doubleJumping = false;
    } else {
      this.coyote = Math.max(0, this.coyote - dt);
    }
  }

  /** Dash, speed kill, cloak and storm. Each has its own wait. */
  private usePower(intent: PlayerIntent, sense: BodySense): void {
    const { dash, speedKill, cloak, storm } = this.t, quick = this.skills.has('quickStep');
    if (intent.cloakPressed && this.skills.has('cloak') && this.cloakWait === 0) {
      this.cloakLeft = cloak.time;
      this.cloakWait = cloak.cooldown;
      this.events.push({ type: 'cloak' });
    }
    if (intent.stormPressed && this.skills.has('storm') && this.stormWait === 0) {
      this.stormWait = storm.cooldown;
      this.stormPose = storm.pose;
      this.health.guard(storm.pose);
      this.events.push({ type: 'storm' });
    }
    if (!intent.dashPressed || this.dashWait > 0 || this.isBlurred) return;
    const { prey } = sense;
    if (intent.moveX !== 0 && !prey) this.facing = intent.moveX;
    this.attackTime = -1;
    if (prey) {
      const far = Math.hypot(prey.dx, prey.dy) || 1, length = far + speedKill.past;
      if (Math.abs(prey.dx) > 1) this.facing = prey.dx < 0 ? -1 : 1;
      this.lunge = { vx: (this.facing * Math.abs(prey.dx) / far) * speedKill.speed, vy: (prey.dy / far) * speedKill.speed, hit: far / speedKill.speed };
      this.dashWait = this.dashFull = quick ? speedKill.quickCooldown : speedKill.cooldown;
      this.health.guard(length / speedKill.speed + speedKill.pose);
      this.airJumpsLeft = this.t.jump.airJumps;
      this.events.push({ type: 'speedKill' });
      return;
    }
    if (!this.grounded && !this.airDash) return;
    this.airDash = false;
    this.dashTime = dash.time;
    this.dashWait = this.dashFull = quick ? dash.quickCooldown : dash.cooldown;
    this.health.guard(dash.time + 0.05);
    this.events.push({ type: 'dash' });
  }

  private stepLunge(dt: number): BodyCommand {
    const lunge = this.lunge!, before = lunge.hit;
    lunge.hit -= dt;
    this.state = 'strike';
    this.fallSpeed = 0;
    if (before > 0 && lunge.hit <= 0) { this.events.push({ type: 'execute' }); this.cloakLeft = 0; }
    if (lunge.hit < -this.t.speedKill.past / this.t.speedKill.speed) {
      this.lunge = null;
      this.strikePose = this.t.speedKill.pose;
      return { vx: this.facing * 120, vy: Math.min(0, lunge.vy * 0.1) - 40, gravity: this.t.gravity.apex };
    }
    return { vx: lunge.vx, vy: lunge.vy, gravity: 0 };
  }

  private senseWall(vy: number, moveX: number, sense: BodySense, inControl: boolean) {
    const wall = sense.wall ?? 0, was = this.slideSide;
    const holds = inControl && wall !== 0 && moveX === wall && !this.grounded && vy > 0 && this.steerLock === 0 && !this.isAttacking;
    this.slideSide = holds ? wall : 0;
    if (!holds) return;
    this.wallSide = wall as -1 | 1;
    this.wallTime = this.t.wall.coyoteTime;
    this.airDash = true;
    if (was === 0) this.events.push({ type: 'wallGrab', side: this.wallSide });
  }

  private wallJump(): number {
    this.jumpBuffer = this.wallTime = 0;
    this.slideSide = 0;
    this.steerLock = this.t.wall.lockTime;
    this.facing = -this.wallSide as -1 | 1;
    this.airJumpsLeft = this.t.jump.airJumps;
    this.canCutJump = true;
    this.doubleJumping = false;
    this.events.push({ type: 'wallJump', side: this.wallSide });
    return -this.t.wall.jumpY;
  }

  private tryJump(vy: number): number {
    if (this.jumpBuffer <= 0) return vy;
    const fromGround = this.grounded || this.coyote > 0;
    if (!fromGround && this.airJumpsLeft <= 0) return vy;
    if (!fromGround) this.airJumpsLeft--;
    this.jumpBuffer = this.coyote = 0;
    this.grounded = false;
    this.canCutJump = true;
    this.doubleJumping = !fromGround;
    this.events.push({ type: fromGround ? 'jump' : 'doubleJump' });
    return -(fromGround ? this.t.jump.speed : this.t.jump.airSpeed);
  }

  private cutJump(vy: number, held: boolean): number {
    if (vy >= 0) this.canCutJump = false;
    if (held || !this.canCutJump) return vy;
    this.canCutJump = false;
    return vy * this.t.jump.cutMultiplier;
  }

  private updateAttack(dt: number, vx: number, moveX: number, inControl: boolean): number {
    const { duration, chainFrom, lungeSpeed } = this.t.attack;
    if (this.isAttacking) {
      this.attackTime += dt;
      if (this.attackTime >= duration) this.attackTime = -1;
    }
    const ready = !this.isAttacking || this.attackTime >= chainFrom;
    if (!inControl || !ready || this.attackBuffer <= 0) return vx;

    this.combo = this.isAttacking && this.combo === 0 ? 1 : 0;
    this.attackBuffer = 0;
    this.attackTime = 0;
    this.cloakBroken = this.isCloaked;
    this.cloakLeft = 0;
    this.swingId++;
    if (moveX !== 0) this.facing = moveX < 0 ? -1 : 1;
    this.events.push({ type: 'attack', combo: this.combo });
    if (!this.grounded) return vx;
    // Step into the swing, without slowing a player who is already faster.
    return this.facing * Math.max(lungeSpeed, vx * this.facing);
  }

  private updateRun(dt: number, vx: number, moveX: number, inControl: boolean, sense: BodySense): number {
    const { run, attack } = this.t;
    // Knockback keeps its momentum until control returns.
    if (!inControl && !this.grounded) return vx;

    const committed = this.isAttacking && this.attackTime < attack.chainFrom;
    if (moveX !== 0 && !committed) this.facing = moveX < 0 ? -1 : 1;

    const speed = run.speed * (this.isAttacking && this.grounded ? attack.groundSpeedMultiplier : 1);
    const wind = (sense.wind ?? 0) * (this.grounded ? 0.45 : 1);
    const target = moveX * speed + wind;
    let rate: number;
    if (moveX === 0) rate = this.grounded ? run.decel : run.airDecel;
    else if (vx * moveX < 0) rate = run.turnAccel;
    else rate = this.grounded ? run.accel : run.airAccel;
    // Ease out of the lunge rather than braking the instant it starts.
    if (this.isAttacking && this.grounded) rate = run.airAccel;
    if (this.grounded) rate *= sense.grip ?? 1;
    return approach(vx, target, rate * dt);
  }

  private resolveState(vx: number, vy: number): PlayerState {
    if (this.health.isDead) return 'dead';
    if (this.lockTime > 0) return 'hurt';
    if (this.isAttacking) return 'attack';
    if (this.strikePose > 0) return 'strike';
    if (!this.grounded) {
      if (this.slideSide !== 0) return 'wallSlide';
      if (vy >= 0) this.doubleJumping = false;
      return vy >= 0 ? 'fall' : this.doubleJumping ? 'doubleJump' : 'jump';
    }
    return Math.abs(vx) > 30 ? 'run' : 'idle';
  }
}
