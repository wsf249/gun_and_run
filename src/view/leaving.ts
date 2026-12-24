import Phaser from 'phaser';

/**
 * Calls `onLeave` when the player looks away: tab hidden, window blurred, phone rotated or page
 * closing; also when the graphics chip drops everything and there is nothing to see for a while. Can fire several times in a row. Stops by itself when the scene shuts down.
 */
export function whenPlayerLeaves(scene: Phaser.Scene, onLeave: () => void): void {
  const { HIDDEN, BLUR } = Phaser.Core.Events;
  const { ORIENTATION_CHANGE } = Phaser.Scale.Events;
  const gameEvents = scene.game.events;
  const scale = scene.scale;
  gameEvents.on(HIDDEN, onLeave);
  gameEvents.on(BLUR, onLeave);
  scale.on(ORIENTATION_CHANGE, onLeave);
  window.addEventListener('pagehide', onLeave);
  scene.game.canvas.addEventListener('webglcontextlost', onLeave);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    gameEvents.off(HIDDEN, onLeave);
    gameEvents.off(BLUR, onLeave);
    scale.off(ORIENTATION_CHANGE, onLeave);
    window.removeEventListener('pagehide', onLeave);
    scene.game.canvas.removeEventListener('webglcontextlost', onLeave);
  });
}
