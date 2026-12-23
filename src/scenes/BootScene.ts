import Phaser from 'phaser';
import { getDebugParams } from '../debug/debugParams';
import { getSave } from '../save/session';
import { loadSheet } from '../view/art/sheets';
import { behindDoors } from '../view/ui/curtain';
import { loadFont } from '../view/ui/font';
import { SCENES } from './keys';
import type { RunSetup } from './RunScene';

/** Loads what every screen needs, then opens the garage, or the road for someone new. */
export class BootScene extends Phaser.Scene {
  constructor() {
    super(SCENES.boot);
  }

  preload(): void {
    behindDoors(this, false);
    loadSheet(this, 'run');
    loadSheet(this, 'menu');
  }

  create(): void {
    void loadFont().then(() => this.leave());
  }

  private leave(): void {
    const { gallery, play, stage } = getDebugParams();
    if (gallery !== null) {
      // Not part of the game, so nobody else downloads it.
      void import('./GalleryScene').then(({ GalleryScene }) => {
        this.scene.add(SCENES.gallery, GalleryScene, true);
        this.scene.stop();
      });
      return;
    }
    if (play !== null) this.scene.start(SCENES.run, { mode: play, ...(stage === null ? {} : { stage }) } satisfies RunSetup);
    else if (getSave().data.started) this.scene.start(SCENES.garage);
    else this.scene.start(SCENES.run, { mode: 'campaign', stage: 1 } satisfies RunSetup);
  }
}
