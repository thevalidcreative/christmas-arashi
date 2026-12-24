import type Phaser from 'phaser';
import { view } from '../core/view.ts';

const LOOK_AHEAD = 36;

/** Follows the player, looking ahead, inside the level. Also centres on a boss arena. */
export class CameraRig {
  /** When set, the camera stays between these two positions. */
  arena: { left: number; right: number } | null = null;
  private x = 0;
  private y = 0;
  private lead = 0;
  private readonly camera: Phaser.Cameras.Scene2D.Camera;
  private readonly width: number;
  private readonly height: number;

  constructor(camera: Phaser.Cameras.Scene2D.Camera, width: number, height: number) {
    this.camera = camera;
    this.width = width;
    this.height = height;
    this.fit();
  }

  /** Match the current screen. */
  fit() {
    const { world, scale } = view;
    this.camera.setOrigin(0, 0).setZoom(scale * world.zoom)
      .setViewport(world.x * scale, world.y * scale, Math.ceil(world.w * world.zoom * scale), Math.ceil(world.h * world.zoom * scale));
  }

  /** Highest the camera can be, for scenery that moves with the climb. */
  get climb() { return Math.max(0, this.height - view.world.h - this.y); }

  follow(x: number, y: number, facing: number, deltaMs: number) {
    this.lead += (LOOK_AHEAD * facing - this.lead) * (1 - Math.exp(-deltaMs / 380));
    const ease = 1 - Math.exp(-deltaMs / 105);
    this.x += (this.targetX(x + this.lead) - this.x) * ease;
    this.y += (this.targetY(y) - this.y) * ease;
    this.apply();
  }

  snap(x: number, y: number) {
    this.lead = 0;
    this.x = this.targetX(x);
    this.y = this.targetY(y);
    this.apply();
  }

  private targetX(x: number) {
    const { w } = view.world, left = this.arena?.left ?? 0, right = this.arena?.right ?? this.width;
    if (right - left <= w) return (left + right - w) / 2;
    return Math.min(right - w, Math.max(left, x - w * 0.46));
  }

  private targetY(y: number) {
    const { h } = view.world, lowest = this.height - h;
    return Math.min(lowest, Math.max(Math.min(0, lowest), y - h * 0.56));
  }

  private apply() {
    // While the camera punches in, keep the middle of the view still.
    const { world, scale } = view, spare = 1 - (world.zoom * scale) / this.camera.zoom;
    this.camera.setScroll(this.x + (world.w * spare) / 2, this.y + (world.h * spare) / 2);
  }
}
