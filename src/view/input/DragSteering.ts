import Phaser from 'phaser';
import { clampToRoad } from '../../sim/run/Car';

const { KeyCodes } = Phaser.Input.Keyboard;

/** Road units per logical pixel of thumb travel. A little over 1, so crossing the road is easy. */
const DRAG_GAIN = 1.25;
const KEY_SPEED = 780;

/**
 * Relative drag: the car moves by how far the finger moves and never jumps to it. The target is
 * kept on the road, so turning back at the edge responds at once.
 */
export class DragSteering {
  private target = 0;
  private finger: { readonly id: number; lastX: number } | null = null;
  private readonly left: readonly Phaser.Input.Keyboard.Key[];
  private readonly right: readonly Phaser.Input.Keyboard.Key[];
  /** Set once the player has steered at all, to retire the hint. */
  hasSteered = false;

  constructor(scene: Phaser.Scene) {
    const key = (code: number): Phaser.Input.Keyboard.Key => scene.input.keyboard!.addKey(code);
    this.left = [key(KeyCodes.A), key(KeyCodes.LEFT)];
    this.right = [key(KeyCodes.D), key(KeyCodes.RIGHT)];
    scene.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => this.follow(pointer));
    scene.input.on('pointermove', (pointer: Phaser.Input.Pointer) => this.move(pointer));
    const lift = (pointer: Phaser.Input.Pointer): void => {
      if (pointer.id === this.finger?.id) this.release();
    };
    scene.input.on('pointerup', lift);
    scene.input.on('pointerupoutside', lift);
  }

  get targetX(): number {
    return this.target;
  }

  /** Forget a held finger; it has to touch again before it steers. */
  release(): void {
    this.finger = null;
  }

  updateKeys(dtMs: number): void {
    const down = (keys: readonly Phaser.Input.Keyboard.Key[]): boolean => keys.some((k) => k.isDown);
    const direction = Number(down(this.right)) - Number(down(this.left));
    if (direction !== 0) this.steerBy((direction * KEY_SPEED * dtMs) / 1000);
  }

  private follow(pointer: Phaser.Input.Pointer): void {
    this.finger ??= { id: pointer.id, lastX: pointer.x };
  }

  private move(pointer: Phaser.Input.Pointer): void {
    if (!pointer.isDown || this.finger === null || this.finger.id !== pointer.id) return;
    this.steerBy((pointer.x - this.finger.lastX) * DRAG_GAIN);
    this.finger.lastX = pointer.x;
  }

  private steerBy(distance: number): void {
    if (distance !== 0) this.hasSteered = true;
    this.target = clampToRoad(this.target + distance);
  }
}
