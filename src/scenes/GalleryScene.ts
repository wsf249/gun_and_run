import Phaser from 'phaser';
import { getDebugParams } from '../debug/debugParams';
import type { LookId } from '../sim/modes/types';
import { playSound } from '../sound';
import { ALL_SOUNDS, SOUNDS } from '../sound/sounds';
import { LOGICAL_WIDTH, getLayout } from '../view/layout';
import { getCar } from '../sim/content/cars';
import { ART_SCALE, loadLook, loadSheet, propsTexture, type ArtFrame, type RunFrame, type SheetName } from '../view/art/sheets';
import { CarView } from '../view/run/CarView';
import { ensureDigits } from '../view/art/digits';
import { DEBRIS, Effects } from '../view/run/Effects';
import { FRAMES, PROPS } from '../view/art/frames';
import { LOOKS, type RoadLook } from '../view/art/looks';
import { COLORS, DEPTH } from '../view/art/palette';
import { Projection } from '../view/run/Projection';
import { CAR_RIGS, CHAIN, ELITE_RIGS, ENEMY_RIGS, OVERLORD_RIG } from '../view/art/rigs';
import { RoadView } from '../view/run/RoadView';
import { addArt, addDigits, castShadow, setDigits, type Sprite } from '../view/art/sprites';
import { Weather } from '../view/run/Weather';
import { FONT } from '../view/ui/font';
import { onTap } from '../view/ui/press';
import { SCENES } from './keys';

const LOOK_IDS = Object.keys(LOOKS) as LookId[];
const SHEETS = Object.keys(FRAMES) as SheetName[];
const TOP = 90;
const ROAD_SPEED = 235;
type CarName = keyof typeof CAR_RIGS;

interface GalleryData {
  readonly page: number;
  readonly look: LookId;
}

/** `?gallery=1`: every sprite at game size on each road look, put together where it has parts. */
export class GalleryScene extends Phaser.Scene {
  private page = 0;
  private lookId: LookId = 'day';
  private look!: RoadLook;
  private road!: RoadView;
  private weather!: Weather;
  private effects!: Effects;
  private projection!: Projection;
  private timeMs = 0;
  /** Everything that moves on this page. */
  private animate: ((dtMs: number, timeMs: number) => void)[] = [];

  constructor() {
    super(SCENES.gallery);
  }

  init(data: Partial<GalleryData>): void {
    // The sounds come last, and pages go round.
    this.page = data.page ?? (getDebugParams().gallery === 'sound' ? -1 : 0);
    this.lookId = data.look ?? getDebugParams().look ?? 'day';
  }

  preload(): void {
    for (const sheet of SHEETS) loadSheet(this, sheet);
    for (const look of LOOK_IDS) loadLook(this, look);
  }

  create(): void {
    ensureDigits(this);
    this.animate = [];
    this.timeMs = 0;
    this.look = LOOKS[this.lookId];
    this.projection = new Projection();
    this.road = new RoadView(this, this.projection, this.lookId);
    this.weather = new Weather(this, this.look);
    this.effects = new Effects(this, this.look.dust);

    const pages: readonly (readonly [string, () => void])[] = [
      ['Cars', () => this.showCars()],
      ['Damage and crowds', () => this.showDamageAndCrowds()],
      ['Raider vehicles', () => this.showVehicles()],
      ['Elites', () => this.showElites()],
      ['Elites: other states', () => this.showEliteStates()],
      ['The Overlord', () => this.showOverlord(false)],
      ['The Overlord, broken', () => this.showOverlord(true)],
      ['Gates, crates, hazards', () => this.showRoadObjects()],
      ['Shots and effects', () => this.showEffects()],
      ...this.everySprite(),
      ['Sounds: tap to hear', () => this.showSounds()],
    ];
    this.page = (this.page + pages.length) % pages.length;
    const [title, show] = pages[this.page]!;
    show();
    this.controls(`${this.page + 1}/${pages.length}  ${title}`);
  }

  update(_now: number, delta: number): void {
    this.timeMs += delta;
    this.road.update((this.timeMs / 1000) * ROAD_SPEED, this.timeMs);
    this.weather.update(delta, this.timeMs);
    for (const step of this.animate) step(delta, this.timeMs);
    this.effects.update(delta);
  }

