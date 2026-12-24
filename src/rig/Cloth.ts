import Phaser from 'phaser';

/** A strip of cloth: a chain of points that lag behind their anchor, drawn as one bent picture. */
export class Cloth {
  readonly rope: Phaser.GameObjects.Rope;
  private readonly xs: Float32Array;
  private readonly ys: Float32Array;
  private readonly px: Float32Array;
  private readonly py: Float32Array;
  private readonly link: number;
  private readonly density: number;
  private readonly weight: number;
  private time = Math.random() * 9;
  private placed = false;
  private readonly pull: number;

  constructor(scene: Phaser.Scene, texture: string, frame: string, density: number, length: number, { points = 9, weight = 1, depth = 0, zoom = 1 } = {}) {
    this.density = density / zoom;
    this.pull = zoom;
    this.weight = weight;
    this.link = (length * zoom) / (points - 1);
    this.xs = new Float32Array(points); this.ys = new Float32Array(points);
    this.px = new Float32Array(points); this.py = new Float32Array(points);
    this.rope = scene.add.rope(0, 0, texture, frame, Array.from({ length: points }, (_, i) => new Phaser.Math.Vector2(i, 0))).setScale(zoom / density).setDepth(depth);
  }

  /** Hang from a new place at once, without whipping across the level. */
  reset(x: number, y: number, back: number) {
    for (let i = 0; i < this.xs.length; i++) { this.xs[i] = this.px[i] = x + back * i * this.link * 0.8; this.ys[i] = this.py[i] = y + i * this.link * 0.5; }
    this.placed = true;
  }

  /** `back` is the side away from the way the wearer faces; `wind` is a sideways speed. */
  update(dt: number, x: number, y: number, back: number, wind: number) {
    const { xs, ys, px, py, link, density } = this, n = xs.length;
    const g = this.pull;
    if (!this.placed || Math.abs(xs[0] - x) > 90 * g || Math.abs(ys[0] - y) > 90 * g) this.reset(x, y, back);
    this.time += dt;
    const steps = dt > 0.012 ? 2 : 1, h = Math.min(0.04, dt) / steps, drag = Math.exp(-h * 5.5);
    for (let s = 0; s < steps; s++) {
      for (let i = 1; i < n; i++) {
        const flutter = Math.sin(this.time * 7.5 - i * 0.85) * (60 + Math.abs(wind) * 0.9) * (0.3 + i / n) * g;
        const vx = (xs[i] - px[i]) * drag, vy = (ys[i] - py[i]) * drag;
        px[i] = xs[i]; py[i] = ys[i];
        xs[i] += vx + (back * 165 * g + wind * 2.2 * g) * h * h;
        ys[i] += vy + (235 * g * this.weight + flutter * 2.6) * h * h;
      }
      xs[0] = x; ys[0] = y;
      for (let k = 0; k < 3; k++) for (let i = 1; i < n; i++) {
        const dx = xs[i] - xs[i - 1], dy = ys[i] - ys[i - 1], d = Math.sqrt(dx * dx + dy * dy) || 1, pull = (d - link) / d, share = i === 1 ? 1 : 0.5;
        xs[i] -= dx * pull * share; ys[i] -= dy * pull * share;
        if (i > 1) { xs[i - 1] += dx * pull * 0.5; ys[i - 1] += dy * pull * 0.5; }
      }
    }
    const { points } = this.rope;
    for (let i = 0; i < n; i++) { points[i].x = xs[i] * density; points[i].y = ys[i] * density; }
    this.rope.setDirty();
  }
}
