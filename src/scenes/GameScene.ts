import Phaser from 'phaser';
import { applySoldierMovementTexture, getMuzzleOffsetFromPlayer } from '../game/characters/playerShape';
import { GAME_WIDTH, PLAYER_HALF_WIDTH, roadHalfWidthAtBottom } from '../game/constants';
import { findAimAssistTarget } from '../game/enemies/aimAssist';
import {
  getBossDefinitionForMinute,
  getTrashEnemyIdForWave,
  getTrashSpawnFrequencyMult,
} from '../game/enemies/definitions';
import {
  BOSS_DEFEATED_EVENT,
  ENEMY_KILLED_EVENT,
  type BossDefeatedPayload,
  type EnemyKilledPayload,
} from '../game/enemies/EnemyManager';
import { PlayerInput } from '../game/input/PlayerInput';
import { MAXED_DRAFT_SOULS, getKillRewardSouls } from '../game/meta/rewards';
import { createRunSystems, type RunSystems } from '../game/run/createRunSystems';
import { resolveLoadout, type Loadout } from '../game/run/loadout';
import { PLAYER_HIT_INVULN_MS } from '../game/run/PlayerState';
import { DraftOverlay } from '../game/ui/DraftOverlay';
import { EndOverlay } from '../game/ui/EndOverlay';
import { Hud } from '../game/ui/Hud';
import { PauseOverlay } from '../game/ui/PauseOverlay';
import { whenPlayerLeaves } from '../view/leaving';
import { LAYOUT_CHANGED_EVENT, lockRunHeight } from '../view/viewport';

const SCENE_KEY = 'Game';

type RunPhase = 'playing' | 'paused' | 'draft' | 'revive' | 'over';

/** Wires one run together; rules and drawing live in the systems it creates. */
export class GameScene extends Phaser.Scene {
  private loadout!: Loadout;
  private phase: RunPhase = 'playing';
  /** Drafts earned while another one was already open. */
  private pendingDrafts = 0;

  private run!: RunSystems;
  private controls!: PlayerInput;
  private hud!: Hud;
  private pauseOverlay!: PauseOverlay;
  private draftOverlay!: DraftOverlay;
  private endOverlay!: EndOverlay;

  constructor() {
    super(SCENE_KEY);
  }

  init(data?: Partial<Loadout>): void {
    this.loadout = resolveLoadout(data);
  }