  private controls(title: string): void {
    const { height, safe } = getLayout();
    const y = height - safe.bottom - 50;
    const go = (page: number, look: LookId): void => void this.scene.restart({ page, look } satisfies GalleryData);
    const nextLook = LOOK_IDS[(LOOK_IDS.indexOf(this.lookId) + 1) % LOOK_IDS.length]!;
    const button = (x: number, width: number, words: string, onPress: () => void): void => {
      const back = this.add.rectangle(x, y, width, 76, COLORS.ink, 0.8).setDepth(DEPTH.overlay).setInteractive({ useHandCursor: true });
      onTap(back, onPress);
      this.label(x, y, words, 28).setDepth(DEPTH.overlay);
    };
    button(80, 120, '<', () => go(this.page - 1, this.lookId));
    button(LOGICAL_WIDTH / 2, 380, `Road: ${this.lookId}`, () => go(this.page, nextLook));
    button(LOGICAL_WIDTH - 80, 120, '>', () => go(this.page + 1, this.lookId));
    this.label(LOGICAL_WIDTH / 2, safe.top + 32, title, 30);
    const { LEFT, RIGHT, SPACE } = Phaser.Input.Keyboard.KeyCodes;
    const on = (key: number, action: () => void): void => void this.input.keyboard!.addKey(key).once('down', action);
    on(LEFT, () => go(this.page - 1, this.lookId));
    on(RIGHT, () => go(this.page + 1, this.lookId));
    on(SPACE, () => go(this.page, nextLook));
  }

  private label(x: number, y: number, words: string, size = 18): Phaser.GameObjects.Text {
    return this.add
      .text(x, y, words, { fontFamily: FONT, fontSize: `${size}px`, color: '#ffffff', stroke: '#14161a', strokeThickness: 5 })
      .setOrigin(0.5)
      .setDepth(DEPTH.labels);
  }

  private art(frame: ArtFrame, x: number, y: number, depth: number = DEPTH.vehicle): Sprite {
    return addArt(this, frame, depth).setPosition(x, y);
  }

  private shadow(x: number, y: number, size: { readonly x: number; readonly y: number }): void {
    castShadow(addArt(this, 'vehicleShadow', DEPTH.shadows), x, y, this.look.light, size.x, size.y);
  }

  private loop(sprite: Sprite, frames: readonly RunFrame[], frameMs: number): void {
    this.animate.push((_dt, t) => void sprite.setFrame(frames[Math.floor(t / frameMs) % frames.length]!, false, false));
  }

  private car(name: CarName, x: number, y: number, health: number, scale = 1): void {
    const rig = CAR_RIGS[name];
    const view = new CarView(this, rig, this.effects, this.look.light, scale);
    const { barrels, barrelSpacing, volleysPerSecond } = getCar(name).gun;
    this.animate.push((dt, t) =>
      view.update(dt, t, {
        x: x + Math.sin(t / 700) * 22,
        y,
        barrels,
        barrelSpacing,
        volleys: Math.floor((t * volleysPerSecond) / 1000),
        gunSpeed: 1,
        health,
        driving: true,
        roadPxPerSecond: ROAD_SPEED * this.projection.lengthScale,
      }),
    );
  }

  private showCars(): void {
    const names = Object.keys(CAR_RIGS) as CarName[];
    names.forEach((name, i) => {
      const x = 130 + (i % 3) * 230 + (i > 2 ? 115 : 0);
      const y = TOP + 160 + Math.floor(i / 3) * 280;
      this.car(name, x, y, 1);
      this.label(x, y + 116, name);
    });
    this.car('longhorn', LOGICAL_WIDTH / 2, TOP + 800, 1, 2);
  }

  private showDamageAndCrowds(): void {
    (Object.keys(CAR_RIGS) as CarName[]).forEach((name, i) => {
      this.car(name, 90 + i * 135, TOP + 110, 0.4);
      this.car(name, 90 + i * 135, TOP + 360, 0.1);
    });
    this.label(360, TOP + 210, 'below half health');
    this.label(360, TOP + 470, 'below a quarter');
    (['soldier', 'raider', 'brute', 'hood', 'leaper'] as const).forEach((kind, i) => {
      const x = 90 + i * 135;
      const y = TOP + 540;
      const frames = ([0, 1, 2, 3] as const).map((step): RunFrame => `${kind}${step}`);
      for (let n = 0; n < 9; n++) {
        const [px, py] = [x + (n % 3) * 26 - 26, y + Math.floor(n / 3) * 26];
        castShadow(this.art('runnerShadow', px, py, DEPTH.shadows), px, py + 6, this.look.light, 1);
        this.loop(this.art(frames[0]!, px, py, DEPTH.raiders + n / 100), frames, 105 + n * 3);
      }
      this.label(x, y + 90, kind);
      frames.forEach((frame, n) => this.art(frame, x + (n % 2) * 60 - 30, y + 150 + Math.floor(n / 2) * 66));
    });
    this.art('leaperJump', 360, TOP + 850);
    this.art('riotShield', 90, TOP + 850 - 18);
    this.art('soldier1', 90, TOP + 850);
    this.label(90, TOP + 900, 'riotShield');
    this.label(360, TOP + 900, 'leaperJump');
  }

