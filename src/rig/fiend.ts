import type { EnemyState } from '../logic/EnemyController.ts';
import type { KingState } from '../logic/KingController.ts';
import { pose, stride, timeline, type Part, type Pose } from './pose.ts';

type Kind = 'guard' | 'elf' | 'sentinel' | 'brute' | 'king';
const { sin, min } = Math;
interface Style { hold: Part; stride: number; amp: number; lean: number }
const heavy: Part = { nu: 30, nh: 76, sword: 158 };
const STYLE: Record<Kind, Style> = {
  guard: { hold: { nu: 22, nh: 62, sword: 138, fu: -14, fh: 22 }, stride: 44, amp: 0.72, lean: 12 },
  elf: { hold: { nu: 46, nh: 74, sword: 12, fu: -10, fh: 40 }, stride: 40, amp: 0.7, lean: 10 },
  sentinel: { hold: { nu: 18, nh: 60, sword: 142, fu: 62, fh: 88 }, stride: 40, amp: 0.55, lean: 3 },
  brute: { hold: heavy, stride: 56, amp: 0.6, lean: 14 },
  king: { hold: heavy, stride: 82, amp: 0.58, lean: 12 },
};
const wide = { nt: 46, ns: -8, ft: -36, fs: -54 };
const OUCH = pose({ lean: -26, head: 16, nt: 46, ns: 16, ft: 14, fs: -16, nu: 74, nh: 104, fu: 92, fh: 124, sword: 112 });
const DEATH = timeline([0, OUCH], [0.45, pose({ lean: -54, nt: 66, ns: 20, ft: 48, fs: 0, nu: -40, nh: -60, fu: -50, fh: -70, sword: -40, hip: 9, air: 1 })],
  [1, pose({ lean: -88, head: -6, nt: 90, ns: 84, ft: 84, fs: 78, nu: -80, nh: -88, fu: -84, fh: -92, sword: -90, hip: 2.8, air: 1 })]);
const RAISED: Record<Kind, Pose> = {
  guard: pose({ ...wide, lean: -15, x: -2, nu: 200, nh: 212, fu: 50, fh: 82, sword: 230 }),
  sentinel: pose({ ...wide, lean: -12, x: -2, nu: 200, nh: 212, fu: 62, fh: 88, sword: 230 }),
  elf: pose({ ...wide, lean: -4, x: -1, nu: 90, nh: 90, fu: 84, fh: 128, sword: 90 }),
  brute: pose({ ...wide, lean: -18, x: -2, nu: 190, nh: 214, fu: 170, fh: 204, sword: 226 }),
  king: pose({ ...wide, lean: -18, x: -2, nu: 190, nh: 214, fu: 170, fh: 204, sword: 226 }),
};
const cut = (far: Part) => timeline([0, pose({ ...wide, lean: 4, nu: 172, nh: 178, sword: 184, ...far })], [0.35, pose({ ...wide, lean: 28, x: 4, nu: 90, nh: 70, sword: 62, ...far })],
  [0.7, pose({ ...wide, lean: 34, x: 6, nu: 50, nh: 30, sword: 18, ...far })], [1, pose({ ...wide, lean: 30, x: 6, nu: 46, nh: 28, sword: 14, ...far })]);
/** Hammers stop at the ground instead of passing through it. */
const smash = timeline([0, pose({ ...wide, lean: 0, nu: 176, nh: 184, fu: 164, fh: 180, sword: 190 })], [0.35, pose({ ...wide, lean: 22, x: 4, nu: 98, nh: 88, fu: 86, fh: 72, sword: 92 })], [0.7, pose({ ...wide, lean: 26, x: 6, nu: 76, nh: 74, fu: 66, fh: 58, sword: 52 })], [1, pose({ ...wide, lean: 26, x: 6, nu: 74, nh: 72, fu: 64, fh: 56, sword: 50 })]);
const STRIKE: Record<Kind, (t: number) => Pose> = {
  guard: cut({ fu: -36, fh: -14 }), sentinel: cut({ fu: 40, fh: 70 }), brute: smash, king: smash,
  elf: timeline([0, RAISED.elf], [0.4, pose({ ...wide, lean: 4, nu: 92, nh: 92, fu: 40, fh: 60, sword: 90 })], [1, pose({ ...wide, lean: 6, nu: 84, nh: 86, fu: 10, fh: 40, sword: 84 })]),
};
const SPENT: Record<Kind, Pose> = {
  guard: pose({ ...wide, lean: 22, head: 8, nu: 30, nh: 26, fu: -10, fh: 20, sword: 30 }), sentinel: pose({ ...wide, lean: 18, head: 8, nu: 28, nh: 30, fu: 40, fh: 60, sword: 36 }),
  elf: pose({ lean: 8, nu: 40, nh: 66, fu: -10, fh: 40, sword: 20 }), brute: pose({ ...wide, lean: 28, x: 4, nu: 72, nh: 68, fu: 62, fh: 52, sword: 48 }), king: pose({ ...wide, lean: 30, x: 5, nu: 72, nh: 68, fu: 62, fh: 52, sword: 47 }),
};
const ROAR = timeline([0, pose({ ...wide, lean: 18, head: 16, nu: 40, nh: 60, fu: 40, fh: 80, sword: 112 })], [0.3, pose({ ...wide, lean: 20, head: 18, nu: 40, nh: 60, fu: 40, fh: 80, sword: 112 })], [0.5, pose({ ...wide, lean: -22, head: -18, nu: -60, nh: -100, fu: 100, fh: 150, sword: -150 })], [1, pose({ ...wide, lean: -20, head: -20, nu: -64, nh: -104, fu: 104, fh: 154, sword: -154 })]);
/** Seconds each king attack is swung over. */
const SWING = { guard: 0.16, elf: 0.2, sentinel: 0.18, brute: 0.2, king: 0.2 };

