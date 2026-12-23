import type Phaser from 'phaser';
import { SQUAD_CORE_SLOTS, crowdRadius } from '../../sim/geometry';
import { packRadius } from '../../sim/run/Packs';
import type { Run } from '../../sim/run/Run';
import { ART_SCALE, type RunFrame } from '../art/sheets';
import type { CarView } from './CarView';
import type { Light } from '../art/looks';
import { COLORS, DEPTH } from '../art/palette';
import { lerp, type Projection } from './Projection';
import type { CarRig } from '../art/rigs';
import { Stamps, addArt, castShadow, type Sprite } from '../art/sprites';

const FLAMES: readonly RunFrame[] = ['fire0', 'fire1', 'fire2', 'fire3'];
const flameAt = (timeMs: number, offset: number): RunFrame => FLAMES[(Math.floor(timeMs / 85) + offset) % FLAMES.length]!;
const PLATE_ANGLES = [0, -1.25, 1.25] as const;
const PLATE_RADIUS = 72;
/** The squad is drawn a little longer than it is wide. */
const SQUAD_STRETCH = 1.18;
const SHIELD_ARC = 1.7;
const BEAT_MS = 520;
/** No more flames than this on everything burning together. */
const MOST_FLAMES = 14;
/** The lance as drawn: 184 long, about 46 wide at its middle. */
const LANCE = { length: 178, width: 46 } as const;

/** Everything a power keeps on the road or on the car. What happens in a moment is in `PowerFlashes`. */
export class PowerViews {
  private readonly oil: Stamps;
  private readonly flames: Stamps;
  /** On top of what burns, where the others lick over the ground. */
  private readonly bodyFlames: Stamps;
  private readonly mines: Stamps;
  private readonly blades: Stamps;
  private readonly plates: Stamps;
  private readonly shields: Stamps;
  private readonly rotors: Stamps;
  private readonly turretFlashes: Stamps;
  private readonly turrets: readonly [Sprite, Sprite];
  private readonly lance: Sprite;
  private readonly drone: Sprite;
  private readonly droneShadow: Sprite;
  private readonly drum: Sprite;
  private readonly coil: Sprite;
  private readonly ram: Sprite;
  private readonly glow: Sprite;
  private shieldFlashMs = 0;
  private lastShots: readonly [number, number, number] = [0, 0, 0];

  constructor(
    scene: Phaser.Scene,
    private readonly projection: Projection,
    private readonly run: Run,
    private readonly rig: CarRig,
    private readonly light: Light,
  ) {
    this.oil = new Stamps(scene, 'oilPatch', DEPTH.marks + 0.5);
    this.flames = new Stamps(scene, 'fire0', DEPTH.fires);
    this.bodyFlames = new Stamps(scene, 'fire0', DEPTH.raiders + 0.6);
    this.mines = new Stamps(scene, 'cargoMine', DEPTH.fires + 0.5);
    this.blades = new Stamps(scene, 'sawBlade', DEPTH.blades);
    this.plates = new Stamps(scene, 'plate', DEPTH.gear);
    this.shields = new Stamps(scene, 'riotShield', DEPTH.gear);
    this.rotors = new Stamps(scene, 'droneRotor', DEPTH.drone + 0.1);
    this.turretFlashes = new Stamps(scene, 'muzzle', DEPTH.gear + 0.2);
    const hidden = (frame: RunFrame, depth: number): Sprite => addArt(scene, frame, depth).setVisible(false);
    this.turrets = [hidden('sideTurret', DEPTH.gear + 0.1), hidden('sideTurret', DEPTH.gear + 0.1)];
    this.lance = hidden('lance0', DEPTH.lance).setOrigin(0.5, 0.98);
    this.drone = hidden('drone', DEPTH.drone);
    this.droneShadow = hidden('runnerShadow', DEPTH.shadows);
    this.drum = hidden('warDrum', DEPTH.gear);
    this.coil = hidden('teslaCoil', DEPTH.car + 0.45);
    this.ram = hidden('ramPlate', DEPTH.car + 0.35);
    this.glow = hidden('glow', DEPTH.beams).setTint(COLORS.playerLight);
  }

  /** The riot shields just held something off. */
  flashShields(): void {
    this.shieldFlashMs = 130;
  }

  /** Where the drone is on the screen. */
  get dronePlace(): readonly [number, number] {
    return [this.drone.x, this.drone.y];
  }

  update(dtMs: number, timeMs: number, alpha: number, car: CarView): void {
    const x = this.projection.x(lerp(this.run.car.prevX, this.run.car.x, alpha), 0);
    const y = this.projection.carY;
    this.drawFires(timeMs, alpha);
    this.drawMines(timeMs, alpha);
    this.drawBlades(x, y, dtMs);
    this.drawLance(timeMs, x, y);
    this.drawPlates(timeMs, x, y);
    this.drawShields(dtMs, x, y);
    this.drawDrone(timeMs, x, y);
    this.drawDrum(timeMs, x, y);
    this.drawCarGear(car);
  }