  private showVehicles(): void {
    const names = Object.keys(ENEMY_RIGS) as (keyof typeof ENEMY_RIGS)[];
    names.forEach((name, i) => {
      const rig = ENEMY_RIGS[name];
      const x = 130 + (i % 3) * 230;
      const y = TOP + 130 + Math.floor(i / 3) * 280;
      this.shadow(x, y, rig.shadow);
      if (this.look.light.headlights) {
        this.art('beams', x, y + rig.nose, DEPTH.beams).setFlipY(true).setOrigin(0.5, 0).setScale(ART_SCALE * 1.5).setTint(0xffd9a0);
      }
      this.art(rig.body, x, y);
      rig.parts.forEach((part) => {
        const sprite = this.art(part.frame, x + part.x, y + part.y, DEPTH.vehicle + 0.1);
        if (part.frame === 'drummerUp') this.loop(sprite, ['drummerUp', 'drummerDown'], 220);
        if (part.frame === 'drumSkin') this.animate.push((_dt, t) => void sprite.setScale(ART_SCALE * (1.16 - 0.16 * ((t % 440) / 440))));
      });
      this.label(x, y + 110, name);
    });
    // The pair, joined up.
    const y = TOP + 680;
    const [left, right] = [150, 570];
    for (const [x, flip] of [[left, false], [right, true]] as const) {
      this.shadow(x, y, ENEMY_RIGS.chainCar.shadow);
      this.art('chainCar', x, y).setFlipX(flip);
    }
    const room = right - left - CHAIN.fromX * 2;
    const links = Math.round(room / CHAIN.linkEvery);
    for (let i = 0; i < links; i++) {
      const t = (i + 0.5) / links;
      this.art('chainLink', left + CHAIN.fromX + room * t, y + Math.sin(t * Math.PI) * 22, DEPTH.vehicle + 0.1);
    }
    this.label(360, y + 70, 'chain pair');
    this.art('vehicleWreck', 130, y + 200);
    this.art('shieldPlateHurt', 330, y + 180);
    this.art('landingMarker', 540, y + 200, DEPTH.marks);
    this.art('bomb', 540, y + 160);
  }

  private showElites(): void {
    this.plow(200, TOP + 190, false);
    this.plow(530, TOP + 190, true);
    this.fang(0, 180, TOP + 480);
    this.fang(1, 540, TOP + 480);
    this.hive(360, TOP + 760, ['closed', 'open', 'wrecked']);
  }

  private plow(x: number, y: number, open: boolean): void {
    const { body, blade, engine, shadow } = ELITE_RIGS.plow;
    this.shadow(x, y, shadow);
    this.art(body, x, y);
    this.art(open ? engine.open : engine.closed, x + engine.x, y + engine.y, DEPTH.vehicle + 0.1);
    this.art(blade.frame, x + blade.x, y + blade.y + (open ? 18 : 0), DEPTH.vehicle + 0.2);
  }

  private fang(which: 0 | 1, x: number, y: number): void {
    const { bodies, muzzles, shadow } = ELITE_RIGS.fangs;
    this.shadow(x, y, shadow);
    this.art(bodies[which], x, y);
    const flashes = muzzles.map((at) => this.art('muzzle', x + at.x, y + at.y + 8, DEPTH.vehicle + 0.1).setFlipY(true));
    this.animate.push((_dt, t) => flashes.forEach((flash) => flash.setVisible((Math.floor(t / 90) + which * 5) % 10 < 1)));
  }

  private hive(x: number, y: number, states: readonly ('closed' | 'open' | 'wrecked')[]): void {
    const { body, doors, door, furnace, shadow } = ELITE_RIGS.hive;
    this.shadow(x, y, shadow);
    this.art(body, x, y);
    if (states.every((state) => state === 'wrecked')) this.art(furnace.frame, x, y + furnace.y, DEPTH.vehicle + 0.1);
    doors.forEach((at, i) => this.art(door[states[i]!], x + at.x, y + at.y, DEPTH.vehicle + 0.1));
  }

