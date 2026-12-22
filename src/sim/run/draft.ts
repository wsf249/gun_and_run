import { ALL_POWER_IDS, BOOSTS, type BoostId, type PowerId } from '../content/powers';
import type { Rng } from '../rng';
import type { PowerBook } from './PowerBook';

export type Card =
  | { readonly kind: 'power'; readonly id: PowerId; readonly fromLevel: number; readonly toLevel: number }
  | { readonly kind: 'boost'; readonly id: BoostId };

export const CARDS_PER_DRAFT = 3;

/**
 * Three different cards. Once something is owned, one of them usually upgrades it; with nothing
 * left to raise, boosts fill the gaps so a crate is never empty.
 */
export function dealCards(book: PowerBook, rng: Rng, upgradeChance: number): Card[] {
  const takeable = rng.shuffle(ALL_POWER_IDS.filter((id) => book.canTake(id)));
  const upgrades = takeable.filter((id) => book.level(id) > 0);
  const fresh = takeable.filter((id) => book.level(id) === 0);
  const wantsUpgrade = rng.chance(upgradeChance);

  const picked: PowerId[] = [];
  if (upgrades.length > 0 && (wantsUpgrade || fresh.length === 0)) picked.push(upgrades.shift()!);
  picked.push(...fresh, ...upgrades);

  const cards: Card[] = picked.slice(0, CARDS_PER_DRAFT).map((id) => ({
    kind: 'power',
    id,
    fromLevel: book.level(id),
    toLevel: book.levelAfterPick(id),
  }));
  for (const id of Object.keys(BOOSTS) as BoostId[]) {
    if (cards.length < CARDS_PER_DRAFT) cards.push({ kind: 'boost', id });
  }
  return rng.shuffle(cards);
}
