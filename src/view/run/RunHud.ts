import type Phaser from 'phaser';
import { getSettings } from '../../save/session';
import { BOSS_NAMES, type BossId } from '../../sim/content/enemies';
import type { Lesson } from '../../sim/modes/types';
import type { Run } from '../../sim/run/Run';
import { playSound } from '../../sound';
import { COLORS, DEPTH } from '../art/palette';
import { ART_SCALE, type MenuFrame } from '../art/sheets';
import { addArt, addFill, type Sprite } from '../art/sprites';
import { LOGICAL_WIDTH, getLayout } from '../layout';
import { addIconButton, type Button } from '../ui/Button';
import { addPlate, resizePlate, type Plate } from '../ui/plates';
import { INKS, addText, count, fitText, setWords, type Label } from '../ui/text';
import { PowerIcons } from './PowerIcons';
import { Projection } from './Projection';

const BAR_LEFT = 116;
const BAR_LENGTH = LOGICAL_WIDTH - BAR_LEFT * 2;
const BAR_Y = 48;
const BAR_THICK = 18;
const BOSS_NAME_Y = 26;
const BOSS_BAR_Y = 66;
const BOSS_THICK = 20;
/** Between two parts of a boss's bar. */
const NOTCH = 6;
/** No boss has more parts than this. */
const MOST_SECTIONS = 4;
const BOSS_BANNER_MS = 1900;
const RADIO = { face: 84, scale: 1.05 } as const;
/** Words of advice: how far from the car, or below what they are about, but never on top of the squad. */
const HINT = { size: 46, ahead: 330, below: 92, nearest: 225, top: 170 } as const;
/** The finger that shows how to steer: how far it goes to either side, and how fast. */
const FINGER = { fromBottom: 88, reach: 130, perMs: 0.0032 } as const;
/** From the edge of the screen to the middle of what sits there. */
const EDGE = { side: 58, pause: 56, icons: 38 } as const;

/**
 * Kept to one thin strip: how far the run has come, or the boss in its way. Also powers and pause,
 * which change sides for left-handed players so that no thumb covers them.
 */
export class RunHud {
  private readonly projection: Projection;
  private readonly strip: Phaser.GameObjects.Container;
  /** Shown while the road goes on, and the boss's name and health while it doesn't. */
  private readonly road: Phaser.GameObjects.Container;
  private readonly fill: Plate;
  private readonly side: Label;
  private readonly boss: Phaser.GameObjects.Container;
  private readonly bossName: Label;
  private readonly bossBars: readonly Plate[];
  private readonly icons: PowerIcons;
  private readonly pause: Button;
  private readonly arrival: { readonly strip: Sprite; readonly lines: readonly Sprite[]; readonly name: Label };
  private arrivalMs = 0;
  /** What the health bar shows, sinking towards what is left. */
  private readonly shownHealth = new Array<number>(MOST_SECTIONS).fill(1);
  private readonly banner: Label;
  private bannerMs = 0;
  private readonly hint: Label;
  private hintMs = 0;
  private hintAbout: Lesson['until'] = 'time';
  private readonly finger: { readonly hand: Sprite; readonly arrows: readonly Sprite[] };
  /** Lies under anything yellow, so it can never hide a warning. */
  private readonly radio: { readonly face: Sprite; readonly words: Label };
  private radioMs = 0;
  private timeMs = 0;

