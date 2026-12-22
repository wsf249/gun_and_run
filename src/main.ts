import Phaser from 'phaser';
import { installDebugOverlay } from './debug/debugOverlay';
import { getDebugParams } from './debug/debugParams';
import { BootScene } from './scenes/BootScene';
import { GameScene } from './scenes/GameScene';
import { SprintScene } from './scenes/SprintScene';
import { StoreScene } from './scenes/StoreScene';
import { TitleScene } from './scenes/TitleScene';
import { initLayout, watchViewport } from './view/viewport';

const { width, height } = initLayout();

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'app',
  backgroundColor: '#0f0f14',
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
  scene: [BootScene, TitleScene, GameScene, SprintScene, StoreScene],
};

const game = new Phaser.Game(config);
watchViewport(game);
if (getDebugParams().overlay) {
  installDebugOverlay(game);
}
