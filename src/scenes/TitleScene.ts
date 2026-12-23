import Phaser from 'phaser';
import { GAME_WIDTH } from '../game/constants';
import { ALL_CHARACTER_IDS } from '../game/characters/definitions';
import type { CharacterDefinition, CharacterId } from '../game/characters/types';
import { ALL_WEAPON_IDS } from '../game/weapons/definitions';
import type { WeaponDefinition, WeaponId } from '../game/weapons/types';
import {
  baseDamagePerTriggerFromDefinition,
  definitionBaseMaxDps,
} from '../game/weapons/runtime';
import { getEffectiveCharacter, getEffectiveWeapon } from '../game/meta/effective';
import {
  formatUpgradeTally,
  getCharacterUpgradeCap,
  getCharacterUpgradeLevel,
  getGlobalUpgradeCap,
  getGlobalUpgradeLevel,
  getWeaponUpgradeCap,
  getWeaponUpgradeLevel,
} from '../game/meta/purchases';
import { loadMeta, type MetaState } from '../game/meta/save';
import { resolveLoadout, type Loadout } from '../game/run/loadout';
import { onTap } from '../game/ui/UiLayer';
import { LAST_STAGE, getStage } from '../sim/modes/campaign';
import { getLayout } from '../view/layout';
import type { RunSetup } from './RunScene';
import { restartOnLayoutChange } from '../view/viewport';

const SCENE_KEY = 'Title';

const FONT = 'system-ui, Segoe UI, sans-serif';

const STAT_STYLE: Phaser.Types.GameObjects.Text.TextStyle = {
  fontFamily: FONT,
  fontSize: '17px',
  color: '#9aa5b8',
  align: 'center',
  lineSpacing: 3,
};

const TIER_STYLE: Phaser.Types.GameObjects.Text.TextStyle = {
  fontFamily: FONT,
  fontSize: '13px',
  color: '#6b7c93',
  align: 'center',
  lineSpacing: 2,
};

const INSTRUCTIONS = [
  'Move with A/D, arrow keys or by dragging. Your hero fires automatically.',
  'A boss arrives every minute. Beat all five to win.',
  'Drive through gates for a bonus. Shoot gold chests open for a choice of three powers.',
  'Kills earn Souls. Spend them in the Store; refunds are free.',
  'Pause with the top-left button or ESC. In a draft: keys 1–3 pick, R rerolls.',
].join('\n');

function formatCharacterStatBlock(c: CharacterDefinition): string {
  const critPct = Math.round(c.critChance * 100);
  return [
    `Max HP ${c.maxHealth} · Speed ${c.moveSpeed} · Armor ${c.defense}`,
    `Crit chance ${critPct}%`,
  ].join('\n');
}

function formatWeaponStatBlock(w: WeaponDefinition): string {
  const dps = Math.round(definitionBaseMaxDps(w));
  const shotDmg = baseDamagePerTriggerFromDefinition(w);
  const critLabel =
    w.critMultiplier % 1 === 0 ? String(w.critMultiplier) : w.critMultiplier.toFixed(2);

  let cadence: string;
  if (w.fireMode === 'burst') {
    cadence = `Burst ${w.burstSize ?? '?'} · ${w.burstBetweenShotsMs ?? 0}ms · CD ${w.burstCooldownMs ?? 0}ms`;
  } else {
    cadence = `${w.roundsPerSecond}/s`;
  }

  const pelletPart = w.pelletsPerShot > 1 ? ` (${w.pelletsPerShot} pellets)` : '';

  return [
    `Base DPS ~${dps} (no crit)`,
    `${shotDmg} dmg/shot${pelletPart} · ${cadence}`,
    `×${critLabel} crit · Pierce ${w.pierceCount} · Range ${Math.round(w.maxRangePx)} px`,
  ].join('\n');
}

function formatTitleCharacterTiers(meta: MetaState, id: CharacterId): string {
  const t = formatUpgradeTally;
  return [
    `Store · HP ${t(getCharacterUpgradeLevel(meta, id, 'maxHealthPurchases'), getCharacterUpgradeCap('maxHealthPurchases'))}`,
    `Spd ${t(getCharacterUpgradeLevel(meta, id, 'moveSpeedPurchases'), getCharacterUpgradeCap('moveSpeedPurchases'))}`,
    `Def ${t(getCharacterUpgradeLevel(meta, id, 'defensePurchases'), getCharacterUpgradeCap('defensePurchases'))}`,
    `Crit ${t(getCharacterUpgradeLevel(meta, id, 'critChancePurchases'), getCharacterUpgradeCap('critChancePurchases'))}`,
  ].join(' · ');
}

