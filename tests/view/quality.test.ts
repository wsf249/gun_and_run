import { describe, expect, it, vi } from 'vitest';

vi.stubGlobal('window', { location: { search: '' } });
const { FrameJudge } = await import('../../src/view/quality');

/** Feeds frames for so many seconds, `ms` long or whatever it returns, and says where the quality ends up. */
function watch(judge: InstanceType<typeof FrameJudge>, seconds: number, ms: (level: number) => number, from = 3): number {
  let level = from;
  for (let t = 0; t < seconds * 1000; ) {
    const frame = ms(level);
    level = judge.frame(frame);
    t += frame;
  }
  return level;
}

describe('picture quality', () => {
  it('stays where frames are on time, whatever the screen, and shrugs off a hitch now and then', () => {
    for (const ms of [8.3, 11.1, 16.7]) expect(watch(new FrameJudge(3), 30, () => ms)).toBe(3);
    let i = 0;
    expect(watch(new FrameJudge(3), 30, () => (i++ % 6 === 0 ? 45 : 16.7))).toBe(3);
  });

  it('steps down until the device keeps up, within seconds, and not further', () => {
    const cost = [12, 17, 26, 48];
    expect(watch(new FrameJudge(3), 6, (level) => cost[level]! + Math.sin(level) * 2)).toBe(1);
    expect(watch(new FrameJudge(3), 60, (level) => cost[level]!)).toBe(1);
  });

  it('goes to the lowest where even that is slow', () => {
    let i = 0;
    expect(watch(new FrameJudge(3), 30, () => (i++ % 2 === 0 ? 34 : 50))).toBe(0);
  });

  it('gives the looks back to a phone that only ever draws 30 frames a second', () => {
    expect(watch(new FrameJudge(2), 30, () => 33.3, 2)).toBe(2);
  });

  it('learns nothing from a page that was away', () => {
    expect(watch(new FrameJudge(3), 60, () => 900)).toBe(3);
  });
});
