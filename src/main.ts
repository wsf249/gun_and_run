import Phaser from 'phaser';
import { installDebugOverlay } from './debug/debugOverlay';
import { getDebugParams } from './debug/debugParams';
import { keepOffline, takeUpdate } from './offline';
import { watchOtherTabs } from './save/session';
import { BootScene } from './scenes/BootScene';
import { GarageScene } from './scenes/GarageScene';
import { MapScene } from './scenes/MapScene';
import { RunScene } from './scenes/RunScene';
import { StoreScene } from './scenes/StoreScene';
import { SCENES } from './scenes/keys';
import { UpgradesScene } from './scenes/UpgradesScene';
import { installSound } from './sound';
import { watchBackButton } from './view/ui/browserBack';
import { loadFont } from './view/ui/font';
import { startPicture } from './view/quality';
import { initLayout, watchViewport } from './view/viewport';

let game: Phaser.Game | null = null;

/** A page around the game may only be made to give up the keyboard by a tap. */
const framed = window.parent !== window;

async function start(): Promise<void> {
  await takeUpdate(() => game?.scene.isActive(SCENES.run) === true);
  void loadFont();
  installSound();
  watchOtherTabs();
  const { width, height } = initLayout();
  game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'app',
    backgroundColor: '#232a32',
    autoFocus: !framed,
    scale: {
      mode: Phaser.Scale.FIT,
      /**
       * `NO_CENTER` on purpose: the host page (`index.html`) centers `#app` with
       * flexbox. Adding `CENTER_BOTH` here would make Phaser set an inline
       * `margin-left` on the canvas, which the flex layout then *adds* on top of
       * its own centering — pushing the whole game to the right and desyncing
       * pointer/hit-area math against the rendered button positions.
       */
      autoCenter: Phaser.Scale.NO_CENTER,
      width,
      height,
      /** Keep input aligned when the window resizes (dvh / zoom / devtools). */
      resizeInterval: 100,
    },
    input: {
      keyboard: true,
      activePointers: 3,
    },
    // A file that fails is tried twice more; then the player is asked. A stalled one counts as failed.
    loader: { maxRetries: 2, timeout: 45_000 },
    // The game brings its own sound; Phaser's would open a second audio context.
    audio: { noAudio: true },
    scene: [BootScene, GarageScene, MapScene, UpgradesScene, StoreScene, RunScene],
  });
  watchViewport(game);
  watchBackButton();
  startPicture(game);
  if (getDebugParams().overlay) installDebugOverlay(game);
  if (framed) window.addEventListener('pointerup', () => window.focus());
  keepOffline();
}

void start();