function formatTitleWeaponTiers(meta: MetaState, id: WeaponId): string {
  const t = formatUpgradeTally;
  return [
    `Store · Dmg ${t(getWeaponUpgradeLevel(meta, id, 'damagePurchases'), getWeaponUpgradeCap('damagePurchases'))}`,
    `RoF ${t(getWeaponUpgradeLevel(meta, id, 'fireRatePurchases'), getWeaponUpgradeCap('fireRatePurchases'))}`,
    `Crit× ${t(getWeaponUpgradeLevel(meta, id, 'critMultPurchases'), getWeaponUpgradeCap('critMultPurchases'))}`,
    `Prc ${t(getWeaponUpgradeLevel(meta, id, 'piercePurchases'), getWeaponUpgradeCap('piercePurchases'))}`,
  ].join(' · ');
}

function formatTitleGlobalTiers(meta: MetaState): string {
  const t = formatUpgradeTally;
  return [
    `Account · Reroll ${t(getGlobalUpgradeLevel(meta, 'rerollPurchases'), getGlobalUpgradeCap('rerollPurchases'))}`,
    `Revive ${t(getGlobalUpgradeLevel(meta, 'revivePurchases'), getGlobalUpgradeCap('revivePurchases'))}`,
    `Boss ${t(getGlobalUpgradeLevel(meta, 'bossDamagePurchases'), getGlobalUpgradeCap('bossDamagePurchases'))}`,
    `Gate ${t(getGlobalUpgradeLevel(meta, 'gatePotencyPurchases'), getGlobalUpgradeCap('gatePotencyPurchases'))}`,
    `Souls ${t(getGlobalUpgradeLevel(meta, 'soulIncomePurchases'), getGlobalUpgradeCap('soulIncomePurchases'))}`,
    `Chest ${t(getGlobalUpgradeLevel(meta, 'chestCadencePurchases'), getGlobalUpgradeCap('chestCadencePurchases'))}`,
  ].join(' · ');
}

export class TitleScene extends Phaser.Scene {
  private spaceKey!: Phaser.Input.Keyboard.Key;
  private enterKey!: Phaser.Input.Keyboard.Key;
  private characterIndex = 0;
  private weaponIndex = 0;
  private stage = 1;

  constructor() {
    super(SCENE_KEY);
  }

  init(data?: Partial<Loadout>): void {
    const { characterId, weaponId } = resolveLoadout(data);
    this.characterIndex = ALL_CHARACTER_IDS.indexOf(characterId);
    this.weaponIndex = ALL_WEAPON_IDS.indexOf(weaponId);
  }

