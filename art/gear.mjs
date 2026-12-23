import { INK, MAT, group, limb, line, mirror, oval, path, rect, row, slab, solid } from './style.mjs';

/** What powers bolt onto the car or hand to the squad, and the marks and gauges that go with them. */
const { teal: TEAL, tealDark: DARK, white: WHITE, slate: SLATE, steel: STEEL, bone: BONE, green: GREEN } = MAT;

/** The Nomad's ammunition: one glowing cell stands for ten. */
const cell = () =>
  slab(-6, -19, 12, 7, 2, STEEL, 2.2) +
  solid('M-11 -13 L11 -13 Q13 -13 13 -11 L13 13 Q13 15 11 15 L-11 15 Q-13 15 -13 13 L-13 -11 Q-13 -13 -11 -13 Z', SLATE, 2.6, 'M6 -16 L16 -16 L16 18 L6 18 Z') +
  rect(-8, -8, 16, 18, 3, TEAL[0], 2) +
  path('M2.6 -7 L-5 2 L-0.6 2 L-2.6 9 L5 0 L0.8 0 Z', WHITE[2], 0);

const drum = () =>
  group(-9, -12, limb('M-6 -7 L5 3', BONE[0], 2.6, 1.6)) + group(9, -12, limb('M6 -7 L-5 3', BONE[0], 2.6, 1.6)) +
  solid('M-17 -2 L-14 12 Q0 20 14 12 L17 -2 Z', TEAL, 2.4, 'M5 -4 L20 -4 L20 20 L5 20 Z') +
  line('M-14 4 L-7 14 L0 5 L7 14 L14 4', WHITE[0], 2.4) + oval(0, -3, 17, 7.6, WHITE[0], 2.4) + oval(0, -3, 9.6, 3.8, WHITE[1], 0);

const cross = () =>
  solid('M-4.5 -12 h9 v7.5 h7.5 v9 h-7.5 v7.5 h-9 v-7.5 h-7.5 v-9 h7.5 Z', GREEN, 2.4, 'M1 -14 L15 -14 L15 15 L1 15 Z');

const skull = () =>
  solid('M-14 -3 Q-14 -16 0 -16 Q14 -16 14 -3 Q14 4 8 7.6 L7 15 L-7 15 L-8 7.6 Q-14 4 -14 -3 Z', BONE, 2.6, 'M3 -20 L18 -20 L18 18 L2 18 Z') +
  mirror(oval(5.8, -2, 4, 4.4, INK, 0)) + line('M-2.8 9.4 L-2.8 14 M2.8 9.4 L2.8 14', INK, 2);

const crosshair = () =>
  oval(0, 0, 19, 19, 'none', 0, { stroke: INK, strokeWidth: 8 }) + oval(0, 0, 19, 19, 'none', 0, { stroke: WHITE[0], strokeWidth: 3.6 }) +
  row(4, (i) => group(0, 0, limb('M0 -25 L0 -13', TEAL[2], 3.4, 2), i * 90));

const coil = () =>
  slab(-10, 9, 20, 9, 2.5, SLATE, 2.2) + row(3, (i) => slab(-7 + i * 0.8, 4 - i * 5.4, 14 - i * 1.6, 5, 2, TEAL, 1.8)) +
  oval(0, -12, 8, 7, STEEL[0], 2.2) + oval(-2.4, -14, 2.6, 2, STEEL[2], 0);

/** Sits across the nose; its middle is the car's front edge. */
const ram = () =>
  row(5, (i) => solid(`M${-41 + i * 18} -2 L${-34 + i * 18} -21 L${-27 + i * 18} -2 Z`, STEEL, 2, `M${-34 + i * 18} -22 L${-24 + i * 18} -22 L${-24 + i * 18} 0 L${-34 + i * 18} 0 Z`)) +
  solid('M-46 -6 L46 -6 L38 11 L-38 11 Z', DARK, 2.6, 'M14 -10 L50 -10 L50 14 L12 14 Z', 'M-48 -8 L48 -8 L47 -2 L-47 -2 Z', path('M-9 -10 L5 -10 L0 14 L-14 14 Z', WHITE[0], 0));

export const gear = {
  cell: [34, 46, cell()],
  warDrum: [50, 50, drum()],
  medicCross: [34, 34, cross()],
  skullMark: [38, 42, skull()],
  crosshair: [62, 62, crosshair()],
  teslaCoil: [30, 46, coil()],
  ramPlate: [102, 48, ram()],
  /** White, to be tinted: one step of the gauge at the car. */
  gaugePip: [32, 22, path('M-12 -6 L12 -6 L9 7 L-9 7 Z', '#ffffff', 3.4)],
};
