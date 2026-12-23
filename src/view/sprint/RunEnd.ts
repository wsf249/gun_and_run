import type Phaser from 'phaser';
import { LAST_STAGE, getStage } from '../../sim/modes/campaign';
import type { RunResult } from '../../sim/run/Run';
import { UiLayer } from '../../game/ui/UiLayer';
import { LOGICAL_WIDTH, getLayout } from '../layout';
import { DEPTH } from './palette';

export interface RunEndInfo {
  readonly result: RunResult;
  /** Barricades of a sprint; 0 elsewhere. */
  readonly lines: number;
  /** Best sprint score so far; null where none is kept. */
  readonly best: { readonly score: number; readonly isNew: boolean } | null;
  /** Debug head starts are playable but don't count. */
  readonly assisted: boolean;
  /** What the big number counted. */
  readonly counts: 'soldiers' | 'cells';
}

export interface RunEndActions {
  readonly again: () => void;
  /** Set when there is a next stage to go to. */
  readonly next: (() => void) | null;
  readonly quit: () => void;
}

const clock = (ms: number): string => `${Math.floor(ms / 60_000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;

function titleOf({ result, lines }: RunEndInfo): string {
  if (result.stage === LAST_STAGE && result.won) return 'The road is yours!';
  if (result.stage !== null && result.won) return 'Stage clear!';
  if (result.reason === 'wrecked') return 'Car wrecked';
  return lines > 0 && result.linesBroken >= lines ? 'Breakthrough!' : 'Charge over';
}

/** How the run went. Plain for now; the full summary comes with the garage. */
export class RunEnd {
  private readonly ui: UiLayer;

  constructor(scene: Phaser.Scene) {
    this.ui = new UiLayer(scene, DEPTH.overlay);
  }

  show(info: RunEndInfo, actions: RunEndActions): void {
    const { result, best } = info;
    const cx = LOGICAL_WIDTH / 2;
    const { height } = getLayout();
    const at = (share: number): number => height * share;
    const lost = result.reason === 'wrecked' && result.mode !== 'endless';

    this.ui.backdrop(0x0b0d12, 0.93);
    this.ui.text(cx, at(0.13), titleOf(info), 54, lost ? '#fca5a5' : '#e6fffb', { fontStyle: 'bold' });
    const [big, small] = this.headline(info);
    this.ui.text(cx, at(0.225), big, big.length > 7 ? 84 : 124, '#ffffff', { fontStyle: 'bold' });
    this.ui.text(cx, at(0.3), info.assisted ? 'Debug run, not saved' : small, 34, best?.isNew === true ? '#86efac' : '#94a3b8', { fontStyle: 'bold' });

    const rows: readonly (readonly [string, string])[] = [
      ...(info.lines > 0 ? [['Barricades broken', `${result.linesBroken} of ${info.lines}`] as const] : [['Time', clock(result.timeMs)] as const]),
      ...(lost && result.bossLeft !== null ? [['Boss health left', `${Math.ceil(result.bossLeft * 100)}%`] as const] : []),
      [info.counts === 'cells' ? 'Most cells' : 'Biggest squad', String(result.squadPeak)],
      ['Raiders beaten', String(result.stats.kills)],
      ['Vehicles wrecked', String(result.stats.vehiclesDestroyed)],
      ['Scrap', `+${result.scrap}`],
    ];
    rows.forEach(([label, value], i) => {
      const y = at(0.38) + i * 54;
      this.ui.text(cx - 250, y, label, 32, '#cbd5e1').setOrigin(0, 0.5);
      this.ui.text(cx + 250, y, value, 36, '#ffffff', { fontStyle: 'bold' }).setOrigin(1, 0.5);
    });

    this.ui.button(cx, at(0.7), { width: 520, height: 130, fill: 0x0f766e, hoverFill: 0x14918a, stroke: 0x5eead4 }, actions.next ?? actions.again);
    this.ui.text(cx, at(0.7), actions.next !== null ? 'Next stage' : result.mode === 'campaign' ? 'Try again' : 'Restart', 54, '#ffffff', { fontStyle: 'bold' });
    this.ui.button(cx, at(0.83), { width: 360, height: 84, fill: 0x334155, hoverFill: 0x3d4f63, stroke: 0x64748b }, actions.quit);
    this.ui.text(cx, at(0.83), 'Back to menu', 30, '#f8fafc');
  }

  private headline({ result, best }: RunEndInfo): readonly [string, string] {
    if (result.stage !== null) return [getStage(result.stage).name, `Stage ${result.stage} of ${LAST_STAGE}`];
    if (result.mode === 'endless') return [`${result.distance} m`, 'Endless'];
    const words = best === null ? '' : best.isNew ? 'New best!' : `Best ${best.score}`;
    return [String(result.score), words];
  }
}
