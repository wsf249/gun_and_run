import { getCar, type CarId } from '../../sim/content/cars';
import { POWERS } from '../../sim/content/powers';
import type { DamageSource } from '../../sim/run/events';
import type { RunStats } from '../../sim/run/RunContext';
import type { MenuFrame } from '../art/sheets';

export interface DamageBar {
  readonly name: string;
  readonly icon: MenuFrame;
  /** Of all damage dealt, 0–1. */
  readonly share: number;
  readonly fromPower: boolean;
}

/** Who did the work, most first. Whatever did next to nothing is left out. */
export function damageBars(damage: RunStats['damage'], car: CarId, most: number): readonly DamageBar[] {
  const all = Object.values(damage).reduce((a, b) => a + b, 0);
  if (all <= 0) return [];
  return (Object.entries(damage) as [DamageSource, number][])
    .map(([source, amount]): DamageBar => {
      const share = amount / all;
      if (source === 'car') return { name: getCar(car).weaponName, icon: 'upgrade_weapon', share, fromPower: false };
      if (source === 'squad') return { name: 'Squad', icon: 'ui_soldier', share, fromPower: false };
      return { name: POWERS[source].displayName, icon: `power_${source}`, share, fromPower: true };
    })
    .filter(({ share }) => share >= 0.005)
    .sort((a, b) => b.share - a.share)
    .slice(0, most);
}
