import Phaser from 'phaser';
import { RUN_SEED_KEY } from '../debug/debugOverlay';
import { getDebugParams, isAssistedRun } from '../debug/debugParams';
import { loadMeta, recordSprintScore } from '../game/meta/save';
import { resolveLoadout, type Loadout } from '../game/run/loadout';
import { PauseOverlay } from '../game/ui/PauseOverlay';
import { FixedStep, PRACTICE, Run, SPRINT } from '../sim';
import type { CarId } from '../sim/content/cars';
import type { LookId, ModeConfig } from '../sim/modes/types';
import { DragSteering } from '../view/input/DragSteering';
import { whenPlayerLeaves } from '../view/leaving';
import { loadLook, loadSheet } from '../view/sprint/art';
import { DraftCards } from '../view/sprint/DraftCards';
import { RunView } from '../view/sprint/RunView';
import { SprintEnd } from '../view/sprint/SprintEnd';
import { SprintHud } from '../view/sprint/SprintHud';
import { LAYOUT_CHANGED_EVENT, lockRunHeight } from '../view/viewport';

const SCENE_KEY = 'Sprint';
const DEFAULT_CAR: CarId = 'rustbucket';
/** Let the crate burst, and the end sink in, before a panel covers them. */
const DRAFT_DELAY_MS = 380;
const END_DELAY_MS = 1300;
/** Longest frame that still plays in real time; a longer stall is skipped, not fast-forwarded. */
const MAX_FRAME_MS = 100;
/** First-time players only: when each hint shows, and what it says. */
const HINTS: readonly (readonly [number, string])[] = [
  [0, 'Drag to steer'],
  [4500, 'Shots raise gates'],
];
const HINT_MS = 3000;

type Phase = 'playing' | 'paused' | 'draft' | 'over';

/** Wires input, sim and view together for one run. Restarting the scene is a new run. */
export class SprintScene extends Phaser.Scene {
  private loadout!: Loadout;
  private phase: Phase = 'playing';
  private run!: Run;
  private view!: RunView;
  private hud!: SprintHud;
  private steering!: DragSteering;
  private stepper!: FixedStep;
  private pauseOverlay!: PauseOverlay;
  private draftCards!: DraftCards;
  private endScreen!: SprintEnd;
  private pauseKey!: Phaser.Input.Keyboard.Key;
  private cardKeys: readonly Phaser.Input.Keyboard.Key[] = [];
  /** Counts down to the panel for a draft or the end; null once it is showing. */
  private panelInMs: number | null = null;
  private hintsLeft: (readonly [number, string])[] = [];
  private lastFrameAt: number | null = null;

  constructor() {
    super(SCENE_KEY);
  }

  /** The legacy loadout is only passed through, so the title still remembers it. */
  init(data?: Partial<Loadout>): void {
    this.loadout = resolveLoadout(data);
  }

  private get mode(): ModeConfig {
    return getDebugParams().skipTo === 'practice' ? PRACTICE : SPRINT;
  }

  private get look(): LookId {
    return getDebugParams().look ?? this.mode.look;
  }

  preload(): void {
    loadLook(this, this.look);
    // Power icons.
    loadSheet(this, 'menu');
  }

