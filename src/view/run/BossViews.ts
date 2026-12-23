import type Phaser from 'phaser';
import { getSettings } from '../../save/session';
import { FANGS, OVERLORD, PLOW, type BossId } from '../../sim/content/enemies';
import type { AnyBoss } from '../../sim/run/bosses/Bosses';
import type { Hive } from '../../sim/run/bosses/Hive';
import type { Overlord } from '../../sim/run/bosses/Overlord';
import type { Plow } from '../../sim/run/bosses/Plow';
import type { TwinFangs } from '../../sim/run/bosses/TwinFangs';
import { ART_SCALE, type BossFrame, type RunFrame } from '../art/sheets';
import { DEBRIS, type Effects } from './Effects';
import type { Light } from '../art/looks';
import { COLORS, DEPTH } from '../art/palette';
import { FLASH_MS, hitTint, type Frame } from './parts';
import { lerp, type Projection } from './Projection';
import { ELITE_RIGS, OVERLORD_RIG } from '../art/rigs';
import { addArt, addFill, castShadow, tintBy, type Sprite } from '../art/sprites';

/** Between the small explosions of a boss that is done for. */
const BLAST_EVERY_MS = 150;
const SMOKE_EVERY_MS = 110;
const HIT_SCALE = 1.012;
const WARM = 0xffc46b;

