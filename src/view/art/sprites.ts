import Phaser from 'phaser';
import { ObjectPool } from '../../util/ObjectPool';
import { ART_SCALE, textureFor, type ArtFrame, type RunFrame } from './sheets';
import { DIGITS } from './digits';
import type { Light } from './looks';
import { COLORS } from './palette';

export type Sprite = Phaser.GameObjects.Image;
export type Digits = Phaser.GameObjects.BitmapText;

/** A drawing from `art/`, at its normal size. */
export function addArt(scene: Phaser.Scene, frame: ArtFrame, depth: number): Sprite {
  return scene.add.image(0, 0, textureFor(frame), frame).setDepth(depth).setScale(ART_SCALE);
}

/** Drops the shadow of something whose middle is at x, y; `scaleX` and `scaleY` fit the shadow to it. */
export function castShadow(shadow: Sprite, x: number, y: number, light: Light, scaleX: number, scaleY = scaleX): Sprite {
  const width = shadow.width * ART_SCALE * scaleX;
  const reach = light.reach * scaleY;
  return shadow
    .setPosition(x + light.dx * scaleY + reach / 2, y + light.dy * scaleY)
    .setScale(ART_SCALE * scaleX * (1 + reach / width), ART_SCALE * scaleY)
    .setAlpha(light.alpha);
}

/** Changes the drawing; most frames it is the same one, and looking it up costs more than comparing. */
export function showFrame(sprite: Sprite, frame: string): Sprite {
  return sprite.frame.name === frame ? sprite : sprite.setFrame(frame, false, false);
}

/** Colours a drawing as usual, or with a cold light while it is stunned or slowed. */
export function tintBy(sprite: Sprite, chilled: boolean, tint: number = COLORS.white): void {
  const { ADD, MULTIPLY } = Phaser.TintModes;
  sprite.setTint(chilled ? COLORS.chill : tint).setTintMode(chilled ? ADD : MULTIPLY);
}

/** A plain rectangle cut from the run sheet, so it batches with everything else. */
export function addFill(scene: Phaser.Scene, color: number, depth: number): Sprite {
  return addArt(scene, 'fill', depth).setTint(color);
}

export function addDigits(scene: Phaser.Scene, size: number, depth: number): Digits {
  return scene.add.bitmapText(0, 0, DIGITS, '', size).setOrigin(0.5).setDepth(depth);
}

/** Changing a bitmap text rebuilds it, so skip that when nothing changed. */
export function setDigits(label: Digits, text: string): void {
  if (label.text !== text) label.setText(text);
}

/** Any number of one kind of sprite, set out anew every frame: `start`, `next` for each, `finish`. */
export class Stamps {
  private readonly sprites: Sprite[] = [];
  private used = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly frame: RunFrame,
    private readonly depth: number,
  ) {}

  start(): void {
    this.used = 0;
  }

  next(): Sprite {
    const sprite = (this.sprites[this.used] ??= addArt(this.scene, this.frame, this.depth));
    this.used += 1;
    return sprite.setVisible(true);
  }

  finish(): void {
    for (let i = this.used; i < this.sprites.length; i++) this.sprites[i]!.setVisible(false);
  }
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