  constructor(
    scene: Phaser.Scene,
    private readonly run: Run,
    onPause: () => void,
  ) {
    const { mode } = run;
    this.fill = addPlate(scene, 'pill', 0, BAR_Y, 20, BAR_THICK - 6).setTint(COLORS.player);
    this.side = addText(scene, 0, BAR_Y, '', 32, { outlined: true });
    this.road = scene.add.container(0, 0, [addPlate(scene, 'well', LOGICAL_WIDTH / 2, BAR_Y, BAR_LENGTH + 10, BAR_THICK + 8), this.fill, ...this.marks(scene), this.side]);
    // A road without an end has nothing to fill, only how far you are.
    if (mode.lengthMs === null) for (const part of this.road.list) if (part !== this.side) (part as Sprite).setVisible(false);

    this.bossName = addText(scene, LOGICAL_WIDTH / 2, BOSS_NAME_Y, '', 32, { color: INKS.bad, outlined: true });
    this.bossBars = Array.from({ length: MOST_SECTIONS }, () => addPlate(scene, 'pill', 0, BOSS_BAR_Y, 20, BOSS_THICK - 6).setTint(COLORS.bad));
    this.boss = scene.add.container(0, 0, [addPlate(scene, 'well', LOGICAL_WIDTH / 2, BOSS_BAR_Y, BAR_LENGTH + 10, BOSS_THICK + 10), ...this.bossBars, this.bossName]);
    this.strip = scene.add.container(0, 0, [this.road, this.boss]).setDepth(DEPTH.hud).setScrollFactor(0, 0, true);

    this.icons = new PowerIcons(scene, run);
    this.pause = addIconButton(scene, 0, 0, 'ui_pause', onPause, { width: 80, height: 76, iconScale: 0.62 }).setDepth(DEPTH.hud).setScrollFactor(0, 0, true);

    this.projection = new Projection();
    const { carY } = this.projection;
    const { height, safe } = getLayout();
    const loose = (y: number, size: number): Label => addText(scene, LOGICAL_WIDTH / 2, y, '', size, { outlined: true }).setDepth(DEPTH.hud).setScrollFactor(0);
    this.banner = loose(carY + 290, 60);
    this.hint = loose(carY - HINT.ahead, HINT.size);
    const guide = (frame: MenuFrame): Sprite => addArt(scene, frame, DEPTH.hud).setY(height - safe.bottom - FINGER.fromBottom).setScrollFactor(0);
    this.finger = {
      arrows: [-1, 1].map((side) => guide('ui_arrow').setX(LOGICAL_WIDTH / 2 + side * (FINGER.reach + 110)).setFlipX(side < 0)),
      hand: guide('ui_finger'),
    };
    this.radio = {
      face: addArt(scene, 'radio', DEPTH.warning - 0.1).setScrollFactor(0),
      words: addText(scene, 0, 0, '', 31, { originX: 0, outlined: true }).setDepth(DEPTH.warning - 0.1).setScrollFactor(0),
    };
    const arrivalY = carY * 0.62;
    const band = (y: number, thick: number, color: number): Sprite =>
      addFill(scene, color, DEPTH.hud).setPosition(LOGICAL_WIDTH / 2, y).setDisplaySize(LOGICAL_WIDTH, thick).setScrollFactor(0);
    this.arrival = {
      strip: band(arrivalY, 128, COLORS.ink).setAlpha(0.78),
      lines: [-64, 64].map((dy) => band(arrivalY + dy, 6, COLORS.bad)),
      name: loose(arrivalY, 76),
    };
    this.applyLayout();
    this.update(0);
  }

  /** Clear of a notch and on the right side for the player's hand; also after either has changed. */
  applyLayout(): void {
    const { top } = getLayout().safe;
    const { leftHanded } = getSettings();
    const near = (distance: number): number => distance;
    const far = (distance: number): number => LOGICAL_WIDTH - distance;
    this.strip.setY(top);
    this.pause.setPosition((leftHanded ? near : far)(EDGE.pause), top + 54);
    this.side.setX((leftHanded ? far : near)(EDGE.side));
    this.icons.place((leftHanded ? far : near)(EDGE.icons), top);
    if (this.run.mode.lengthMs === null) this.side.setX(LOGICAL_WIDTH / 2);
  }

  setPauseVisible(on: boolean): void {
    this.pause.setVisible(on);
  }

  /** One or two words behind the squad, so the road ahead stays clear. */
  announce(words: string, lifeMs: number): void {
    this.bannerMs = lifeMs;
    this.banner.setText(words).setAlpha(1);
  }

  /** The name of whoever just turned up, right across the road. */
  announceBoss(id: BossId): void {
    this.arrivalMs = BOSS_BANNER_MS;
    this.arrival.name.setText(BOSS_NAMES[id].toUpperCase());
    this.bossName.setText(BOSS_NAMES[id]);
    this.shownHealth.fill(0);
  }

  /** On the road ahead, where the eyes are: a thumb would hide it further down. */
  showHint(words: string, lifeMs: number, about: Lesson['until']): void {
    this.hintMs = lifeMs;
    this.hintAbout = about;
    const keys = about === 'steer' && !window.matchMedia('(any-pointer: coarse)').matches;
    fitText(this.hint.setText(keys ? 'Drag, or use the arrow keys' : words), LOGICAL_WIDTH - 60);
  }

  /** A line from the radio in the thumb zone, where there is nothing else to see. */
  say(words: string, lifeMs: number): void {
    const { face, words: label } = this.radio;
    const { height, safe } = getLayout();
    fitText(label.setText(words), LOGICAL_WIDTH - RADIO.face - 60);
    const left = (LOGICAL_WIDTH - RADIO.face - label.displayWidth) / 2;
    const y = height - safe.bottom - 62;
    face.setPosition(left + RADIO.face / 2, y);
    label.setPosition(left + RADIO.face + 10, y + 2);
    this.radioMs = lifeMs;
    playSound('radio');
  }

  /** Done, or no longer needed. */
  endHint(): void {
    this.hintMs = Math.min(this.hintMs, 300);
  }

  update(dtMs: number): void {
    this.timeMs += dtMs;
    this.hintMs = Math.max(0, this.hintMs - dtMs);
    this.showAdvice();
    this.radioMs = getSettings().chatter ? Math.max(0, this.radioMs - dtMs) : 0;
    // Gives way to advice.
    const heard = this.hintMs > 0 ? 0 : Math.min(1, this.radioMs / 250);
    this.radio.words.setAlpha(heard);
    this.radio.face.setAlpha(heard).setScale(ART_SCALE * RADIO.scale).setAngle(heard > 0 ? Math.sin(this.timeMs * 0.03) * 2.5 : 0);
    this.bannerMs = Math.max(0, this.bannerMs - dtMs);
    this.banner.setVisible(this.bannerMs > 0).setAlpha(Math.min(1, this.bannerMs / 250));
    this.showRoad();
    this.showBoss(dtMs);
    this.icons.update();
  }