/** What all bosses share while they are drawn: placing parts, flashing when hit, and falling apart. */
abstract class BossView<B extends AnyBoss> {
  private readonly sprites: Sprite[] = [];
  protected frame: Frame = { dtMs: 0, timeMs: 0, alpha: 0 };
  private flashMs = 0;
  private blastMs = 0;
  private smokeMs = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    protected readonly projection: Projection,
    protected readonly effects: Effects,
    private readonly light: Light,
  ) {}

  /** Half its size on the screen, for where explosions go. */
  protected abstract readonly halfSize: readonly [number, number];
  protected abstract show(boss: B): void;

  hit(): void {
    this.flashMs = FLASH_MS;
  }

  draw(frame: Frame, boss: B): void {
    this.frame = frame;
    for (const sprite of this.sprites) sprite.setVisible(true);
    this.show(boss);
    this.flashMs = Math.max(0, this.flashMs - frame.dtMs);
    const [x, y] = this.at(boss);
    if (boss.phase === 'dying') this.fallApart(x, y);
    else if (this.hurt(boss) < 0.5) this.smoulder(x, y);
  }

  hide(): void {
    for (const sprite of this.sprites) sprite.setVisible(false);
  }

  protected art(frame: BossFrame | RunFrame, lift = 0): Sprite {
    const sprite = addArt(this.scene, frame, DEPTH.vehicle + lift);
    this.sprites.push(sprite);
    return sprite;
  }

  protected shadow(): Sprite {
    const sprite = addArt(this.scene, 'vehicleShadow', DEPTH.shadows);
    this.sprites.push(sprite);
    return sprite;
  }

  protected bar(): readonly [Sprite, Sprite] {
    const pair = [addFill(this.scene, COLORS.ink, DEPTH.labels), addFill(this.scene, COLORS.bad, DEPTH.labels)] as const;
    this.sprites.push(...pair);
    return pair;
  }

  protected at({ x, prevX, z, prevZ }: { x: number; prevX: number; z: number; prevZ: number }): readonly [number, number, number] {
    const { alpha } = this.frame;
    const depth = lerp(prevZ, z, alpha);
    return [this.projection.x(lerp(prevX, x, alpha), depth), this.projection.y(depth), this.projection.scale(depth)];
  }

  /** Puts a part at its offset from the middle of its vehicle. */
  protected put(sprite: Sprite, [x, y, scale]: readonly [number, number, number], dx = 0, dy = 0, chilled = false): Sprite {
    const hit = this.flashMs > 0;
    tintBy(sprite, chilled && !hit, hit ? hitTint() : COLORS.white);
    return sprite.setPosition(x + dx * scale, y + dy * scale).setScale(ART_SCALE * scale * (hit ? HIT_SCALE : 1));
  }

  protected cast(sprite: Sprite, [x, y, scale]: readonly [number, number, number], size: { readonly x: number; readonly y: number }): void {
    castShadow(sprite, x, y, this.light, scale * size.x, scale * size.y);
  }

  protected swap(sprite: Sprite, frame: BossFrame | RunFrame): Sprite {
    // Open, closed and wrecked parts differ in size, so the middle has to be found again.
    return sprite.frame.name === frame ? sprite : sprite.setFrame(frame);
  }

  protected chilled(boss: B): boolean {
    return boss.parts.some(({ status }) => status.slowMs > 0 || status.stunnedMs > 0);
  }

  /** Pulsing orange light over an open weak point: shoot here. */
  protected warm(glow: Sprite, at: readonly [number, number, number], dx: number, dy: number, size = 2.6): void {
    const pulse = Math.sin(this.frame.timeMs * 0.014);
    this.put(glow, at, dx, dy)
      .setTint(WARM)
      .setAlpha(0.6 + 0.3 * pulse)
      .setScale(ART_SCALE * at[2] * (size + 0.25 * pulse));
  }

  /** A steady shake for engines at full throttle and arms pulled back. */
  protected shiver(strength: number): number {
    return Math.sin(this.frame.timeMs * 0.09) * strength;
  }

  private hurt(boss: B): number {
    const { sections } = boss;
    return sections.reduce((sum, s) => sum + s.left, 0) / sections.reduce((sum, s) => sum + s.full, 0);
  }

  private smoulder(x: number, y: number): void {
    this.smokeMs -= this.frame.dtMs;
    if (this.smokeMs > 0) return;
    this.smokeMs = SMOKE_EVERY_MS * 2;
    this.effects.smoke(x + (Math.random() - 0.5) * this.halfSize[0], y - this.halfSize[1] * 0.3, 1.2, -90);
  }

  private fallApart(x: number, y: number): void {
    const { dtMs } = this.frame;
    const [w, h] = this.halfSize;
    const spot = (): readonly [number, number] => [x + (Math.random() * 2 - 1) * w * 0.85, y + (Math.random() * 2 - 1) * h * 0.85];
    this.blastMs -= dtMs;
    if (this.blastMs <= 0) {
      this.blastMs = BLAST_EVERY_MS * (0.6 + Math.random() * 0.8);
      this.effects.explode(...spot(), 45 + Math.random() * 45, DEBRIS.vehicle, 3);
      this.effects.jolt(0.55);
    }
    this.smokeMs -= dtMs;
    if (this.smokeMs > 0) return;
    this.smokeMs = SMOKE_EVERY_MS;
    this.effects.smoke(...spot(), 1.7, -60);
  }
}

class PlowView extends BossView<Plow> {
  protected readonly halfSize = [140, 120] as const;
  private readonly ground = this.shadow();
  private readonly body = this.art('plowBody');
  private readonly engine = this.art('plowEngineClosed', 0.1);
  private readonly blade = this.art('plowBlade', 0.2);
  private readonly heat = this.art('fire0', 0.3);
  private readonly glow = this.art('glow', 0.25);
  private bladeY = 0;

