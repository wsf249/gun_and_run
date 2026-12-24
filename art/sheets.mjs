/** Every drawing, by the image it is packed into. */
import { fangs } from './bosses/fangs.mjs';
import { hive } from './bosses/hive.mjs';
import { overlord } from './bosses/overlord.mjs';
import { plow } from './bosses/plow.mjs';
import { longhorn } from './cars/longhorn.mjs';
import { mule } from './cars/mule.mjs';
import { nomad } from './cars/nomad.mjs';
import { rustbucket } from './cars/rustbucket.mjs';
import { skitter } from './cars/skitter.mjs';
import { effects } from './effects.mjs';
import { vehicles } from './enemies/vehicles.mjs';
import { gear } from './gear.mjs';
import { icons } from './icons.mjs';
import { branding } from './logo.mjs';
import { roadObjects } from './road-objects.mjs';
import { runners } from './runners.mjs';
import { shots } from './shots.mjs';
import { ui } from './ui.mjs';

export const SHEETS = {
  /** Everything a run can need at any moment. */
  run: { ...runners, ...rustbucket, ...skitter, ...mule, ...longhorn, ...nomad, ...vehicles, ...roadObjects, ...shots, ...gear, ...effects },
  elites: { ...plow, ...fangs, ...hive },
  overlord,
  /** The interface, in menus and during a run. */
  menu: { ...icons, ...branding, ...ui },
};
