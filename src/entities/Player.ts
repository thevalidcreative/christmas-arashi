import Phaser from 'phaser';
import { PLAYER_BODY, PLAYER_TUNING } from '../config/tuning.ts';
import type { DamageResult } from '../logic/Health.ts';
import { PlayerController, type BodySense, type PlayerEvent } from '../logic/PlayerController.ts';
import { saves } from '../core/save.ts';
import type { Level } from '../logic/Level.ts';
import type { Cues } from '../systems/Cues.ts';
import type { PlayerInput } from '../systems/PlayerInput.ts';
import type { Box } from '../world/Targets.ts';
import { PlayerView } from './PlayerView.ts';

/** What the world does to the player this step. */
export interface Surroundings { grip: number; wind: number; carried: boolean; prey: { dx: number; dy: number } | null }

/**
 * Connects the rules (controller), Arcade Physics (hull) and artwork (view).
 * The hull is an invisible zone, so scaling, flipping or replacing the sprite
 * can never change how the player collides.
 */
export class Player {
  readonly controller = new PlayerController(PLAYER_TUNING, saves().data.skills);
  readonly hull: Phaser.GameObjects.Zone;
  readonly body: Phaser.Physics.Arcade.Body;
  readonly view: PlayerView;
  /** Reused every step rather than allocated. */
  private readonly reach: Box = { left: 0, right: 0, top: 0, bottom: 0 };
  private readonly sense: Required<BodySense> = { vx: 0, vy: 0, onFloor: false, grip: 1, wind: 0, wall: 0, prey: null };
  private readonly level: Level;
  private readonly scene: Phaser.Scene;
  private readonly input: PlayerInput;
  private readonly onEvent: (event: PlayerEvent) => void;

  constructor(scene: Phaser.Scene, level: Level, input: PlayerInput, cues: Cues, x: number, feetY: number, onEvent: (event: PlayerEvent) => void) {
    this.scene = scene;
    this.level = level;
    this.input = input;
    this.onEvent = onEvent;
    this.hull = scene.add.zone(x, feetY - PLAYER_BODY.height / 2, PLAYER_BODY.width, PLAYER_BODY.height);
    scene.physics.add.existing(this.hull);
    this.body = this.hull.body as Phaser.Physics.Arcade.Body;
    this.view = new PlayerView(scene, cues);
  }

  get isDead() { return this.controller.health.isDead; }

  /** World area the sword covers, or null when it is not dangerous. */
  get blade(): Box | null {
    if (!this.controller.isAttackActive) return null;
    const { offsetX, offsetY, width, height } = PLAYER_TUNING.attack.hitbox;
    const { center } = this.body, { reach } = this;
    reach.left = this.controller.facing > 0 ? center.x + offsetX : center.x - offsetX - width;
    reach.right = reach.left + width;
    reach.top = center.y + offsetY;
    reach.bottom = reach.top + height;
    return reach;
  }

  takeDamage(amount: number, sourceX: number): DamageResult {
    return this.controller.takeDamage(amount, this.body.center.x, sourceX);
  }

  /** Come back to life with full health. */
  respawn(x: number, feetY: number) {
    this.controller.reset();
    this.input.clear();
    this.body.reset(x, feetY - PLAYER_BODY.height / 2);
  }

  /** Run the rules for one physics step, after collisions. */
  step(dt: number, around: Surroundings) {
    const { body, controller, sense } = this;
    sense.vx = body.velocity.x;
    sense.vy = body.velocity.y;
    sense.onFloor = body.blocked.down || body.touching.down || around.carried;
    sense.grip = around.grip;
    sense.wind = around.wind;
    sense.wall = this.level.wallBeside(body.left, body.right, body.top, body.bottom);
    sense.prey = around.prey;
    const command = controller.step(dt, this.input.consume(), sense);
    body.setVelocity(command.vx, command.vy);
    body.setGravityY(command.gravity - this.scene.physics.world.gravity.y);
    for (const event of controller.drainEvents()) {
      this.view.onEvent(event, body.center.x, body.bottom, controller.facing);
      this.onEvent(event);
    }
  }

  syncView(deltaMs: number) {
    const { body } = this;
    this.view.sync(this.controller, body.center.x, body.bottom, body.velocity.x, body.velocity.y, this.sense.wind, deltaMs);
  }
}
