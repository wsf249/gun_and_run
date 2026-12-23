import { getDebugParams, isDebugSession } from './debug/debugParams';

/** Lets the first screen load in peace before the rest is fetched. */
const START_AFTER_MS = 4_000;
/** Longest wait at the start for a new version to take over; the old one plays just as well. */
const PATIENCE_MS = 3_000;
/** A game that is never closed looks for a new version when it is opened again after this long. */
const LOOK_AGAIN_MS = 60 * 60_000;

let replaced = false;
let busy: () => boolean = () => false;

/** A newer version has taken over: whatever is loaded from now on belongs to that one. */
export const isReplaced = (): boolean => replaced;

/** Framed pages, private windows, plain http and old browsers have none, or refuse to say so. */
function workers(): ServiceWorkerContainer | null {
  try {
    if (!import.meta.env.PROD || window.parent !== window || !window.isSecureContext) return null;
    return isDebugSession(getDebugParams()) ? null : (navigator.serviceWorker ?? null);
  } catch {
    return null;
  }
}

/**
 * Call before anything is drawn. If a new version was fetched the last time, it takes over and the
 * page starts again with it; then this never returns. A game that is open in another tab starts
 * again too, but not in the middle of a run: `isBusy` says so, and it follows at the next screen.
 */
export async function takeUpdate(isBusy: () => boolean): Promise<void> {
  busy = isBusy;
  const container = workers();
  if (container === null) return;
  // Without one this is a first visit, and the page is already the newest there is.
  if (container.controller === null) return;
  container.addEventListener('controllerchange', () => {
    replaced = true;
    if (!busy()) window.location.reload();
  });
  try {
    const waiting = (await container.getRegistration())?.waiting;
    if (waiting == null) return;
    waiting.postMessage('take over');
    await new Promise((done) => setTimeout(done, PATIENCE_MS));
  } catch {
    // Then this version plays on.
  }
}

/** Call once the game is running: keeps it for playing without a connection, and looks for a newer one. */
export function keepOffline(): void {
  const container = workers();
  if (container === null) return;
  const begin = async (): Promise<void> => {
    try {
      const registration = await container.register('sw.js', { updateViaCache: 'none' });
      const look = (): void => void registration.update().catch(() => {});
      // Browsers look by themselves too, but in their own time.
      if (registration.active !== null) look();
      let lookedAt = Date.now();
      document.addEventListener('visibilitychange', () => {
        if (document.hidden || Date.now() - lookedAt < LOOK_AGAIN_MS) return;
        lookedAt = Date.now();
        look();
      });
    } catch {
      // It still plays with a connection.
    }
  };
  setTimeout(() => void begin(), START_AFTER_MS);
}
