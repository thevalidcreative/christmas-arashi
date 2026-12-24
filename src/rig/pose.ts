/**
 * A body position as joint angles in degrees: 0 hangs straight down, positive is forward.
 * `n` is the limb nearest the viewer, `f` the far one; `t`high and `s`hin, `u`pper arm and `h`and.
 */
export interface Pose {
  lean: number; head: number;
  nt: number; ns: number; ft: number; fs: number;
  nu: number; nh: number; fu: number; fh: number;
  sword: number;
  /** Forward shift, extra height, and hip height used while `air` is 1 instead of standing on the lowest foot. */
  x: number; lift: number; hip: number; air: number;
  /** Turns the whole body, for somersaults and falls. */
  rot: number;
}
export type Part = Partial<Pose>;

const BASE: Pose = { lean: 6, head: 0, nt: 16, ns: -6, ft: -14, fs: -24, nu: -22, nh: 26, fu: 24, fh: 70, sword: -58, x: 0, lift: 0, hip: 14, air: 0, rot: 0 };
export const JOINTS = Object.keys(BASE) as (keyof Pose)[];
export const pose = (over: Part = {}): Pose => ({ ...BASE, ...over });

export function mixInto(out: Pose, a: Pose, b: Pose, t: number): Pose {
  for (const k of JOINTS) out[k] = a[k] + (b[k] - a[k]) * t;
  return out;
}

/** Poses at moments from 0 to 1, eased between. Reuses one object, so read it before the next call. */
export function timeline(...frames: [number, Pose][]): (t: number) => Pose {
  const out = pose();
  return (t) => {
    let i = 1;
    while (i < frames.length - 1 && t > frames[i][0]) i++;
    const [t0, a] = frames[i - 1], [t1, b] = frames[i], u = Math.min(1, Math.max(0, (t - t0) / (t1 - t0)));
    return mixInto(out, a, b, u * u * (3 - 2 * u));
  };
}

const { sin, cos, PI, max, abs } = Math;
/** A run or walk at any point of its stride, 0 to 1. The arms can be overridden. */
export function stride(phase: number, amp: number, out: Pose, over: Part): Pose {
  const t = phase * PI * 2, leg = (ph: number) => { const th = 10 + 48 * amp * sin(ph); return [th, th - (14 + 78 * amp * max(0, cos(ph)) ** 1.2 + 10 * max(0, -sin(ph)))]; };
  const [nt, ns] = leg(t), [ft, fs] = leg(t + PI);
  return Object.assign(out, BASE, { nt, ns, ft, fs, lift: 1.7 * amp * abs(sin(t)), fu: -18 - 46 * amp * sin(t), fh: 44 - 40 * amp * sin(t) }, over);
}
