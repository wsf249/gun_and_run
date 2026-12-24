import { BLAST, GATE, OVERDRIVE } from '../../../src/sim/content/combat';
import { BLOCK_GRACE_MS, FIRE_PATCHES, MEDIC_DELAY_MS, MINE, MORTAR, NITRO_BURN, POWER_TIERS, SALVAGE, type PowerId, type PowerTier } from '../../../src/sim/content/powers';
import { BETTER_FACTOR } from '../../../src/sim/run/Gates';
import { gateLabel } from '../../../src/sim/run/gateMath';
import { link, say, type Text } from '../core/page';
import { count, metres, percent, plain, seconds } from './units';

interface Words {
  /** What the table of levels doesn't say. */
  readonly how: readonly Text[];
  /** What is new at level 3, in numbers; null where it only gets stronger. */
  readonly twist: Text | null;
}

const top = <P extends PowerId>(id: P): PowerTier<P> => POWER_TIERS[id][2];
const power = (id: PowerId): ReturnType<typeof link> => link(`powers/${id}`);

const BLASTS = `The more raiders of a pack a blast catches, the more damage it does: up to double, at ${BLAST.fullCrowd}.`;
const AFTERBURN = `Enemies keep burning for ${seconds(FIRE_PATCHES.afterburnMs)} after they leave the fire.`;

const label = (factor: number): string => gateLabel({ op: 'times', factor });
const BETTER = Object.entries(BETTER_FACTOR)
  .map(([from, to]) => [Number(from), to] as const)
  .sort(([a], [b]) => a - b)
  .map(([from, to]) => `${label(from)} becomes ${label(to)}`)
  .join(' and ');

