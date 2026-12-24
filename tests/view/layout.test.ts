import { describe, expect, it } from 'vitest';
import { NO_INSETS, logicalHeightFor, logicalSafeInsets } from '../../src/view/layout';

describe('layout', () => {
  it.each([
    [390, 844, 1558],
    [360, 640, 1280],
    [412, 915, 1599],
    [360, 900, 1600],
    [1280, 800, 1280],
    [0, 0, 1280],
  ])('%i×%i uses a height of %i', (w, h, expected) => {
    expect(logicalHeightFor(w, h)).toBe(expected);
  });

  it('scales a notch into logical pixels', () => {
    const safe = logicalSafeInsets(360, 720, 1440, { top: 47, right: 0, bottom: 34, left: 0 });
    expect(safe).toEqual({ top: 94, right: 0, bottom: 68, left: 0 });
  });

  it('letterbox bars absorb the inset', () => {
    // Landscape: the canvas is 450 wide in the middle of 1280, far from the notch at the side.
    const css = { top: 0, right: 0, bottom: 21, left: 47 };
    expect(logicalSafeInsets(1280, 800, 1280, css)).toMatchObject({ left: 0, bottom: 34 });
    expect(logicalSafeInsets(0, 0, 1280, css)).toEqual(NO_INSETS);
  });
});
