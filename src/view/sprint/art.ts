import type Phaser from 'phaser';

/** Final art, drawn in `art/` and packed by `npm run art`. */
export const ART = 'sprint-art';
export const ROAD = 'sprint-road';
/** Sprites are stored at twice their size on the road. */
export const ART_SCALE = 0.5;

type Step = 0 | 1 | 2 | 3;

export type PropFrame = 'cactus' | 'rock' | 'tyres' | 'bones' | 'wreck' | 'sign';

export type ArtFrame =
  | `soldier${Step}`
  | `raider${Step}`
  | 'carBody'
  | 'carWheel'
  | 'carGun'
  | 'carShadow'
  | 'muzzle'
  | 'puff'
  | PropFrame;

export function loadArt(scene: Phaser.Scene): void {
  scene.load.atlas(ART, 'assets/sprint/sprites.png', 'assets/sprint/sprites.json');
  scene.load.image(ROAD, 'assets/sprint/road.png');
}
