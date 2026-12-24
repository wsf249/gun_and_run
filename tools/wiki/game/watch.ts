import type { CarId } from '../../../src/sim/content/cars';
import type { BossId, PackKind, VehicleKind } from '../../../src/sim/content/enemies';
import type { PowerId } from '../../../src/sim/content/powers';
import type { Watch } from '../core/review';
import type { ProseId } from './prose';

/** Every page with a rule in its words. A new power, car, enemy or boss without a row doesn't compile. */
type Ruled =
  | ProseId
  | `cars/${CarId}`
  | `powers/${PowerId}`
  | `enemies/${PackKind | VehicleKind | 'hazards' | 'README'}`
  | `bosses/${BossId | 'README'}`
  | 'modes/endless'
  | 'modes/sprint'
  | 'store'
  | 'upgrades';

/**
 * The code that each page puts into words, below `src/`. When it changes, `npm test` asks for the
 * page to be read again. Tables of numbers aren't listed: those are written from the code.
 */
const PAGES: Readonly<Record<Ruled, readonly string[]>> = {
  'how-a-run-works': ['sim/run/Run.ts', 'sim/run/Director.ts'],
  'the-road': ['sim/run/Car.ts', 'sim/run/Formation.ts', 'sim/run/Soldiers.ts', 'sim/run/Warnings.ts'],
  'squad-and-fighting': ['sim/run/Guns.ts', 'sim/run/Packs.ts', 'sim/run/Soldiers.ts', 'sim/run/Squad.ts'],
  gates: ['sim/run/Director.ts', 'sim/run/Gates.ts', 'sim/run/Squad.ts', 'sim/run/gateMath.ts'],
  crates: ['sim/run/Crates.ts', 'sim/run/PowerBook.ts', 'sim/run/draft.ts'],
  progression: ['save/progress.ts', 'sim/run/Run.ts'],
  tips: ['sim/run/Barricades.ts', 'sim/run/Crates.ts', 'sim/run/Gates.ts', 'sim/run/Packs.ts', 'sim/run/bosses/Hive.ts', 'sim/run/bosses/Plow.ts', 'sim/run/bosses/TwinFangs.ts'],

  'cars/rustbucket': ['sim/run/Gates.ts'],
  'cars/skitter': ['sim/run/CarRules.ts', 'sim/run/Guns.ts'],
  'cars/mule': ['sim/run/Combat.ts', 'sim/run/Packs.ts'],
  'cars/longhorn': ['sim/run/CarRules.ts'],
  'cars/nomad': ['sim/run/CarRules.ts', 'sim/run/Guns.ts', 'sim/run/Soldiers.ts'],

  'powers/plating': ['sim/run/Barricades.ts', 'sim/run/Combat.ts', 'sim/run/Guard.ts', 'sim/run/PowerEffects.ts'],
  'powers/saw_blades': ['sim/run/powers/SawBlades.ts'],
  'powers/oil_fire': ['sim/run/Combat.ts', 'sim/run/Targets.ts', 'sim/run/powers/FirePatches.ts', 'sim/run/powers/OilFire.ts'],
  'powers/volatile_cargo': ['sim/run/Combat.ts', 'sim/run/powers/Mines.ts'],
  'powers/nitro_lance': ['sim/run/powers/NitroLance.ts'],
  'powers/tesla_coil': ['sim/run/bosses/BossFight.ts', 'sim/run/powers/strikes.ts'],
  'powers/emp_pulse': ['sim/run/Targets.ts', 'sim/run/bosses/BossFight.ts', 'sim/run/enemies/ChainPairs.ts', 'sim/run/powers/strikes.ts'],
  'powers/salvage_crew': ['sim/run/Car.ts', 'sim/run/PowerEffects.ts'],
  'powers/ram_plate': ['sim/run/Barricades.ts', 'sim/run/Ramming.ts'],
  'powers/recruiter': ['sim/run/PowerEffects.ts'],
  'powers/war_drums': ['sim/run/Guns.ts', 'sim/run/Squad.ts'],
  'powers/last_stand': ['sim/run/Combat.ts', 'sim/run/PowerEffects.ts', 'sim/run/Soldiers.ts'],
  'powers/field_medic': ['sim/run/Gates.ts', 'sim/run/Soldiers.ts'],
  'powers/riot_shields': ['sim/run/Packs.ts', 'sim/run/Soldiers.ts'],
  'powers/molotovs': ['sim/run/powers/FirePatches.ts', 'sim/run/powers/lobs.ts'],
  'powers/sharpshooters': ['sim/run/powers/strikes.ts'],
  'powers/gate_jammer': ['sim/run/Gates.ts'],
  'powers/extra_barrel': ['sim/run/Guns.ts'],
  'powers/ricochet': ['sim/run/PowerEffects.ts'],
  'powers/executioner': ['sim/run/Combat.ts'],
  'powers/side_guns': ['sim/run/powers/turrets.ts'],
  'powers/mortar_crew': ['sim/run/Combat.ts', 'sim/run/powers/lobs.ts'],
  'powers/drone_wingman': ['sim/run/Guard.ts', 'sim/run/powers/turrets.ts'],

  'enemies/README': ['sim/run/Soldiers.ts', 'sim/run/enemies/Vehicles.ts'],
  'enemies/raider': ['sim/run/Packs.ts'],
  'enemies/leaper': ['sim/run/Packs.ts'],
  'enemies/weaver': ['sim/run/Packs.ts'],
  'enemies/rammer': ['sim/run/enemies/Rammers.ts'],
  'enemies/shieldTruck': ['sim/run/enemies/ShieldTrucks.ts'],
  'enemies/chainCar': ['sim/run/enemies/ChainPairs.ts'],
  'enemies/bomber': ['sim/run/enemies/Bombers.ts', 'sim/run/enemies/Bombs.ts'],
  'enemies/drumTruck': ['sim/run/Packs.ts', 'sim/run/enemies/DrumTrucks.ts'],
  'enemies/hazards': ['sim/run/enemies/Hazards.ts'],

  'bosses/README': ['sim/run/Run.ts', 'sim/run/bosses/BossFight.ts', 'sim/run/bosses/Bosses.ts'],
  'bosses/plow': ['sim/run/bosses/Plow.ts'],
  'bosses/fangs': ['sim/run/bosses/TwinFangs.ts', 'sim/run/enemies/EnemyShots.ts'],
  'bosses/hive': ['sim/run/bosses/Hive.ts'],
  'bosses/overlord': ['sim/run/bosses/Overlord.ts', 'sim/run/enemies/Bombs.ts', 'sim/run/enemies/EnemyShots.ts'],

  'modes/endless': ['sim/run/RunContext.ts'],
  'modes/sprint': ['sim/run/Barricades.ts', 'sim/run/score.ts'],
  store: ['save/progress.ts', 'sim/run/draft.ts'],
  upgrades: ['save/progress.ts'],
};

const TYPES = 'Only says what the parts of the rules pass to each other';

/** Files in `src/sim/run/` that no page has to follow, and why. */
const UNSEEN: Readonly<Record<string, string>> = {
  'sim/run/DeckBag.ts': 'Shuffles what comes next. The wiki says nothing about the order',
  'sim/run/events.ts': TYPES,
  'sim/run/strength.ts': 'The tables call it, so whatever it changes is written from the code',
  'sim/run/enemies/EnemyWorld.ts': TYPES,
  'sim/run/powers/ActivePower.ts': 'The timer that powers share. How long it runs is in the tables',
};

export const WATCH: Watch = { pages: PAGES, unseen: UNSEEN };
