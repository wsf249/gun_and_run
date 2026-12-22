import type Phaser from 'phaser';
import { ROAD_HALF_WIDTH } from '../../sim/geometry';
import { gateSideAt, type GatePair, type GatePanel, type GateSide, type Gates } from '../../sim/run/Gates';
import { gateLabel, isGoodGate, type GateValue } from '../../sim/run/gateMath';
import { COLORS, DEPTH } from './palette';
import { lerp, type Projection } from './Projection';
import {
  KeyedViews,
  addDigits,
  addFill,
  hiddenPool,
  setDigits,
  type Digits,
  type Sprite,
} from './sprites';

const PANEL_HEIGHT = 104;
const POST = 10;
const LABEL_SIZE = 84;
const TIMES_LABEL_SIZE = 104;
const HALF = ROAD_HALF_WIDTH / 2;
/** Within this distance the half you are about to take lights up and the other dims. */
const DECIDING_Z = 520;
const PULSE_MS = 130;

class PanelView {
  private readonly fill: Sprite;
  private readonly rim: Sprite;
  private readonly track: Sprite;
  private readonly charge: Sprite;
  private readonly label: Digits;
  private pulseMs = 0;
  private flashMs = 0;

  constructor(scene: Phaser.Scene) {
    this.fill = addFill(scene, COLORS.good, DEPTH.gate);
    this.rim = addFill(scene, COLORS.good, DEPTH.gate);
    this.track = addFill(scene, COLORS.ink, DEPTH.gate);
    this.charge = addFill(scene, COLORS.white, DEPTH.gate);
    this.label = addDigits(scene, LABEL_SIZE, DEPTH.labels);
  }

  setVisible(on: boolean): void {
    for (const part of [this.fill, this.rim, this.track, this.charge, this.label]) part.setVisible(on);
    this.pulseMs = 0;
    this.flashMs = 0;
  }

  destroy(): void {
    for (const part of [this.fill, this.rim, this.track, this.charge, this.label]) part.destroy();
  }

  bump(turnedGood: boolean): void {
    this.pulseMs = PULSE_MS;
    if (turnedGood) this.flashMs = 260;
  }

  draw(
    look: {
      x: number;
      y: number;
      scale: number;
      value: GateValue;
      charge: number | null;
      /** Fades a passed gate out before it slides under the squad's number. */
      fade: number;
      mood: 'plain' | 'aimed' | 'dimmed' | 'taken' | 'missed';
    },
    dtMs: number,
  ): void {
    const { x, y, scale, value, charge, fade, mood } = look;
    this.pulseMs = Math.max(0, this.pulseMs - dtMs);
    this.flashMs = Math.max(0, this.flashMs - dtMs);
    const width = (ROAD_HALF_WIDTH - 6) * scale;
    const height = PANEL_HEIGHT * scale;
    const zero = value.op === 'add' && value.amount === 0;
    const color = zero ? COLORS.neutral : isGoodGate(value) ? COLORS.good : COLORS.bad;
    const alpha = { plain: 0.62, aimed: 0.85, dimmed: 0.4, taken: 0, missed: 0.22 }[mood];

    this.fill
      .setPosition(x, y)
      .setDisplaySize(width, height)
      .setTint(this.flashMs > 0 ? COLORS.white : color)
      .setAlpha(alpha * fade);
    this.rim
      .setPosition(x, y - height / 2)
      .setDisplaySize(width, POST * (mood === 'aimed' ? 1.5 : 1) * scale)
      .setTint(mood === 'aimed' ? COLORS.white : color)
      .setAlpha(mood === 'taken' ? 0 : mood === 'missed' ? 0.3 * fade : 1);

    const showCharge = charge !== null && mood !== 'taken' && mood !== 'missed';
    const barWidth = width * 0.8;
    this.track
      .setVisible(showCharge)
      .setPosition(x, y + height / 2 - 11 * scale)
      .setDisplaySize(barWidth + 6, 13 * scale)
      .setAlpha(0.75);
    this.charge
      .setVisible(showCharge && charge > 0)
      .setPosition(x - (barWidth * (1 - (charge ?? 0))) / 2, y + height / 2 - 11 * scale)
      .setDisplaySize(Math.max(1, barWidth * (charge ?? 0)), 7 * scale)
      .setTint(charge !== null && charge >= 1 ? COLORS.goodLight : COLORS.white);

    setDigits(this.label, gateLabel(value));
    const base = value.op === 'times' ? TIMES_LABEL_SIZE : LABEL_SIZE;
    const pop = 1 + 0.28 * (this.pulseMs / PULSE_MS);
    this.label
      .setPosition(x, y - 7 * scale)
      .setScale(((base / LABEL_SIZE) * scale * pop) || 0.01)
      .setAlpha(mood === 'taken' ? 0 : mood === 'missed' ? 0.6 * fade : 1);
  }
}

class PairView {
  readonly left: PanelView;
  readonly right: PanelView;
  constructor(scene: Phaser.Scene) {
    this.left = new PanelView(scene);
    this.right = new PanelView(scene);
  }
  setVisible(on: boolean): void {
    this.left.setVisible(on);
    this.right.setVisible(on);
  }
  destroy(): void {
    this.left.destroy();
    this.right.destroy();
  }
}

export class GateViews {
  private readonly views: KeyedViews<GatePair, PairView>;
  private alpha = 0;
  private dtMs = 0;
  private carX = 0;

  constructor(
    scene: Phaser.Scene,
    private readonly projection: Projection,
    private readonly gates: Gates,
  ) {
    const pool = hiddenPool(() => new PairView(scene));
    this.views = new KeyedViews(
      () => {
        const view = pool.acquire();
        view.setVisible(true);
        return view;
      },
      (view, pair) => this.draw(view, pair),
      (view) => pool.release(view),
    );
  }

  bump(id: number, side: GateSide, turnedGood: boolean): void {
    this.views.get(id)?.[side].bump(turnedGood);
  }

  update(dtMs: number, alpha: number, carX: number): void {
    this.alpha = alpha;
    this.dtMs = dtMs;
    this.carX = carX;
    this.views.sync(this.gates.list);
  }

  private draw(view: PairView, pair: GatePair): void {
    const z = lerp(pair.prevZ, pair.z, this.alpha);
    const scale = this.projection.scale(z);
    const next = this.gates.list.find((g) => g.taken === null) === pair;
    const half = (side: GateSide, panel: GatePanel): void => {
      const aimed = next && z < DECIDING_Z;
      const mine = side === (pair.taken ?? gateSideAt(this.carX));
      view[side].draw(
        {
          x: this.projection.x(side === 'left' ? -HALF : HALF, z),
          y: this.projection.y(z),
          scale,
          value: this.gates.valueOf(panel),
          charge: this.gates.chargeOf(panel),
          fade: Math.max(0, Math.min(1, 1 + (z + 50) / 90)),
          mood: pair.taken !== null ? (mine ? 'taken' : 'missed') : aimed ? (mine ? 'aimed' : 'dimmed') : 'plain',
        },
        this.dtMs,
      );
    };
    half('left', pair.left);
    half('right', pair.right);
  }
}
