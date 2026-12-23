import type Phaser from 'phaser';
import type { RunResult } from '../../sim/run/Run';
import { UiLayer } from '../../game/ui/UiLayer';
import { LOGICAL_WIDTH, getLayout } from '../layout';
import { DEPTH } from './palette';

export interface SprintEndInfo {
  readonly result: RunResult;
  readonly lines: number;
  readonly best: number;
  readonly isNewBest: boolean;
  /** Debug head starts are playable but don't count. */
  readonly assisted: boolean;
  /** What the big number counted. */
  readonly counts: 'soldiers' | 'cells';
}

export class SprintEnd {
  private readonly ui: UiLayer;

  constructor(scene: Phaser.Scene) {
    this.ui = new UiLayer(scene, DEPTH.overlay);
  }

  show(info: SprintEndInfo, onRestart: () => void, onQuit: () => void): void {
    const { result } = info;
    const cx = LOGICAL_WIDTH / 2;
    const { height } = getLayout();
    const at = (share: number): number => height * share;
    const wrecked = result.reason === 'wrecked';
    const title = wrecked ? 'Car wrecked' : result.linesBroken >= info.lines ? 'Breakthrough!' : 'Charge over';

    this.ui.backdrop(0x0b0d12, 0.93);
    this.ui.text(cx, at(0.15), title, 50, wrecked ? '#fca5a5' : '#e6fffb', { fontStyle: 'bold' });
    this.ui.text(cx, at(0.255), String(result.score), 130, '#ffffff', { fontStyle: 'bold' });
    const best = info.assisted
      ? 'Debug run, not saved'
      : info.isNewBest
        ? 'New best!'
        : `Best ${info.best}`;
    this.ui.text(cx, at(0.335), best, 36, info.isNewBest ? '#86efac' : '#94a3b8', { fontStyle: 'bold' });

    const rows: readonly (readonly [string, string])[] = [
      ['Barricades broken', `${result.linesBroken} of ${info.lines}`],
      [info.counts === 'cells' ? 'Most cells' : 'Biggest squad', String(result.squadPeak)],
      ['Raiders beaten', String(result.stats.kills)],
    ];
    rows.forEach(([label, value], i) => {
      const y = at(0.425) + i * 58;
      this.ui.text(cx - 250, y, label, 32, '#cbd5e1').setOrigin(0, 0.5);
      this.ui.text(cx + 250, y, value, 36, '#ffffff', { fontStyle: 'bold' }).setOrigin(1, 0.5);
    });

    this.ui.button(cx, at(0.7), { width: 520, height: 140, fill: 0x0f766e, hoverFill: 0x14918a, stroke: 0x5eead4 }, onRestart);
    this.ui.text(cx, at(0.7), 'Restart', 54, '#ffffff', { fontStyle: 'bold' });
    this.ui.button(cx, at(0.83), { width: 360, height: 84, fill: 0x334155, hoverFill: 0x3d4f63, stroke: 0x64748b }, onQuit);
    this.ui.text(cx, at(0.83), 'Back to menu', 30, '#f8fafc');
  }
}
