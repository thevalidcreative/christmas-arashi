import type { PlayerTuning } from '../config/tuning.ts';
import { Health, type DamageResult } from './Health.ts';

export type PlayerState = 'idle' | 'run' | 'jump' | 'doubleJump' | 'fall' | 'attack' | 'hurt' | 'dead';

export type PlayerEvent =
  | { type: 'jump' | 'doubleJump' | 'hurt' | 'died' | 'throw' }
  | { type: 'attack'; combo: 0 | 1 }
  | { type: 'land'; impact: number };

/** What the player is asking for. `*Pressed` is true for a single step. */
export interface PlayerIntent {
  moveX: -1 | 0 | 1;
  jumpPressed: boolean;
  jumpHeld: boolean;
  attackPressed: boolean;
  throwPressed?: boolean;
}

/** What the physics engine reports after resolving collisions. */
export interface BodySense {
  vx: number; vy: number; onFloor: boolean;
  /** 1 on firm ground, lower on ice. */
  grip?: number;
  /** Sideways speed added by a gust. */
  wind?: number;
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
  private fallSpeed = 0;
  private knockback: { x: number; y: number } | null = null;
  private events: PlayerEvent[] = [];

  constructor(tuning: PlayerTuning) {
    this.t = tuning;
    this.health = new Health(tuning.damage.maxHealth, tuning.damage.invulnerability);
  }

  /** 0 just after a throw, 1 when the next star is ready. */
  get throwReady() { return 1 - this.throwWait / this.t.throwing.cooldown; }
  get isThrowing() { return this.throwPose > 0; }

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
    }

    const inControl = !this.health.isDead && this.lockTime === 0;
    if (inControl) {
      vy = this.tryJump(vy);
      vy = this.cutJump(vy, intent.jumpHeld);
    }
    vx = this.updateAttack(dt, vx, intent.moveX, inControl);
    if (inControl && intent.throwPressed && this.throwWait === 0 && !this.isAttacking) {
      if (intent.moveX !== 0) this.facing = intent.moveX;
      this.throwWait = this.t.throwing.cooldown;
      this.throwPose = this.t.throwing.pose;
      this.events.push({ type: 'throw' });
    }
    vx = this.updateRun(dt, vx, inControl ? intent.moveX : 0, inControl, sense);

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
    this.knockback = null;
    this.events = [];
  }

  private onHarmed(result: 'hurt' | 'died') {
    this.attackTime = -1;
    this.attackBuffer = this.jumpBuffer = 0;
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
      this.canCutJump = this.doubleJumping = false;
    } else {
      this.coyote = Math.max(0, this.coyote - dt);
    }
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
    if (!this.grounded) {
      if (vy >= 0) this.doubleJumping = false;
      return vy >= 0 ? 'fall' : this.doubleJumping ? 'doubleJump' : 'jump';
    }
    return Math.abs(vx) > 30 ? 'run' : 'idle';
  }
}