  create(): void {
    this.phase = 'playing';
    this.pendingDrafts = 0;
    const unlockHeight = lockRunHeight(this.game);
    this.run = createRunSystems(this, this.loadout, () => this.offerDraft());
    this.createUi();

    this.events.on(BOSS_DEFEATED_EVENT, this.onBossDefeated, this);
    this.events.on(ENEMY_KILLED_EVENT, this.onEnemyKilled, this);
    this.game.events.on(LAYOUT_CHANGED_EVENT, this.hud.applyLayout, this.hud);
    whenPlayerLeaves(this, () => {
      this.pauseRun();
      this.run.earnings.bank();
    });

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.events.off(BOSS_DEFEATED_EVENT, this.onBossDefeated, this);
      this.events.off(ENEMY_KILLED_EVENT, this.onEnemyKilled, this);
      this.game.events.off(LAYOUT_CHANGED_EVENT, this.hud.applyLayout, this.hud);
      this.run.earnings.bank();
      this.run.destroy();
      unlockHeight();
    });
  }

  private createUi(): void {
    this.controls = new PlayerInput(this);
    this.hud = new Hud(this, () => this.pauseRun());
    this.pauseOverlay = new PauseOverlay(this);
    this.draftOverlay = new DraftOverlay(this, this.run.powers, () => this.finishDraft());
    this.endOverlay = new EndOverlay(this);
    this.refreshHud();
  }

  update(time: number, delta: number): void {
    if (this.phase === 'draft') {
      this.draftOverlay.handleKey(this.controls.takeDraftKey());
    } else if (this.phase === 'paused') {
      if (this.controls.pausePressed()) this.resumeRun();
    } else if (this.phase === 'playing') {
      if (this.controls.pausePressed()) this.pauseRun();
      else this.play(time, delta);
    }
  }

  private play(time: number, delta: number): void {
    this.run.context.clock.advance(delta);
    this.run.progression.update(this.run.context.clock.nowMs);
    this.spawnDueBoss();
    this.run.player.updateRegen(delta);
    this.moveHero(time, delta);

    this.run.gates.update(delta, this.run.hero.getBounds());
    this.run.chests.update(delta);
    const wave = this.run.progression.trashWave;
    this.run.enemies.update(delta, {
      spawnEnemyId: this.run.enemies.hasLivingBoss() ? null : getTrashEnemyIdForWave(wave),
      trashSpawnFrequencyMult: getTrashSpawnFrequencyMult(wave),
      playerX: this.run.hero.x,
      playerY: this.run.hero.y,
    });

    this.fireWeapon(delta);
    this.run.projectiles.update(delta / 1000);
    this.run.chests.tryDamageFromBullets(this.run.projectiles);
    this.run.enemies.tryDamageFromBullets(this.run.projectiles);
    this.run.powers.update(delta, this.run.hero.x, this.run.hero.y);
    // A chest or boss may have ended play this frame; touching enemies wait for the next one.
    if (this.phase === 'playing') this.resolveEnemyTouch();
    this.refreshHud();
  }

  private moveHero(time: number, delta: number): void {
    const locked = this.run.powers.isKamahahaMovementLocked();
    if (!locked) {
      const reach = roadHalfWidthAtBottom() - PLAYER_HALF_WIDTH;
      const x = this.controls.moveFrom(this.run.hero.x, (this.run.player.moveSpeed * delta) / 1000);
      this.run.hero.x = Phaser.Math.Clamp(x, GAME_WIDTH / 2 - reach, GAME_WIDTH / 2 + reach);
    }
    if (this.loadout.characterId === 'starter' && this.run.hero instanceof Phaser.GameObjects.Image) {
      const moving = !locked && this.controls.wantsToMove(this.run.hero.x);
      applySoldierMovementTexture(this.run.hero, moving, time);
    }
  }

  private fireWeapon(delta: number): void {
    if (this.run.powers.isKamahahaWeaponSuppressed()) return;
    const muzzle = getMuzzleOffsetFromPlayer(this.loadout.characterId, this.run.weapon.muzzle);
    const x = this.run.hero.x + muzzle.offsetX;
    const y = this.run.hero.y + muzzle.offsetY;
    const target = findAimAssistTarget(this.run.enemies.getActive(), x, y);
    this.run.weaponRuntime.update(delta, x, y, target, this.run.player.critChance);
  }

  private resolveEnemyTouch(): void {
    if (this.run.player.isInvulnerable) return;
    const heroBounds = this.run.hero.getBounds();
    const toucher = this.run.enemies
      .getActive()
      .find((e) => Phaser.Geom.Rectangle.Overlaps(heroBounds, e.sprite.getBounds()));
    if (toucher === undefined) return;

    if (this.run.powers.tryConsumeDamageShield()) {
      this.run.player.startInvulnerability(PLAYER_HIT_INVULN_MS);
      return;
    }
    this.run.player.takeHit(toucher.def.attack);
    this.run.powers.applyThornsRetaliation(heroBounds);
    // Checked after thorns: its kills can win the run or heal the hero back up.
    if (this.run.player.hp <= 0 && this.phase !== 'over') this.onHeroDied();
  }

  private spawnDueBoss(): void {
    if (this.run.enemies.hasLivingBoss()) return;
    const minute = this.run.progression.takeDueBoss();
    if (minute !== null) this.run.enemies.spawnEnemy(getBossDefinitionForMinute(minute));
  }

  private onEnemyKilled(kill: EnemyKilledPayload): void {
    if (this.phase === 'over') return;
    this.run.earnings.earn(getKillRewardSouls(kill.enemyId));
    this.run.player.heal(this.run.powers.computeSoulFeastHeal(kill, this.run.player.maxHp));
  }

  private onBossDefeated({ bossMinuteIndex }: BossDefeatedPayload): void {
    if (this.phase === 'over') return;
    if (this.run.progression.recordBossDefeated(bossMinuteIndex)) {
      this.endRun();
      this.endOverlay.showWin(() => this.goToTitle());
    } else {
      this.offerDraft();
    }
  }

  /** Chest broken or boss beaten: three powers, or Souls once everything is maxed. */
  private offerDraft(): void {
    if (this.phase === 'draft') {
      this.pendingDrafts += 1;
    } else if (this.run.powers.hasDraftPool()) {
      this.setPhase('draft');
      this.draftOverlay.open();
    } else {
      this.hud.showToast(`All powers maxed\n+${this.run.earnings.earn(MAXED_DRAFT_SOULS)} Souls`);
    }
  }

  private finishDraft(): void {
    this.setPhase('playing');
    this.refreshHud();
    if (this.pendingDrafts > 0) {
      this.pendingDrafts -= 1;
      this.offerDraft();
    }
  }

  private onHeroDied(): void {
    this.draftOverlay.hide();
    if (this.run.revivesLeft <= 0) {
      this.endRun();
      this.endOverlay.showDeath(() => this.goToTitle());
      return;
    }
    this.setPhase('revive');
    this.run.earnings.bank();
    this.endOverlay.showRevive(
      this.run.revivesLeft,
      () => {
        this.run.revivesLeft -= 1;
        this.run.player.revive();
        this.endOverlay.hide();
        this.setPhase('playing');
      },
      () => this.goToTitle(),
    );
  }

  private endRun(): void {
    this.setPhase('over');
    this.draftOverlay.hide();
    this.run.earnings.bank();
  }

  /** Only a run in progress can pause, so this never disturbs a draft or end screen. */
  private pauseRun(): void {
    if (this.phase !== 'playing') return;
    this.setPhase('paused');
    this.pauseOverlay.show(
      () => this.resumeRun(),
      () => this.goToTitle(),
    );
  }

  private resumeRun(): void {
    this.pauseOverlay.hide();
    this.setPhase('playing');
  }

  private setPhase(phase: RunPhase): void {
    this.phase = phase;
    this.controls.cancelDrag();
    this.hud.setPauseVisible(phase === 'playing');
  }

  private goToTitle(): void {
    this.scene.start('Title', this.loadout);
  }

  private refreshHud(): void {
    this.hud.update({
      souls: this.run.earnings.souls,
      runMs: this.run.context.clock.nowMs,
      hp: this.run.player.hp,
      maxHp: this.run.player.maxHp,
      gunDps: this.run.weaponRuntime.getBaseMaxDps(),
      critChance: this.run.player.critChance,
      critMultiplier: this.run.weaponRuntime.getEffectiveCritMultiplier(),
      armor: this.run.player.armor,
      speed: this.run.player.moveSpeed,
      powers: this.run.powers.formatOwnedPowersHud(),
    });
  }
}