/** Each line follows from the code in `src/sim/run/`: change them together. */
export const POWER_WORDS: Readonly<Record<PowerId, Words>> = {
  plating: {
    how: [
      `A plate takes one whole hit, such as a vehicle, a crate, a bomb, a single bullet, or raiders who get to the car. For ${seconds(BLOCK_GRACE_MS)} after that, further hits cost nothing either.`,
      'At a barricade a plate pays for some of the soldiers it costs.',
      'Plates come back one at a time.',
    ],
    twist: `When a plate breaks, shrapnel does ${top('plating').shrapnel} damage to everything within ${metres(top('plating').radius)} of the car. ${BLASTS}`,
  },
  saw_blades: {
    how: ['The blades circle just outside the squad, so a bigger squad swings them wider.', 'Every enemy in reach takes the full damage, however many there are.'],
    twist: `The outer ring reaches ${metres(top('saw_blades').outerReach)} past the squad and does ${top('saw_blades').outerDps} damage a second. Enemies inside the inner ring take the damage of both.`,
  },
  oil_fire: {
    how: ['A hit on an enemy by the car\'s gun sets the road on fire there. Then it takes a moment until the next one can.', AFTERBURN],
    twist: `Enemies who burn in one of these fires set others alight within ${metres(FIRE_PATCHES.spreadGap)}. Those burn for ${seconds(FIRE_PATCHES.afterburnMs)} at a time and don't pass it on.`,
  },
  volatile_cargo: {
    how: [
      `Raiders, vehicles and elites that die ahead of the car can leave a mine. It is live after ${seconds(MINE.armMs)} and goes off when something touches it.`,
      `At most ${MINE.most} mines lie on the road.`,
      BLASTS,
    ],
    twist: `A mine that goes off also sets off the others within ${metres(MINE.chainReach)}. Those do ${percent(MINE.chainBonus - 1)} more damage.`,
  },
  nitro_lance: {
    how: ['A flame straight ahead that moves with the car as you steer.', 'It waits until there is something to burn within reach, about where the car is heading.'],
    twist: `The flame is ${metres(top('nitro_lance').length)} long. What it hits also catches fire and takes another ${plain(top('nitro_lance').dps * NITRO_BURN.share)} damage a second, until ${seconds(NITRO_BURN.ms)} after the flame has gone.`,
  },
  tesla_coil: {
    how: ['Lightning strikes the nearest enemies. With fewer enemies than bolts, the spare bolts hit the same ones again.'],
    twist: `Each bolt stuns for ${seconds(top('tesla_coil').stunMs)}. Raiders and vehicles stop what they are doing; elites only slow down.`,
  },
  emp_pulse: {
    how: ['A pulse damages and slows every enemy in sight.', 'It waits for a vehicle, an elite or raiders who are getting close.', 'Elites are slowed by half as much.'],
    twist: `Vehicles are also disarmed for ${seconds(top('emp_pulse').slowMs)}. They stop attacking, and a chain between two cars snaps. Elites slow down some more.`,
  },
  salvage_crew: {
    how: [`Every raider killed repairs the car. A vehicle or an elite counts as ${SALVAGE.killsPerVehicle} kills.`],
    twist: `Repair that a car at full health can't use becomes a shield of up to ${top('salvage_crew').shield} health. Damage uses it up first, and it fades by ${plain(SALVAGE.shieldFadePerSecond)} a second.`,
  },
  ram_plate: {
    how: ['Packs, vehicles and crates that run into you take this damage first, once per crash.', 'Elites, wrecks and mines are not affected.'],
    twist: `A vehicle or crate that the ram destroys costs you nothing. Every barricade costs ${count(top('ram_plate').wall, 'soldier')} less.`,
  },
  recruiter: {
    how: ['Raiders count however they die: by the guns, by powers or in a fight with your soldiers.'],
    twist: `Every vehicle destroyed brings ${top('recruiter').vehicleBonus} soldiers and every elite ${top('recruiter').eliteBonus}. A part shot off an elite counts as a vehicle.`,
  },
  war_drums: {
    how: ['The squad fires faster, and faster still with every soldier in it. The car\'s own gun speeds up too.'],
    twist: `Overdrive, the burst of fire for soldiers over the squad limit, lasts ${top('war_drums').overdriveMult} times as long. It can build up to ${seconds(OVERDRIVE.maxMs * top('war_drums').overdriveMult)} instead of ${seconds(OVERDRIVE.maxMs)}.`,
  },
  last_stand: {
    how: ['Soldiers who fall explode where they are hit. Those lost at a gate do not.', BLASTS],
    twist: `The blast reaches ${metres(top('last_stand').radius)} and slows what it hits by ${percent(top('last_stand').slowBy)} for ${seconds(top('last_stand').slowMs)}.`,
  },
  field_medic: {
    how: [`Some of the soldiers lost on the road get up again after ${seconds(MEDIC_DELAY_MS)}. Those lost at gates and barricades do not.`],
    twist: `Gates that subtract take ${percent(top('field_medic').gateCut)} less, and the number on them already says so. Gates that divide stay as they are.`,
  },
  riot_shields: {
    how: ['In a fight, the first raiders of each pack fall without costing a soldier.'],
    twist: `Blocks the first ${top('riot_shields').absorbs} losses. Bullets do nothing at all while you have at least one soldier.`,
  },
  molotovs: {
    how: ['The squad throws a burning bottle at the nearest enemy.', AFTERBURN],
    twist: 'The second bottle goes to the next enemy. If there is only one, both land there side by side.',
  },
  sharpshooters: {
    how: [`There is one shot for every ${top('sharpshooters').soldiersPerShot} soldiers, and one more for those left over. They aim at the enemy with the most health left.`],
    twist: 'Shots go on through their target and hit everything else in that line.',
  },
  gate_jammer: {
    how: ["Every shot at a gate counts for more. The number on a green gate doesn't grow by as much, because each new point takes more damage than the last."],
    twist: `Shots can now raise multipliers as well: ${BETTER}. That takes ${GATE.multiplierPoints} times as much as the first point of an add gate.`,
  },
  extra_barrel: {
    how: ['The car fires more shots at a time. How many depends on the car, but together they always add the same share of damage.'],
    twist: null,
  },
  ricochet: {
    how: ["A shot of the car's gun that hits an enemy jumps on to another one close by. If there is none and it hit a pack, it jumps to another raider there."],
    twist: `Shots bounce ${top('ricochet').bounces} times. Each bounce does ${percent(top('ricochet').share)} of the shot's damage.`,
  },
  executioner: {
    how: ['Counts for all damage, whoever does it, on vehicles, elites, the last boss, crates, barricades, wrecks and mines. Raiders take the usual damage.'],
    twist: `A hit finishes an elite, or a part of one, that has less than ${percent(top('executioner').finishBelow)} of its health left. Closed armor holds out a little longer, and the last boss can't be finished this way.`,
  },
  side_guns: {
    how: ['A turret on each side of the car. Each looks for the nearest enemy on its own side first, then for any other.'],
    twist: 'Bombs in the air are shot down too, and come before everything else.',
  },
  mortar_crew: {
    how: [`Shells the pack, vehicle or elite with the most health left. A shell flies for ${seconds(MORTAR.flightMs)}.`, BLASTS],
    twist: `Where a shell lands it breaks into ${top('mortar_crew').split} smaller ones. They come down ${metres(MORTAR.splitReach)} around it and do ${top('mortar_crew').splitDamage} damage each within ${metres(MORTAR.splitRadius)}.`,
  },
  drone_wingman: {
    how: ['The drone circles the squad and shoots the nearest enemy ahead, on either side.'],
    twist: say`Every ${seconds(top('drone_wingman').blockEveryMs)} it can take a whole hit for you, like a plate. It does so before ${power('plating')} has to.`,
  },
};
