import type Phaser from 'phaser';
import type { LookId } from '../../sim/modes/types';
import { FRAMES, type PROPS } from './frames';

/** Final art, drawn in `art/` and packed by `npm run art`. */
export type SheetName = keyof typeof FRAMES;
export type RunFrame = (typeof FRAMES)['run'][number];
export type BossFrame = (typeof FRAMES)['elites' | 'overlord'][number];
export type MenuFrame = (typeof FRAMES)['menu'][number];
export type ArtFrame = RunFrame | BossFrame | MenuFrame;
export type PropFrame = (typeof PROPS)[LookId][number];

/** Sprites are stored at twice their size on the road. */
export const ART_SCALE = 0.5;

const FOLDER = 'assets/art';
const textureOf = (sheet: SheetName): string => `art-${sheet}`;
/** Holds everything a run always needs, so a whole crowded road draws in one batch. */
export const RUN_ART = textureOf('run');
export const roadTexture = (look: LookId): string => `road-${look}`;
export const propsTexture = (look: LookId): string => `props-${look}`;

const TEXTURE_OF: ReadonlyMap<ArtFrame, string> = new Map(
  (Object.keys(FRAMES) as SheetName[]).flatMap((sheet) =>
    FRAMES[sheet].map((frame): [ArtFrame, string] => [frame, textureOf(sheet)]),
  ),
);

/** The texture a frame is on. Frame names are never reused between sheets. */
export function textureFor(frame: ArtFrame): string {
  return TEXTURE_OF.get(frame)!;
}

const asked = new Set<string>();

/** Whether something a scene asked for has not come, or came as something that is no picture. */
export const isArtMissing = (scene: Phaser.Scene): boolean => [...asked].some((key) => !scene.textures.exists(key));

function loadAtlas(scene: Phaser.Scene, key: string, file: string): void {
  asked.add(key);
  if (!scene.textures.exists(key)) scene.load.atlas(key, `${FOLDER}/${file}.webp`, `${FOLDER}/${file}.json`);
}

/** Call from a scene's `preload` for each sheet it draws from; loaded sheets are kept. */
export function loadSheet(scene: Phaser.Scene, sheet: SheetName): void {
  loadAtlas(scene, textureOf(sheet), sheet);
}

/** The road and roadside of one look. */
export function loadLook(scene: Phaser.Scene, look: LookId): void {
  loadAtlas(scene, propsTexture(look), `props-${look}`);
  asked.add(roadTexture(look));
  if (!scene.textures.exists(roadTexture(look))) scene.load.image(roadTexture(look), `${FOLDER}/road-${look}.webp`);
}
