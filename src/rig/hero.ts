import type { PlayerController } from '../logic/PlayerController.ts';
import { PLAYER_TUNING } from '../config/tuning.ts';
import { pose, stride, timeline, type Pose } from './pose.ts';

const { sin, max, min } = Math;
/** Ground covered by one full stride, so feet never skate. */
const STRIDE = 58;
const stance = { nt: 48, ns: -8, ft: -38, fs: -58 };
const ready = pose({ lean: 8, nt: 24, ns: -9, ft: -18, fs: -34, nu: -20, nh: 14, fu: 22, fh: 64, sword: -56 });

const slashDown = timeline(
  [0, pose({ ...stance, lean: -8, nu: 200, nh: 222, fu: 46, fh: 84, sword: 236 })], [0.1, pose({ ...stance, lean: -4, x: 1, nu: 192, nh: 204, fu: 30, fh: 60, sword: 212 })],
  [0.34, pose({ ...stance, lean: 26, x: 4, nu: 96, nh: 78, fu: -40, fh: -16, sword: 74 })], [0.5, pose({ ...stance, lean: 31, x: 5, nu: 50, nh: 30, fu: -58, fh: -36, sword: 14 })],
  [0.74, pose({ ...stance, lean: 28, x: 5, nu: 42, nh: 20, fu: -54, fh: -32, sword: 4 })], [1, ready]);
const slashUp = timeline(
  [0, pose({ ...stance, lean: 30, x: 2, nu: -58, nh: -38, fu: 34, fh: 74, sword: -52 })], [0.12, pose({ ...stance, lean: 26, x: 2, nu: -28, nh: -8, fu: 10, fh: 40, sword: -18 })],
  [0.34, pose({ ...stance, lean: 10, x: 4, nu: 90, nh: 102, fu: -48, fh: -24, sword: 104 })], [0.52, pose({ ...stance, lean: -3, x: 5, lift: 1.4, nu: 140, nh: 162, fu: -62, fh: -44, sword: 168 })],
  [0.74, pose({ ...stance, lean: -5, x: 5, nu: 148, nh: 172, fu: -58, fh: -42, sword: 180 })], [1, { ...ready, sword: 60 }]);
const airSlash = timeline(
  [0, pose({ lean: -14, nt: 60, ns: -30, ft: 20, fs: -60, nu: 210, nh: 230, fu: 60, fh: 90, sword: 244, air: 1, hip: 15 })],
  [0.4, pose({ lean: 34, nt: 40, ns: -40, ft: -20, fs: -80, nu: 80, nh: 58, fu: -40, fh: -10, sword: 44, air: 1, hip: 15 })],
  [0.7, pose({ lean: 30, nt: 34, ns: -30, ft: -24, fs: -76, nu: 20, nh: 0, fu: -50, fh: -20, sword: -30, air: 1, hip: 15 })],
  [1, pose({ lean: 10, nt: 38, ns: -16, ft: -18, fs: -60, nu: -10, nh: 10, sword: -60, air: 1, hip: 15 })]);
const fling = timeline(
  [0, pose({ lean: -12, nt: 34, ns: -6, ft: -26, fs: -42, nu: -40, nh: -10, fu: 176, fh: 226, sword: -60 })], [0.35, pose({ lean: 26, x: 3, nt: 46, ns: -8, ft: -36, fs: -56, nu: -64, nh: -34, fu: 96, fh: 90, sword: -80 })],
  [1, pose({ lean: 14, x: 1, nt: 34, ns: -8, ft: -26, fs: -46, nu: -40, nh: -6, fu: 50, fh: 60, sword: -66 })]);
/** Arm drawn back, body flat to the ground: the picture of a sprint through the enemy. */
const DASH = pose({ lean: 66, head: -18, nt: 42, ns: -62, ft: -58, fs: -96, nu: -70, nh: -84, fu: -52, fh: -70, sword: -92, hip: 10.5, air: 1 });
const LUNGE = pose({ lean: 58, head: -18, nt: 64, ns: -34, ft: -66, fs: -92, nu: 96, nh: 92, fu: -60, fh: -80, sword: 92, hip: 11, air: 1 });
const FINISH = pose({ lean: 30, head: -10, x: 2, nt: 78, ns: -14, ft: -52, fs: -84, nu: 128, nh: 112, fu: -50, fh: -70, sword: 118 });
const GRAB = pose({ lean: 9, head: 14, nt: 72, ns: -14, ft: 34, fs: -34, nu: -26, nh: -40, fu: 158, fh: 172, sword: -28, hip: 15, air: 1, x: 4 });
const STORM = timeline([0, pose({ ...stance, lean: 24, nu: 60, nh: 100, fu: 50, fh: 90, sword: 100 })], [0.35, pose({ ...stance, lean: -14, lift: 2, nu: 176, nh: 184, fu: 160, fh: 178, sword: 182 })], [1, pose({ ...stance, lean: 24, nu: 40, nh: 10, fu: -40, fh: -20, sword: -4 })]);
const OUCH = pose({ lean: -30, head: 12, nt: 50, ns: 18, ft: 18, fs: -14, nu: 76, nh: 106, fu: 94, fh: 126, sword: 88 });
const DEATH = timeline([0, OUCH], [0.3, { ...OUCH, lean: -12, nt: 58, ns: -34, ft: 20, fs: -66 }], [0.55, pose({ lean: 18, head: 20, nt: 66, ns: -68, ft: 28, fs: -86, nu: 18, nh: 40, fu: 36, fh: 60, sword: 40 })],
  [0.8, pose({ lean: 62, nt: -30, ns: -84, ft: -50, fs: -88, nu: 70, nh: 82, fu: 80, fh: 90, sword: 84, hip: 6, air: 1 })], [1, pose({ lean: 87, head: -2, nt: -80, ns: -88, ft: -86, fs: -92, nu: 74, nh: 88, fu: 84, fh: 92, sword: 88, hip: 2.6, air: 1 })]);

