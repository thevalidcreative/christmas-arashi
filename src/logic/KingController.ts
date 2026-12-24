import { KING } from '../config/enemies.ts';

export type KingState = 'sleep' | 'roar' | 'stalk' | 'windup' | 'slam' | 'stuck' | 'tell' | 'charge' | 'stunned' | 'rain' | 'dead';
export type KingEvent = 'roar' | 'slam' | 'charge' | 'crash' | 'rain' | 'summon' | 'phase' | 'recover' | 'died';
export interface KingSense { dx: number; hitWall: boolean }

/**
 * The Krampus King. His armour turns every blow aside except while he is stuck
 * after a slam or stunned after charging into a wall. Below two thirds health he
 * calls down ice; below one third he is faster and calls spirits.
 */
export class KingController {
  state: KingState = 'sleep';
  facing: -1 | 1 = -1;
  health: number = KING.health;
  phase: 1 | 2 | 3 = 1;
  private timer = 0;
  private mercy = 0;
  private turn = 0;
  private hits = 0;
  private events: KingEvent[] = [];

  get isDead() { return this.state === 'dead'; }
  get isOpen() { return this.state === 'stuck' || this.state === 'stunned'; }
  /** Touching him hurts unless he is helpless, or was a moment ago. */
  get isDangerous() { return !this.isOpen && this.mercy === 0 && this.state !== 'dead' && this.state !== 'sleep'; }
  private get pace() { return this.phase === 3 ? 1.25 : this.phase === 2 ? 1.1 : 1; }

  wake() { if (this.state === 'sleep') this.enter('roar', KING.roarTime, 'roar'); }

  /** Returns the horizontal speed to use. */
  step(dt: number, sense: KingSense): number {
    this.timer = Math.max(0, this.timer - dt);
    this.mercy = this.isOpen ? KING.mercyTime : Math.max(0, this.mercy - dt);
    const done = this.timer === 0;
    switch (this.state) {
      case 'roar': case 'rain':
        if (done) this.enter('stalk', KING.idleTime / this.pace);
        return 0;
      case 'stalk':
        this.face(sense);
        if (done) { this.choose(sense); return 0; }
        return Math.abs(sense.dx) > 40 ? this.facing * KING.walkSpeed * this.pace : 0;
      case 'windup':
        if (done) this.enter('slam', KING.strikeTime, 'slam');
        return 0;
      case 'slam':
        if (done) this.open('stuck', KING.stuckTime);
        return 0;
      case 'tell':
        if (done) this.enter('charge', 3, 'charge');
        return 0;
      case 'charge':
        if (sense.hitWall || done) { this.open('stunned', KING.stunTime); this.events.push('crash'); return 0; }
        return this.facing * KING.chargeSpeed * this.pace;
      case 'stuck': case 'stunned':
        if (done) this.enter('stalk', KING.idleTime / this.pace);
        return 0;
      default:
        return 0;
    }
  }

  takeHit(damage: number): 'hit' | 'blocked' {
    if (this.isDead) return 'hit';
    if (!this.isOpen) return 'blocked';
    this.health = Math.max(0, this.health - damage);
    if (this.health === 0) { this.enter('dead', 0, 'died'); return 'hit'; }
    const phase = this.health <= KING.health / 3 ? 3 : this.health <= (KING.health * 2) / 3 ? 2 : 1;
    if (phase !== this.phase) {
      this.phase = phase;
      this.turn = 0;
      this.events.push('phase');
      this.enter('roar', KING.roarTime * 0.7, 'roar');
    } else if (++this.hits >= KING.hitsPerOpening) this.enter('stalk', 0.45, 'recover');
    return 'hit';
  }

  reset() {
    this.state = 'sleep';
    this.health = KING.health;
    this.phase = 1;
    this.facing = -1;
    this.timer = this.turn = this.hits = this.mercy = 0;
    this.events = [];
  }

  drainEvents(): KingEvent[] {
    if (this.events.length === 0) return this.events;
    const out = this.events;
    this.events = [];
    return out;
  }

  private choose(sense: KingSense) {
    const turn = this.turn++;
    if (this.phase === 3 && turn % 4 === 0) this.enter('rain', KING.rainTime, 'summon');
    else if (this.phase >= 2 && turn % 3 === 0) this.enter('rain', KING.rainTime, 'rain');
    else if (Math.abs(sense.dx) < KING.reach) this.enter('windup', KING.windupTime / this.pace);
    else this.enter('tell', KING.tellTime / this.pace);
  }

  private open(state: 'stuck' | 'stunned', time: number) { this.hits = 0; this.enter(state, time); }
  private face(sense: KingSense) { if (Math.abs(sense.dx) > 8) this.facing = sense.dx < 0 ? -1 : 1; }
  private enter(state: KingState, time: number, event?: KingEvent) {
    this.state = state;
    this.timer = time;
    if (event) this.events.push(event);
  }
}
