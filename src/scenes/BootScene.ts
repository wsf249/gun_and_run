import Phaser from 'phaser';
import { getDebugParams } from '../debug/debugParams';
import {
  HERO_SOLDIER_IMAGE_URL,
  HERO_SOLDIER_TEXTURE_KEY,
  HERO_SOLDIER_WALK_IMAGE_URL,
  HERO_SOLDIER_WALK_TEXTURE_KEY,
} from '../game/assets';
import { resolveLoadout } from '../game/run/loadout';

const SCENE_KEY = 'Boot';

export class BootScene extends Phaser.Scene {
  constructor() {
    super(SCENE_KEY);
  }

  preload(): void {
    this.load.image(HERO_SOLDIER_TEXTURE_KEY, HERO_SOLDIER_IMAGE_URL);
    this.load.image(HERO_SOLDIER_WALK_TEXTURE_KEY, HERO_SOLDIER_WALK_IMAGE_URL);
  }

  create(): void {
    const debug = getDebugParams();
    this.scene.start(debug.skipToRun ? 'Game' : 'Title', resolveLoadout(debug));
  }
}