  protected show(boss: Plow): void {
    const rig = ELITE_RIGS.plow;
    const at = this.at(boss);
    const dead = boss.phase === 'dying';
    const chilled = this.chilled(boss);
    this.cast(this.ground, at, rig.shadow);
    this.put(this.swap(this.body, dead ? rig.wreck.frame : rig.body), at, 0, dead ? rig.wreck.y : 0, chilled);
    this.engine.setVisible(!dead);
    this.blade.setVisible(!dead);
    const open = boss.act === 'exposed' && !dead;
    this.glow.setVisible(open);
    this.heat.setVisible(open && Math.floor(this.frame.timeMs / 70) % 3 !== 0);
    if (dead) return;
    // Pulled back while it takes aim, then thrown forward.
    const wanted = boss.act === 'warn' ? -20 * Math.min(1, boss.actMs / PLOW.warnMs) : boss.act === 'push' ? 52 : open ? 20 : 0;
    this.bladeY += (wanted - this.bladeY) * Math.min(1, this.frame.dtMs / (boss.act === 'push' ? 40 : 110));
    const shake = boss.act === 'warn' ? this.shiver(3) : 0;
    this.put(this.swap(this.engine, open ? rig.engine.open : rig.engine.closed), at, rig.engine.x, rig.engine.y, chilled);
    this.put(this.blade, at, rig.blade.x + shake, rig.blade.y + this.bladeY, chilled);
    this.warm(this.glow, at, rig.engine.x, rig.engine.y);
    this.put(this.heat, at, rig.engine.x + this.shiver(6), rig.engine.y - 26);
  }
}

class FangsView extends BossView<TwinFangs> {
  protected readonly halfSize = [90, 90] as const;
  private readonly cars = ([0, 1] as const).map((i) => ({
    ground: this.shadow(),
    body: this.art(ELITE_RIGS.fangs.bodies[i]!, 0.1 * i),
    flashes: ELITE_RIGS.fangs.muzzles.map(() => this.art('muzzle', 0.3)),
    bar: this.bar(),
    /** Counts the wreck out once its car is gone. */
    wreckMs: 0,
    place: [0, 0, 1] as readonly [number, number, number],
  }));

  protected show(boss: TwinFangs): void {
    const rig = ELITE_RIGS.fangs;
    const chilled = this.chilled(boss);
    this.cars.forEach((car, i) => {
      const fang = boss.fangs[i]!;
      const { part, alive } = fang;
      if (alive) {
        car.place = this.at(part);
        car.wreckMs = 0;
      } else {
        car.wreckMs += this.frame.dtMs;
        const [x, y, scale] = car.place;
        // The first one to go spins off up the road's edge.
        if (boss.phase !== 'dying') car.place = [x + (x < 360 ? -1 : 1) * this.frame.dtMs * 0.22, y + this.frame.dtMs * 0.1, scale];
      }
      const gone = !alive && boss.phase !== 'dying' && car.wreckMs > 900;
      const drift = alive ? Math.max(-0.35, Math.min(0.35, (part.prevX - part.x) * 0.045)) : Math.min(1.6, car.wreckMs * 0.002) * (i === 0 ? -1 : 1);
      this.cast(car.ground, car.place, rig.shadow);
      car.ground.setVisible(!gone);
      this.put(this.swap(car.body, alive ? rig.bodies[i]! : rig.wreck.frame), car.place, 0, 0, chilled && alive)
        .setRotation(drift)
        .setAlpha(gone ? 0 : 1);
      car.flashes.forEach((flash, n) => {
        const muzzle = rig.muzzles[n]!;
        this.put(flash, car.place, muzzle.x, muzzle.y + 10)
          .setFlipY(true)
          .setVisible(getSettings().flashes && alive && fang.firing && boss.act === 'fire' && Math.floor((boss.actMs / FANGS.fireMs) * FANGS.volleys * 2) % 2 === 0);
      });
      const [back, fill] = car.bar;
      const share = part.health / part.maxHealth;
      const [x, y, scale] = car.place;
      back.setVisible(alive).setPosition(x, y - 106 * scale).setDisplaySize(102, 14);
      fill.setVisible(alive).setPosition(x - 48 * (1 - share), y - 106 * scale).setDisplaySize(Math.max(1, 96 * share), 8);
    });
  }
}

