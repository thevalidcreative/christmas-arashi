import Phaser from 'phaser';
import { DEPTH, FX_DENSITY } from '../config/art.ts';
import type { LevelInfo } from '../levels/catalog.ts';
import { TILE, type Level } from '../logic/Level.ts';
import { GROUND_CHUNK, groundKey, type GroundArt } from '../systems/assets.ts';

/** The painted ground, its glowing lights, and the invisible grid that physics uses. */
export class Ground {
  readonly collision: Phaser.Tilemaps.TilemapLayer;
  private readonly pieces: Phaser.GameObjects.Image[] = [];
  private readonly lights: { image: Phaser.GameObjects.Image; phase: number; base: number }[];
  private time = 0;

  constructor(scene: Phaser.Scene, info: LevelInfo, level: Level) {
    const art: GroundArt = scene.cache.json.get(`map-${info.id}`);
    for (let i = 0; i < art.chunks; i++) {
      this.pieces.push(scene.add.image(i * GROUND_CHUNK, 0, groundKey(info.id, i)).setOrigin(0).setScale(1 / art.density).setDepth(DEPTH.ground));
    }
    // Below the painted ground, for when the camera shakes.
    scene.add.rectangle(-60, level.height * TILE - 1, level.width * TILE + 120, 90, 0x04060f).setOrigin(0).setDepth(DEPTH.ground);
    this.lights = art.lights.map(([x, y, tint, size], i) => ({
      phase: i * 1.7, base: size > 1.2 ? 0.5 : 0.6,
      image: scene.add.image(x, y, 'fx', 'glow').setBlendMode(Phaser.BlendModes.ADD).setTint(tint).setScale((size * 0.62) / FX_DENSITY * 1.5).setDepth(DEPTH.glow),
    }));

    const data = Array.from({ length: level.height }, (_, y) => Array.from({ length: level.width }, (_, x) => (level.solid(x, y) ? 0 : level.platform(x, y) ? 1 : -1)));
    const map = scene.make.tilemap({ data, tileWidth: TILE, tileHeight: TILE });
    this.collision = map.createLayer(0, map.addTilesetImage('grid', 'vignette', TILE, TILE)!, 0, 0) as Phaser.Tilemaps.TilemapLayer;
    this.collision.setVisible(false).setCollision([0, 1]);
    this.collision.forEachTile((tile) => { if (tile.index === 1) tile.setCollision(false, false, true, false); });
  }

  update(deltaMs: number, left: number, right: number) {
    this.time += deltaMs / 1000;
    this.pieces.forEach((piece, i) => piece.setVisible((i + 1) * GROUND_CHUNK > left - 8 && i * GROUND_CHUNK < right + 8));
    for (const { image, phase, base } of this.lights) {
      const seen = image.x > left - 90 && image.x < right + 90;
      image.setVisible(seen);
      if (seen) image.setAlpha(base + 0.06 * Math.sin(this.time * 9 + phase) + 0.07 * Math.sin(this.time * 2.3 + phase * 2));
    }
  }

  /** Lets bodies pass up through one-way platforms and land only from above. */
  static oneWay: Phaser.Types.Physics.Arcade.ArcadePhysicsCallback = (object, tile) => {
    const t = tile as Phaser.Tilemaps.Tile;
    if (t.index !== 1) return true;
    const body = (object as Phaser.Types.Physics.Arcade.GameObjectWithBody).body as Phaser.Physics.Arcade.Body;
    return body.prev.y + body.height <= t.pixelY + 1;
  };
}
