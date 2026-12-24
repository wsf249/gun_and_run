import Phaser from 'phaser';
import { getCar, type CarId } from '../../sim/content/cars';
import { CAR_RIGS } from '../art/rigs';
import { ART_SCALE } from '../art/sheets';
import { addArt, type Sprite } from '../art/sprites';

/** A car standing still, put together from its rig: for panels, where nothing drives. */
export class CarPicture extends Phaser.GameObjects.Container {
  constructor(scene: Phaser.Scene, x: number, y: number, id: CarId, size: number) {
    super(scene, x, y);
    scene.add.existing(this);
    const { body, wheels, gun } = CAR_RIGS[id];
    const { barrels, barrelSpacing } = getCar(id).gun;
    const put = (frame: Parameters<typeof addArt>[1], px: number, py: number): Sprite => addArt(scene, frame, 0).setScale(ART_SCALE).setPosition(px, py);
    const guns = Array.from({ length: gun.perBarrel ? barrels : 1 }, (_, i, all = gun.perBarrel ? barrels : 1) => put(gun.frames[0]!, (i - (all - 1) / 2) * barrelSpacing, gun.y));
    const parts = [...wheels.map((wheel) => put(wheel.frame, wheel.x, wheel.y)), put(body, 0, 0), ...guns];
    this.add(parts).setScale(size);
  }
}