class HiveView extends BossView<Hive> {
  protected readonly halfSize = [150, 120] as const;
  private readonly ground = this.shadow();
  private readonly body = this.art('hiveBody');
  private readonly furnace = this.art('hiveFurnace', 0.06);
  private readonly glow = this.art('glow', 0.05);
  private readonly doors = ELITE_RIGS.hive.doors.map(() => this.art('hiveDoorClosed', 0.1));
  private readonly flames = ELITE_RIGS.hive.doors.map(() => this.art('fire0', 0.2));

  protected show(boss: Hive): void {
    const rig = ELITE_RIGS.hive;
    const at = this.at(boss);
    const dead = boss.phase === 'dying';
    const chilled = this.chilled(boss);
    const { timeMs } = this.frame;
    const shake = boss.act === 'aim' ? this.shiver(3) : 0;
    this.cast(this.ground, at, rig.shadow);
    this.put(this.swap(this.body, dead ? rig.wreck.frame : rig.body), at, shake, 0, chilled);
    const open = boss.open && !dead;
    // Beats like a heart, so nobody has to be told where to shoot now.
    const beat = Math.max(0, Math.sin(timeMs * 0.009));
    this.put(this.furnace, at, shake, rig.furnace.y).setVisible(open);
    this.furnace.setScale(this.furnace.scale * (1 + 0.07 * beat));
    this.warm(this.glow, at, shake, rig.furnace.y, 3.6 + 0.6 * beat);
    this.glow.setVisible(open);
    this.doors.forEach((door, i) => {
      const place = rig.doors[i]!;
      const state = dead ? 'wrecked' : boss.doors[i]!;
      const about = boss.act === 'warn' && boss.active === i ? this.shiver(3) : 0;
      this.put(this.swap(door, rig.door[state]), at, place.x + shake + about, place.y, chilled);
      const burning = state === 'wrecked';
      const flame = (['fire0', 'fire1', 'fire2', 'fire3'] as const)[(Math.floor(timeMs / 85) + i) % 4]!;
      this.put(this.swap(this.flames[i]!, flame), at, place.x, place.y - 12).setVisible(burning);
    });
  }
}

class OverlordView extends BossView<Overlord> {
  protected readonly halfSize = [140, 150] as const;
  /** Turret car, bomb car, cab: nearest first, as they are fought. */
  private readonly rigs = [OVERLORD_RIG.turretCar, OVERLORD_RIG.bombCar, OVERLORD_RIG.cab] as const;
  private readonly grounds = this.rigs.map(() => this.shadow());
  private readonly sections = this.rigs.map((rig) => this.art(rig.frame));
  private readonly hitches = OVERLORD_RIG.hitches.map((hitch) => this.art(hitch.frame, -0.1));
  private readonly rack = this.art('overlordRackClosed', 0.1);
  private readonly core = this.art('overlordCoreClosed', 0.1);
  private readonly glow = this.art('glow', 0.15);
  private readonly turrets = OVERLORD_RIG.turrets.map(() => this.art('overlordTurret', 0.2));
  private readonly flashes = OVERLORD_RIG.turrets.map(() => this.art('muzzle', 0.3));

