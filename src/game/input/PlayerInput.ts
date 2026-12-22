import Phaser from 'phaser';

const { JustDown, KeyCodes } = Phaser.Input.Keyboard;

/** Pointer closer than this to the hero counts as standing still. */
const POINTER_DEADZONE_PX = 4;

export type DraftKey = 0 | 1 | 2 | 'reroll';

/** Keyboard and pointer for a run: A/D, arrows, drag, ESC and the draft hotkeys. */
export class PlayerInput {
  private readonly left: readonly Phaser.Input.Keyboard.Key[];
  private readonly right: readonly Phaser.Input.Keyboard.Key[];
  private readonly pauseKey: Phaser.Input.Keyboard.Key;
  private readonly draftKeys: readonly (readonly [Phaser.Input.Keyboard.Key, DraftKey])[];
  private dragging = false;

  constructor(private readonly scene: Phaser.Scene) {
    const key = (code: number): Phaser.Input.Keyboard.Key => scene.input.keyboard!.addKey(code);
    this.left = [key(KeyCodes.A), key(KeyCodes.LEFT)];
    this.right = [key(KeyCodes.D), key(KeyCodes.RIGHT)];
    this.pauseKey = key(KeyCodes.ESC);
    this.draftKeys = [
      [key(KeyCodes.ONE), 0],
      [key(KeyCodes.TWO), 1],
      [key(KeyCodes.THREE), 2],
      [key(KeyCodes.R), 'reroll'],
    ];
    scene.input.on('pointerdown', () => {
      this.dragging = true;
    });
    scene.input.on('pointerup', () => this.cancelDrag());
  }

  /** Forget a held pointer, so play never resumes chasing a finger that has since lifted. */
  cancelDrag(): void {
    this.dragging = false;
  }

  pausePressed(): boolean {
    return JustDown(this.pauseKey);
  }

  takeDraftKey(): DraftKey | null {
    return this.draftKeys.find(([key]) => JustDown(key))?.[1] ?? null;
  }

  /** New hero x after moving at most `maxStep` per input source. */
  moveFrom(x: number, maxStep: number): number {
    let next = x + this.keyDirection() * maxStep;
    const target = this.dragTargetX();
    if (target !== null) {
      next += Phaser.Math.Clamp(target - next, -maxStep, maxStep);
    }
    return next;
  }

  wantsToMove(x: number): boolean {
    const target = this.dragTargetX();
    return (
      this.anyDown(this.left) ||
      this.anyDown(this.right) ||
      (target !== null && Math.abs(target - x) > POINTER_DEADZONE_PX)
    );
  }

  private keyDirection(): number {
    return Number(this.anyDown(this.right)) - Number(this.anyDown(this.left));
  }

  private dragTargetX(): number | null {
    const pointer = this.scene.input.activePointer;
    return this.dragging && pointer.isDown ? pointer.worldX : null;
  }

  private anyDown(keys: readonly Phaser.Input.Keyboard.Key[]): boolean {
    return keys.some((k) => k.isDown);
  }
}