  private showEliteStates(): void {
    const { plow, fangs, hive } = ELITE_RIGS;
    this.art(plow.wreck.frame, 230 + plow.wreck.x, TOP + 190 + plow.wreck.y);
    this.art(fangs.wreck.frame, 550, TOP + 190);
    this.art(hive.wreck.frame, 360, TOP + 500);
    this.hive(360, TOP + 830, ['wrecked', 'wrecked', 'wrecked']);
  }

  private showOverlord(broken: boolean): void {
    const rig = OVERLORD_RIG;
    const [x, y] = [360, TOP + 540];
    const lift = DEPTH.vehicle;
    for (const section of [rig.cab, rig.bombCar, rig.turretCar]) {
      this.shadow(x + section.x, y + section.y, rig.shadow);
      this.art(broken ? section.wreck : section.frame, x + section.x, y + section.y, lift);
    }
    rig.hitches.forEach((hitch) => this.art(hitch.frame, x + hitch.x, y + hitch.y, lift - 0.1));
    const states = broken ? 'wrecked' : 'open';
    this.art(rig.rack[states], x + rig.bombCar.x + rig.rack.x, y + rig.bombCar.y + rig.rack.y, lift + 0.1);
    const core = this.art(rig.core[states], x + rig.cab.x + rig.core.x, y + rig.cab.y + rig.core.y, lift + 0.1);
    if (!broken) this.animate.push((_dt, t) => void core.setFrame(t % 2400 < 1200 ? rig.core.open : rig.core.closed));
    rig.turrets.forEach((at, i) => {
      const turret = this.art(broken ? rig.turret.wreck : rig.turret.frame, x + rig.turretCar.x + at.x, y + rig.turretCar.y + at.y, lift + 0.2);
      if (!broken) this.animate.push((_dt, t) => void turret.setRotation(Math.sin(t / 900 + i) * 0.6));
    });
  }

  private showRoadObjects(): void {
    const gate = (y: number, left: RunFrame, leftColor: number, leftText: string, right: RunFrame, rightColor: number, rightText: string): void => {
      for (const [x, panel, color, words] of [[195, left, leftColor, leftText], [525, right, rightColor, rightText]] as const) {
        this.art(panel, x, y, DEPTH.gate).setDisplaySize(330, 104).setTint(color).setAlpha(0.72);
        this.art('gateFrame', x, y, DEPTH.gate + 0.1);
        this.art('gateLights', x, y, DEPTH.gate + 0.2).setScale(ART_SCALE * 2).setTint(color);
        setDigits(addDigits(this, 84, DEPTH.labels).setPosition(x, y - 7), words);
      }
    };
    gate(TOP + 90, 'gatePanelGood', COLORS.good, '+12', 'gatePanelBad', COLORS.bad, '-6');
    gate(TOP + 260, 'gatePanelTimes', COLORS.good, 'x1.5', 'gatePanelNeutral', COLORS.neutral, '0');
    (['crate0', 'crate1', 'crate2', 'crate3'] as const).forEach((frame, i) => {
      const [x, y] = [120 + i * 160, TOP + 410];
      castShadow(this.art('crateShadow', x, y, DEPTH.shadows), x, y, this.look.light, 1);
      this.art(frame, x, y);
      setDigits(addDigits(this, 38, DEPTH.labels).setPosition(x, y), String(460 - i * 130));
    });
    for (let i = 0; i < 8; i++) this.art(i % 3 === 1 ? 'barricadeTyres' : 'barricadeSpikes', 71 + i * 82.5, TOP + 540 + (i % 2) * 5);
    this.art('barricadeWeak', 236, TOP + 540, DEPTH.barricade + 8);
    [0, 1, 4, 5].forEach((i) => this.loop(this.art('barrier', 90 + i * 102, TOP + 640), ['barrier', 'barrierLit'], 400));
    this.art('roadWreck', 130, TOP + 780);
    this.loop(this.art('mine', 300, TOP + 780), ['mine', 'mineLit'], 300);
    this.art('landingMarker', 440, TOP + 780);
    this.art('oilPatch', 600, TOP + 780);
    this.art('fire1', 600, TOP + 760);
    PROPS[this.lookId].forEach((frame, i) => {
      this.add.image(90 + i * 108, TOP + 930, propsTexture(this.lookId), frame).setScale(ART_SCALE).setDepth(DEPTH.props);
    });
  }

