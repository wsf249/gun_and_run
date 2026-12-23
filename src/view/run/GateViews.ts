import type Phaser from 'phaser';
import { getSettings } from '../../save/session';
import { ROAD_HALF_WIDTH } from '../../sim/geometry';
import { gateSideAt, type GatePair, type GatePanel, type GateSide, type Gates } from '../../sim/run/Gates';
import { gateLabel, isGoodGate, type GateValue } from '../../sim/run/gateMath';
import { ART_SCALE, type RunFrame } from '../art/sheets';
import { COLORS, DEPTH } from '../art/palette';
import { lerp, type Projection } from './Projection';
import {
  KeyedViews,
  addArt,
  addDigits,
  addFill,
  hiddenPool,
  setDigits,
  type Digits,
  type Sprite,
} from '../art/sprites';

const PANEL_HEIGHT = 104;
/** Lights are drawn at half size, like the panels. */
const LIGHTS_SCALE = ART_SCALE * 2;
const LABEL_SIZE = 84;
const TIMES_LABEL_SIZE = 104;
/** Within this distance the half you are about to take lights up and the other dims. */
const DECIDING_Z = 520;
const PULSE_MS = 130;

/** Every kind of gate has a pattern as well as a colour, for players who can't tell the colours apart. */
function panelLook(value: GateValue): { readonly frame: RunFrame; readonly color: number } {
  if (value.op === 'add' && value.amount === 0) return { frame: 'gatePanelNeutral', color: COLORS.neutral };
  if (!isGoodGate(value)) return { frame: 'gatePanelBad', color: COLORS.bad };
  return { frame: value.op === 'times' ? 'gatePanelTimes' : 'gatePanelGood', color: COLORS.good };
}

class PanelView {
  private readonly fill: Sprite;
  private readonly frame: Sprite;
  private readonly lights: Sprite;
  private readonly track: Sprite;
  private readonly charge: Sprite;
  private readonly label: Digits;
  private pulseMs = 0;
  private flashMs = 0;

  constructor(scene: Phaser.Scene) {
    this.fill = addArt(scene, 'gatePanelNeutral', DEPTH.gate);
    this.frame = addArt(scene, 'gateFrame', DEPTH.gate + 0.1);
    this.lights = addArt(scene, 'gateLights', DEPTH.gate + 0.2);
    this.track = addFill(scene, COLORS.ink, DEPTH.gate + 0.1);
    this.charge = addFill(scene, COLORS.white, DEPTH.gate + 0.2);
    this.label = addDigits(scene, LABEL_SIZE, DEPTH.labels);
  }

  private get parts(): readonly (Sprite | Digits)[] {
    return [this.fill, this.frame, this.lights, this.track, this.charge, this.label];
  }

  setVisible(on: boolean): void {
    for (const part of this.parts) part.setVisible(on);
    this.pulseMs = 0;
    this.flashMs = 0;
  }

  destroy(): void {
    for (const part of this.parts) part.destroy();
  }

  bump(turnedGood: boolean): void {
    this.pulseMs = PULSE_MS;
    if (turnedGood && getSettings().flashes) this.flashMs = 260;
  }

  draw(
    look: {
      x: number;
      y: number;
      scale: number;
      /** Of the panel, in road units. */
      span: number;
      value: GateValue;
      charge: number | null;
      /** Fades a passed gate out before it slides under the squad's number. */
      fade: number;
      mood: 'plain' | 'aimed' | 'dimmed' | 'taken' | 'missed';
    },
    dtMs: number,
  ): void {
    const { x, y, scale, span, value, charge, fade, mood } = look;
    this.pulseMs = Math.max(0, this.pulseMs - dtMs);
    this.flashMs = Math.max(0, this.flashMs - dtMs);
    const width = span * scale;
    const stretch = span / ROAD_HALF_WIDTH;
    const height = PANEL_HEIGHT * scale;
    const { frame, color } = panelLook(value);
    const alpha = { plain: 0.62, aimed: 0.85, dimmed: 0.4, taken: 0, missed: 0.22 }[mood];

    this.fill
      .setFrame(frame, false, false)
      .setPosition(x, y)
      .setDisplaySize(width, height)
      .setTint(this.flashMs > 0 ? COLORS.white : color)
      .setAlpha(alpha * fade);
    const standing = mood === 'taken' ? 0 : mood === 'missed' ? 0.35 * fade : 1;
    this.frame.setPosition(x, y).setScale(ART_SCALE * scale * stretch, ART_SCALE * scale).setAlpha(standing);
    this.lights
      .setPosition(x, y)
      .setScale(LIGHTS_SCALE * scale * stretch, LIGHTS_SCALE * scale)
      .setTint(mood === 'aimed' ? COLORS.white : color)
      .setAlpha(standing);

    const showCharge = charge !== null && mood !== 'taken' && mood !== 'missed';
    const barWidth = width * 0.76;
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
      .setScale(((base / LABEL_SIZE) * scale * pop * Math.min(1, 0.4 + 0.6 * stretch)) || 0.01)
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
    const line = lerp(pair.prevX, pair.x, this.alpha);
    const next = this.gates.list.find((g) => g.taken === null) === pair;
    const half = (side: GateSide, panel: GatePanel): void => {
      const aimed = next && z < DECIDING_Z;
      const mine = side === (pair.taken ?? gateSideAt(this.carX, pair));
      const edge = side === 'left' ? -ROAD_HALF_WIDTH : ROAD_HALF_WIDTH;
      view[side].draw(
        {
          x: this.projection.x((edge + line) / 2, z),
          span: Math.abs(edge - line),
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