  create(): void {
    restartOnLayoutChange(this, () => this.selectedLoadout());
    const meta = loadMeta();
    this.cameras.main.setBackgroundColor(0x0f0f14);

    const { height, safe } = getLayout();
    const cx = GAME_WIDTH / 2;
    const wrap = { width: GAME_WIDTH - 48 };
    // Fixed-size blocks stacked from the top; tall screens spread the slack above and below.
    const buttonsY = height - safe.bottom - 100;
    const titleY = safe.top + 56;
    const sprintY = titleY + 104;
    const blockTop = sprintY + 162;
    const blockH = 860;
    const top = blockTop - 74 + Math.max(0, (buttonsY - 50 - blockTop - blockH) / 2);
    const heading = (y: number, label: string): void => {
      this.add
        .text(cx, y, label, { fontFamily: FONT, fontSize: '20px', color: '#8b95a8' })
        .setOrigin(0.5, 0);
    };
    const carouselName = (y: number): Phaser.GameObjects.Text =>
      this.add
        .text(cx, y, '', { fontFamily: FONT, fontSize: '26px', color: '#f2f4f8', fontStyle: 'bold' })
        .setOrigin(0.5);

    this.add
      .text(cx, titleY, 'Gun and Run', {
        fontFamily: FONT,
        fontSize: '52px',
        color: '#f2f4f8',
        fontStyle: 'bold',
      })
      .setOrigin(0.5);
    this.addSprintButton(cx, sprintY, meta.sprint.bestScore);
    this.addNewModes(cx, sprintY + 106);
    heading(top + 74, 'Classic game (v0.02)');
    this.add
      .text(cx, top + 106, `Souls ${meta.souls}`, {
        fontFamily: FONT,
        fontSize: '22px',
        color: '#86efac',
      })
      .setOrigin(0.5, 0);

    const characterY = top + 164;
    heading(characterY, 'Character');
    const characterNameText = carouselName(characterY + 50);
    const characterStatsText = this.add
      .text(cx, characterY + 78, '', STAT_STYLE)
      .setOrigin(0.5, 0);
    const characterTierText = this.add
      .text(cx, characterY + 128, '', TIER_STYLE)
      .setOrigin(0.5, 0)
      .setWordWrapWidth(wrap.width);

    const refreshCharacterRow = (): void => {
      const id = ALL_CHARACTER_IDS[this.characterIndex]!;
      const c = getEffectiveCharacter(id, meta);
      characterNameText.setText(c.displayName);
      characterStatsText.setText(formatCharacterStatBlock(c));
      characterTierText.setText(formatTitleCharacterTiers(meta, id));
    };
    refreshCharacterRow();

    this.makeCarouselArrow(cx - 234, characterY + 50, '◀', () => {
      this.characterIndex =
        (this.characterIndex - 1 + ALL_CHARACTER_IDS.length) % ALL_CHARACTER_IDS.length;
      refreshCharacterRow();
    });
    this.makeCarouselArrow(cx + 234, characterY + 50, '▶', () => {
      this.characterIndex = (this.characterIndex + 1) % ALL_CHARACTER_IDS.length;
      refreshCharacterRow();
    });

    const weaponY = characterY + 176;
    heading(weaponY, 'Weapon');
    const weaponNameText = carouselName(weaponY + 50);
    const weaponStatsText = this.add
      .text(cx, weaponY + 78, '', { ...STAT_STYLE, wordWrap: wrap })
      .setOrigin(0.5, 0);
    const weaponTierText = this.add
      .text(cx, weaponY + 152, '', TIER_STYLE)
      .setOrigin(0.5, 0)
      .setWordWrapWidth(wrap.width);

    const refreshWeaponRow = (): void => {
      const id = ALL_WEAPON_IDS[this.weaponIndex]!;
      const w = getEffectiveWeapon(id, meta);
      weaponNameText.setText(w.displayName);
      weaponStatsText.setText(formatWeaponStatBlock(w));
      weaponTierText.setText(formatTitleWeaponTiers(meta, id));
    };
    refreshWeaponRow();

    this.makeCarouselArrow(cx - 234, weaponY + 50, '◀', () => {
      this.weaponIndex = (this.weaponIndex - 1 + ALL_WEAPON_IDS.length) % ALL_WEAPON_IDS.length;
      refreshWeaponRow();
    });
    this.makeCarouselArrow(cx + 234, weaponY + 50, '▶', () => {
      this.weaponIndex = (this.weaponIndex + 1) % ALL_WEAPON_IDS.length;
      refreshWeaponRow();
    });

    this.add
      .text(cx, weaponY + 196, formatTitleGlobalTiers(meta), { ...TIER_STYLE, wordWrap: wrap })
      .setOrigin(0.5, 0);

    const helpY = weaponY + 248;
    heading(helpY, 'How to play');
    this.add
      .text(cx, helpY + 40, INSTRUCTIONS, {
        fontFamily: FONT,
        fontSize: '19px',
        color: '#c5cdd8',
        align: 'center',
        wordWrap: wrap,
        lineSpacing: 4,
      })
      .setOrigin(0.5, 0);

    const startY = buttonsY;
    const goPlay = (): void => {
      this.scene.start('Game', this.selectedLoadout());
    };
    const goStore = (): void => {
      this.scene.start('Store', this.selectedLoadout());
    };

    const startW = 292;
    const startH = 72;
    const storeW = 236;
    const storeH = 72;
    const startCx = cx - 184;
    const storeCx = cx + 184;

    /**
     * NOTE: don't wrap buttons in a `Container` + explicit
     * `Phaser.Geom.Rectangle(-w/2, -h/2, w, h)` hit area. In Phaser 3.80 that
     * combination reports a hit area shifted half the button's width/height up
     * and left of the visible rectangle (the click-zone you see annotated in
     * the bug screenshot). Making the visible `Rectangle` itself interactive —
     * same pattern as the in-game Pause button — gives the hit area for free
     * from the shape's bounds, perfectly aligned with the pixels.
     */
    const startBtn = this.add
      .rectangle(startCx, startY, startW, startH, 0xe94560, 1)
      .setStrokeStyle(2, 0xffffff, 0.4)
      .setInteractive({ useHandCursor: true });
    this.add
      .text(startCx, startY, 'Start Game', {
        fontFamily: FONT,
        fontSize: '26px',
        color: '#ffffff',
        fontStyle: 'bold',
      })
      .setOrigin(0.5);
    onTap(startBtn, goPlay);
    startBtn.on('pointerover', () => startBtn.setFillStyle(0xff5a75, 1));
    startBtn.on('pointerout', () => startBtn.setFillStyle(0xe94560, 1));

    const storeBtn = this.add
      .rectangle(storeCx, startY, storeW, storeH, 0x3b2f6b, 1)
      .setStrokeStyle(2, 0xa78bfa, 0.55)
      .setInteractive({ useHandCursor: true });
    this.add
      .text(storeCx, startY, 'Store', {
        fontFamily: FONT,
        fontSize: '26px',
        color: '#f5f3ff',
        fontStyle: 'bold',
      })
      .setOrigin(0.5);
    onTap(storeBtn, goStore);
    storeBtn.on('pointerover', () => storeBtn.setFillStyle(0x4c3d8f, 1));
    storeBtn.on('pointerout', () => storeBtn.setFillStyle(0x3b2f6b, 1));

    this.spaceKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
    this.enterKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER);

