import { describe, expect, it } from 'vitest';
import { RunProgression } from '../../src/game/run/RunProgression';

describe('RunProgression', () => {
  it('queues one boss per full minute, in order', () => {
    const p = new RunProgression();
    p.update(59_999);
    expect(p.takeDueBoss()).toBeNull();
    p.update(60_000);
    p.update(125_000);
    expect([p.takeDueBoss(), p.takeDueBoss(), p.takeDueBoss()]).toEqual([1, 2, null]);
  });

  it('raises the trash wave with each boss and wins on the fifth', () => {
    const p = new RunProgression();
    expect(p.trashWave).toBe(1);
    expect(p.recordBossDefeated(1)).toBe(false);
    expect(p.trashWave).toBe(2);
    expect(p.recordBossDefeated(5)).toBe(true);
    expect(p.trashWave).toBe(5);
  });

  it('a late start skips earlier bosses but not one due right then', () => {
    const p = new RunProgression(170_000);
    p.update(170_000);
    expect(p.takeDueBoss()).toBeNull();
    expect(p.trashWave).toBe(3);
    p.update(180_000);
    expect(p.takeDueBoss()).toBe(3);

    const exact = new RunProgression(300_000);
    exact.update(300_000);
    expect(exact.takeDueBoss()).toBe(5);
  });
});