/** Chooses the hero's pose for each frame. */
export class HeroMotion {
  private time = 0;
  private phase = 0;
  private inState = 0;
  private last = '';
  private swing = -1;
  private swingTime = 0;
  private throwTime = 1;
  private squat = 0;
  private spin = 0;
  private readonly work: Pose = pose();
  /** How firmly to follow the pose this frame. */
  rate = 20;

  land(impact: number) { this.squat = min(1, impact / 330); }
  thrown() { this.throwTime = 0; }
  flip() { this.spin = 1; }

  step(p: PlayerController, vx: number, vy: number, dt: number): Pose {
    this.time += dt;
    this.inState = p.state === this.last ? this.inState + dt : 0;
    this.last = p.state;
    this.swingTime = p.swingId === this.swing ? this.swingTime + dt : 0;
    this.swing = p.swingId;
    this.throwTime += dt;
    this.squat = max(0, this.squat - dt * 5.5);
    this.spin = max(0, this.spin - dt * 2.9);
    const { work, time: t } = this, speed = Math.abs(vx);
    this.rate = 20;
    if (p.isStorming) { this.rate = 40; return STORM(1 - p.stormLeft); }
    switch (p.state) {
      case 'dash': this.rate = 55; return DASH;
      case 'strike': this.rate = 70; return p.isLunging ? LUNGE : FINISH;
      case 'attack': { this.rate = 75; const u = min(1, this.swingTime / PLAYER_TUNING.attack.duration); return p.grounded ? (p.combo === 0 ? slashDown : slashUp)(u) : airSlash(u); }
      case 'hurt': this.rate = 40; return OUCH;
      case 'dead': this.rate = 34; return DEATH(min(1, this.inState / 0.8));
      case 'wallSlide': Object.assign(work, GRAB); work.ft += sin(t * 9) * 3; this.rate = 30; return work;
    }
    if (this.throwTime < 0.26) { this.rate = 55; const f = fling(this.throwTime / 0.26); if (!p.grounded) { Object.assign(work, f, { air: 1, hip: 15 }); return work; } return f; }
    if (!p.grounded) return this.airborne(vx, vy);
    if (speed > 26) {
      const back = vx * p.facing < 0; // Turning round at speed: dig the heels in.
      this.phase = (this.phase + (speed * dt) / STRIDE) % 1;
      if (back && speed > 60) { this.rate = 34; return Object.assign(work, pose({ lean: -20, head: 8, nt: 52, ns: 30, ft: 6, fs: -30, nu: 40, nh: 80, fu: -30, fh: 10, sword: 60 })); }
      const run = min(1, speed / PLAYER_TUNING.run.speed), w = this.phase * Math.PI * 2;
      this.rate = 34;
      return stride(this.phase, 0.45 + 0.55 * run, work, { lean: 8 + 20 * run + 2 * sin(2 * w), head: -4, nu: -58 * run + 14 * sin(w), nh: -46 * run + 12 * sin(w), sword: -82 * run - 10 + 6 * sin(w) });
    }
    const b = sin(t * 2.3), q = this.squat * this.squat; // Breathing, with weight settling after a landing.
    this.rate = q > 0.02 ? 40 : 13;
    return Object.assign(work, pose({ lean: 7 + 1.8 * b + 18 * q, head: b, nt: 23 + 2 * b + 50 * q, ns: -9 - 2 * b - 34 * q, ft: -15 - 2 * b + 36 * q, fs: -31 - 34 * q, nu: -30 - 14 * q, nh: 14 + 5 * b - 30 * q, fu: 30 + 24 * q, fh: 82 + 4 * b, sword: -62 + 3 * b - 10 * q }));
  }

  /** Rising, hanging and falling are one continuous shape driven by speed. */
  private airborne(vx: number, vy: number): Pose {
    const { work } = this;
    if (this.spin > 0.02) { this.rate = 45; return Object.assign(work, pose({ lean: 42, head: 22, nt: 112, ns: -34, ft: 96, fs: -48, nu: 48, nh: 92, fu: 56, fh: 100, sword: -122, hip: 14, air: 1, rot: 360 * (1 - this.spin) })); }
    const u = min(1, max(-1, vy / 300)), up = max(0, -u), down = max(0, u), run = min(1, Math.abs(vx) / 150), mix = (a: number, top: number, b: number) => top + (a - top) * up + (b - top) * down;
    this.rate = 17;
    return Object.assign(work, pose({
      lean: mix(16, 10, -1) + 6 * run, head: mix(-6, 0, 12), nt: mix(78, 66, 34), ns: mix(-26, -22, -20), ft: mix(-22, 6, -22), fs: mix(-46, -56, -58),
      nu: mix(-70, -84, -112), nh: mix(-44, -62, -128), fu: mix(84, 80, 112), fh: mix(130, 108, 138), sword: mix(-76, -90, -136), hip: 15, air: 1,
    }));
  }
}
