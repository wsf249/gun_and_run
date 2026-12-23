import Phaser from 'phaser';
import { ROAD_HALF_WIDTH, clamp } from '../../sim/geometry';
import { LOGICAL_WIDTH } from '../layout';
import { fingerX } from '../viewport';

const { KeyCodes } = Phaser.Input.Keyboard;

/** Road units per logical pixel of thumb travel. A little over 1, so crossing the road is easy. */
const DRAG_GAIN = 1.25;
const KEY_SPEED = 780;

/**
 * Relative drag: the car moves by how far the finger moves and never jumps to it. The target is
 * kept on the road, so turning back at the edge responds at once.
 *
 * On a wide screen the game is only a strip in the middle, so a drag may begin beside it or wander
 * off it. The engine hears moves on the canvas only, which is why those come from the page itself.
 */
export class DragSteering {
  private target = 0;
  /** `touch` is null for a mouse. */
  private finger: { readonly id: number; readonly touch: number | null; lastX: number } | null = null;
  private readonly left: readonly Phaser.Input.Keyboard.Key[];
  private readonly right: readonly Phaser.Input.Keyboard.Key[];

  private readonly reach: number;

  constructor(
    private readonly scene: Phaser.Scene,
    carHalfWidth: number,
  ) {
    this.reach = ROAD_HALF_WIDTH - carHalfWidth;
    const key = (code: number): Phaser.Input.Keyboard.Key => scene.input.keyboard!.addKey(code);
    this.left = [key(KeyCodes.A), key(KeyCodes.LEFT)];
    this.right = [key(KeyCodes.D), key(KeyCodes.RIGHT)];
    for (const down of ['pointerdown', 'pointerdownoutside']) scene.input.on(down, (pointer: Phaser.Input.Pointer) => this.follow(pointer));
    const mouse = ({ clientX, buttons }: MouseEvent): void => {
      if (buttons !== 0) this.move(null, clientX);
    };
    const touches = (event: TouchEvent): void => {
      for (const { identifier, clientX } of Array.from(event.changedTouches)) this.move(identifier, clientX);
    };
    window.addEventListener('mousemove', mouse);
    window.addEventListener('touchmove', touches, { passive: true });
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      window.removeEventListener('mousemove', mouse);
      window.removeEventListener('touchmove', touches);
    });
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
    // The same one again means that its lifting was never heard, as happens outside the window.
    if (this.finger !== null && this.finger.id !== pointer.id) return;
    this.finger = { id: pointer.id, touch: pointer.wasTouch ? pointer.identifier : null, lastX: fingerX(pointer) };
  }

  private move(touch: number | null, clientX: number): void {
    if (this.finger === null || this.finger.touch !== touch) return;
    const { left, width } = this.scene.game.canvas.getBoundingClientRect();
    const x = ((clientX - left) * LOGICAL_WIDTH) / width;
    this.steerBy((x - this.finger.lastX) * DRAG_GAIN);
    this.finger.lastX = x;
  }

  private steerBy(distance: number): void {
    this.target = clamp(this.target + distance, -this.reach, this.reach);
  }
}
