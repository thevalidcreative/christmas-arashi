export type DamageResult = 'ignored' | 'hurt' | 'died';

/** Hit points plus the grace period after being hit. */
export class Health {
  readonly max: number;
  private readonly graceTime: number;
  private hp: number;
  private grace = 0;

  constructor(max: number, graceTime: number) {
    this.max = max;
    this.graceTime = graceTime;
    this.hp = max;
  }

  get current() { return this.hp; }
  get isDead() { return this.hp <= 0; }
  get isInvulnerable() { return this.grace > 0; }

  /** Untouchable for a moment, without the flicker that follows a wound. */
  private shield = 0;
  guard(seconds: number) { this.shield = Math.max(this.shield, seconds); }

  tick(dt: number) { this.grace = Math.max(0, this.grace - dt); this.shield = Math.max(0, this.shield - dt); }

  damage(amount: number): DamageResult {
    if (this.isDead || this.isInvulnerable || this.shield > 0 || amount <= 0) return 'ignored';
    this.hp = Math.max(0, this.hp - amount);
    if (this.isDead) return 'died';
    this.grace = this.graceTime;
    return 'hurt';
  }

  /** Lethal no matter what, for bottomless pits. */
  kill(): DamageResult {
    if (this.isDead) return 'ignored';
    this.hp = 0;
    this.grace = 0;
    return 'died';
  }

  heal() { if (!this.isDead) this.hp = this.max; }

  reset() {
    this.hp = this.max;
    this.grace = this.shield = 0;
  }
}
