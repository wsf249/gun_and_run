import Phaser from 'phaser';
import { BOOSTS, CELLS_BOOST, MAX_POWER_LEVEL, POWERS, type PowerKind } from '../../sim/content/powers';
import type { Card } from '../../sim/run/draft';
import { COLORS, DEPTH } from '../art/palette';
import { ART_SCALE, type MenuFrame } from '../art/sheets';
import { addArt } from '../art/sprites';
import { LOGICAL_WIDTH, getLayout } from '../layout';
import { Button } from '../ui/Button';
import { Pips } from '../ui/meters';
import { addPlate } from '../ui/plates';
import { onTap, squash } from '../ui/press';
import { INKS, addText } from '../ui/text';

const CARD = { width: 668, height: 244, gap: 16 } as const;
const HEAD = 150;
const FOOT = 118;
const TEXT_X = -CARD.width / 2 + 176;
const ICON_X = -CARD.width / 2 + 94;
const TEXT_WIDTH = CARD.width - 176 - 34;
/** The crate shakes, bursts, and the cards fly out of it. */
const BURST_MS = 170;
const FLY_MS = 230;
const STAGGER_MS = 55;
/** A thumb still busy steering, or tapping twice, must not choose. */
const DEAF_MS = 260;

const KIND_LABEL: Record<PowerKind | 'boost', string> = { squad: 'Squad', gun: 'Car gun', gates: 'Gates', car: 'Car', boost: 'Bonus' };

interface Face {
  readonly icon: MenuFrame;
  readonly name: string;
  readonly kind: string;
  readonly effect: string;
  /** Levels before and after taking the card; null for boosts, which have none. */
  readonly levels: readonly [from: number, to: number] | null;
  /** Ordered in the store. */
  readonly ordered: boolean;
  /** What level 3 will bring, until it is what the card itself says. */
  readonly twist: string | null;
}

function faceOf(card: Card, hasSquad: boolean): Face {
  if (card.kind === 'boost') {
    const boost = card.id === 'recruits' && !hasSquad ? CELLS_BOOST : BOOSTS[card.id];
    const { displayName, effect } = boost;
    return { icon: `boost_${card.id}`, name: displayName, kind: KIND_LABEL.boost, effect, levels: null, ordered: false, twist: null };
  }
  const power = POWERS[card.id];
  return {
    icon: `power_${card.id}`,
    name: power.displayName,
    kind: KIND_LABEL[power.kind],
    effect: power.effect[card.toLevel - 1]!,
    levels: [card.fromLevel, card.toLevel],
    ordered: card.ordered,
    twist: card.toLevel < MAX_POWER_LEVEL ? power.effect[MAX_POWER_LEVEL - 1]! : null,
  };
}

export interface DraftActions {
  readonly onPick: (index: number) => void;
  /** Left out when no other cards can be had. */
  readonly onReroll: (() => void) | null;
  readonly rerollsLeft: number;
}

