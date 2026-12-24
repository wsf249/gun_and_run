import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { gainOf } from '../../src/sound/Desk';
import { GameSound } from '../../src/sound/GameSound';
import { ALL_SOUNDS } from '../../src/sound/sounds';

class Param {
  value = 1;
  cancelScheduledValues(): void {}
  setValueAtTime(value: number): void { this.value = value; }
  setTargetAtTime(value: number): void { this.value = value; }
}
class Node {
  gain = new Param();
  pan = new Param();
  playbackRate = new Param();
  threshold = new Param();
  knee = new Param();
  ratio = new Param();
  attack = new Param();
  release = new Param();
  buffer: unknown = null;
  connect(): void {}
  disconnect(): void {}
  stop(): void {}
  constructor(private readonly onStart: () => void = () => {}) {}
  start(): void { this.onStart(); }
}

let contexts: FakeContext[] = [];
let refuses = false;
class FakeContext {
  state = 'suspended';
  currentTime = 0;
  destination = new Node();
  started = 0;
  gains: Node[] = [];
  constructor() {
    if (refuses) throw new Error('no audio here');
    contexts.push(this);
  }
  createGain(): Node { const node = new Node(); this.gains.push(node); return node; }
  createStereoPanner(): Node { return new Node(); }
  createDynamicsCompressor(): Node { return new Node(); }
  createWaveShaper(): Node { return new Node(); }
  createBufferSource(): Node { return new Node(() => (this.started += 1)); }
  resume = vi.fn(async () => void (this.state = 'running'));
  suspend = vi.fn(async () => void (this.state = 'suspended'));
  close = vi.fn(async () => void (this.state = 'closed'));
}

let volume = 0.8;
let hidden = false;
let page: EventTarget;
let doc: EventTarget;
const touch = (type: string, pointerType = 'touch'): void => void page.dispatchEvent(Object.assign(new Event(type), { pointerType }));
const show = (on: boolean): void => {
  hidden = !on;
  doc.dispatchEvent(new Event('visibilitychange'));
};
const install = async (): Promise<GameSound> => {
  const sound = new GameSound(() => ({ sound: volume, music: 0.5 }));
  sound.install();
  await vi.advanceTimersByTimeAsync(60_000);
  return sound;
};

describe('sound in a browser', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    [contexts, refuses, volume, hidden] = [[], false, 0.8, false];
    page = new EventTarget();
    doc = Object.defineProperty(new EventTarget(), 'hidden', { get: () => hidden });
    vi.stubGlobal('window', page);
    vi.stubGlobal('document', doc);
    vi.stubGlobal('AudioContext', FakeContext);
    vi.stubGlobal('AudioBuffer', class {
      duration: number;
      constructor(private readonly options: { length: number; sampleRate: number }) { this.duration = options.length / options.sampleRate; }
      getChannelData(): Float32Array { return new Float32Array(this.options.length); }
    });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('starts with the first tap and not before: a finger counts when it is lifted', async () => {
    const sound = await install();
    sound.play({ sound: 'tap' });
    touch('pointerdown');
    expect(contexts).toHaveLength(0);
    touch('pointerup');
    await vi.advanceTimersByTimeAsync(0);
    expect(contexts[0]!.state).toBe('running');
    sound.play({ sound: 'tap' });
    expect(contexts[0]!.started).toBe(1);
  });

  it('sleeps while the page is hidden, plays nothing late, and wakes up again', async () => {
    const sound = await install();
    touch('pointerdown', 'mouse');
    await vi.advanceTimersByTimeAsync(1000);
    const [context] = contexts as [FakeContext];
    show(false);
    expect(context.state).toBe('suspended');
    sound.play({ sound: 'crash' });
    expect(context.started).toBe(0);
    show(true);
    expect(context.state).toBe('running');
  });

  it('comes back on a tap after a call has interrupted it', async () => {
    await install();
    touch('touchend');
    await vi.advanceTimersByTimeAsync(1000);
    const [context] = contexts as [FakeContext];
    context.state = 'interrupted';
    touch('touchend');
    await vi.advanceTimersByTimeAsync(0);
    expect(context.state).toBe('running');
  });

  it('replaces a context that says it runs but stands still', async () => {
    await install();
    touch('touchend');
    await vi.advanceTimersByTimeAsync(1000);
    touch('touchend');
    contexts[0]!.currentTime = 1;
    await vi.advanceTimersByTimeAsync(1000);
    touch('touchend');
    expect(contexts).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1000);
    touch('touchend');
    expect(contexts).toHaveLength(2);
    expect(contexts[0]!.state).toBe('closed');
  });

  it('makes what is needed first before the rest', async () => {
    const sound = new GameSound(() => ({ sound: volume, music: 0.5 }));
    sound.install(['overlord_in', 'gun_nomad']);
    touch('pointerup');
    for (let i = 0; i < 2000 && sound.ready < 2; i++) await vi.advanceTimersByTimeAsync(12);
    sound.play({ sound: 'overlord_in' });
    sound.play({ sound: 'gun_nomad' });
    expect(contexts[0]!.started).toBe(2);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(sound.ready).toBe(ALL_SOUNDS.length);
  });

  it('is silent, and nothing worse, where audio is refused or missing', async () => {
    refuses = true;
    const sound = await install();
    touch('pointerup');
    touch('pointerup');
    expect(() => {
      sound.play({ sound: 'tap' });
      sound.hush();
      sound.applyVolumes();
      sound.setIntensity(2);
      show(false);
      show(true);
    }).not.toThrow();
    vi.stubGlobal('AudioBuffer', undefined);
    vi.stubGlobal('AudioContext', undefined);
    const none = await install();
    touch('pointerup');
    expect(() => none.play({ sound: 'tap' })).not.toThrow();
  });

  it('follows the volume at once, and does nothing at zero', async () => {
    const sound = await install();
    touch('pointerup');
    await vi.advanceTimersByTimeAsync(0);
    volume = 0.5;
    sound.applyVolumes();
    expect(contexts[0]!.gains.some(({ gain }) => gain.value === gainOf(0.5))).toBe(true);
    volume = 0;
    sound.play({ sound: 'tap' });
    expect(contexts[0]!.started).toBe(0);
  });
});
