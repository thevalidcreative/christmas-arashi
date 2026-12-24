import Phaser from 'phaser';
import { Cloth } from './Cloth.ts';
import PARTS from './parts.json';
import { JOINTS, pose, type Pose } from './pose.ts';

export type Who = 'ninja' | 'guard' | 'elf' | 'sentinel' | 'brute' | 'king';
const BONE = { thigh: 6.3, shin: 6.5, torso: 8.8, upper: 5.1, fore: 5.2 }, SOLE = 2.0, RAD = Math.PI / 180;
/** Must match the sizes in tools/art/cast.py. */
const SIZE: Record<Who, number> = { ninja: 1, guard: 1.05, elf: 1, sentinel: 1.12, brute: 1.5, king: 2.15 };
const FAR = 0x8088a4;
type Image = Phaser.GameObjects.Image;

const LAYERS = ['fu', 'fh', 'shield', 'ft', 'fs', 'ff', 'sheath', 'torso', 'nt', 'ns', 'nf', 'skirt', 'tip', 'head', 'eyes', 'arrow', 'weapon', 'nu', 'nh', 'pad'] as const;
type Layer = (typeof LAYERS)[number];
const ART: Record<Layer, string> = {
  fu: 'upper', fh: 'fore', shield: 'shield', ft: 'thigh', fs: 'shin', ff: 'foot', sheath: 'sheath', torso: 'torso', nt: 'thigh', ns: 'shin', nf: 'foot',
  skirt: 'skirt', tip: 'tip', head: 'head', eyes: 'eyes', arrow: 'arrow', weapon: 'weapon', nu: 'upper', nh: 'fore', pad: 'pad',
};
const parts = PARTS as unknown as Record<string, [number, number, number]>;

/** A character built from painted parts. Every joint eases towards the pose it is given, so any move flows into any other. */
export class Rig {
  readonly root: Phaser.GameObjects.Container;
  readonly cloths: { cloth: Cloth; dx: number; dy: number }[] = [];
  readonly size: number;
  private readonly zoom: number;
  /** Where the weapon hand is, for effects. Relative to the feet, facing right. */
  readonly hand = { x: 0, y: 0 };
  private readonly images: Partial<Record<Layer, Image>> = {};
  private readonly now: Pose = pose();
  private readonly far: Image[] = [];
  private neck = { x: 0, y: 0 };
  private turn = 1;
  private tip = 0;
  private tipSpeed = 0;
  private blinkIn = 2;
  private tinted: number | null = null;

  constructor(scene: Phaser.Scene, who: Who, depth: number, { texture = 'cast', density = 0, cloth = true, zoom = 1 } = {}) {
    this.size = SIZE[who];
    this.zoom = zoom;
    this.root = scene.add.container(0, 0).setDepth(depth);
    for (const layer of LAYERS) {
      const info = parts[`${who}-${ART[layer]}`];
      if (!info) continue;
      const image = scene.make.image({ key: texture, frame: `${who}-${ART[layer]}`, add: false }).setOrigin(info[0], info[1]).setScale(1 / (density || info[2]));
      if (layer[0] === 'f') { image.setTint(FAR); this.far.push(image); }
      this.images[layer] = image;
      this.root.add(image);
    }
    this.images.arrow?.setVisible(false);
    if (!cloth) return;
    const strip = (name: string, length: number, dx: number, dy: number, weight: number, points: number, under: number) => {
      const info = parts[`${who}-${name}`];
      if (info) this.cloths.push({ dx, dy, cloth: new Cloth(scene, texture, `${who}-${name}`, density || info[2], length, { weight, points, zoom, depth: depth - under }) });
    };
    strip('scarfBack', 27, -1.4, 0.8, 1.05, 9, 0.02);
    strip('scarf', 31, -1.4, 0, 0.8, 10, 0.01);
    strip('cape', { guard: 24, elf: 23, king: 64 }[who as 'guard'] ?? 24, -1, 2.4, who === 'king' ? 1.5 : 2.2, 7, 0.01);
  }