/** Three large cards out of a crate, one tap. */
export class DraftCards {
  private parts: Phaser.GameObjects.GameObject[] = [];
  private deafUntil = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly hasSquad: boolean,
  ) {}

  /** `again` is for more cards right after the last ones: no crate, no wait. */
  show(cards: readonly Card[], { onPick, onReroll, rerollsLeft }: DraftActions, again = false): void {
    this.hide();
    const { scene } = this;
    const { height, safe } = getLayout();
    const block = HEAD + cards.length * (CARD.height + CARD.gap) + FOOT;
    const top = safe.top + Math.max(0, (height - safe.top - safe.bottom - block) / 2);
    const middle = LOGICAL_WIDTH / 2;
    const shade = scene.add.rectangle(middle, height / 2, LOGICAL_WIDTH + 40, height + 40, COLORS.ink, 0.8).setDepth(DEPTH.overlay).setInteractive();
    const title = addText(scene, middle, top + 78, 'Pick a power', 54, { color: INKS.power, outlined: true }).setDepth(DEPTH.overlay + 1);
    this.parts.push(shade, title);
    const wait = again ? 0 : BURST_MS;
    this.deafUntil = scene.time.now + wait + DEAF_MS;
    if (!again) {
      shade.setAlpha(0);
      scene.tweens.add({ targets: shade, alpha: 1, duration: 150 });
      this.burstCrate(top + HEAD + CARD.height);
    }
    cards.forEach((card, index) => {
      const y = top + HEAD + CARD.height / 2 + index * (CARD.height + CARD.gap);
      const plate = this.card(faceOf(card, this.hasSquad), y, () => {
        if (scene.time.now >= this.deafUntil) onPick(index);
      });
      plate.setPosition(middle, top + HEAD + CARD.height).setScale(0.2).setAlpha(0);
      scene.tweens.add({ targets: plate, y, scale: 1, alpha: 1, delay: wait + index * STAGGER_MS, duration: FLY_MS, ease: 'Back.easeOut', easeParams: [1.2] });
    });
    if (onReroll === null) return;
    const press = (): void => {
      if (scene.time.now >= this.deafUntil) onReroll();
    };
    this.parts.push(new Button(scene, middle, top + block - FOOT / 2 + 4, { width: 340, height: 96, kind: 'purple', label: `Reroll (${rerollsLeft})`, icon: 'upgrade_rerolls', silent: true, onPress: press }).setDepth(DEPTH.overlay + 1));
  }

  hide(): void {
    for (const part of this.parts) {
      this.scene.tweens.killTweensOf(part);
      part.destroy();
    }
    this.parts = [];
  }

  private burstCrate(y: number): void {
    const { scene } = this;
    const crate = addArt(scene, 'ui_crate', DEPTH.overlay + 2).setPosition(LOGICAL_WIDTH / 2, y).setScale(ART_SCALE * 1.6);
    this.parts.push(crate);
    scene.tweens.add({ targets: crate, scale: ART_SCALE * 3.4, angle: { from: -9, to: 9 }, duration: BURST_MS, ease: 'Quad.easeIn', onComplete: () => crate.setVisible(false) });
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2 + Math.random() * 0.4;
      const reach = 260 + Math.random() * 220;
      const shard = addArt(scene, i % 3 === 0 ? 'shardLarge' : 'shardSmall', DEPTH.overlay + 2).setPosition(LOGICAL_WIDTH / 2, y).setScale(ART_SCALE * 1.7).setVisible(false);
      this.parts.push(shard);
      scene.tweens.add({
        targets: shard,
        x: `+=${Math.cos(angle) * reach}`,
        y: `+=${Math.sin(angle) * reach}`,
        angle: (Math.random() - 0.5) * 720,
        alpha: 0,
        delay: BURST_MS,
        duration: 420,
        ease: 'Quad.easeOut',
        onStart: () => shard.setVisible(true),
      });
    }
  }

  private card(face: Face, y: number, onPick: () => void): Phaser.GameObjects.Container {
    const { scene } = this;
    const { width, height } = CARD;
    const top = -height / 2;
    const plate = scene.add.container(LOGICAL_WIDTH / 2, y).setDepth(DEPTH.overlay + 1);
    const kind = addText(scene, TEXT_X, top + 42, face.kind, 22, { originX: 0, color: '#b3a5f0' });
    plate.add([
      addPlate(scene, 'panel_purple', 0, 0, width, height),
      addPlate(scene, 'well', ICON_X, -22, 124, 124),
      addArt(scene, face.icon, 0).setPosition(ICON_X, -22).setScale(ART_SCALE * 1.45),
      kind,
      addText(scene, TEXT_X, top + 80, face.name, 42, { originX: 0, fit: TEXT_WIDTH }),
      addText(scene, TEXT_X, top + 108, face.effect, 28, { originX: 0, originY: 0, wrap: TEXT_WIDTH, color: INKS.white }),
    ]);
    if (face.ordered) {
      const left = TEXT_X + kind.displayWidth + 34;
      plate.add([addArt(scene, 'supply_order', 0).setPosition(left, top + 40).setScale(ART_SCALE * 0.56), addText(scene, left + 26, top + 42, 'Your order', 22, { originX: 0, color: INKS.white })]);
    }
    if (face.levels !== null) {
      const [from, to] = face.levels;
      plate.add(new Pips(scene, ICON_X - 41, 66, MAX_POWER_LEVEL, COLORS.power, 36, 20).set(from, to - from));
      plate.add(addText(scene, width / 2 - 40, top + 42, from === 0 ? 'New' : `Level ${to}`, 24, { originX: 1, color: from === 0 ? INKS.gain : INKS.power }));
    }
    if (face.twist !== null) plate.add(addText(scene, TEXT_X, height / 2 - 42, `Level 3: ${face.twist}`, 23, { originX: 0, color: INKS.power, fit: TEXT_WIDTH }));
    plate.setSize(width, height).setInteractive({ useHandCursor: true });
    squash(plate);
    onTap(plate, onPick, true);
    this.parts.push(plate);
    return plate;
  }
}