  create(): void {
    const debug = getDebugParams();
    const seed = debug.seed ?? Math.floor(Math.random() * 0x1_0000_0000);
    this.game.registry.set(RUN_SEED_KEY, seed);
    this.run = new Run({
      mode: this.mode,
      car: debug.car ?? DEFAULT_CAR,
      seed,
      startMs: debug.startMs,
      ...(debug.squad === null ? {} : { squad: debug.squad }),
      ...(debug.slots === null ? {} : { slots: debug.slots }),
      powers: debug.sprintPowers,
      godMode: debug.godMode,
    });
    this.phase = 'playing';
    this.panelInMs = null;
    this.lastFrameAt = null;
    this.stepper = new FixedStep(undefined, Math.ceil((MAX_FRAME_MS * 60) / 1000) + 1);

    const unlockHeight = lockRunHeight(this.game);
    this.hud = new SprintHud(this, this.run, () => this.pauseRun());
    this.view = new RunView(this, this.run, this.look, (words, ms) => this.hud.announce(words, ms));
    this.steering = new DragSteering(this, this.run.car.halfWidth);
    this.pauseOverlay = new PauseOverlay(this);
    this.draftCards = new DraftCards(this, this.run.squad.onFoot);
    this.endScreen = new SprintEnd(this);
    const { ESC, ONE, TWO, THREE } = Phaser.Input.Keyboard.KeyCodes;
    this.pauseKey = this.input.keyboard!.addKey(ESC);
    this.cardKeys = [ONE, TWO, THREE].map((code) => this.input.keyboard!.addKey(code));
    this.hintsLeft = loadMeta().sprint.bestScore === 0 ? [...HINTS] : [];

    this.game.events.on(LAYOUT_CHANGED_EVENT, this.hud.applyLayout, this.hud);
    whenPlayerLeaves(this, () => this.pauseRun());
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off(LAYOUT_CHANGED_EVENT, this.hud.applyLayout, this.hud);
      unlockHeight();
    });
  }

  /** `now` is the browser's frame time. Phaser's own delta is capped after a pause on slow phones. */
  update(now: number): void {
    const elapsed = this.lastFrameAt === null ? 0 : now - this.lastFrameAt;
    this.lastFrameAt = now;
    const dtMs = Phaser.Math.Clamp(elapsed, 0, MAX_FRAME_MS);

    if (Phaser.Input.Keyboard.JustDown(this.pauseKey)) {
      if (this.phase === 'paused') this.resumeRun();
      else this.pauseRun();
    }
    if (this.phase === 'paused') return;
    if (this.phase === 'playing') this.play(dtMs);
    else this.waitForPanel(dtMs);
    this.view.update(dtMs, this.stepper.alpha);
    this.hud.update(dtMs);
  }

  private play(dtMs: number): void {
    if (this.hintsLeft.length > 0 && this.run.timeMs >= this.hintsLeft[0]![0]) {
      this.hud.showHint(this.hintsLeft.shift()![1], HINT_MS);
    }
    this.steering.updateKeys(dtMs);
    const { targetX } = this.steering;
    this.stepper.advance(this.view.takeFreeze(dtMs), (stepMs) => this.run.step(stepMs, { targetX }));
    if (this.run.result !== null) this.leavePlay('over', END_DELAY_MS);
    else if (this.run.cards !== null) this.leavePlay('draft', DRAFT_DELAY_MS);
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
    if (this.phase === 'over') this.showEnd();
    else this.draftCards.show(this.run.cards!, (index) => this.pick(index));
  }

  private pick(index: number): void {
    if (this.run.cards?.[index] === undefined) return;
    this.run.choose(index);
    if (this.run.cards !== null) {
      this.draftCards.show(this.run.cards, (next) => this.pick(next));
      return;
    }
    this.draftCards.hide();
    this.continuePlay();
  }

  private showEnd(): void {
    const result = this.run.result!;
    const assisted = isAssistedRun(getDebugParams());
    const record = assisted ? { best: 0, isNewBest: false } : recordSprintScore(result.score);
    this.endScreen.show(
      { result, lines: this.mode.finale.lines, assisted, counts: this.run.squad.onFoot ? 'soldiers' : 'cells', ...record },
      () => this.scene.restart(this.loadout),
      () => this.scene.start('Title', this.loadout),
    );
  }

  /** Only a run in progress can pause, so this never disturbs a draft or the end screen. */
  private pauseRun(): void {
    if (this.phase !== 'playing') return;
    this.phase = 'paused';
    this.steering.release();
    this.hud.setPauseVisible(false);
    this.pauseOverlay.show(
      () => this.resumeRun(),
      () => this.scene.start('Title', this.loadout),
    );
  }

  private resumeRun(): void {
    this.pauseOverlay.hide();
    this.continuePlay();
  }

  private continuePlay(): void {
    this.phase = 'playing';
    this.steering.release();
    this.stepper.reset();
    this.hud.setPauseVisible(true);
  }
}
