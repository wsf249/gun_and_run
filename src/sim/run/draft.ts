import { BOOSTS, type BoostId, type PowerId } from '../content/powers';
import type { Rng } from '../rng';
import type { PowerBook } from './PowerBook';

export type Card =
  | { readonly kind: 'power'; readonly id: PowerId; readonly fromLevel: number; readonly toLevel: number; readonly ordered: boolean }
  | { readonly kind: 'boost'; readonly id: BoostId };

export const CARDS_PER_DRAFT = 3;

export interface DealOptions {
  /** On the table already: these only come back when there is nothing else. */
  readonly seen?: readonly Card[];
  /** Always one of the cards while it can be taken, whatever else is dealt. */
  readonly order?: PowerId | null;
}

/**
 * Three different cards. Once something is owned, one of them usually upgrades it; with nothing
 * left to raise, boosts fill the gaps so a crate is never empty.
 */
export function dealCards(book: PowerBook, rng: Rng, upgradeChance: number, { seen = [], order = null }: DealOptions = {}): Card[] {
  const known = new Set<string>(seen.map(({ id }) => id));
  const newFirst = <T extends string>(ids: readonly T[]): T[] => [...ids].sort((a, b) => Number(known.has(a)) - Number(known.has(b)));
  const takeable = newFirst(rng.shuffle(book.pool.filter((id) => book.canTake(id))));
  const upgrades = takeable.filter((id) => book.level(id) > 0);
  const fresh = takeable.filter((id) => book.level(id) === 0);
  const wantsUpgrade = rng.chance(upgradeChance);

  const picked: PowerId[] = [];
  const wantIt = wantsUpgrade && !known.has(upgrades[0] ?? '');
  if (upgrades.length > 0 && (wantIt || fresh.length === 0)) picked.push(upgrades.shift()!);
  picked.push(...newFirst([...fresh, ...upgrades]));

  const ordered = order !== null && book.canTake(order) ? [order] : [];
  const dealt = [...ordered, ...picked.filter((id) => !ordered.includes(id))];

  const cards: Card[] = dealt.slice(0, CARDS_PER_DRAFT).map((id) => ({
    kind: 'power',
    id,
    fromLevel: book.level(id),
    toLevel: book.levelAfterPick(id),
    ordered: ordered.includes(id),
  }));
  for (const id of rng.shuffle(Object.keys(BOOSTS) as BoostId[])) {
    if (cards.length < CARDS_PER_DRAFT) cards.push({ kind: 'boost', id });
  }
  return rng.shuffle(cards);
}
