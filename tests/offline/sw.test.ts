import { beforeEach, describe, expect, it } from 'vitest';
import source from '../../offline/sw.js?raw';

const SCOPE = 'https://someone.github.io/gun_and_run/';
const at = (path: string): string => SCOPE + path;

/** Everything stored for this address, by every game that lives there. */
let stores: Map<string, Map<string, string>>;
/** What the server has; the checksum of a file is its text. */
let server: Map<string, string>;
let online: boolean;

const caches = {
  open: async (name: string) => {
    const store = stores.get(name) ?? new Map<string, string>();
    stores.set(name, store);
    return {
      put: async (url: string, response: { text: string }) => void store.set(url, response.text),
      match: async (url: string) => (store.has(url) ? { text: store.get(url) } : undefined),
    };
  },
  keys: async () => [...stores.keys()],
  delete: async (name: string) => stores.delete(name),
};
class FakeRequest {
  constructor(readonly url: string, readonly options: { readonly integrity?: string } = {}) {}
}
const fetch = async ({ url, options }: FakeRequest): Promise<{ ok: boolean; status: number; text: string }> => {
  const text = server.get(url);
  if (!online) throw new TypeError('no connection');
  if (text === undefined) return { ok: false, status: 404, text: '' };
  if (options?.integrity !== undefined && options.integrity !== text) throw new TypeError('wrong checksum');
  return { ok: true, status: 200, text };
};

interface Fake {
  readonly install: () => Promise<void>;
  readonly activate: () => Promise<void>;
  /** The text it answers with, or null if it leaves the request to the browser. */
  readonly get: (url: string, method?: string) => Promise<string | null>;
}

function worker(version: string, files: readonly (readonly [string, string])[]): Fake {
  const listeners = new Map<string, (event: object) => void>();
  const self = { registration: { scope: SCOPE }, skipWaiting: async () => {}, addEventListener: (type: string, listener: (event: object) => void) => void listeners.set(type, listener) };
  new Function('self', 'caches', 'fetch', 'Request', source.replace('__VERSION__', version).replace('__FILES__', JSON.stringify(files)))(self, caches, fetch, FakeRequest);
  const wait = async (type: string): Promise<void> => {
    let done: Promise<unknown> = Promise.resolve();
    listeners.get(type)!({ waitUntil: (promise: Promise<unknown>) => void (done = promise) });
    await done;
  };
  return {
    install: () => wait('install'),
    activate: () => wait('activate'),
    get: async (url, method = 'GET') => {
      let answer: Promise<{ text: string }> | null = null;
      listeners.get('fetch')!({ request: { url, method }, respondWith: (promise: Promise<{ text: string }>) => void (answer = promise) });
      return answer === null ? null : ((await answer) as { text: string }).text;
    },
  };
}
const FILES = (n: number): (readonly [string, string])[] => ['index.html', 'a.js', 'art/b.webp', 'art/c.json', 'font.woff2', 'd.js'].map((path) => [path, `${path} ${n}`]);
const deploy = (n: number): void => void (server = new Map(FILES(n).map(([path, text]) => [at(path), text])));

describe('playing without a connection', () => {
  beforeEach(() => {
    stores = new Map([['other-game', new Map()], ['gun-and-run https://someone.github.io/copy/ 1', new Map()]]);
    online = true;
    deploy(1);
  });

  it('serves everything it has fetched, and leaves the rest alone', async () => {
    const one = worker('1', FILES(1));
    await one.install();
    online = false;
    expect(await one.get(SCOPE)).toBe('index.html 1');
    expect(await one.get(`${SCOPE}?play=sprint#x`)).toBe('index.html 1');
    expect(await one.get(at('art/b.webp'))).toBe('art/b.webp 1');
    expect(await one.get(at('unknown.png'))).toBeNull();
    expect(await one.get(at('a.js'), 'POST')).toBeNull();
    expect(await one.get('https://someone.github.io/other/a.js')).toBeNull();
  });

  it('keeps versions apart, and clears away only its own old ones', async () => {
    const one = worker('1', FILES(1));
    await one.install();
    deploy(2);
    const two = worker('2', FILES(2));
    await two.install();
    expect(await one.get(at('a.js'))).toBe('a.js 1');
    await two.activate();
    expect(await two.get(at('a.js'))).toBe('a.js 2');
    expect([...stores.keys()]).toEqual(['other-game', 'gun-and-run https://someone.github.io/copy/ 1', `gun-and-run ${SCOPE} 2`]);
  });

  it.each([
    ['one file is from another version', () => server.set(at('art/c.json'), 'art/c.json 1')],
    ['one file is missing', () => server.delete(at('d.js'))],
    ['the connection is lost', () => void (online = false)],
  ])('takes nothing at all if %s', async (_, spoil) => {
    const one = worker('1', FILES(1));
    await one.install();
    deploy(2);
    spoil();
    await expect(worker('2', FILES(2)).install()).rejects.toThrow();
    expect(stores.has(`gun-and-run ${SCOPE} 2`)).toBe(false);
    expect(await one.get(SCOPE)).toBe('index.html 1');
  });

  it('asks the network when the browser has thrown its files away', async () => {
    const one = worker('1', FILES(1));
    await one.install();
    stores.clear();
    online = false;
    await expect(one.get(at('a.js'))).rejects.toThrow('no connection');
  });
});
