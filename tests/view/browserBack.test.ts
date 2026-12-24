import { describe, expect, it } from 'vitest';
import { watchBackButton, type BackWindow } from '../../src/view/ui/browserBack';

/** A page inside a browser with a back button. `depth` counts entries above the one the page began with. */
class FakePage implements BackWindow {
  parent: unknown = this;
  entries: unknown[] = [null];
  left = false;
  tapped = true;
  private readonly listeners = new Map<string, (() => void)[]>();
  readonly navigator: BackWindow['navigator'];
  readonly history: BackWindow['history'];

  constructor() {
    const page = this;
    this.navigator = { userActivation: { get hasBeenActive() { return page.tapped; } } };
    this.history = {
      get state() { return page.entries.at(-1); },
      pushState: (state: unknown) => void this.entries.push(state),
      back: () => void queueMicrotask(() => this.pressBack()),
    };
  }
  addEventListener(type: string, listener: () => void): void {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]);
  }
  fire(type: string): void {
    for (const listener of this.listeners.get(type) ?? []) listener();
  }
  pressBack(): void {
    if (this.entries.length === 1) {
      this.left = true;
      return;
    }
    this.entries.pop();
    this.fire('popstate');
  }
}

/** The game: a stack of screens and panels over the garage. */
function play(page: FakePage): { open: (what: string) => void; close: () => void; screens: string[] } {
  const screens: string[] = [];
  let tell = (): void => {};
  const close = (): void => {
    screens.pop();
    tell();
  };
  watchBackButton(page, { canGoBack: () => screens.length > 0, goBack: close, onBackChange: (listener) => void (tell = listener) });
  return { screens, close, open: (what) => { screens.push(what); tell(); } };
}
const settled = (): Promise<void> => new Promise((done) => setTimeout(done));

describe('the back button', () => {
  it('closes one thing at a time and leaves the page only from the garage', async () => {
    const page = new FakePage();
    const game = play(page);
    game.open('upgrades');
    game.open('settings');
    page.pressBack();
    expect([game.screens, page.left]).toEqual([['upgrades'], false]);
    page.pressBack();
    expect([game.screens, page.left]).toEqual([[], false]);
    await settled();
    page.pressBack();
    expect(page.left).toBe(true);
  });

  it('leaves at once after going home with the button on the screen', async () => {
    const page = new FakePage();
    const game = play(page);
    game.open('map');
    game.close();
    await settled();
    expect([page.entries.length, page.left]).toEqual([1, false]);
    page.pressBack();
    expect(page.left).toBe(true);
  });

  it('waits for the first tap, as browsers skip what came before it', () => {
    const page = new FakePage();
    page.tapped = false;
    const game = play(page);
    game.open('run');
    expect(page.entries).toHaveLength(1);
    page.tapped = true;
    page.fire('pointerup');
    expect(page.entries).toHaveLength(2);
    page.fire('pointerup');
    expect(page.entries).toHaveLength(2);
  });

  it('keeps its hands off the history of a page around it, and survives a refusal', () => {
    const framed = new FakePage();
    framed.parent = {};
    play(framed).open('run');
    expect(framed.entries).toHaveLength(1);
    const strict = new FakePage();
    strict.history.pushState = () => { throw new Error('denied'); };
    expect(() => play(strict).open('run')).not.toThrow();
  });
});
