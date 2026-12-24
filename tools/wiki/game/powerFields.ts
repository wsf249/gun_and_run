import { MAX_POWER_LEVEL, POWER_TIERS, type PowerId, type PowerTier } from '../../../src/sim/content/powers';
import { metres, percent, plain, seconds, times } from './units';

type FieldOf<P extends PowerId> = keyof PowerTier<P> & string;
type TierField = { [P in PowerId]: FieldOf<P> }[PowerId];

interface Label {
  readonly label: string;
  /** The value with its unit. Flags have none: they are there or not. */
  readonly show: (value: number) => string;
  /** The value that means "doesn't do this yet"; 0 unless given. */
  readonly nothing?: number;
}

const of = (label: string, show: Label['show'] = plain, nothing?: number): Label => ({ label, show, ...(nothing === undefined ? {} : { nothing }) });
const more = (label: string): Label => of(label, (share) => `+${percent(share)}`);
/** The game stores half of it. */
const wide = (label: string): Label => of(label, (half) => metres(half * 2));

/** Every number and switch a power can have. A new one without a row here doesn't compile. */
const LABELS: Readonly<Record<TierField, Label>> = {
  plates: of('Plates'),
  rechargeMs: of('New plate after', seconds),
  wall: of('Soldiers saved per barricade'),
  shrapnel: of('Shrapnel damage'),
  radius: of('Blast radius', metres),
  blades: of('Blades'),
  dps: of('Damage a second'),
  reach: of('Reach', metres),
  outerDps: of('Outer ring damage a second'),
  outerReach: of('Outer ring reach', metres),
  everyMs: of('Fires every', seconds),
  lastMs: of('Fire lasts', seconds),
  spreads: of('Spreads'),
  chance: of('Chance per kill', percent),
  damage: of('Damage'),
  chains: of('Sets off other mines'),
  burnMs: of('Burns for', seconds),
  halfWidth: wide('Width'),
  length: of('Length', metres),
  targets: of('Bolts'),
  stunMs: of('Stuns for', seconds),
  slowMs: of('Slows for', seconds),
  slowBy: of('Slows by', percent),
  disarms: of('Disarms vehicles'),
  perKill: of('Repair per kill'),
  perSecond: of('Most repair a second'),
  shield: of('Largest shield'),
  free: of('Free ram kills'),
  kills: of('Kills per soldier'),
  vehicleBonus: of('Soldiers per vehicle'),
  eliteBonus: of('Soldiers per elite'),
  fireRate: more('Squad fire rate'),
  perSoldier: more('And per soldier'),
  carRate: more('Car fire rate'),
  overdriveMult: of('Overdrive time', times, 1),
  share: of('Share', percent),
  gateCut: of('Off subtract gates', percent),
  absorbs: of('Losses blocked per pack'),
  stopsShots: of('Stops bullets'),
  throws: of('Bottles at once'),
  impact: of('Damage on landing'),
  soldiersPerShot: of('Soldiers per shot'),
  pierces: of('Goes through enemies'),
  rate: of('A shot counts', times),
  chargesMultiply: of('Raises multipliers'),
  damageShare: more('Gun damage'),
  bounces: of('Bounces'),
  bonus: more('Damage'),
  finishBelow: of('Finishes elites below', percent),
  shotsPerSecond: of('Shots a second'),
  range: of('Range', metres),
  hitsMissiles: of('Shoots bombs down'),
  split: of('Smaller shells'),
  splitDamage: of('Damage of each'),
  blockEveryMs: of('Blocks a hit every', seconds),
};

/** Where the same word means something else. */
const OWN: { readonly [P in PowerId]?: Readonly<Partial<Record<FieldOf<P>, Label>>> } = {
  plating: { radius: of('Shrapnel radius', metres) },
  saw_blades: { reach: of('Reach past the squad', metres), outerReach: of('Outer ring reach past the squad', metres) },
  oil_fire: { everyMs: of('New fire every', seconds), radius: of('Fire radius', metres) },
  volatile_cargo: { damage: of('Mine damage') },
  // Its cooldown stands still while it burns.
  nitro_lance: { everyMs: of('Pause between burns', seconds) },
  tesla_coil: { everyMs: of('Strikes every', seconds), damage: of('Damage per bolt') },
  emp_pulse: { everyMs: of('Pulses every', seconds) },
  ram_plate: { damage: of('Ram damage') },
  last_stand: { damage: of('Damage per fallen soldier') },
  field_medic: { share: of('Fallen who get up', percent) },
  molotovs: { everyMs: of('Throws every', seconds), radius: of('Fire radius', metres) },
  sharpshooters: { damage: of('Damage per shot') },
  ricochet: { share: of('Damage of a bounce', percent), reach: of('Bounces up to', metres) },
  side_guns: { shotsPerSecond: of('Shots a second, each'), damage: of('Damage per shot') },
  mortar_crew: { damage: of('Shell damage') },
  drone_wingman: { damage: of('Damage per shot') },
};

/** A dash at levels that don't do it yet. */
const NOT_YET = '–';

function cell({ show, nothing = 0 }: Label, value: number | boolean): string {
  if (typeof value === 'boolean') return value ? 'Yes' : NOT_YET;
  return value === nothing ? NOT_YET : show(value);
}

/** One row per number: its label, then its value at each level. What a power never does is left out. */
export function levelRows(id: PowerId): readonly (readonly string[])[] {
  const tiers = POWER_TIERS[id] as readonly Readonly<Partial<Record<TierField, number | boolean>>>[];
  if (tiers.length !== MAX_POWER_LEVEL) throw new Error(`${id} doesn't have ${MAX_POWER_LEVEL} levels`);
  const own = (OWN[id] ?? {}) as Partial<Record<TierField, Label>>;
  return (Object.keys(tiers[0]!) as TierField[]).flatMap((field) => {
    const label = own[field] ?? LABELS[field];
    const cells = tiers.map((tier) => cell(label, tier[field]!));
    return cells.every((text) => text === NOT_YET) ? [] : [[label.label, ...cells]];
  });
}
