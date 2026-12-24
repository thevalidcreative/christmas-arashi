import Phaser from 'phaser';
import type { PlayerIntent } from '../logic/PlayerController.ts';
import { UiEvent } from '../ui/device.ts';

const { KeyCodes } = Phaser.Input.Keyboard;

const BINDINGS = {
  left: [KeyCodes.LEFT, KeyCodes.A],
  right: [KeyCodes.RIGHT, KeyCodes.D],
  jump: [KeyCodes.SPACE, KeyCodes.UP, KeyCodes.W],
  attack: [KeyCodes.J, KeyCodes.X],
  throw: [KeyCodes.K, KeyCodes.C],
  dash: [KeyCodes.L, KeyCodes.SHIFT, KeyCodes.V],
  cloak: [KeyCodes.Q, KeyCodes.U],
  storm: [KeyCodes.E, KeyCodes.I],
};

export type Action = keyof typeof BINDINGS;

/**
 * Turns devices into player intent. Presses are remembered until a physics step
 * reads them, so quick taps are never lost between frames. Touch buttons send
 * the same actions through game events.
 */
export class PlayerInput {
  private readonly held: Record<Action, Set<string>> = {
    left: new Set(), right: new Set(), jump: new Set(), attack: new Set(), throw: new Set(), dash: new Set(), cloak: new Set(), storm: new Set(),
  };
  private readonly pressed = new Set<Action>();
  private readonly intent: PlayerIntent = { moveX: 0, jumpPressed: false, jumpHeld: false, attackPressed: false, throwPressed: false, dashPressed: false, cloakPressed: false, stormPressed: false };
  private lastDirection: -1 | 1 = 1;

  constructor(scene: Phaser.Scene) {
    const keyboard = scene.input.keyboard;
    if (keyboard) {
      for (const action of Object.keys(BINDINGS) as Action[]) {
        for (const code of BINDINGS[action]) {
          const key = keyboard.addKey(code);
          key.on('down', () => this.press(action, `key${code}`));
          key.on('up', () => this.release(action, `key${code}`));
        }
      }
    }
    // A key released while the game is paused or unfocused never reports it.
    const forget = () => {
      this.clear();
      keyboard?.resetKeys();
    };
    const press = (action: Action) => this.press(action, 'touch');
    const release = (action: Action) => this.release(action, 'touch');
    const { events } = scene.game;
    events.on(Phaser.Core.Events.BLUR, forget);
    events.on(UiEvent.PRESS, press);
    events.on(UiEvent.RELEASE, release);
    scene.events.on(Phaser.Scenes.Events.RESUME, forget);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      events.off(Phaser.Core.Events.BLUR, forget);
      events.off(UiEvent.PRESS, press);
      events.off(UiEvent.RELEASE, release);
      scene.events.off(Phaser.Scenes.Events.RESUME, forget);
    });
  }

  press(action: Action, source: string) {
    this.held[action].add(source);
    this.pressed.add(action);
    if (action === 'left') this.lastDirection = -1;
    if (action === 'right') this.lastDirection = 1;
  }

  release(action: Action, source: string) {
    this.held[action].delete(source);
  }

  clear() {
    for (const sources of Object.values(this.held)) sources.clear();
    this.pressed.clear();
  }

  /** Read the current intent and forget one-off presses. */
  consume(): PlayerIntent {
    const left = this.held.left.size > 0;
    const right = this.held.right.size > 0;
    const { intent } = this;
    intent.moveX = left && right ? this.lastDirection : left ? -1 : right ? 1 : 0;
    intent.jumpPressed = this.pressed.has('jump');
    intent.jumpHeld = this.held.jump.size > 0;
    intent.attackPressed = this.pressed.has('attack');
    intent.throwPressed = this.pressed.has('throw');
    intent.dashPressed = this.pressed.has('dash');
    intent.cloakPressed = this.pressed.has('cloak');
    intent.stormPressed = this.pressed.has('storm');
    this.pressed.clear();
    return intent;
  }
}
