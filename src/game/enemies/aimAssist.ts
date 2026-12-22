import { aimAssistBandMinY } from '../constants';
import type { AimTarget } from '../weapons/runtime';
import type { ActiveEnemyInstance } from './EnemyManager';

/** Nearest enemy in the bottom band of the road, or null to shoot straight ahead. */
export function findAimAssistTarget(
  enemies: readonly ActiveEnemyInstance[],
  muzzleX: number,
  muzzleY: number,
): AimTarget | null {
  const bandMinY = aimAssistBandMinY();
  let best: AimTarget | null = null;
  let bestD2 = Infinity;
  for (const { sprite } of enemies) {
    if (sprite.y < bandMinY) continue;
    const d2 = (sprite.x - muzzleX) ** 2 + (sprite.y - muzzleY) ** 2;
    if (d2 < bestD2) {
      bestD2 = d2;
      best = { x: sprite.x, y: sprite.y };
    }
  }
  return best;
}
