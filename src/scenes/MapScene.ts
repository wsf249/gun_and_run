import Phaser from 'phaser';
import { nextStage } from '../save/progress';
import { getSave } from '../save/session';
import { LAST_STAGE, STAGES, getStage, type Unlock } from '../sim/modes/campaign';
import type { LookId } from '../sim/modes/types';
import { LOOKS } from '../view/art/looks';
import { COLORS, DEPTH } from '../view/art/palette';
import { ART_SCALE, loadLook, propsTexture } from '../view/art/sheets';
import { addArt } from '../view/art/sprites';
import { LOGICAL_WIDTH, getLayout } from '../view/layout';
import { CarPicture } from '../view/menu/CarPicture';
import { HEADER_HEIGHT, addHeader } from '../view/menu/header';
import { restartWhenStale } from '../view/menu/restart';
import { iconFor, wordsFor } from '../view/menu/unlocks';
import { Button } from '../view/ui/Button';
import { behindDoors, goTo } from '../view/ui/curtain';
import { addPlate } from '../view/ui/plates';
import { MIN_TOUCH, onTap, squash } from '../view/ui/press';
import { INKS, addText, clockText } from '../view/ui/text';
import { toast } from '../view/ui/toast';
import { SCENES } from './keys';
import type { RunSetup } from './RunScene';

const PANEL = { width: 696, height: 326 } as const;
/** Across the screen, one per stage; the road swings from side to side. */
const BENDS = [180, 372, 548, 368, 172, 352, 546, 366, 176, 360] as const;
const NODE_SIZE = 0.8;
const ROAD_WIDTH = 46;
const LOOK_IDS = Object.keys(LOOKS) as readonly LookId[];

interface Spot {
  readonly x: number;
  readonly y: number;
}

/** Ten stages along one road, from the first at the bottom to the storm at the top. */
export class MapScene extends Phaser.Scene {
  private selected = 1;
  private spots: readonly Spot[] = [];
  private ring!: Phaser.GameObjects.Arc;
  private details: Phaser.GameObjects.Container | null = null;

  constructor() {
    super(SCENES.map);
  }

  preload(): void {
    behindDoors(this);
    for (const look of LOOK_IDS) loadLook(this, look);
  }

