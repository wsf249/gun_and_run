import { describe, expect, it } from 'vitest';
import { FixedStep, SIM_STEP_MS } from '../../src/sim/FixedStep';
import { RunClock } from '../../src/sim/RunClock';

describe('RunClock', () => {
  it('moves only when advanced, from an optional start', () => {
    const clock = new RunClock(60_000);
    expect(clock.nowMs).toBe(60_000);
    clock.advance(16);
    clock.advance(0);
    clock.advance(-50);
    clock.advance(Number.NaN);
    expect(clock.nowMs).toBe(60_016);
  });
});

describe('FixedStep', () => {
  it('runs 60 steps a second whatever the frame rate', () => {
    for (const fps of [30, 60, 90, 144]) {
      const stepper = new FixedStep();
      let steps = 0;
      for (let i = 0; i < fps * 10; i++) steps += stepper.advance(1000 / fps, () => {});
      expect(steps).toBe(600);
    }
  });

  it('always hands out the same step size', () => {
    const sizes = new Set<number>();
    const stepper = new FixedStep();
    for (const delta of [3, 40, 16.7, 0, 25]) stepper.advance(delta, (ms) => sizes.add(ms));
    expect([...sizes]).toEqual([SIM_STEP_MS]);
  });

  it('carries the remainder and exposes it as alpha', () => {
    const stepper = new FixedStep(10, 5);
    expect(stepper.advance(14, () => {})).toBe(1);
    expect(stepper.alpha).toBeCloseTo(0.4);
    expect(stepper.advance(6, () => {})).toBe(1);
    expect(stepper.alpha).toBeCloseTo(0);
  });

  it('caps catch-up and forgets the backlog', () => {
    const stepper = new FixedStep(10, 5);
    expect(stepper.advance(10_000, () => {})).toBe(5);
    expect(stepper.advance(10, () => {})).toBe(1);
  });

  it('reset drops a partial step', () => {
    const stepper = new FixedStep(10, 5);
    stepper.advance(9, () => {});
    stepper.reset();
    expect(stepper.advance(9, () => {})).toBe(0);
  });
});
