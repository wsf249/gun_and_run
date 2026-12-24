import { ALL_CAR_IDS, getCar, type CarId } from '../../../src/sim/content/cars';
import { BOSS_NAMES, CHAIN_PAIR, ENEMY_NAMES, type BossId, type PackKind, type VehicleKind } from '../../../src/sim/content/enemies';
import { ALL_POWER_IDS, POWERS } from '../../../src/sim/content/powers';
import { CAR_RIGS, CHAIN, ELITE_RIGS, ENEMY_RIGS, OVERLORD_RIG, type PartAt } from '../../../src/view/art/rigs';
import type { ArtFrame } from '../../../src/view/art/sheets';
import type { PageImage } from '../core/page';

export interface Part extends PartAt<ArtFrame> {
  readonly flip?: true;
}

/** Drawings of the game put together as they are on the road, on a plate of a fixed size. */
export interface Picture {
  readonly image: PageImage;
  /** Of the plate, in CSS pixels. */
  readonly height: number;
  readonly parts: readonly Part[];
  /** Laid on its side, for what is much longer than wide. */
  readonly lying: boolean;
}

const at = (frame: ArtFrame, x = 0, y = 0): Part => ({ frame, x, y });
const from = ({ x, y }: { readonly x: number; readonly y: number }, parts: readonly Part[]): Part[] => parts.map((part) => ({ ...part, x: part.x + x, y: part.y + y }));

function carParts(id: CarId): readonly Part[] {
  const { body, wheels, gun } = CAR_RIGS[id];
  const { barrels, barrelSpacing } = getCar(id).gun;
  const guns = gun.perBarrel ? barrels : 1;
  return [
    ...wheels,
    at(body),
    ...Array.from({ length: guns }, (_, i) => at(gun.frames[0], (i - (guns - 1) / 2) * barrelSpacing, gun.y)),
  ];
}

function overlordParts(): readonly Part[] {
  const { cab, core, bombCar, rack, turretCar, turrets, turret, hitches } = OVERLORD_RIG;
  return [
    ...hitches,
    cab, ...from(cab, [at(core.closed, core.x, core.y)]),
    bombCar, ...from(bombCar, [at(rack.closed, rack.x, rack.y)]),
    turretCar, ...from(turretCar, turrets.map(({ x, y }) => at(turret.frame, x, y))),
  ];
}

const { plow, fangs, hive } = ELITE_RIGS;
const BOSSES: Readonly<Record<BossId, readonly Part[]>> = {
  plow: [at(plow.body), at(plow.engine.closed, plow.engine.x, plow.engine.y), plow.blade],
  fangs: fangs.bodies.map((body, i) => at(body, i * 130 - 65)),
  hive: [at(hive.body), ...hive.doors.map(({ x, y }) => at(hive.door.closed, x, y))],
  overlord: overlordParts(),
};

const vehicle = (kind: VehicleKind): readonly Part[] => [at(ENEMY_RIGS[kind].body), ...ENEMY_RIGS[kind].parts];

function chainPair(): readonly Part[] {
  const half = (CHAIN_PAIR.outerX + CHAIN_PAIR.innerX) / 2;
  const links = Math.round((2 * (half - CHAIN.fromX)) / CHAIN.linkEvery) - 1;
  const { body } = ENEMY_RIGS.chainCar;
  return [...Array.from({ length: links + 1 }, (_, i) => at('chainLink', (i - links / 2) * CHAIN.linkEvery)), at(body, -half), { ...at(body, half), flip: true }];
}

const ENEMIES: Readonly<Record<PackKind | VehicleKind | 'hazards', readonly Part[]>> = {
  raider: [at('raider0', -30, 8), at('brute1', 0, -14), at('raider2', 30, 8)],
  leaper: [at('leaper0', -30, 8), at('leaperJump', 0, -14), at('leaper2', 30, 8)],
  weaver: [at('hood0', -30, 8), at('hood1', 0, -14), at('hood2', 30, 8)],
  rammer: vehicle('rammer'),
  shieldTruck: vehicle('shieldTruck'),
  chainCar: chainPair(),
  bomber: vehicle('bomber'),
  drumTruck: vehicle('drumTruck'),
  hazards: [at('roadWreck', -78), at('mine', 22), at('barrier', 100)],
};

type Size = readonly [width: number, height: number];
const picture = (file: string, alt: string, [width, height]: Size, parts: readonly Part[]): Picture => ({ image: { file: `images/${file}.png`, alt, width }, height, parts, lying: file === 'boss_overlord' });
const keysOf = <K extends string>(record: Readonly<Record<K, unknown>>): readonly K[] => Object.keys(record) as K[];

const WIDE: Readonly<Partial<Record<string, Size>>> = { raider: [160, 104], leaper: [160, 104], weaver: [160, 104], chainCar: [280, 92], hazards: [280, 128] };

/** By the page that shows it. */
export const PICTURES: ReadonlyMap<string, Picture> = new Map<string, Picture>([
  ...ALL_CAR_IDS.map((id) => [`cars/${id}`, picture(`car_${id}`, `${getCar(id).displayName}, seen from above`, [112, 168], carParts(id))] as const),
  ...ALL_POWER_IDS.map((id) => [`powers/${id}`, picture(`power_${id}`, `Icon of ${POWERS[id].displayName}`, [72, 72], [at(`power_${id}`)])] as const),
  ...keysOf(ENEMIES).map((id) => [`enemies/${id}`, picture(`enemy_${id}`, `${id === 'hazards' ? 'A wreck, a mine and a wall' : ENEMY_NAMES[id]}, seen from above`, WIDE[id] ?? [120, 144], ENEMIES[id])] as const),
  ...keysOf(BOSSES).map((id) => [`bosses/${id}`, picture(`boss_${id}`, `${BOSS_NAMES[id]}, seen from above`, id === 'overlord' ? [320, 136] : [200, 168], BOSSES[id])] as const),
]);
