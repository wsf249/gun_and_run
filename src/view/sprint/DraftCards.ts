import type Phaser from 'phaser';
import { BOOSTS, CELLS_BOOST, MAX_POWER_LEVEL, POWERS, type PowerKind } from '../../sim/content/powers';
import type { Card } from '../../sim/run/draft';
import { UiLayer } from '../../game/ui/UiLayer';
import { LOGICAL_WIDTH, getLayout } from '../layout';
import { ART_SCALE, type MenuFrame } from './art';
import { COLORS, DEPTH } from './palette';
import { addArt, addFill, type Sprite } from './sprites';

const CARD_W = 652;
const CARD_H = 228;
const CARD_GAP = 24;
const TITLE_SPACE = 100;
const ICON_X = 78;
const TEXT_X = 158;
const PIP_W = 30;

const KIND_LABEL: Record<PowerKind | 'boost', string> = {
  squad: 'SQUAD',
  gun: 'CAR GUN',
  gates: 'GATES',
  car: 'CAR',
  boost: 'BONUS',
};

interface Face {
  readonly icon: MenuFrame;
  readonly name: string;
  readonly kind: string;
  readonly effect: string;
  /** Levels before and after taking the card; null for boosts, which have none. */
  readonly levels: readonly [from: number, to: number] | null;
  /** What level 3 will bring, until it is what the card itself says. */
  readonly twist: string | null;
}

function faceOf(card: Card, hasSquad: boolean): Face {
  if (card.kind === 'boost') {
    const boost = card.id === 'recruits' && !hasSquad ? CELLS_BOOST : BOOSTS[card.id];
    const { displayName, effect } = boost;
    return { icon: `boost_${card.id}`, name: displayName, kind: KIND_LABEL.boost, effect, levels: null, twist: null };
  }
  const power = POWERS[card.id];
  return {
    icon: `power_${card.id}`,
    name: power.displayName,
    kind: KIND_LABEL[power.kind],
    effect: power.effect[card.toLevel - 1]!,
    levels: [card.fromLevel, card.toLevel],
    twist: card.toLevel < MAX_POWER_LEVEL ? power.effect[MAX_POWER_LEVEL - 1]! : null,
  };
}

/** Three large cards, one tap. */
export class DraftCards {
  private readonly ui: UiLayer;
  private readonly art: Sprite[] = [];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly hasSquad: boolean,
  ) {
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
      this.card(faceOf(card, this.hasSquad), y, () => onPick(index));
    });
  }

  hide(): void {
    this.ui.clear();
    for (const sprite of this.art) sprite.destroy();
    this.art.length = 0;
  }

  private card(face: Face, y: number, onPick: () => void): void {
    const left = (LOGICAL_WIDTH - CARD_W) / 2;
    const right = left + CARD_W - 26;
    const textX = left + TEXT_X;
    const wordWrap = { width: CARD_W - TEXT_X - 22 };
    const top = y - CARD_H / 2;
    this.ui.button(
      LOGICAL_WIDTH / 2,
      y,
      { width: CARD_W, height: CARD_H, fill: 0x2a2540, hoverFill: 0x3a3358, stroke: COLORS.power },
      onPick,
    );
    this.art.push(addArt(this.scene, face.icon, DEPTH.overlay + 2).setPosition(left + ICON_X, top + 84).setScale(ART_SCALE * 1.6));
    this.ui.text(textX, top + 20, face.kind, 20, '#a598ea', { fontStyle: 'bold' }).setOrigin(0, 0);
    this.ui.text(textX, top + 42, face.name, 42, '#ffffff', { fontStyle: 'bold' }).setOrigin(0, 0);
    this.ui.text(textX, top + 96, face.effect, 29, '#e2e8f0', { wordWrap }).setOrigin(0, 0);
    if (face.levels !== null) this.pips(face.levels, left + ICON_X, top + 172, right, top + 20);
    if (face.twist !== null) {
      this.ui.text(textX, top + CARD_H - 48, `Level 3: ${face.twist}`, 23, '#b9adf5', { wordWrap }).setOrigin(0, 0);
    }
  }

  /** One block per level: owned ones solid, the one this card adds brightest. */
  private pips([from, to]: readonly [number, number], x: number, y: number, right: number, top: number): void {
    for (let i = 0; i < MAX_POWER_LEVEL; i++) {
      const color = i < from ? COLORS.power : i < to ? COLORS.powerLight : 0x15121f;
      this.art.push(
        addFill(this.scene, color, DEPTH.overlay + 2).setPosition(x + (i - 1) * (PIP_W + 6), y).setDisplaySize(PIP_W, 13),
      );
    }
    const badge = from === 0 ? 'NEW' : `LEVEL ${to}`;
    this.ui.text(right, top, badge, 22, '#ddd6fe', { fontStyle: 'bold' }).setOrigin(1, 0);
  }
}
