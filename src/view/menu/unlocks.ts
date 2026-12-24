import type { Unlock } from '../../sim/modes/campaign';
import { getCar } from '../../sim/content/cars';
import { POWERS } from '../../sim/content/powers';
import type { ModeId } from '../../sim/modes/types';
import type { MenuFrame } from '../art/sheets';

const MODE_WORDS: Record<ModeId, readonly [name: string, line: string]> = {
  campaign: ['Campaign', 'Ten stages to the end of the road'],
  endless: ['Endless', 'An elite every minute. How far can you get?'],
  sprint: ['Sprint', 'One minute to grow a squad, then break through all you can'],
};

export interface UnlockWords {
  /** "New car" and so on. */
  readonly kind: string;
  readonly name: string;
  readonly line: string;
}

export function wordsFor(unlock: Unlock): UnlockWords {
  if (unlock.kind === 'car') {
    const { displayName, weaponName, motto } = getCar(unlock.id);
    return { kind: 'New car', name: displayName, line: `${weaponName}. ${motto}` };
  }
  if (unlock.kind === 'power') {
    const { displayName, effect } = POWERS[unlock.id];
    return { kind: 'New power', name: displayName, line: `${effect[0]}. Look for it in crates` };
  }
  if (unlock.kind === 'store') return { kind: 'New in the garage', name: 'Store', line: 'A power you pick, extra soldiers and other help, each for one run' };
  const [name, line] = MODE_WORDS[unlock.id];
  return { kind: 'New mode', name, line };
}

/** Cars have no icon; they are drawn from their parts. */
export function iconFor(unlock: Unlock): MenuFrame | null {
  if (unlock.kind === 'car') return null;
  if (unlock.kind === 'store') return 'ui_store';
  return unlock.kind === 'power' ? `power_${unlock.id}` : `mode_${unlock.id}`;
}
