import { OVERDRIVE, PACK, RAMMER } from '../../../src/sim/content/combat';
import { getCar } from '../../../src/sim/content/cars';
import { BOSS_REPAIR, VEHICLE_REPAIR } from '../../../src/sim/content/enemies';
import { STARTER_POWERS } from '../../../src/sim/content/powers';
import { LONG_ROAD, STARTER_CAR } from '../../../src/sim/modes/campaign';
import { ENDLESS } from '../../../src/sim/modes/endless';
import { SPRINT } from '../../../src/sim/modes/sprint';
import { CARDS_PER_DRAFT } from '../../../src/sim/run/draft';
import { Squad } from '../../../src/sim/run/Squad';
import type { Facts } from '../core/facts';
import { costlyCratesFrom } from './crates';
import { clock, metres, percent, plain, seconds, times, whole } from './units';
import { stageThatOpens } from './unlocks';

const firepower = (soldiers: number): string => whole(new Squad(soldiers, soldiers, true).firepower);

/** Keys for numbers in handwritten sentences. Add one when a sentence needs it. */
export const FACTS: Facts = {
  'campaign.startSquad': String(LONG_ROAD.startSquad),
  'endless.startSquad': String(ENDLESS.startSquad),
  'sprint.startSquad': String(SPRINT.startSquad),
  'sprint.length': clock(SPRINT.finale.atMs),
  'sprint.gapShare': percent(SPRINT.finale.weakSpot.share),

  'squad.few': '10',
  'squad.fewFirepower': firepower(10),
  'squad.many': '40',
  'squad.manyFirepower': firepower(40),
  'overdrive.fireRate': times(OVERDRIVE.fireRate),
  'raider.tradeTime': seconds(PACK.tradeMs),
  'raider.carDamage': plain(PACK.carDamageEach * getCar(STARTER_CAR).raiderDamage),
  'raider.sprintsWithin': metres(PACK.rushWithin),

  'repair.vehicle': String(VEHICLE_REPAIR),
  'repair.rammer': String(RAMMER.repair),
  'repair.boss': percent(BOSS_REPAIR),

  'gates.mercySquad': String(LONG_ROAD.gates.mercySquad),
  'crates.cards': String(CARDS_PER_DRAFT),
  'crates.costlyFrom': `stage ${costlyCratesFrom()}`,
  'powers.starters': String(STARTER_POWERS.length),
  'powers.slots': String(LONG_ROAD.powerSlots),
  'unlock.sprint': `stage ${stageThatOpens('sprint')}`,
  'unlock.endless': `stage ${stageThatOpens('endless')}`,
  'unlock.store': `stage ${stageThatOpens('store')}`,
};