  create(data: { readonly stage?: number }): void {
    const save = getSave().data;
    const { height, safe } = getLayout();
    const top = safe.top + HEADER_HEIGHT;
    const bottom = height - safe.bottom - PANEL.height - 16;
    const step = (bottom - top - 150) / (LAST_STAGE - 1);
    this.spots = BENDS.map((x, i) => ({ x, y: bottom - 62 - i * step }));
    this.details = null;

    this.drawLand(top, height, step);
    this.drawRoad();
    this.ring = this.add.circle(0, 0, 50).setStrokeStyle(7, COLORS.white).setDepth(DEPTH.gate);
    this.tweens.add({ targets: this.ring, scale: 1.1, duration: 560, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    for (const { number } of STAGES) this.addNode(number, save.cleared);
    const here = this.spots[nextStage(save) - 1]!;
    if (save.cleared < LAST_STAGE) {
      const car = new CarPicture(this, here.x, here.y - 62, save.car, 0.52).setDepth(DEPTH.car);
      this.tweens.add({ targets: car, y: '-=6', duration: 480, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
    addHeader(this, 'The road', save.scrap, () => goTo(this, SCENES.garage));
    this.select(data.stage ?? nextStage(save));
    this.input.keyboard?.on('keydown-ENTER', () => this.start());
    restartWhenStale(this, () => ({ stage: this.selected }));
  }

  /** Each look's ground with its own things growing on it, where its stages are. */
  private drawLand(top: number, bottom: number, step: number): void {
    const edgeAbove = (look: LookId): number => {
      const last = STAGES.filter((stage) => stage.look === look).at(-1)!.number;
      return last === LAST_STAGE ? top : this.spots[last - 1]!.y - step / 2;
    };
    let from = bottom;
    LOOK_IDS.forEach((look, band) => {
      const to = edgeAbove(look);
      const { ground, props } = LOOKS[look];
      const land = this.add.graphics().setDepth(DEPTH.road + 0.5 - band * 0.1);
      const jag = band === LOOK_IDS.length - 1 ? 0 : 9;
      const edge = Array.from({ length: 9 }, (_, i) => new Phaser.Math.Vector2(i * 90, to + (i % 2 === 0 ? -jag : jag)));
      land.fillStyle(ground).fillPoints([new Phaser.Math.Vector2(0, from + 20), ...edge, new Phaser.Math.Vector2(LOGICAL_WIDTH, from + 20)], true);
      if (band < LOOK_IDS.length - 1) land.lineStyle(6, COLORS.ink).strokePoints(edge);
      const rows = Math.max(1, Math.round((from - to) / 88));
      for (let i = 0; i < rows * 2; i++) {
        const side = i % 2 === 0 ? 0 : 1;
        const y = to + ((Math.floor(i / 2) + 0.5) / rows) * (from - to);
        const near = this.spots.reduce((a, b) => (Math.abs(b.y - y) < Math.abs(a.y - y) ? b : a));
        // Where the road is not.
        const x = side === 0 ? (near.x > 300 ? 96 + ((i * 37) % 60) : 640) : near.x < 420 ? 610 - ((i * 53) % 70) : 78;
        if (y > bottom - PANEL.height || Math.abs(x - near.x) < 130) continue;
        this.add.image(x, y + ((i * 29) % 30) - 15, propsTexture(look), props[(i * 3 + band) % props.length]).setScale(ART_SCALE * 0.82).setDepth(DEPTH.props).setAlpha(0.95);
      }
      from = to;
    });
  }

  private drawRoad(): void {
    const first = this.spots[0]!;
    const last = this.spots.at(-1)!;
    const through = [{ x: first.x - 160, y: first.y + 130 }, ...this.spots, { x: last.x + 150, y: last.y - 90 }];
    const points = new Phaser.Curves.Spline(through.map(({ x, y }) => new Phaser.Math.Vector2(x, y))).getSpacedPoints(150);
    const road = this.add.graphics().setDepth(DEPTH.marks);
    for (const [width, color] of [[ROAD_WIDTH + 12, COLORS.ink], [ROAD_WIDTH, 0x565058]] as const) {
      // Discs instead of a stroke: thick strokes crack open in the bends.
      road.fillStyle(color);
      for (const { x, y } of points) road.fillCircle(x, y, width / 2);
      for (let i = 1; i < points.length; i++) {
        const [a, b] = [points[i - 1]!, points[i]!];
        road.lineStyle(width, color).lineBetween(a.x, a.y, b.x, b.y);
      }
    }
    road.lineStyle(5, COLORS.playerLight, 0.75);
    for (let i = 2; i < points.length - 1; i += 4) road.lineBetween(points[i]!.x, points[i]!.y, points[i + 1]!.x, points[i + 1]!.y);
  }

  private addNode(stage: number, cleared: number): void {
    const { x, y } = this.spots[stage - 1]!;
    const done = stage <= cleared;
    const open = stage <= cleared + 1;
    const node = this.add.container(x, y, [addArt(this, done ? 'node_done' : open ? 'node_next' : 'node_locked', 0).setScale(ART_SCALE * NODE_SIZE)]).setDepth(DEPTH.gate + 1);
    node.add(addText(this, 0, -3, String(stage), 36, { color: open ? INKS.dark : INKS.soft }));
    if (done) node.add(addArt(this, 'ui_check', 0).setScale(ART_SCALE * 0.6).setPosition(28, 22));
    else if (!open) node.add(addArt(this, 'ui_lock', 0).setScale(ART_SCALE * 0.44).setPosition(28, 22));
    node.setSize(MIN_TOUCH, Math.min(MIN_TOUCH, 88)).setInteractive({ useHandCursor: true });
    squash(node);
    onTap(node, () => this.select(stage));
  }

  private select(stage: number): void {
    this.selected = stage;
    const { x, y } = this.spots[stage - 1]!;
    this.ring.setPosition(x, y - 2);
    this.details?.destroy();
    this.details = this.describe(stage);
  }

  private describe(number: number): Phaser.GameObjects.Container {
    const save = getSave().data;
    const { height, safe } = getLayout();
    const { name, flavour, unlocks } = getStage(number);
    const done = number <= save.cleared;
    const open = number <= save.cleared + 1;
    const left = -PANEL.width / 2 + 46;
    const best = save.bests.stageMs[number];
    const status = done ? (best === undefined ? 'Cleared' : `Best ${clockText(best)}`) : open ? 'Next up' : 'Locked';
    const crowded = unlocks.length > 2;
    const panel = this.add.container(LOGICAL_WIDTH / 2, height - safe.bottom - 12 - PANEL.height / 2, [addPlate(this, 'panel', 0, 0, PANEL.width, PANEL.height)]).setDepth(DEPTH.hud);
    panel.add([
      addText(this, left, -118, `Stage ${number}`, 27, { originX: 0, color: INKS.teal }),
      addText(this, -left, -118, status, 27, { originX: 1, color: done ? INKS.teal : INKS.soft }),
      addText(this, left, -72, name, 46, { originX: 0, fit: 600 }),
      addText(this, left, -28, flavour, 25, { originX: 0, color: INKS.soft, fit: 600 }),
      addText(this, left, crowded ? 12 : 22, done ? 'Won here' : 'Win it to get', 24, { originX: 0, color: done ? INKS.soft : INKS.gain }),
    ]);
    unlocks.forEach((unlock, i) => this.addPrize(panel, unlock, left + 28, crowded ? 48 + i * 41 : 66 + i * 54));
    panel.add(new Button(this, 176, 78, { width: 282, height: 122, kind: open ? 'teal' : 'off', label: open ? (done ? 'Replay' : 'Drive') : 'Locked', size: 44, icon: open ? 'ui_play' : 'ui_lock', onPress: () => this.start() }));
    return panel;
  }

  private addPrize(panel: Phaser.GameObjects.Container, unlock: Unlock, x: number, y: number): void {
    const icon = iconFor(unlock);
    panel.add(icon === null && unlock.kind === 'car' ? new CarPicture(this, x, y, unlock.id, 0.36) : addArt(this, icon ?? 'ui_star', 0).setScale(ART_SCALE * 0.62).setPosition(x, y));
    panel.add(addText(this, x + 38, y, wordsFor(unlock).name, 29, { originX: 0, fit: 270 }));
  }

  private start(): void {
    const save = getSave().data;
    if (this.selected > save.cleared + 1) {
      toast(this, `Beat stage ${this.selected - 1} first`, 'ui_lock');
      return;
    }
    getSave().update((now) => (now.mode === 'campaign' ? now : { ...now, mode: 'campaign' }));
    goTo(this, SCENES.run, { mode: 'campaign', stage: this.selected, car: save.car } satisfies RunSetup);
  }
}
