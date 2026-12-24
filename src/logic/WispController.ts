import { WISP } from '../config/enemies.ts';

export type WispState = 'hover' | 'tell' | 'dive' | 'return' | 'dead';

/** A flying spirit: hovers, glows red as a warning, dives where the player was, then drifts home. */
export class WispController {
  state: WispState = 'hover';
  facing: -1 | 1 = -1;
  private time: number;
  private timer = 0;
  private readonly dive = { x: 0, y: 0 };
  private readonly out = { vx: 0, vy: 0 };
  private readonly home: { x: number; y: number };

  constructor(homeX: number, homeY: number) {
    this.home = { x: homeX, y: homeY };
    this.time = homeX % 7; // So neighbours do not bob together.
  }

  get isDead() { return this.state === 'dead'; }

  /** `player` is relative to the wisp, or null when there is nobody to hunt. */
  step(dt: number, x: number, y: number, player: { dx: number; dy: number } | null) {
    this.time += dt;
    this.timer = Math.max(0, this.timer - dt);
    const { out } = this;
    out.vx = out.vy = 0;
    if (player && this.state !== 'dead' && this.state !== 'dive' && Math.abs(player.dx) > 4) this.facing = player.dx < 0 ? -1 : 1;
    switch (this.state) {
      case 'hover': {
        out.vx = (this.home.x + Math.sin(this.time * 0.9) * 16 - x) * 2;
        out.vy = (this.home.y + Math.sin(this.time * 2.1) * WISP.bob - y) * 3;
        const near = player && Math.abs(player.dx) < WISP.sightX && player.dy > -WISP.sightUp && player.dy < WISP.sightDown;
        if (near && this.timer === 0) { this.state = 'tell'; this.timer = WISP.tellTime; }
        break;
      }
      case 'tell':
        out.vy = -14;
        if (this.timer > 0) break;
        if (!player) { this.goHome(); break; }
        {
          const length = Math.hypot(player.dx, player.dy) || 1;
          this.dive.x = (player.dx / length) * WISP.diveSpeed;
          this.dive.y = (player.dy / length) * WISP.diveSpeed;
          this.state = 'dive';
          this.timer = WISP.diveTime;
        }
        break;
      case 'dive':
        out.vx = this.dive.x;
        out.vy = this.dive.y;
        if (this.timer === 0) this.goHome();
        break;
      case 'return': {
        const dx = this.home.x - x, dy = this.home.y - y, length = Math.hypot(dx, dy);
        if (length < 6) { this.state = 'hover'; this.timer = WISP.restTime; break; }
        out.vx = (dx / length) * WISP.returnSpeed;
        out.vy = (dy / length) * WISP.returnSpeed;
        break;
      }
    }
    return out;
  }

  /** The dive ended early, against a wall or the player. */
  goHome() { if (!this.isDead) this.state = 'return'; }
  die() { this.state = 'dead'; }
  reset() { this.state = 'hover'; this.timer = WISP.restTime; }
}
