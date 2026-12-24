import type { EnemyTuning } from '../config/enemies.ts';

export type EnemyState = 'patrol' | 'notice' | 'chase' | 'windup' | 'strike' | 'recover' | 'hurt' | 'frozen' | 'dead';
export type EnemyEvent = 'notice' | 'windup' | 'strike' | 'hurt' | 'died';

export interface EnemySense {
  x: number;
  vx: number;
  /** Player position relative to this enemy, or null when dead or out of the world. */
  player: { dx: number; dy: number } | null;
  /** No wall between the enemy and the player. */
  clearView: boolean;
  /** Is there floor, and no wall, one stride to each side? */
  canWalk: { left: boolean; right: boolean };
}

/** A blow from behind on an enemy that has seen nothing. */
export const SILENT_DAMAGE = 9;

/** Decisions for every enemy that walks, independent of Phaser. Only their tuning differs. */
export class EnemyController {
  state: EnemyState = 'patrol';
  facing: -1 | 1 = -1;
  health: number;
  readonly home: number;
  private readonly t: EnemyTuning;
  private timer = 0;
  private unseen = 0;
  private events: EnemyEvent[] = [];
  private push = 0;
  private turning = 0;
  private dt = 0;
  private backing = 0;

  constructor(tuning: EnemyTuning, homeX: number) {
    this.t = tuning;
    this.home = homeX;
    this.health = tuning.health;
  }

  get isDead() { return this.state === 'dead'; }
  get isStriking() { return this.state === 'strike'; }

  /** Advance one fixed step; returns the horizontal speed to use. */
  step(dt: number, s: EnemySense): number {
    this.timer = Math.max(0, this.timer - dt);
    if (this.push !== 0 && this.state !== 'frozen') {
      const vx = this.push;
      this.push = 0;
      return vx;
    }
    const sees = this.sees(s);
    this.dt = dt;
    this.unseen = sees ? 0 : this.unseen + dt;

    switch (this.state) {
      case 'patrol':
        if (sees) { this.face(s); this.enter('notice', this.t.noticeTime, 'notice'); return 0; }
        return this.patrol(s);
      case 'notice':
        if (this.timer === 0) this.enter('chase', 0);
        return 0;
      case 'chase':
        return this.chase(s, sees);
      case 'windup':
        if (this.timer === 0) this.enter('strike', this.t.strikeTime, 'strike');
        return 0;
      case 'strike':
        if (this.timer === 0) this.enter('recover', this.t.recoverTime);
        // A melee strike steps forward, but never off a ledge.
        return this.t.strike && this.walkable(s, this.facing) ? this.facing * 60 : 0;
      case 'recover':
        if (this.timer === 0) this.enter('chase', 0);
        return 0;
      case 'hurt':
        if (this.timer === 0) this.enter('chase', 0);
        return this.slide(s, dt);
      case 'frozen':
        if (this.timer === 0) this.enter('chase', 0);
        return 0;
      case 'dead':
        return this.slide(s, dt);
    }
  }

  /** Has not noticed the player: a blow now is fatal unless a shield is in the way. */
  get isUnaware() { return this.state === 'patrol'; }

  /** Encased in ice for a while. */
  freeze(seconds: number) { if (!this.isDead) { this.push = 0; this.enter('frozen', seconds); } }

  /** On guard: a shield bearer that is not swinging, recovering or reeling. */
  get isGuarding() {
    return this.t.blocks === true && ['patrol', 'notice', 'chase', 'windup'].includes(this.state);
  }

  takeHit(damage: number, direction: -1 | 1): 'hit' | 'blocked' {
    if (this.isDead) return 'hit';
    this.unseen = 0;
    if (this.isGuarding && direction !== this.facing) {
      this.push = direction * 40;
      if (this.state === 'patrol') this.enter('chase', 0);
      return 'blocked';
    }
    if (this.isUnaware && direction === this.facing) damage = Math.max(damage, SILENT_DAMAGE);
    const wasFrozen = this.state === 'frozen';
    this.health = Math.max(0, this.health - damage * (wasFrozen ? 2 : 1));
    if (this.health === 0) {
      this.facing = direction > 0 ? -1 : 1;
      this.push = direction * this.t.knockback;
      this.enter('dead', 0, 'died');
    } else if (this.t.steady || wasFrozen) {
      this.events.push('hurt');
      if (this.state === 'patrol' || this.state === 'notice') this.enter('chase', 0);
    } else {
      this.facing = direction > 0 ? -1 : 1;
      this.push = direction * this.t.knockback;
      this.enter('hurt', this.t.hurtTime, 'hurt');
    }
    return 'hit';
  }

  reset() {
    this.state = 'patrol';
    this.health = this.t.health;
    this.timer = this.unseen = this.push = this.turning = 0;
    this.events = [];
  }

  drainEvents(): EnemyEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }

  private enter(state: EnemyState, time: number, event?: EnemyEvent) {
    this.state = state;
    this.timer = time;
    if (event) this.events.push(event);
  }

  private sees(s: EnemySense) {
    if (!s.player || !s.clearView || Math.abs(s.player.dy) > this.t.sightHeight) return false;
    const distance = Math.abs(s.player.dx);
    // Sees less far behind itself until it has been alerted.
    const behind = this.state === 'patrol' && s.player.dx * this.facing < 0;
    return distance < (behind ? this.t.sightRange * 0.35 : this.t.sightRange);
  }

  private face(s: EnemySense) {
    if (!s.player || Math.abs(s.player.dx) <= 4) return;
    const wanted = s.player.dx < 0 ? -1 : 1;
    if (wanted === this.facing) { this.turning = 0; return; }
    this.turning += this.dt;
    if (this.turning < (this.t.turnTime ?? 0)) return;
    this.turning = 0;
    this.facing = wanted;
  }

  private walkable(s: EnemySense, direction: number) {
    return direction < 0 ? s.canWalk.left : s.canWalk.right;
  }

  private patrol(s: EnemySense) {
    const strayed = (s.x - this.home) * this.facing > this.t.patrolRange;
    if (strayed || !this.walkable(s, this.facing)) this.facing = this.facing < 0 ? 1 : -1;
    return this.walkable(s, this.facing) ? this.facing * this.t.patrolSpeed : 0;
  }

  private chase(s: EnemySense, sees: boolean) {
    if (!s.player || this.unseen > this.t.loseTime) { this.enter('patrol', 0); return 0; }
    this.face(s);
    const inFront = s.player.dx * this.facing >= 0 || Math.abs(s.player.dx) <= 4;
    if (!inFront) return 0; // Still turning round.
    const retreat = this.facing < 0 ? 1 : -1;
    if (sees && this.t.keepAway && Math.abs(s.player.dx) < this.t.keepAway && this.walkable(s, retreat) && this.backing < 0.7) {
      this.backing += this.dt;
      return retreat * this.t.chaseSpeed;
    }
    if (sees && Math.abs(s.player.dx) <= this.t.attackRange) {
      this.backing = 0;
      this.enter('windup', this.t.windupTime, 'windup');
      return 0;
    }
    if (Math.abs(s.player.dx) < 6) return 0;
    return this.walkable(s, this.facing) ? this.facing * this.t.chaseSpeed : 0;
  }

  private slide(s: EnemySense, dt: number) {
    if (s.vx === 0 || !this.walkable(s, Math.sign(s.vx))) return 0;
    const next = Math.abs(s.vx) - 420 * dt;
    return next > 0 ? Math.sign(s.vx) * next : 0;
  }
}
