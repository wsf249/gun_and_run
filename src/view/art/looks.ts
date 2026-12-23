import type { LookId } from '../../sim/modes/types';
import type { PropFrame } from './sheets';

/** Where shadows fall, in px at the car. A low sun makes them `reach` further to the right. */
export interface Light {
  readonly dx: number;
  readonly dy: number;
  readonly reach: number;
  readonly alpha: number;
  readonly headlights: boolean;
}

export interface RoadLook {
  /** Shown beyond the road picture's edge. */
  readonly ground: number;
  readonly dust: number;
  readonly light: Light;
  /**
   * Repeats along both sides. An odd count, so the sides never line up the same way.
   */
  readonly props: readonly PropFrame[];
  /** Far road shimmers. */
  readonly haze: boolean;
  /** Rain, and now and then lightning. */
  readonly storm: boolean;
}

export const LOOKS: Record<LookId, RoadLook> = {
  day: {
    ground: 0xcfae82,
    dust: 0xd9b98c,
    light: { dx: 8, dy: 10, reach: 0, alpha: 1, headlights: false },
    props: ['rock', 'cactus', 'bones', 'cactus', 'tyres', 'rock', 'sign', 'cactus', 'wreck', 'rock', 'cactus'],
    haze: true,
    storm: false,
  },
  dusk: {
    ground: 0x6d4a5c,
    dust: 0xc99a94,
    light: { dx: 6, dy: 7, reach: 40, alpha: 0.9, headlights: false },
    props: ['spire', 'scrub', 'boulder', 'deadTree', 'spire', 'ruin', 'scrub', 'brazier', 'deadTree', 'boulder', 'scrub'],
    haze: false,
    storm: false,
  },
  night: {
    ground: 0x2f4148,
    dust: 0x8fa6ba,
    light: { dx: 0, dy: 9, reach: 0, alpha: 0.8, headlights: true },
    props: ['pine', 'wetRock', 'lamp', 'reeds', 'pine', 'pylon', 'reeds', 'pine', 'sunkWreck', 'lamp', 'wetRock'],
    haze: false,
    storm: true,
  },
};
