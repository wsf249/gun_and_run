import Phaser from 'phaser';
import { getDebugParams } from '../debug/debugParams';
import {
  HERO_SOLDIER_IMAGE_URL,
  HERO_SOLDIER_TEXTURE_KEY,
  HERO_SOLDIER_WALK_IMAGE_URL,
  HERO_SOLDIER_WALK_TEXTURE_KEY,
} from '../game/assets';
import { resolveLoadout } from '../game/run/loadout';
import { loadArt } from '../view/sprint/art';

const SCENE_KEY = 'Boot';
const FIRST_SCENE = { legacy: 'Game', sprint: 'Sprint' } as const;

export class BootScene extends Phaser.Scene {
  constructor() {
    super(SCENE_KEY);
  }

  preload(): void {
    loadArt(this);
    this.load.image(HERO_SOLDIER_TEXTURE_KEY, HERO_SOLDIER_IMAGE_URL);
    this.load.image(HERO_SOLDIER_WALK_TEXTURE_KEY, HERO_SOLDIER_WALK_IMAGE_URL);
  }

  create(): void {
    const debug = getDebugParams();
    const first = debug.skipTo === null ? 'Title' : FIRST_SCENE[debug.skipTo];
    this.scene.start(first, resolveLoadout(debug));
  }
}