  private showAdvice(): void {
    const { hint, finger, hintAbout } = this;
    const alpha = Math.min(1, this.hintMs / 300);
    hint.setVisible(alpha > 0);
    if (alpha > 0) {
      const y = this.hintY();
      const nearest = this.projection.carY - HINT.nearest;
      // What it is about has nearly reached the squad: too late for words, and they would lie on top of it.
      hint.setY(Math.min(y, nearest)).setAlpha(Math.min(alpha, Math.max(0, 1 - (y - nearest) / 50)));
    }
    const steering = hintAbout === 'steer' ? alpha : 0;
    const sway = Math.sin(this.timeMs * FINGER.perMs);
    finger.hand.setAlpha(steering).setX(LOGICAL_WIDTH / 2 + sway * FINGER.reach);
    finger.arrows.forEach((arrow, i) => arrow.setAlpha(steering * (sway > 0 === (i === 1) ? 1 : 0.35)));
  }

  /** Right below what the words are about, and further down the road with it. */
  private hintY(): number {
    const { gates, crates, packs } = this.run;
    const about: Partial<Record<Lesson['until'], { readonly z: number } | undefined>> = {
      gate: gates.list.find(({ taken }) => taken === null),
      charge: gates.list.find(({ taken }) => taken === null),
      crate: crates.list[0],
      pack: packs.list[0],
    };
    const { projection } = this;
    const place = about[this.hintAbout];
    if (place === undefined) return projection.carY - HINT.ahead;
    return Math.max(getLayout().safe.top + HINT.top, projection.y(place.z) + HINT.below);
  }

  /** What waits along the way: crates in the sprint, elites everywhere else. */
  private marks(scene: Phaser.Scene): Sprite[] {
    const { mode } = this.run;
    if (mode.lengthMs === null) return [];
    const at = (ms: number): number => BAR_LEFT + (BAR_LENGTH * ms) / mode.lengthMs!;
    const crates = mode.finale === null ? [] : mode.beats.filter((beat) => beat.deck.some((id) => id.startsWith('crate')));
    return [
      ...crates.map(({ atMs }) => addArt(scene, 'ui_crate', 0).setPosition(at(atMs), BAR_Y).setScale(ART_SCALE * 0.42)),
      ...mode.meetings.map(({ atMs }) => addArt(scene, 'ui_elite', 0).setPosition(at(atMs), BAR_Y).setScale(ART_SCALE * 0.66)),
    ];
  }

  private showRoad(): void {
    const { run } = this;
    const on = run.bosses.fight === null;
    this.road.setVisible(on);
    if (!on) return;
    const width = Math.max(18, BAR_LENGTH * run.progress);
    resizePlate(this.fill, width, BAR_THICK - 6).setX(BAR_LEFT + width / 2);
    const { mode, timeMs } = run;
    if (mode.id === 'endless') setWords(this.side, `${count(run.metres)} m`);
    else if (mode.finale === null) setWords(this.side, mode.stage === null ? '' : `${mode.stage}`);
    else setWords(this.side, timeMs >= mode.finale.atMs ? '' : String(Math.ceil((mode.finale.atMs - timeMs) / 1000)));
  }

  private showBoss(dtMs: number): void {
    const { fight } = this.run.bosses;
    this.boss.setVisible(fight !== null);
    const sections = fight?.sections ?? [];
    const full = sections.reduce((sum, s) => sum + s.full, 0);
    let x = BAR_LEFT;
    this.bossBars.forEach((bar, i) => {
      const section = sections[i];
      bar.setVisible(section !== undefined);
      if (section === undefined) return;
      const length = (BAR_LENGTH * section.full) / full - NOTCH;
      const share = fight!.phase === 'dying' ? 0 : section.left / section.full;
      // Fills up while it arrives, then follows the hits closely.
      const shown = this.shownHealth[i]!;
      this.shownHealth[i] = shown + (share - shown) * Math.min(1, dtMs / (share > shown ? 420 : 90));
      const width = length * this.shownHealth[i]!;
      resizePlate(bar, Math.max(18, width), BOSS_THICK - 6).setX(x + NOTCH / 2 + Math.max(18, width) / 2);
      if (width < 2) bar.setVisible(false);
      x += length + NOTCH;
    });

    this.arrivalMs = Math.max(0, this.arrivalMs - dtMs);
    const age = BOSS_BANNER_MS - this.arrivalMs;
    const { strip, lines, name } = this.arrival;
    const showing = this.arrivalMs > 0;
    for (const part of [strip, ...lines, name]) part.setVisible(showing);
    if (!showing) return;
    const open = Math.min(1, age / 160) * Math.min(1, this.arrivalMs / 220);
    strip.setDisplaySize(LOGICAL_WIDTH, 128 * open);
    lines.forEach((line, i) => line.setY(strip.y + (i === 0 ? -64 : 64) * open));
    name.setAlpha(open).setX(LOGICAL_WIDTH / 2 + Math.max(0, 1 - age / 260) ** 2 * 420);
  }
}