  /** Ease towards a pose. `rate` is how quickly, per second; high values follow it exactly. */
  aim(target: Pose, rate: number, dt: number) {
    const { now } = this, k = 1 - Math.exp(-dt * rate);
    if (now.rot - target.rot > 180) now.rot -= 360;
    else if (target.rot - now.rot > 180) now.rot += 360;
    for (const j of JOINTS) now[j] += (target[j] - now[j]) * k;
  }

  jumpTo(target: Pose) { Object.assign(this.now, target); }

  /** Lay the parts out. `facing` is eased, so turning round is a quick twist rather than a flip. */
  place(x: number, feetY: number, facing: number, dt: number, { sx = 1, sy = 1, vx = 0, wind = 0 } = {}) {
    sx *= this.zoom; sy *= this.zoom;
    const p = this.now, k = this.size, { images } = this, set = (l: Layer, px: number, py: number, deg: number) => images[l]?.setPosition(px, py).setRotation(-deg * RAD);
    this.turn += (facing - this.turn) * (1 - Math.exp(-dt * 34));
    const flip = Math.abs(this.turn) < 0.16 ? 0.16 * Math.sign(this.turn || facing) : this.turn;
    this.root.setPosition(x, feetY).setScale(flip * sx, sy);

    const at = (ox: number, oy: number, length: number, deg: number): [number, number] => [ox + Math.sin(deg * RAD) * length * k, oy + Math.cos(deg * RAD) * length * k];
    const drop = (t: number, s: number) => (Math.cos(t * RAD) * BONE.thigh + Math.cos(s * RAD) * BONE.shin + SOLE) * k;
    const low = Math.max(drop(p.nt, p.ns), drop(p.ft, p.fs)), hx = p.x * k, hy = -(low * (1 - p.air) + p.hip * k * p.air) - p.lift * k;
    const leg = (t: Layer, s: Layer, foot: Layer, ta: number, sa: number) => {
      const [kx, ky] = at(hx, hy, BONE.thigh, ta), [ax, ay] = at(kx, ky, BONE.shin, sa), above = Math.min(1, Math.max(0, (-SOLE * k - ay) / (4 * k)) + p.air);
      set(t, hx, hy, ta); set(s, kx, ky, sa); set(foot, ax, ay, sa * (0.25 + 0.75 * above) * (above > 0 ? 1 : 0) - 14 * above);
    };
    leg('ft', 'fs', 'ff', p.ft, p.fs);
    leg('nt', 'ns', 'nf', p.nt, p.ns);
    const up = 180 - p.lean, [nx, ny] = at(hx, hy, BONE.torso, up), [sx0, sy0] = at(nx, ny, 1.9, -p.lean);
    this.neck.x = nx; this.neck.y = ny;
    set('torso', hx, hy, -p.lean);
    set('skirt', hx, hy, Math.max(-30, Math.min(38, (p.nt + p.ft) * 0.4 - p.lean * 0.2)));
    const arm = (u: Layer, f: Layer, ua: number, fa: number) => { const [ex, ey] = at(sx0, sy0, BONE.upper, ua); set(u, sx0, sy0, ua); set(f, ex, ey, fa); return at(ex, ey, BONE.fore, fa); };
    const far = arm('fu', 'fh', p.fu, p.fh), near = arm('nu', 'nh', p.nu, p.nh);
    this.hand.x = near[0]; this.hand.y = near[1];
    set('pad', sx0, sy0 - 0.4 * k, p.nu * 0.35);
    set('shield', far[0] + 1.6 * k, far[1], 0);
    set('weapon', near[0], near[1], p.sword);
    set('arrow', near[0], near[1], p.sword);
    const [bx, by] = at(nx, ny, 5.6, 180 - p.lean + 52); set('sheath', bx, by, -p.lean - 40);
    const tilt = -p.lean * 0.35 - p.head; // The head stays more level than the back.
    set('head', nx, ny, tilt);
    const a = -tilt * RAD, hat = (px: number, py: number): [number, number] => [nx + (px * Math.cos(a) - py * Math.sin(a)) * k, ny + (px * Math.sin(a) + py * Math.cos(a)) * k];
    images.eyes?.setPosition(...hat(images.tip ? 1.6 : 1.7, -4.9)).setRotation(a);
    if (images.tip) { // A sprung tassel, thrown back by speed.
      const want = -34 - Math.min(62, Math.abs(vx) * 0.34) - p.lean * 0.4;
      this.tipSpeed += ((want - this.tip) * 150 - this.tipSpeed * 11) * Math.min(dt, 0.03);
      this.tip += this.tipSpeed * Math.min(dt, 0.03);
      set('tip', ...hat(-3.0, -8.2), this.tip);
    }
    this.blinkIn -= dt;
    if (this.blinkIn < -0.12) this.blinkIn = 1.6 + Math.random() * 3.4;
    if (images.eyes) images.eyes.scaleY = images.eyes.scaleX * (this.blinkIn < 0 ? 0.12 : 1);

    this.root.setRotation(0);
    if (p.rot) { // Turn about the middle of the body rather than the feet.
      const r = p.rot * RAD * Math.sign(flip), cx = (hx + nx) / 2, cy = (hy + ny) / 2, wx = cx * flip * sx, wy = cy * sy;
      this.root.setRotation(r).setPosition(x + wx - (wx * Math.cos(r) - wy * Math.sin(r)), feetY + wy - (wx * Math.sin(r) + wy * Math.cos(r)));
    }
    if (!this.cloths.length) return;
    const { root } = this, c = Math.cos(root.rotation), s = Math.sin(root.rotation);
    for (const { cloth, dx, dy } of this.cloths) {
      const lx = (nx + dx * k) * root.scaleX, ly = (ny + dy * k) * root.scaleY;
      cloth.update(dt, root.x + lx * c - ly * s, root.y + lx * s + ly * c, -Math.sign(flip), wind - vx * 0.35);
    }
  }