  private drawFires(timeMs: number, alpha: number): void {
    const { projection, run } = this;
    this.oil.start();
    this.flames.start();
    this.bodyFlames.start();
    let flames = 0;
    const flame = (x: number, z: number, size: number, strength: number, on: Stamps): void => {
      if (flames >= MOST_FLAMES) return;
      const scale = projection.scale(z) * size;
      on
        .next()
        .setFrame(flameAt(timeMs, flames), false, false)
        .setPosition(projection.x(x, z), projection.y(z) - 16 * scale)
        .setScale(ART_SCALE * scale)
        .setAlpha(strength);
      flames += 1;
    };
    for (const patch of run.effects.fires.list) {
      const z = lerp(patch.prevZ, patch.z, alpha);
      const fade = Math.min(1, patch.leftMs / 400, (patch.lastMs - patch.leftMs) / 90 + 0.3);
      const scale = (projection.scale(z) * patch.radius) / 46;
      const width = patch.source === 'oil_fire' ? 1 : 0.8;
      this.oil.next().setPosition(projection.x(patch.x, z), projection.y(z)).setScale(ART_SCALE * scale * width, ART_SCALE * scale).setAlpha(fade);
      flame(patch.x - patch.radius * 0.45, z, 0.75, fade, this.flames);
      flame(patch.x + patch.radius * 0.35, z - 8, 0.95, fade, this.flames);
    }
    for (const pack of run.packs.list) {
      if (pack.status.burns.length === 0) continue;
      const reach = packRadius(pack.count) * 0.5;
      flame(pack.x - reach, pack.z + reach * 0.4, 0.7, 0.9, this.bodyFlames);
      flame(pack.x + reach, pack.z - reach * 0.3, 0.85, 0.9, this.bodyFlames);
    }
    for (const { x, z, status } of [...run.vehicles, ...run.crates.list]) {
      if (status.burns.length > 0) flame(x + 14, z, 0.9, 0.95, this.bodyFlames);
    }
    this.oil.finish();
    this.flames.finish();
    this.bodyFlames.finish();
  }

  private drawMines(timeMs: number, alpha: number): void {
    this.mines.start();
    for (const mine of this.run.effects.mines.list) {
      const z = lerp(mine.prevZ, mine.z, alpha);
      const landing = Math.max(0, mine.armMs) / 450;
      const blink = mine.armMs <= 0 && Math.sin(timeMs * 0.02 + mine.id) > 0.5;
      this.mines
        .next()
        .setPosition(this.projection.x(mine.x, z), this.projection.y(z) - landing * 26)
        .setScale(ART_SCALE * this.projection.scale(z) * (0.85 + landing * 0.3))
        .setRotation(landing * 4)
        .setTint(blink ? COLORS.spark : COLORS.white);
    }
    this.mines.finish();
  }

  private drawBlades(x: number, y: number, dtMs: number): void {
    const saw = this.run.powers.tier('saw_blades');
    this.blades.start();
    if (saw !== null) {
      const { blades } = this.run.effects;
      blades.orbits.forEach((orbit, ring) => {
        const turn = blades.ringAngle(ring);
        for (let i = 0; i < saw.blades; i++) {
          const angle = turn + (i / saw.blades) * Math.PI * 2;
          const sprite = this.blades.next();
          sprite
            .setPosition(x + Math.cos(angle) * orbit, y + Math.sin(angle) * orbit * this.projection.lengthScale)
            .setScale(ART_SCALE * (ring === 0 ? 1.25 : 1.1))
            .setRotation(sprite.rotation + dtMs * 0.024);
        }
      });
    }
    this.blades.finish();
  }

  private drawLance(timeMs: number, x: number, y: number): void {
    const { effects, powers } = this.run;
    const lance = powers.tier('nitro_lance');
    const burning = lance !== null && effects.lance.burnMs > 0;
    this.lance.setVisible(burning);
    if (!burning) return;
    const age = lance.burnMs - effects.lance.burnMs;
    const grown = Math.min(1, age / 140, effects.lance.burnMs / 160);
    const long = (lance.length * this.projection.lengthScale) / LANCE.length;
    this.lance
      .setFrame(Math.floor(timeMs / 60) % 2 === 0 ? 'lance0' : 'lance1', false, false)
      .setPosition(x, y - this.rig.nose + 6)
      .setScale((ART_SCALE * lance.halfWidth * 2.2) / LANCE.width, ART_SCALE * long * grown)
      .setAlpha(0.78);
  }

  private drawPlates(timeMs: number, x: number, y: number): void {
    this.plates.start();
    for (let i = 0; i < this.run.guard.plates; i++) {
      const angle = PLATE_ANGLES[i]!;
      const reach = PLATE_RADIUS + (i === 0 ? this.rig.nose - 48 : 0) + Math.sin(timeMs * 0.004 + i) * 2;
      this.plates
        .next()
        .setPosition(x + Math.sin(angle) * reach, y - Math.cos(angle) * reach)
        .setRotation(angle)
        .setScale(ART_SCALE * 1.1);
    }
    this.plates.finish();
  }

