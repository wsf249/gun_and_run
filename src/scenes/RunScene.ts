import Phaser from 'phaser';
import { RUN_SEED_KEY } from '../debug/debugOverlay';
import { getDebugParams, type DebugParams } from '../debug/debugParams';
import { sellsFor, unlockedIn, upgradesFor, type RunOutcome } from '../save/progress';
import { RunBank, sellSupplies } from '../save/RunBank';
import type { SaveData } from '../save/SaveData';
import { getSave } from '../save/session';
import { ENDLESS, FixedStep, Run, SPRINT, STAGES, stageMode } from '../sim';
import type { CarId } from '../sim/content/cars';
import { NO_SUPPLIES, priceOfSupplies, type Supplies } from '../sim/content/supplies';
import { onlyScrapIncome } from '../sim/content/upgrades';
import { bossMode, bossStartMs, previewMode } from '../sim/modes/debug';
import type { LookId, ModeConfig, ModeId } from '../sim/modes/types';
import { gameSound, playSound } from '../sound';
import { RunSounds } from '../sound/RunSounds';
import { loadLook, loadSheet } from '../view/art/sheets';
import { Haptics } from '../view/haptics';
import { DragSteering } from '../view/input/DragSteering';
import { whenPlayerLeaves } from '../view/leaving';
import { openSettings } from '../view/menu/SettingsPanel';
import { watchFrame } from '../view/quality';
import { DraftCards } from '../view/run/DraftCards';
import { Lessons } from '../view/run/Lessons';
import { PauseMenu } from '../view/run/PauseMenu';
import { Radio } from '../view/run/Radio';
import { RunHud } from '../view/run/RunHud';
import { RunView } from '../view/run/RunView';
import { Summary } from '../view/run/Summary';
import { UnlockReveal } from '../view/run/UnlockReveal';
import { onBack } from '../view/ui/back';
import { behindDoors, goTo } from '../view/ui/curtain';
import { ask } from '../view/ui/Modal';
import { toast } from '../view/ui/toast';
import { LAYOUT_CHANGED_EVENT, lockRunHeight } from '../view/viewport';
import { SCENES } from './keys';

/** Let the crate burst, and the end sink in, before a panel covers them. */
const DRAFT_DELAY_MS = 260;
const END_DELAY_MS = 1300;
/** Longest frame that still plays in real time; a longer stall is skipped, not fast-forwarded. */
const MAX_FRAME_MS = 100;

/** Which run to play. */
export interface RunSetup {
  readonly mode: ModeId;
  /** Campaign only. */
  readonly stage?: number;
  /** The one chosen in the garage unless given. */
  readonly car?: CarId;
  /** What to buy for it in the store. Paid as the run starts, and gone with it. */
  readonly supplies?: Supplies;
}

type Phase = 'playing' | 'paused' | 'draft' | 'over';

function chooseMode(setup: RunSetup, debug: DebugParams): ModeConfig {
  const base = setup.mode === 'sprint' ? SPRINT : setup.mode === 'endless' ? ENDLESS : stageMode(setup.stage ?? 1);
  const stage = debug.stage === null ? null : base;
  if (debug.boss !== null) return bossMode(debug.boss, stage);
  return debug.enemy === null ? base : previewMode(debug.enemy, stage);
}

/** Someone who has done this before needs no advice. */
function knows(mode: ModeConfig, { cleared, bests }: SaveData): boolean {
  return mode.stage === null ? mode.id === 'sprint' && bests.sprint > 0 : mode.stage <= cleared;
}

/** Wires input, sim and view together for one run of any mode. Starting the scene is a new run. */
export class RunScene extends Phaser.Scene {
  /** To start the same run again, which is one without supplies. */
  private setup!: RunSetup;
  private wanted: Supplies = NO_SUPPLIES;
  private hasSupplies = false;
  private mode!: ModeConfig;
  private phase: Phase = 'playing';
  private run!: Run;
  private bank!: RunBank;
  private outcome!: RunOutcome;
  private view!: RunView;
  private hud!: RunHud;
  private lessons!: Lessons;
  private sounds!: RunSounds;
  private radio!: Radio;
  private haptics!: Haptics;
  private steering!: DragSteering;
  private stepper!: FixedStep;
  private pauseMenu!: PauseMenu;
  private draftCards!: DraftCards;
  private cardKeys: readonly Phaser.Input.Keyboard.Key[] = [];
  /** Counts down to the panel for a draft or the end; null once it is showing. */
  private panelInMs: number | null = null;
  private lastFrameAt: number | null = null;

