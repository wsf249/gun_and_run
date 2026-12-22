import type Phaser from 'phaser';
import { BOOSTS, MAX_POWER_LEVEL, POWERS, type PowerKind } from '../../sim/content/powers';
import type { Card } from '../../sim/run/draft';
import { UiLayer } from '../../game/ui/UiLayer';
import { LOGICAL_WIDTH, getLayout } from '../layout';
import { DEPTH } from './palette';

const CARD_W = 640;
const CARD_H = 210;
const CARD_GAP = 26;
const TITLE_SPACE = 100;

const KIND_LABEL: Record<PowerKind | 'boost', string> = {
  squad: 'SQUAD',
  gun: 'CAR GUN',
  gates: 'GATES',
  support: 'FIGHTS ALONE',
  boost: 'BONUS',
};

interface Face {
  readonly name: string;
  readonly kind: string;
  readonly effect: string;
  readonly badge: string;
  readonly next: string | null;
}

function faceOf(card: Card): Face {
  if (card.kind === 'boost') {
    const boost = BOOSTS[card.id];
    return { name: boost.displayName, kind: KIND_LABEL.boost, effect: boost.effect, badge: '', next: null };
  }
  const power = POWERS[card.id];
  return {
    name: power.displayName,
    kind: KIND_LABEL[power.kind],
    effect: power.effect[card.toLevel - 1]!,
    badge: card.fromLevel === 0 ? 'NEW' : `LEVEL ${card.toLevel}`,
    next: card.toLevel < MAX_POWER_LEVEL ? `Level ${MAX_POWER_LEVEL}: ${power.effect[MAX_POWER_LEVEL - 1]}` : null,
  };
}

/** Three large cards, one tap. */
export class DraftCards {
  private readonly ui: UiLayer;

  constructor(scene: Phaser.Scene) {
    this.ui = new UiLayer(scene, DEPTH.overlay);
  }

  show(cards: readonly Card[], onPick: (index: number) => void): void {
    this.hide();
    const { height } = getLayout();
    const block = TITLE_SPACE + cards.length * (CARD_H + CARD_GAP);
    const top = (height - block) / 2;
    this.ui.backdrop(0x0b0d12, 0.8);
    this.ui.text(LOGICAL_WIDTH / 2, top + 36, 'Pick a power', 52, '#ddd6fe', { fontStyle: 'bold' });
    cards.forEach((card, index) => {
      const y = top + TITLE_SPACE + CARD_GAP / 2 + CARD_H / 2 + index * (CARD_H + CARD_GAP);
      this.card(faceOf(card), y, () => onPick(index));
    });
  }

  hide(): void {
    this.ui.clear();
  }

  private card(face: Face, y: number, onPick: () => void): void {
    const left = (LOGICAL_WIDTH - CARD_W) / 2 + 28;
    const right = (LOGICAL_WIDTH + CARD_W) / 2 - 28;
    this.ui.button(
      LOGICAL_WIDTH / 2,
      y,
      { width: CARD_W, height: CARD_H, fill: 0x2a2540, hoverFill: 0x3a3358, stroke: 0x8b7bd8 },
      onPick,
    );
    const wordWrap = { width: CARD_W - 56 };
    this.ui.text(left, y - 84, face.kind, 20, '#a598ea', { fontStyle: 'bold' }).setOrigin(0, 0);
    this.ui.text(right, y - 84, face.badge, 22, '#ddd6fe', { fontStyle: 'bold' }).setOrigin(1, 0);
    this.ui.text(left, y - 60, face.name, 40, '#ffffff', { fontStyle: 'bold' }).setOrigin(0, 0);
    this.ui.text(left, y - 4, face.effect, 30, '#e2e8f0', { wordWrap }).setOrigin(0, 0);
    if (face.next !== null) {
      this.ui.text(left, y + 56, face.next, 22, '#a5a3bd', { wordWrap }).setOrigin(0, 0);
    }
  }
}
