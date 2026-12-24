import type Phaser from 'phaser';

declare global {
  interface Window {
    /** Set only with `?debug=1`, for test scripts and the console. */
    __game?: Phaser.Game;
  }
}

const REFRESH_MS = 500;

/** Registry entry each run writes its seed to, so a run seen here can be replayed with `?seed=`. */
export const RUN_SEED_KEY = 'runSeed';

function countObjects(objects: readonly Phaser.GameObjects.GameObject[]): number {
  return objects.reduce((n, o) => {
    const children = 'list' in o && Array.isArray(o.list) ? countObjects(o.list) : 0;
    return n + 1 + children;
  }, 0);
}

/** Plain DOM, so it shows over every scene and doesn't count itself. */
export function installDebugOverlay(game: Phaser.Game): void {
  window.__game = game;
  const box = document.createElement('pre');
  box.id = 'debug-overlay';
  box.style.cssText =
    'position:fixed;left:4px;bottom:4px;margin:0;padding:2px 5px;font:11px monospace;' +
    'color:#9f9;background:#000a;pointer-events:none;z-index:1';
  document.body.append(box);
  setInterval(() => {
    const scenes = game.scene.getScenes(true);
    const all = scenes.flatMap((s) => s.children.list);
    const visible = all.filter((o) => 'visible' in o && o.visible === true).length;
    box.textContent = [
      `${Math.round(game.loop.actualFps)} fps`,
      `${countObjects(all)} objects, ${visible} shown`,
      `${scenes.map((s) => s.scene.key).join('+')}, last seed ${game.registry.get(RUN_SEED_KEY) ?? '-'}`,
    ].join('\n');
  }, REFRESH_MS);
}
