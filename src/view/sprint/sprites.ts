import type Phaser from 'phaser';
import { ObjectPool } from '../../util/ObjectPool';
import { ART, ART_SCALE, type ArtFrame } from './art';
import { DIGITS, SHEET, type Frame } from './sheet';

export type Sprite = Phaser.GameObjects.Image;
export type Digits = Phaser.GameObjects.BitmapText;

export function addSprite(scene: Phaser.Scene, frame: Frame, depth: number): Sprite {
  return scene.add.image(0, 0, SHEET, frame).setDepth(depth);
}

/** A drawing from `art/`, at its normal size. */
export function addArt(scene: Phaser.Scene, frame: ArtFrame, depth: number): Sprite {
  return scene.add.image(0, 0, ART, frame).setDepth(depth).setScale(ART_SCALE);
}

/** A plain rectangle cut from the shared sheet, so it batches with everything else. */
export function addFill(scene: Phaser.Scene, color: number, depth: number): Sprite {
  return addSprite(scene, 'fill', depth).setTint(color);
}

export function addDigits(scene: Phaser.Scene, size: number, depth: number): Digits {
  return scene.add.bitmapText(0, 0, DIGITS, '', size).setOrigin(0.5).setDepth(depth);
}

/** Changing a bitmap text rebuilds it, so skip that when nothing changed. */
export function setDigits(label: Digits, text: string): void {
  if (label.text !== text) label.setText(text);
}

/** Pool for anything that can be shown and hidden as a whole. */
export function hiddenPool<T extends { setVisible(on: boolean): unknown; destroy(): void }>(
  create: () => T,
): ObjectPool<T> {
  return new ObjectPool<T>({
    create,
    onRelease: (item) => void item.setVisible(false),
    destroy: (item) => item.destroy(),
  });
}

/**
 * Keeps one pooled view per living sim object: `show` runs every frame for each, `gone` when an
 * object has left the list.
 */
export class KeyedViews<S extends { readonly id: number }, V> {
  private readonly shown = new Map<number, V>();
  private readonly seen = new Set<number>();

  constructor(
    private readonly make: (item: S) => V,
    private readonly show: (view: V, item: S) => void,
    private readonly gone: (view: V) => void,
  ) {}

  get(id: number): V | undefined {
    return this.shown.get(id);
  }

  sync(items: readonly S[]): void {
    this.seen.clear();
    for (const item of items) {
      this.seen.add(item.id);
      let view = this.shown.get(item.id);
      if (view === undefined) {
        view = this.make(item);
        this.shown.set(item.id, view);
      }
      this.show(view, item);
    }
    for (const [id, view] of this.shown) {
      if (this.seen.has(id)) continue;
      this.shown.delete(id);
      this.gone(view);
    }
  }
}