  constructor() {
    super(SCENES.run);
  }

  init({ supplies = NO_SUPPLIES, ...setup }: Partial<RunSetup>): void {
    this.setup = { mode: 'campaign', ...setup };
    this.wanted = supplies;
    this.mode = chooseMode(this.setup, getDebugParams());
  }

  private get look(): LookId {
    return getDebugParams().look ?? this.mode.look;
  }

  private get car(): CarId {
    return getDebugParams().car ?? this.setup.car ?? getSave().data.car;
  }

  preload(): void {
    behindDoors(this);
    loadLook(this, this.look);
    const { meetings, rota } = this.mode;
    const bosses = new Set([...meetings.map((meeting) => meeting.id), ...(rota?.order ?? [])]);
    if (bosses.has('overlord')) loadSheet(this, 'overlord');
    if (bosses.size > (bosses.has('overlord') ? 1 : 0)) loadSheet(this, 'elites');
  }

  create(): void {
    const { mode, car } = this;
    const debug = getDebugParams();
    const store = getSave();
    const seed = debug.seed ?? Math.floor(Math.random() * 0x1_0000_0000);
    this.game.registry.set(RUN_SEED_KEY, seed);
    const upgrades = upgradesFor(store.data, car);
    const supplies = sellSupplies(store, car, this.wanted);
    this.hasSupplies = supplies !== NO_SUPPLIES;
    this.run = new Run({
      mode,
      car,
      seed,
      startMs: debug.boss === null ? debug.startMs : bossStartMs(mode),
      ...(debug.squad === null ? {} : { squad: debug.squad }),
      ...(debug.slots === null ? {} : { slots: debug.slots }),
      unlocked: unlockedIn(store.data).powers,
      upgrades: mode.id === 'sprint' ? onlyScrapIncome(upgrades) : upgrades,
      supplies,
      powers: debug.powers,
      godMode: debug.godMode,
    });
    this.bank = new RunBank(store, this.run);
    this.phase = 'playing';
    this.panelInMs = null;
    this.lastFrameAt = null;
    this.stepper = new FixedStep(undefined, Math.ceil((MAX_FRAME_MS * 60) / 1000) + 1);

    const unlockHeight = lockRunHeight(this.game);
    this.hud = new RunHud(this, this.run, () => this.pauseRun());
    this.lessons = new Lessons(this.run, this.hud);
    if (knows(mode, store.data)) this.lessons.skip();
    this.haptics = new Haptics();
    this.radio = new Radio(this.run, this.hud, this.lessons);
    this.sounds = new RunSounds(this.run, (cue) => gameSound.play(cue));
    this.view = new RunView(this, this.run, this.look, this.hud, (event) => {
      this.sounds.hear(event);
      this.lessons.hear(event);
      this.radio.hear(event);
      this.haptics.hear(event);
    });
    this.steering = new DragSteering(this, this.run.car.halfWidth);
    this.pauseMenu = new PauseMenu(this);
    this.draftCards = new DraftCards(this, this.run.squad.onFoot);
    const { ONE, TWO, THREE } = Phaser.Input.Keyboard.KeyCodes;
    this.cardKeys = [ONE, TWO, THREE].map((code) => this.input.keyboard!.addKey(code));

    if (this.hasSupplies) playSound('purchase');
    // Only when another tab was quicker to spend it.
    else if (priceOfSupplies(this.wanted) > 0) toast(this, 'Not enough scrap: nothing was bought', 'ui_scrap');

    onBack(this, () => this.pauseRun());
    this.game.events.on(LAYOUT_CHANGED_EVENT, this.hud.applyLayout, this.hud);
    whenPlayerLeaves(this, () => {
      this.bank.keep();
      this.pauseRun();
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off(LAYOUT_CHANGED_EVENT, this.hud.applyLayout, this.hud);
      unlockHeight();
      gameSound.hush();
      gameSound.setIntensity(0);
    });
  }

  /** `now` is the browser's frame time. Phaser's own delta is capped after a pause on slow phones. */
  update(now: number): void {
    const elapsed = this.lastFrameAt === null ? 0 : now - this.lastFrameAt;
    this.lastFrameAt = now;
    const dtMs = Phaser.Math.Clamp(elapsed, 0, MAX_FRAME_MS);
    if (this.phase === 'paused') return;
    if (this.phase === 'playing') {
      watchFrame(this.game, elapsed);
      this.play(dtMs);
    } else this.waitForPanel(dtMs);
    this.haptics.update(dtMs);
    this.view.update(dtMs, this.stepper.alpha);
    this.hud.update(dtMs);
  }

