import Phaser from 'phaser';
import { getDebugParams } from '../debug/debugParams';
import {
  HERO_SOLDIER_IMAGE_URL,
  HERO_SOLDIER_TEXTURE_KEY,
  HERO_SOLDIER_WALK_IMAGE_URL,
  HERO_SOLDIER_WALK_TEXTURE_KEY,
} from '../game/assets';
import { resolveLoadout } from '../game/run/loadout';
import { loadSheet } from '../view/sprint/art';
import type { RunSetup } from './RunScene';

const SCENE_KEY = 'Boot';

export class BootScene extends Phaser.Scene {
  constructor() {
    super(SCENE_KEY);
  }

  preload(): void {
    loadSheet(this, 'run');
    this.load.image(HERO_SOLDIER_TEXTURE_KEY, HERO_SOLDIER_IMAGE_URL);
    this.load.image(HERO_SOLDIER_WALK_TEXTURE_KEY, HERO_SOLDIER_WALK_IMAGE_URL);
  }

  create(): void {
    const debug = getDebugParams();
    if (debug.gallery) {
      // Not part of the game, so nobody else downloads it.
      void import('./GalleryScene').then(({ GalleryScene }) => this.scene.add('Gallery', GalleryScene, true));
      return;
    }
    const loadout = resolveLoadout(debug);
    if (debug.skipTo === null) this.scene.start('Title', loadout);
    else if (debug.skipTo === 'legacy') this.scene.start('Game', loadout);
    else this.scene.start('Run', { ...loadout, mode: debug.skipTo, ...(debug.stage === null ? {} : { stage: debug.stage }) } satisfies RunSetup);
  }
}
