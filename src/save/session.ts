import { getDebugParams, isDebugSession, type DebugParams } from '../debug/debugParams';
import { LAST_STAGE, stageMode } from '../sim/modes/campaign';
import { typicalPlayer } from '../sim/modes/typical';
import { NEW_SAVE, type SaveData, type Settings } from './SaveData';
import { SaveStore, type Storage } from './SaveStore';

/** Reaching for `localStorage` can itself throw, in sandboxed frames for one, so do it per call. */
const browserStorage: Storage = {
  getItem: (key) => window.localStorage.getItem(key),
  setItem: (key, value) => window.localStorage.setItem(key, value),
  removeItem: (key) => window.localStorage.removeItem(key),
};

/** Someone who has just reached this stage; one past the last has finished the campaign. */
export function saveAt(stage: number): SaveData {
  if (stage === 0) return NEW_SAVE;
  const { car, upgrades, scrapLeft } = typicalPlayer(stage);
  const cleared = stage - 1;
  const stageMs = Object.fromEntries(Array.from({ length: cleared }, (_, i) => [i + 1, stageMode(i + 1).lengthMs! + 24_000]));
  return {
    ...NEW_SAVE,
    started: true,
    scrap: scrapLeft,
    cleared,
    car,
    carLevels: { [car]: upgrades.car },
    sharedLevels: upgrades.shared,
    bests: { sprint: cleared > 0 ? 2480 : 0, endless: cleared >= 5 ? 1640 : 0, stageMs, closest: 0.45 },
  };
}

function debugSave(debug: DebugParams): SaveData {
  if (debug.save !== null) return saveAt(debug.save);
  // Whatever the link asks for has to be open. Car upgrades would only blur what it shows.
  const { carLevels, sharedLevels, scrap } = NEW_SAVE;
  return { ...saveAt(debug.stage ?? LAST_STAGE + 1), carLevels, sharedLevels, scrap };
}

let store: SaveStore | null = null;

/** The one save of this page. */
export function getSave(): SaveStore {
  if (store === null) {
    const debug = getDebugParams();
    store = isDebugSession(debug) ? new SaveStore(null, debugSave(debug)) : new SaveStore(browserStorage);
  }
  return store;
}

/** Always current, so views can ask at the moment they need to know. */
export const getSettings = (): Settings => getSave().data.settings;

const listeners: (() => void)[] = [];
const elsewhere = new Set<() => void>();

/** Hears when another tab has changed the save, which `getSave()` then already has. Returns a way to stop. */
export function onSaveChangedElsewhere(listener: () => void): () => void {
  elsewhere.add(listener);
  return () => void elsewhere.delete(listener);
}

/** Call once, at the start. */
export function watchOtherTabs(): void {
  const look = (): void => {
    if (!getSave().refresh()) return;
    for (const listener of listeners) listener();
    for (const listener of [...elsewhere]) listener();
  };
  window.addEventListener('storage', look);
  // A page kept aside by the browser hears nothing while it sleeps.
  window.addEventListener('pageshow', look);
}

/** For whatever has to act on a new setting at once rather than ask the next time it matters. */
export function onSettingsChange(listener: () => void): void {
  listeners.push(listener);
}

export function changeSettings(change: Partial<Settings>): void {
  getSave().update((save) => ({ ...save, settings: { ...save.settings, ...change } }));
  for (const listener of listeners) listener();
}
