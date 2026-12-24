import Phaser from 'phaser';

/** Freezes physics and animation for an instant so hits feel heavy. */
export class HitStop {
  private left = 0;
  private readonly scene: Phaser.Scene;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    // Animations are shared by the whole game, so never leave them paused.
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.anims.resumeAll());
  }

  trigger(seconds: number) {
    this.left = Math.max(this.left, seconds * 1000);
    this.scene.physics.world.pause();
    this.scene.anims.pauseAll();
  }

  update(deltaMs: number) {
    if (this.left <= 0) return;
    this.left -= deltaMs;
    if (this.left > 0) return;
    this.scene.physics.world.resume();
    this.scene.anims.resumeAll();
  }
}