  get visible() { return this.root.visible; }
  show(on: boolean) { if (this.root.visible === on) return; this.root.setVisible(on); for (const { cloth } of this.cloths) cloth.rope.setVisible(on); }
  fade(alpha: number) { this.root.setAlpha(alpha); for (const { cloth } of this.cloths) cloth.rope.setAlpha(alpha); }
  shut(closed: boolean) { this.images.eyes?.setVisible(!closed); }
  nock(on: boolean) { this.images.arrow?.setVisible(on); }

  /** Flash solid white, tint, or null for normal colours. */
  paint(colour: number | null, solid = false) {
    const key = colour === null ? null : colour + (solid ? 1e9 : 0);
    if (key === this.tinted) return;
    this.tinted = key;
    for (const image of Object.values(this.images)) {
      if (colour === null) { if (this.far.includes(image)) image.setTint(FAR); else image.clearTint(); } else if (solid) image.setTintFill(colour); else image.setTint(colour);
    }
    for (const { cloth } of this.cloths) { cloth.rope.setTintFill(solid && colour !== null); cloth.rope.setColors(colour ?? 0xffffff); }
  }

  /** Copy another figure's exact position, for after-images. */
  copy(from: Rig) {
    this.root.setPosition(from.root.x, from.root.y).setScale(from.root.scaleX, from.root.scaleY).setRotation(from.root.rotation);
    for (const layer of LAYERS) { const a = this.images[layer], b = from.images[layer]; if (a && b) a.setPosition(b.x, b.y).setRotation(b.rotation).setVisible(b.visible); }
  }

  destroy() { this.root.destroy(); for (const { cloth } of this.cloths) cloth.rope.destroy(); }
}