  protected show(boss: Overlord): void {
    const rig = OVERLORD_RIG;
    const front = this.at(boss);
    const chilled = this.chilled(boss);
    const dead = boss.phase === 'dying';
    const shake = boss.act === 'slamAim' ? this.shiver(3) : 0;
    const base = this.rigs[boss.section].y;
    const places = this.rigs.map((section, i): readonly [number, number, number] | null => {
      if (i > boss.section) return [front[0], front[1] + (section.y - base) * front[2], front[2]];
      if (i === boss.section) return front;
      return boss.loose?.index === i ? this.at(boss.loose) : null;
    });
    places.forEach((place, i) => {
      const section = this.rigs[i]!;
      const broken = i < boss.section || dead;
      this.grounds[i]!.setVisible(place !== null);
      this.sections[i]!.setVisible(place !== null);
      if (place === null) return;
      this.cast(this.grounds[i]!, place, rig.shadow);
      this.put(this.swap(this.sections[i]!, broken ? section.wreck : section.frame), place, shake, 0, chilled && !broken);
    });
    // The first hitch is between cab and bomb car, the second between bomb car and turret car.
    this.hitches.forEach((sprite, i) => {
      const { x, y } = rig.hitches[i]!;
      const middle = places[1];
      sprite.setVisible(middle != null && boss.section <= (i === 0 ? 1 : 0));
      if (middle != null) this.put(sprite, middle, x, y);
    });
    this.showTurrets(boss, places[0] ?? null);
    this.glow.setVisible(boss.exposed && !dead);
    const weak = boss.section === 2 ? rig.core : rig.rack;
    this.warm(this.glow, front, weak.x, weak.y, 2.8);
    const [, bombCar, cab] = places;
    this.rack.setVisible(bombCar != null);
    if (bombCar != null) {
      const state = boss.section > 1 || dead ? 'wrecked' : boss.section === 1 && boss.exposed ? 'open' : 'closed';
      this.put(this.swap(this.rack, rig.rack[state]), bombCar, rig.rack.x, rig.rack.y, chilled);
    }
    this.core.setVisible(cab != null);
    if (cab != null) {
      const state = dead ? 'wrecked' : boss.section === 2 && boss.exposed ? 'open' : 'closed';
      this.put(this.swap(this.core, rig.core[state]), cab, rig.core.x + shake, rig.core.y, chilled);
    }
  }

  private showTurrets(boss: Overlord, place: readonly [number, number, number] | null): void {
    const rig = OVERLORD_RIG;
    this.turrets.forEach((sprite, i) => {
      const turret = boss.turrets[i]!;
      const flash = this.flashes[i]!;
      sprite.setVisible(place !== null);
      flash.setVisible(false);
      if (place === null) return;
      const { x, y } = rig.turrets[i]!;
      this.put(this.swap(sprite, turret.alive ? rig.turret.frame : rig.turret.wreck), place, x, y);
      const target = [this.projection.x(turret.aimX, 0), this.projection.y(0)] as const;
      const angle = turret.alive ? Math.atan2(target[1] - sprite.y, target[0] - sprite.x) - Math.PI / 2 : 0.6 - i;
      const kick = turret.firing && boss.act === 'fire' ? Math.floor((boss.actMs / OVERLORD.fireMs) * OVERLORD.volleys * 2) % 2 === 0 : false;
      sprite.setRotation(angle);
      if (!kick || !getSettings().flashes) return;
      const reach = rig.turret.muzzleY * place[2];
      flash
        .setVisible(true)
        .setPosition(sprite.x - Math.sin(angle) * reach, sprite.y + Math.cos(angle) * reach)
        .setScale(ART_SCALE * 1.2)
        .setRotation(angle + Math.PI);
    });
  }
}

/** Draws whichever boss is on the road. Its sheet must have been loaded. */
export class BossViews {
  private readonly views: Partial<Record<BossId, BossView<AnyBoss>>> = {};
  private shown: BossView<AnyBoss> | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly projection: Projection,
    private readonly effects: Effects,
    private readonly light: Light,
  ) {}

  hit(): void {
    this.shown?.hit();
  }

  update(frame: Frame, boss: AnyBoss | null): void {
    const view = boss === null ? null : (this.views[boss.id] ??= this.create(boss.id));
    if (view !== this.shown) this.shown?.hide();
    this.shown = view;
    if (boss !== null) view!.draw(frame, boss);
  }

  private create(id: BossId): BossView<AnyBoss> {
    const make = { plow: PlowView, fangs: FangsView, hive: HiveView, overlord: OverlordView }[id];
    return new make(this.scene, this.projection, this.effects, this.light) as unknown as BossView<AnyBoss>;
  }
}
