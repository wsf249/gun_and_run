import type Phaser from 'phaser';
import { ART_SCALE, textureFor, type MenuFrame } from '../art/sheets';

/** How much of each corner keeps its shape, in px as drawn in `art/ui.mjs`. */
const CORNERS = {
  panel: 24,
  panel_teal: 24,
  panel_purple: 24,
  button_teal: 24,
  button_slate: 24,
  button_red: 24,
  button_purple: 24,
  button_off: 24,
  well: 16,
  groove: 27,
  block: 10,
  pill: 9,
} as const satisfies Partial<Record<MenuFrame, number>>;

export type PlateFrame = keyof typeof CORNERS;
export type Plate = Phaser.GameObjects.NineSlice;

/** A plate of any size with its middle at x, y; its corners and bolts are never stretched. */
export function addPlate(scene: Phaser.Scene, frame: PlateFrame, x: number, y: number, width: number, height: number): Plate {
  const corner = CORNERS[frame] / ART_SCALE;
  return scene.add
    .nineslice(x, y, textureFor(frame), frame, width / ART_SCALE, height / ART_SCALE, corner, corner, corner, corner)
    .setScale(ART_SCALE);
}

export function resizePlate(plate: Plate, width: number, height: number): Plate {
  return plate.setSize(width / ART_SCALE, height / ART_SCALE);
}