  private showEffects(): void {
    const shots: readonly RunFrame[] = ['shotTwin', 'shotPellet', 'rocket', 'shotMinigun', 'shotRail', 'shotSquad', 'shotEnemy', 'shotEnemyShell', 'shell', 'bomb', 'molotov', 'cargoMine'];
    shots.forEach((frame, i) => {
      const [x, y] = [90 + (i % 6) * 110, TOP + 80 + Math.floor(i / 6) * 130];
      this.art(frame, x, y);
      this.label(x, y + 72, frame, 13);
    });
    const saw = this.art('sawBlade', 90, TOP + 370);
    const rotors = [[-17, -14], [17, -14], [-17, 14], [17, 14]] as const;
    this.art('drone', 230, TOP + 370);
    const spinning = rotors.map(([dx, dy]) => this.art('droneRotor', 230 + dx, TOP + 370 + dy, DEPTH.vehicle + 0.1));
    this.animate.push((dt) => [saw, ...spinning].forEach((sprite) => (sprite.rotation += dt * 0.02)));
    this.art('sideTurret', 350, TOP + 370);
    this.art('plate', 470, TOP + 370);
    this.loop(this.art('lance0', 620, TOP + 420), ['lance0', 'lance1'], 70);
    this.loop(this.art('fire0', 90, TOP + 480), ['fire0', 'fire1', 'fire2', 'fire3'], 85);
    this.animate.push((dt, t) => {
      if (Math.floor(t / 900) !== Math.floor((t - dt) / 900)) {
        this.effects.explode(180, TOP + 660, 110, DEBRIS.vehicle, 12);
        this.effects.explode(420, TOP + 660, 70);
        this.effects.scatter(DEBRIS.crate, 420, TOP + 850, 18, 520);
        this.effects.scatter(DEBRIS.barricade, 180, TOP + 880, 12, 520);
      }
      if (Math.floor(t / 130) !== Math.floor((t - dt) / 130)) this.effects.smoke(230, TOP + 470, 1, ROAD_SPEED);
    });
  }

  /** Every sound as the game plays it: through the mixer, at the volume in the settings. */
  private showSounds(): void {
    const { height, safe } = getLayout();
    const columns = 4;
    const rows = Math.ceil(ALL_SOUNDS.length / columns);
    const step = Math.min(100, (height - safe.bottom - 110 - TOP) / rows);
    ALL_SOUNDS.forEach((id, i) => {
      const x = 96 + (i % columns) * 176;
      const y = TOP + safe.top + (Math.floor(i / columns) + 0.5) * step;
      const back = this.add.rectangle(x, y, 168, step - 8, COLORS.plate).setDepth(DEPTH.overlay).setInteractive({ useHandCursor: true });
      back.on('pointerdown', () => back.setFillStyle(COLORS.player));
      back.on('pointerout', () => back.setFillStyle(COLORS.plate));
      back.on('pointerup', () => back.setFillStyle(COLORS.plate));
      onTap(back, () => playSound(id), true);
      this.label(x, y - 10, id.replace('_', ' '), 21).setDepth(DEPTH.overlay);
      this.label(x, y + 17, `${SOUNDS[id].level} dB`, 16).setDepth(DEPTH.overlay);
    });
  }

  /** Pages that list every frame of every sheet by name, so nothing can be left out. */
  private everySprite(): (readonly [string, () => void])[] {
    const { height } = getLayout();
    return SHEETS.flatMap((sheet) => {
      const pages: { frame: ArtFrame; x: number; y: number }[][] = [[]];
      let [x, y, row] = [30, TOP, 0];
      for (const frame of FRAMES[sheet]) {
        const { width: w, height: h } = this.sizeOf(frame);
        const cell = Math.max(w, 96);
        if (x + cell > LOGICAL_WIDTH - 20) [x, y, row] = [30, y + row, 0];
        if (y + h > height - 130) {
          pages.push([]);
          [x, y, row] = [30, TOP, 0];
        }
        pages.at(-1)!.push({ frame, x: x + cell / 2, y: y + h / 2 });
        x += cell + 14;
        row = Math.max(row, h + 34);
      }
      return pages.map((cells, i): readonly [string, () => void] => [
        `Sheet: ${sheet} ${i + 1}/${pages.length}`,
        () =>
          cells.forEach((cell) => {
            const sprite = this.art(cell.frame, cell.x, cell.y);
            this.label(cell.x, cell.y + sprite.displayHeight / 2 + 12, cell.frame, 13);
          }),
      ]);
    });
  }

  private sizeOf(frame: ArtFrame): { width: number; height: number } {
    const sprite = this.art(frame, 0, 0);
    const size = { width: sprite.displayWidth, height: sprite.displayHeight };
    sprite.destroy();
    return size;
  }
}
