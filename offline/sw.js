/**
 * Keeps one complete version of the game on the player's device, so that it starts without a
 * connection. `offline/plugin.mjs` fills in the two lines below for every build.
 *
 * - All files of a version are fetched together and checked against the build that made them. If one
 *   is missing, or from another version, none of it is used and the next launch tries again.
 * - A running game keeps the version it started with. A new one waits until a page asks for it, which
 *   pages only do as they start (`src/offline.ts`).
 */
const VERSION = '__VERSION__';
/** Path from the game's own folder, and the checksum of what has to be in it. */
const FILES = new Map(__FILES__);

const { scope } = self.registration;
/** Other games, and other copies of this one, may live at the same address: keep to our own folder. */
const OURS = `gun-and-run ${scope} `;
const CACHE = OURS + VERSION;
/** The game itself is loading things too, so don't take the whole connection. */
const AT_ONCE = 4;

const urlOf = (path) => new URL(path, scope).href;

async function fill(cache) {
  const waiting = [...FILES];
  let failed = false;
  const lane = async () => {
    for (let next = waiting.shift(); next !== undefined && !failed; next = waiting.shift()) {
      const [path, integrity] = next;
      // Asks the server whether the browser's own copy is still right. A wrong checksum is an error.
      const response = await fetch(new Request(urlOf(path), { cache: 'no-cache', integrity }));
      if (!response.ok) throw new Error(`${response.status} for ${path}`);
      await cache.put(urlOf(path), response);
    }
  };
  const stop = (error) => {
    failed = true;
    throw error;
  };
  // All of them have to come to rest before anything is cleared away.
  const ends = await Promise.allSettled(Array.from({ length: AT_ONCE }, () => lane().catch(stop)));
  const bad = ends.find(({ status }) => status === 'rejected');
  if (bad !== undefined) throw bad.reason;
}

async function install() {
  try {
    await fill(await caches.open(CACHE));
  } catch (error) {
    await caches.delete(CACHE);
    throw error;
  }
}

async function cleanUp() {
  const names = await caches.keys();
  await Promise.all(names.filter((name) => name.startsWith(OURS) && name !== CACHE).map((name) => caches.delete(name)));
}

async function answer(request, path) {
  const cache = await caches.open(CACHE);
  // The browser may have thrown our files away to make room.
  return (await cache.match(urlOf(path), { ignoreVary: true })) ?? fetch(request);
}

self.addEventListener('install', (event) => event.waitUntil(install()));
self.addEventListener('activate', (event) => event.waitUntil(cleanUp()));
self.addEventListener('message', (event) => {
  if (event.data === 'take over') event.waitUntil(self.skipWaiting());
});
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const address = request.url.split(/[?#]/)[0];
  if (request.method !== 'GET' || !address.startsWith(scope)) return;
  const path = address.slice(scope.length) || 'index.html';
  if (FILES.has(path)) event.respondWith(answer(request, path));
});