  /** Along the front of the squad, one for every loss they can take. */
  private drawShields(dtMs: number, x: number, y: number): void {
    const { powers, squad } = this.run;
    const count = Math.min(powers.tier('riot_shields')?.absorbs ?? 0, squad.soldiers);
    this.shieldFlashMs = Math.max(0, this.shieldFlashMs - dtMs);
    const reach = crowdRadius(squad.soldiers, SQUAD_CORE_SLOTS);
    this.shields.start();
    for (let i = 0; i < count; i++) {
      const angle = (count === 1 ? 0 : i / (count - 1) - 0.5) * SHIELD_ARC;
      this.shields
        .next()
        .setPosition(x + Math.sin(angle) * reach, y - Math.cos(angle) * reach * SQUAD_STRETCH - 6)
        .setRotation(angle * 0.7)
        .setScale(ART_SCALE * (this.shieldFlashMs > 0 ? 1.35 : 1.1))
        .setTint(this.shieldFlashMs > 0 ? COLORS.spark : COLORS.white);
    }
    this.shields.finish();
  }

  private drawDrone(timeMs: number, x: number, y: number): void {
    const owned = this.run.powers.level('drone_wingman') > 0;
    this.drone.setVisible(owned);
    this.droneShadow.setVisible(owned);
    this.rotors.start();
    if (owned) {
      const { offset } = this.run.effects.drone;
      const [dx, dy] = [x + offset.x, y - offset.z * SQUAD_STRETCH - 18 + Math.sin(timeMs * 0.005) * 4];
      const lean = Math.sin(timeMs * 0.0017) * 0.12;
      castShadow(this.droneShadow, dx, dy + 34, this.light, 1.7);
      this.drone.setPosition(dx, dy).setRotation(lean).setScale(ART_SCALE * DRONE_SIZE);
      // Ready to take a hit: it glows.
      const guards = this.run.powers.level('drone_wingman') === 3 && this.run.guard.droneMs <= 0;
      this.drone.setTint(guards && Math.sin(timeMs * 0.01) > 0 ? COLORS.spark : COLORS.white);
      for (const [rx, ry] of ROTORS) {
        this.rotors.next().setPosition(dx + rx, dy + ry).setRotation(timeMs * 0.03).setScale(ART_SCALE * DRONE_SIZE);
      }
    }
    this.rotors.finish();
  }

  private drawDrum(timeMs: number, x: number, y: number): void {
    const owned = this.run.powers.level('war_drums') > 0 && this.run.squad.soldiers > 0;
    this.drum.setVisible(owned);
    if (!owned) return;
    const beat = 1 - (timeMs % BEAT_MS) / BEAT_MS;
    this.drum.setPosition(x - 58, y + 58).setScale(ART_SCALE * (1 + 0.22 * beat * beat));
  }

  private drawCarGear(car: CarView): void {
    const { powers, effects, car: hero } = this.run;
    const { roof, nose } = this.rig;
    const hasGuns = powers.level('side_guns') > 0;
    this.turretFlashes.start();
    ([-1, 1] as const).forEach((side, i) => {
      const turret = this.turrets[i]!.setVisible(hasGuns);
      if (!hasGuns) return;
      const aim = effects.sideGuns.aim[side];
      car.mount(turret, side * (hero.halfWidth + TURRET.out), 4).setRotation(aim).setScale(ART_SCALE * TURRET.size);
      if (effects.sideGuns.shots[side] === this.lastShots[i]) return;
      this.turretFlashes.next().setPosition(turret.x + Math.sin(aim) * 30, turret.y - Math.cos(aim) * 30).setRotation(aim);
    });
    const droneFired = effects.drone.shots !== this.lastShots[2];
    if (droneFired) this.turretFlashes.next().setPosition(this.drone.x, this.drone.y - 26).setRotation(0);
    this.turretFlashes.finish();
    this.lastShots = [effects.sideGuns.shots[-1], effects.sideGuns.shots[1], effects.drone.shots];

    this.coil.setVisible(powers.level('tesla_coil') > 0);
    if (this.coil.visible) car.mount(this.coil, roof.x, roof.y).setScale(ART_SCALE * 1.25);
    this.ram.setVisible(powers.level('ram_plate') > 0);
    if (this.ram.visible) car.mount(this.ram, 0, -nose).setScale(ART_SCALE * (hero.halfWidth / 38));
    this.glow.setVisible(hero.shield > 0);
    if (this.glow.visible) car.mount(this.glow, 0, 0).setScale(ART_SCALE * 2.6).setAlpha(Math.min(0.9, 0.3 + hero.shield / 60));
  }
}

/** Held out over the soldiers beside the car, or a full squad would hide them. */
const TURRET = { out: 9, size: 1.55 } as const;
const DRONE_SIZE = 1.35;
const ROTORS = [[-22, -19], [22, -19], [-22, 19], [22, 19]] as const;