/** Poses for every enemy that walks on two legs. */
export class FiendMotion {
  private readonly kind: Kind;
  private readonly style: Style;
  private readonly work = pose();
  private time = Math.random() * 6;
  private inState = 0;
  private last = '';
  private phase = Math.random();
  rate = 16;

  constructor(kind: Kind) { this.kind = kind; this.style = STYLE[kind]; }

  step(state: EnemyState | KingState, vx: number, alert: boolean, dt: number): Pose {
    this.inState = state === this.last ? this.inState + dt : 0;
    this.last = state;
    this.time += dt;
    const { kind, style, work, inState, time: t } = this, speed = Math.abs(vx);
    this.rate = 16;
    switch (state) {
      case 'windup': this.rate = 13; return RAISED[kind];
      case 'tell': this.rate = 14; return Object.assign(work, pose({ ...wide, lean: 40, head: 14, nt: 66, ns: -20, ft: -30 + 22 * sin(t * 15), fs: -70, nu: -50, nh: -30, fu: 30, fh: 70, sword: -60 }));
      case 'strike': case 'slam': this.rate = 80; return STRIKE[kind](min(1, inState / SWING[kind]));
      case 'recover': case 'stuck': this.rate = inState < 0.1 ? 60 : 12; return Object.assign(work, SPENT[kind], { lean: SPENT[kind].lean + 2 * sin(t * 5) });
      case 'stunned': this.rate = 14; return Object.assign(work, pose({ lean: 24 + 7 * sin(t * 3.4), head: 20 + 8 * sin(t * 3.4 + 1), nt: 58, ns: -52, ft: 10, fs: -66, nu: 16 + 6 * sin(t * 3), nh: 30, fu: 30, fh: 40 + 8 * sin(t * 3), sword: 58 }));
      case 'hurt': this.rate = 45; return OUCH;
      case 'frozen': this.rate = 0; return work;
      case 'dead': this.rate = 30; return DEATH(min(1, inState / 0.55));
      case 'roar': case 'rain': this.rate = 22; { const r = ROAR(min(1, inState / 0.8)); return Object.assign(work, r, { head: r.head + 3 * sin(t * 40) }); }
      case 'notice': this.rate = 26; return Object.assign(work, pose({ ...style.hold, lean: -8, head: -6, lift: 2.4 * Math.max(0, sin(min(1, inState / 0.22) * Math.PI)), nt: 26, ns: -14, ft: -20, fs: -34 }));
      case 'charge': this.phase = (this.phase + (speed * dt) / 90) % 1; this.rate = 34; return stride(this.phase, 0.9, work, { lean: 36, head: 20, nu: -52, nh: -30, sword: -58 });
    }
    if (speed > 5) {
      this.phase = (this.phase + (speed * dt) / style.stride) % 1;
      const w = this.phase * Math.PI * 2, hurry = alert ? 1.25 : 1;
      this.rate = 28;
      return stride(this.phase, min(1, style.amp * hurry), work, { ...style.hold, lean: style.lean * hurry + 2 * sin(2 * w), nu: style.hold.nu! + 8 * sin(w), ...(kind === 'sentinel' ? {} : { fu: style.hold.fu ?? -24 * sin(w), fh: style.hold.fh ?? 20 }), head: -2 });
    }
    const b = sin(t * 1.9); // On guard; those who have seen nothing look about.
    this.rate = 9;
    return Object.assign(work, pose({ ...style.hold, lean: (alert ? 10 : 4) + 1.6 * b, head: alert ? 0 : 7 * sin(t * 0.7), nt: alert ? 30 : 17, ns: alert ? -12 : -6, ft: alert ? -24 : -15, fs: alert ? -38 : -25, nh: style.hold.nh! + 5 * b, sword: style.hold.sword! + 4 * b }));
  }
}
