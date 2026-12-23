import type { PatternId } from '../content/patterns';
import type { Rng } from '../rng';

/**
 * Deals patterns like cards: everything in the deck comes up once before anything comes again, and
 * never twice in a row. Changing the deck starts a fresh shuffle.
 */
export class DeckBag {
  private deck: readonly PatternId[] | null = null;
  private left: PatternId[] = [];
  private last: PatternId | null = null;

  constructor(private readonly rng: Rng) {}

  draw(deck: readonly PatternId[]): PatternId {
    if (deck !== this.deck || this.left.length === 0) {
      this.deck = deck;
      this.left = this.rng.shuffle(deck);
      // Dealt from the end.
      if (this.left.length > 1 && this.left.at(-1) === this.last) this.left.unshift(this.left.pop()!);
    }
    this.last = this.left.pop()!;
    return this.last;
  }
}
