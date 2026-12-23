import Phaser from 'phaser';
import { RUN_SEED_KEY } from '../debug/debugOverlay';
import { getDebugParams, isAssistedRun, type DebugParams } from '../debug/debugParams';
import { loadMeta, recordSprintScore } from '../game/meta/save';
import { resolveLoadout, type Loadout } from '../game/run/loadout';
import { PauseOverlay } from '../game/ui/PauseOverlay';
import { ENDLESS, FixedStep, Run, SPRINT, STAGES, stageMode, unlockedBefore } from '../sim';
import type { CarId } from '../sim/content/cars';
import { bossMode, bossStartMs, previewMode } from '../sim/modes/debug';
import type { LookId, ModeConfig, ModeId } from '../sim/modes/types';
import { DragSteering } from '../view/input/DragSteering';
import { whenPlayerLeaves } from '../view/leaving';
import { loadLook, loadSheet } from '../view/sprint/art';
import { DraftCards } from '../view/sprint/DraftCards';
import { Lessons } from '../view/sprint/Lessons';
import { RunEnd } from '../view/sprint/RunEnd';
import { RunHud } from '../view/sprint/RunHud';
import { RunView } from '../view/sprint/RunView';
import { LAYOUT_CHANGED_EVENT, lockRunHeight } from '../view/viewport';

const SCENE_KEY = 'Run';
const DEFAULT_CAR: CarId = 'rustbucket';
/** Let the crate burst, and the end sink in, before a panel covers them. */
const DRAFT_DELAY_MS = 380;
const END_DELAY_MS = 1300;
/** Longest frame that still plays in real time; a longer stall is skipped, not fast-forwarded. */
const MAX_FRAME_MS = 100;

/** Which run to play. The legacy loadout is only passed through, so the title still remembers it. */
export interface RunSetup extends Partial<Loadout> {
  readonly mode: ModeId;
  /** Campaign only. */
  readonly stage?: number;
  readonly car?: CarId;
}

type Phase = 'playing' | 'paused' | 'draft' | 'over';

function chooseMode(setup: RunSetup, debug: DebugParams): ModeConfig {
  const base = setup.mode === 'sprint' ? SPRINT : setup.mode === 'endless' ? ENDLESS : stageMode(setup.stage ?? 1);
  const stage = debug.stage === null ? null : base;
  if (debug.boss !== null) return bossMode(debug.boss, stage);
  return debug.enemy === null ? base : previewMode(debug.enemy, stage);
}

/** Wires input, sim and view together for one run of any mode. Restarting the scene is a new run. */
export class RunScene extends Phaser.Scene {
  private setup!: RunSetup;
  private mode!: ModeConfig;
  private phase: Phase = 'playing';
  private run!: Run;
  private view!: RunView;
  private hud!: RunHud;
  private lessons!: Lessons;
  private steering!: DragSteering;
  private stepper!: FixedStep;
  private pauseOverlay!: PauseOverlay;
  private draftCards!: DraftCards;
  private endScreen!: RunEnd;
  private pauseKey!: Phaser.Input.Keyboard.Key;
  private cardKeys: readonly Phaser.Input.Keyboard.Key[] = [];
  /** Counts down to the panel for a draft or the end; null once it is showing. */
  private panelInMs: number | null = null;
  private lastFrameAt: number | null = null;

  constructor() {
    super(SCENE_KEY);
  }

  init(data: Partial<RunSetup>): void {
    const debug = getDebugParams();
    this.setup = { mode: 'sprint', ...data };
    this.mode = chooseMode(this.setup, debug);
  }

  private get look(): LookId {
    return getDebugParams().look ?? this.mode.look;
  }

  preload(): void {
    loadLook(this, this.look);
    // Power icons.
    loadSheet(this, 'menu');
    const { meetings, rota } = this.mode;
    const bosses = new Set([...meetings.map((meeting) => meeting.id), ...(rota?.order ?? [])]);
    if (bosses.has('overlord')) loadSheet(this, 'overlord');
    if (bosses.size > (bosses.has('overlord') ? 1 : 0)) loadSheet(this, 'elites');
  }

  create(): void {
    const { mode, setup } = this;
    const debug = getDebugParams();
    const seed = debug.seed ?? Math.floor(Math.random() * 0x1_0000_0000);
    this.game.registry.set(RUN_SEED_KEY, seed);
    this.run = new Run({
      mode,
      car: debug.car ?? setup.car ?? DEFAULT_CAR,
      seed,
      startMs: debug.boss === null ? debug.startMs : bossStartMs(mode),
      ...(debug.squad === null ? {} : { squad: debug.squad }),
      ...(debug.slots === null ? {} : { slots: debug.slots }),
      ...(mode.stage === null ? {} : { unlocked: unlockedBefore(mode.stage).powers }),
      powers: debug.sprintPowers,
      godMode: debug.godMode,
    });
    this.phase = 'playing';
    this.panelInMs = null;
    this.lastFrameAt = null;
    this.stepper = new FixedStep(undefined, Math.ceil((MAX_FRAME_MS * 60) / 1000) + 1);

    const unlockHeight = lockRunHeight(this.game);
    this.hud = new RunHud(this, this.run, () => this.pauseRun());
    // The sprint's hints are for whoever has never finished one.
    const knowsIt = mode.id === 'sprint' && loadMeta().sprint.bestScore > 0;
    this.lessons = new Lessons(this.run, this.hud);
    if (knowsIt) this.lessons.skip();
    this.view = new RunView(this, this.run, this.look, this.hud, (event) => this.lessons.hear(event));
    this.steering = new DragSteering(this, this.run.car.halfWidth);
    this.pauseOverlay = new PauseOverlay(this);
    this.draftCards = new DraftCards(this, this.run.squad.onFoot);
    this.endScreen = new RunEnd(this);
    const { ESC, ONE, TWO, THREE } = Phaser.Input.Keyboard.KeyCodes;
    this.pauseKey = this.input.keyboard!.addKey(ESC);
    this.cardKeys = [ONE, TWO, THREE].map((code) => this.input.keyboard!.addKey(code));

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
    this.lessons.update();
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
    const { setup } = this;
    const assisted = isAssistedRun(getDebugParams());
    const record = assisted || result.mode !== 'sprint' ? null : recordSprintScore(result.score);
    const nextStage = result.won && result.stage !== null && result.stage < STAGES.length ? result.stage + 1 : null;
    this.endScreen.show(
      {
        result,
        assisted,
        lines: this.mode.finale?.lines ?? 0,
        best: record === null ? null : { score: record.best, isNew: record.isNewBest },
        counts: this.run.squad.onFoot ? 'soldiers' : 'cells',
      },
      {
        again: () => this.scene.restart(setup),
        next: nextStage === null ? null : () => this.scene.restart({ ...setup, stage: nextStage } satisfies RunSetup),
        quit: () => this.scene.start('Title', resolveLoadout(setup)),
      },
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
      () => this.scene.start('Title', resolveLoadout(this.setup)),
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