  private play(dtMs: number): void {
    this.lessons.update();
    this.radio.update(dtMs);
    this.steering.updateKeys(dtMs);
    const { targetX } = this.steering;
    this.stepper.advance(this.view.takeFreeze(dtMs), (stepMs) => this.run.step(stepMs, { targetX }));
    this.sounds.update();
    gameSound.setIntensity(this.sounds.intensity);
    if (this.run.result !== null) {
      // Saved at once, in case the player is gone before the summary shows.
      this.outcome = this.bank.finish();
      this.leavePlay('over', END_DELAY_MS);
    } else if (this.run.cards !== null) {
      this.leavePlay('draft', DRAFT_DELAY_MS);
    }
  }

  private leavePlay(phase: 'draft' | 'over', panelInMs: number): void {
    this.phase = phase;
    this.panelInMs = panelInMs;
    this.steering.release();
    this.hud.setPauseVisible(false);
  }

  private waitForPanel(dtMs: number): void {
    if (this.panelInMs === null) {
      const key = this.phase === 'draft' ? this.cardKeys.findIndex((k) => Phaser.Input.Keyboard.JustDown(k)) : -1;
      if (key >= 0) this.pick(key);
      return;
    }
    this.panelInMs -= dtMs;
    if (this.panelInMs > 0) return;
    this.panelInMs = null;
    if (this.phase === 'over') new UnlockReveal(this).show(this.outcome.unlocks, () => this.showSummary());
    else this.showCards(false);
  }

  private showCards(again: boolean): void {
    const { run } = this;
    const onReroll = (): void => {
      run.reroll();
      this.showCards(true);
    };
    this.draftCards.show(run.cards!, { onPick: (index) => this.pick(index), onReroll: run.canReroll ? onReroll : null, rerollsLeft: run.rerollsLeft }, again);
  }

  private pick(index: number): void {
    if (this.run.cards?.[index] === undefined) return;
    this.run.choose(index);
    if (this.run.cards !== null) {
      this.showCards(true);
      return;
    }
    this.draftCards.hide();
    this.continuePlay();
  }

  private showSummary(): void {
    const result = this.run.result!;
    const { setup, mode, car, outcome } = this;
    const nextStage = result.won && result.stage !== null && result.stage < STAGES.length ? result.stage + 1 : null;
    const actions = {
      again: () => goTo(this, SCENES.run, setup),
      next: nextStage === null ? null : () => goTo(this, SCENES.run, { ...setup, stage: nextStage } satisfies RunSetup),
      garage: () => goTo(this, SCENES.garage),
      upgrades: () => goTo(this, SCENES.upgrades),
      store: sellsFor(getSave().data, mode.id) && !result.won ? () => goTo(this, SCENES.store, { ...setup, car } satisfies RunSetup) : null,
    };
    new Summary(this).show({ result, mode, car, outcome, save: getSave().data }, actions);
    this.input.keyboard?.once('keydown-ENTER', actions.next ?? actions.again);
    onBack(this, actions.garage);
  }

  /** Only a run in progress can pause, so this never disturbs a draft or the end screen. */
  private pauseRun(): void {
    if (this.phase !== 'playing') return;
    this.phase = 'paused';
    gameSound.hush();
    this.steering.release();
    this.hud.setPauseVisible(false);
    this.pauseMenu.show(this.run, {
      resume: () => this.resumeRun(),
      settings: () => openSettings(this, { onChange: () => this.hud.applyLayout() }),
      restart: () => this.confirmEnd('Start again?', 'Start again', () => goTo(this, SCENES.run, this.setup)),
      quit: () => this.confirmEnd('Leave this run?', 'Leave', () => goTo(this, SCENES.garage)),
    });
  }

  private confirmEnd(title: string, yes: string, leave: () => void): void {
    const { scrap } = this.run;
    const earned = scrap > 0 ? `You keep the ${scrap} scrap you have earned.` : 'You have not earned any scrap yet.';
    const words = this.hasSupplies ? `${earned} What you bought in the store was for this run only.` : earned;
    const onYes = (): void => {
      this.bank.quit();
      leave();
    };
    ask(this, { title, words, yes, no: 'Drive on', onYes });
  }

  private resumeRun(): void {
    this.pauseMenu.hide();
    this.continuePlay();
  }

  private continuePlay(): void {
    this.phase = 'playing';
    this.steering.release();
    this.stepper.reset();
    this.hud.setPauseVisible(true);
  }
}