    this.add
      .text(cx, startY + 58, 'Start Game: tap or Enter / Space · Store: tap', {
        fontFamily: FONT,
        fontSize: '17px',
        color: '#5c6575',
      })
      .setOrigin(0.5);
  }

  private addSprintButton(x: number, y: number, bestScore: number): void {
    const button = this.add
      .rectangle(x, y, 620, 108, 0x0f766e, 1)
      .setStrokeStyle(3, 0x5eead4, 1)
      .setInteractive({ useHandCursor: true });
    const label = (dy: number, text: string, size: number, color: string): void => {
      this.add
        .text(x, y + dy, text, { fontFamily: FONT, fontSize: `${size}px`, color, fontStyle: 'bold' })
        .setOrigin(0.5);
    };
    label(-16, 'Sprint (new)', 42, '#ffffff');
    label(28, bestScore > 0 ? `Best ${bestScore}` : 'Lead a squad for one minute', 22, '#ccfbf1');
    onTap(button, () => this.scene.start('Run', { ...this.selectedLoadout(), mode: 'sprint' } satisfies RunSetup));
    button.on('pointerover', () => button.setFillStyle(0x14918a, 1));
    button.on('pointerout', () => button.setFillStyle(0x0f766e, 1));
  }

  /** Plain access to the campaign and endless until the garage replaces this screen. */
  private addNewModes(cx: number, y: number): void {
    const small = (x: number, width: number, words: string, onPress: () => void): Phaser.GameObjects.Text => {
      const back = this.add.rectangle(x, y, width, 74, 0x134e4a, 1).setStrokeStyle(2, 0x5eead4, 0.7).setInteractive({ useHandCursor: true });
      onTap(back, onPress);
      return this.add.text(x, y, words, { fontFamily: FONT, fontSize: '25px', color: '#ffffff', fontStyle: 'bold' }).setOrigin(0.5);
    };
    const name = (): string => `${this.stage}  ${getStage(this.stage).name}`;
    const start = (setup: RunSetup): void => void this.scene.start('Run', { ...this.selectedLoadout(), ...setup });
    const label = small(cx - 85, 290, name(), () => start({ mode: 'campaign', stage: this.stage }));
    const step = (by: number): void => {
      this.stage = ((this.stage - 1 + by + LAST_STAGE) % LAST_STAGE) + 1;
      label.setText(name());
    };
    small(cx - 272, 72, '◀', () => step(-1));
    small(cx + 102, 72, '▶', () => step(1));
    small(cx + 227, 162, 'Endless', () => start({ mode: 'endless' }));
  }

  private makeCarouselArrow(x: number, y: number, glyph: string, onClick: () => void): void {
    /**
     * Avoid `Container` + `Phaser.Geom.Rectangle` hit areas — see comment on
     * the Start Game button. We make a fully transparent `Rectangle` itself
     * interactive (its bounds become the hit area, perfectly aligned with the
     * pixels) and overlay the arrow glyph on top.
     *
     * Width / height tuned to be tap-friendly but **short enough to clear the
     * stat / tier rows immediately below the carousel** so the arrow can't
     * eat clicks meant for the stats text.
     */
    const w = 176;
    const h = 64;
    const hit = this.add
      .rectangle(x, y, w, h, 0xffffff, 0)
      .setInteractive({ useHandCursor: true });
    const label = this.add
      .text(x, y, glyph, {
        fontFamily: FONT,
        fontSize: '38px',
        color: '#c5cdd8',
        fontStyle: 'bold',
      })
      .setOrigin(0.5);
    onTap(hit, onClick);
    hit.on('pointerover', () => label.setColor('#f2f4f8'));
    hit.on('pointerout', () => label.setColor('#c5cdd8'));
  }

  private selectedLoadout(): Loadout {
    return {
      characterId: ALL_CHARACTER_IDS[this.characterIndex]!,
      weaponId: ALL_WEAPON_IDS[this.weaponIndex]!,
    };
  }

  update(): void {
    if (Phaser.Input.Keyboard.JustDown(this.spaceKey) || Phaser.Input.Keyboard.JustDown(this.enterKey)) {
      this.scene.start('Game', this.selectedLoadout());
    }
  }
}
