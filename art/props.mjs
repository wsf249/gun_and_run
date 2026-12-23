import { INK, MAT, group, inside, limb, line, mirror, oval, path, rect, row, slab, solid } from './style.mjs';

/** Roadside things. Each road look has its own set, lit its own way. */
const SAND = ['#cfae82', '#b8946a', '#dfc49c'];
const OLIVE = ['#7f8d5c', '#5d6a45', '#a3ad7c'];
const ROCK = ['#a08468', '#7a624e', '#c4a988'];
const WRECK = ['#8a7a6c', '#64574e', '#aa9a89'];
const ground = (rx, ry, x = 8, y = 6) => oval(x, y, rx, ry, '#120d1a', 0, { opacity: 0.25 });

const cactus = () => {
  const arm = (p, w) => limb(p, OLIVE[0], w, 2.4);
  return (
    ground(26, 9, 12, 38) +
    arm('M-4 12 L-20 10 L-20 -6', 10) +
    arm('M4 2 L20 0 L20 -20', 10) +
    arm('M0 36 L0 -30', 17) +
    path('M-4 34 L-4 -30 M-21.5 6 L-21.5 -5 M18.5 -4 L18.5 -19', 'none', 0, { stroke: OLIVE[2], strokeWidth: 3, strokeLinecap: 'round' }) +
    path('M5 34 L5 -28', 'none', 0, { stroke: OLIVE[1], strokeWidth: 4, strokeLinecap: 'round' })
  );
};
const rock = () => {
  const shape = 'M-30 14 L-26 -8 L-10 -22 L10 -20 L28 -4 L30 14 Q0 24 -30 14 Z';
  return (
    ground(36, 13, 7, 12) +
    path(shape, ROCK[0], 0) +
    inside(path(shape, '#000', 0), path('M4 -24 L34 -8 L34 24 L-4 24 L10 2 Z', ROCK[1], 0) + path('M-26 -8 L-10 -22 L4 -20 L-8 -6 L-24 2 Z', ROCK[2], 0)) +
    path(shape, 'none', 2.6)
  );
};
const tyres = () =>
  ground(30, 20, 8, 8) +
  [[-10, 6], [12, 9], [1, -9]]
    .map(([x, y]) => group(x, y, oval(0, 0, 15, 14, MAT.rubber[0], 2.4) + oval(-1, -1.5, 11, 10, MAT.rubber[2], 0) + oval(0, 0, 6.5, 6, SAND[1], 2)))
    .join('');
const bones = () =>
  ground(26, 12, 6, 10) +
  [0, 1, 2].map((i) => limb(`M${2 + i * 10} -4 Q${12 + i * 10} 4 ${4 + i * 10} 16`, MAT.bone[0], 3, 1.6)).join('') +
  path('M-26 -8 Q-24 -18 -13 -17 Q-3 -16 -3 -6 Q-4 0 -8 1 L-9 8 L-19 8 L-20 1 Q-26 -1 -26 -8 Z', MAT.bone[0], 2.2) +
  oval(-19, -6, 2.8, 3.4, INK, 0) + oval(-9.5, -6, 2.8, 3.4, INK, 0) + path('M-16 4 L-16 8 M-12.5 4 L-12.5 8', 'none', 1.4);
const wreck = () => {
  const hull = 'M-24 -44 Q0 -52 24 -44 L28 -10 L26 40 Q0 48 -26 40 L-28 -10 Z';
  return (
    ground(40, 50, 8, 6) +
    path(hull, WRECK[0], 0) +
    inside(path(hull, '#000', 0), path('M8 -60 L40 -60 L40 60 L4 60 Q14 0 8 -60 Z', WRECK[1], 0) + path('M-30 -44 L-20 -46 L-22 44 L-30 44 Z', WRECK[2], 0)) +
    path(hull, 'none', 2.8) +
    path('M-18 -12 Q0 -18 18 -12 L19 22 Q0 28 -19 22 Z', '#2b262e', 2.4) +
    rect(-13, -4, 11, 12, 3, WRECK[1], 1.6) + rect(3, -4, 11, 12, 3, WRECK[1], 1.6) +
    path('M-17 -38 L15 -26 M-12 -26 L6 -40', 'none', 1.8) +
    path('M-42 46 Q-36 26 -16 28 Q-4 24 4 34 Q22 26 40 44 Q44 56 20 57 Q-20 60 -42 46 Z', SAND[0], 0) + path('M-16 28 Q-4 24 4 34 Q22 26 40 44', 'none', 0, { stroke: SAND[2], strokeWidth: 3, strokeLinecap: 'round' })
  );
};
const sign = () =>
  ground(24, 6, 12, 38) +
  limb('M0 38 L0 -4', WRECK[0], 5, 2.2) +
  group(0, -16, rect(-26, -15, 52, 28, 4, MAT.bone[0], 2.6) + rect(-26, 6, 52, 7, 3, MAT.bone[1], 0) + path('M-14 -1 L10 -1 M4 -8 L12 -1 L4 6', 'none', 4) + oval(-19, -9, 1.5, 1.5, INK, 0) + oval(19, 7, 1.5, 1.5, INK, 0), -5);

// Canyon dusk: rims lit orange from the left, shadows lying far to the right.
const DUSK_ROCK = ['#8a5f6d', '#5c3f52', '#eba27a'];
const DUSK_WOOD = ['#6b4a55', '#46303f', '#e09a78'];
const long = (d) => path(d, '#1a1020', 0, { opacity: 0.32 });

const spire = () =>
  long('M-12 44 L22 40 L104 26 L112 34 L104 42 L20 54 Z') +
  solid('M-22 46 L-26 24 L-16 6 L-20 -14 L-10 -34 L-12 -50 L6 -56 L14 -44 L10 -26 L20 -8 L16 10 L28 30 L26 46 Q0 56 -22 46 Z', DUSK_ROCK, 2.8, 'M4 -60 L40 -60 L40 60 L6 60 L12 30 L2 8 L6 -10 L-2 -30 Z', 'M-30 60 L-30 20 L-20 6 L-24 -14 L-14 -34 L-16 -56 L-6 -56 L-6 -34 L-13 -14 L-9 6 L-18 26 L-15 60 Z') +
  path('M-18 -12 L8 -8 M-14 8 L12 12 M-20 28 L20 32', 'none', 1.6);
const deadTree = () =>
  long('M-4 40 L6 36 L96 14 L98 20 L52 34 L84 40 L80 45 L40 40 L6 46 Z') +
  limb('M0 40 L-2 4 L-14 -20 M-2 6 L12 -14 L10 -34 M12 -14 L24 -24 M-14 -20 L-26 -24 M-14 -20 L-12 -36', DUSK_WOOD[0], 6, 2.2) +
  line('M-2 38 L-4 5 L-15 -18 M9 -14 L8 -32', DUSK_WOOD[2], 2);
const ruin = () =>
  long('M-14 44 L18 42 L92 28 L98 40 L16 54 Z') +
  solid('M-20 46 L-20 -26 L-10 -34 L-2 -26 L4 -36 L16 -28 L16 46 Z', DUSK_ROCK, 2.8, 'M4 -40 L24 -40 L24 50 L4 50 Z', 'M-24 -40 L-13 -40 L-13 50 L-24 50 Z') +
  path('M-19 -10 L15 -10 M-19 8 L15 8 M-19 27 L15 27 M-4 -10 L-4 8 M4 8 L4 27 M-6 27 L-6 44', 'none', 1.8) +
  solid('M20 46 L22 34 L36 33 L38 46 Z', DUSK_ROCK, 2.2);
const boulder = () =>
  long('M-20 14 L24 10 L88 2 L94 10 L30 24 Z') + solid('M-32 14 L-28 -8 L-10 -22 L12 -20 L30 -4 L32 14 Q0 26 -32 14 Z', DUSK_ROCK, 2.6, 'M2 -26 L40 -26 L40 30 L-4 30 L8 2 Z', 'M-36 16 L-32 -10 L-10 -26 L2 -24 L-10 -8 L-24 16 Z');
const scrub = () =>
  long('M-10 12 L60 2 L64 8 L10 18 Z') + path('M-18 14 L-24 -4 L-14 4 L-12 -14 L-3 0 L2 -18 L8 0 L18 -12 L14 4 L25 -2 L18 14 Q0 20 -18 14 Z', '#7a5a62', 2.2) + line('M-18 6 L-15 12 M-10 -4 L-6 10 M2 -8 L2 10', DUSK_ROCK[2], 2);
/** Fire in a drum: the only thing here lit from inside. */
const brazier = () =>
  oval(0, 10, 44, 34, '#ff9a4a', 0, { opacity: 0.16 }) + long('M-8 30 L70 20 L74 28 L12 38 Z') +
  slab(-14, -2, 28, 34, 5, DUSK_WOOD, 2.6) + path('M-14 10 L14 10 M-14 20 L14 20', 'none', 1.6) + oval(0, -2, 14, 6, INK, 2.2) +
  path('M-10 -2 Q-14 -14 -4 -20 Q-4 -13 0 -14 Q-1 -26 6 -32 Q5 -20 10 -14 Q13 -6 9 -2 Q0 2 -10 -2 Z', MAT.fire[0], 0) + path('M-5 -2 Q-7 -10 0 -15 Q1 -9 5 -8 Q7 -4 4 -2 Q0 0 -5 -2 Z', MAT.fire[2], 0);

// Storm night: cold and dark, with pale wet rims.
const WET_ROCK = ['#4a5b68', '#33424e', '#8ea5b5'];
const PINE = ['#2c4a4a', '#1e3438', '#567a78'];
const IRON = ['#56616e', '#3a434e', '#95a5b3'];
const pine = () =>
  ground(26, 9, 8, 42) + limb('M0 42 L0 24', '#4a3f45', 7, 2.2) +
  [[30, 30], [10, 25], [-12, 18]].map(([y, w]) => solid(`M0 ${y - 36} L${w} ${y} L${w * 0.5} ${y - 4} L0 ${y + 4} L${-w * 0.5} ${y - 4} L${-w} ${y} Z`, PINE, 2.4, `M0 ${y - 40} L${w + 6} ${y - 40} L${w + 6} ${y + 8} L2 ${y + 8} Z`, `M0 ${y - 40} L${-w - 6} ${y + 2} L${-w * 0.6} ${y + 2} L-2 ${y - 26} Z`)).join('');
const wetRock = () => ground(36, 13, 7, 12) + solid('M-30 14 L-26 -8 L-10 -22 L10 -20 L28 -4 L30 14 Q0 24 -30 14 Z', WET_ROCK, 2.6, 'M4 -24 L34 -24 L34 24 L-4 24 L10 2 Z', 'M-26 -10 L-10 -24 L6 -21 L-7 -14 L-20 -2 Z');
/** Leans over the road with a working lamp. */
const lamp = () =>
  oval(20, -34, 44, 40, '#cfe6ff', 0, { opacity: 0.13 }) + oval(20, -34, 26, 24, '#cfe6ff', 0, { opacity: 0.2 }) + ground(18, 6, 6, 46) +
  limb('M-12 46 L-12 -30 Q-11 -44 4 -44 L18 -42', IRON[0], 5, 2.2) + line('M-13.4 44 L-13.4 -28', IRON[2], 1.8) + slab(-19, 38, 14, 11, 2, IRON, 2.2) +
  path('M10 -48 L30 -46 L32 -36 L8 -38 Z', IRON[1], 2.2) + oval(20, -36, 9, 4, '#f4fbff', 1.6);
const pylon = () =>
  ground(30, 9, 8, 48) + limb('M-20 48 L-6 -40 M20 48 L6 -40 M-18 34 L14 8 M18 34 L-13 6 M-11 4 L9 -18 M11 4 L-9 -18', IRON[0], 4, 1.8) +
  limb('M-26 -28 L26 -22', IRON[0], 5, 2) + limb('M-24 -26 Q-30 -4 -26 14', '#1a1f28', 1.6, 1) + oval(-24, -24, 4, 5, WET_ROCK[2], 1.8) + oval(22, -19, 4, 5, WET_ROCK[2], 1.8);
const reeds = () => ground(22, 7, 2, 14) + ['M-14 14 Q-18 -4 -24 -12', 'M-7 15 Q-8 -8 -12 -22', 'M0 15 Q2 -8 0 -26', 'M7 15 Q10 -6 14 -18', 'M14 14 Q18 2 24 -8'].map((d, i) => limb(d, PINE[i % 2 ? 0 : 2], 3.4, 1.8)).join('');
const sunkWreck = () =>
  ground(42, 50, 8, 6) + solid('M-24 -44 Q0 -52 24 -44 L28 -10 L26 40 Q0 48 -26 40 L-28 -10 Z', WET_ROCK, 2.8, 'M8 -60 L40 -60 L40 60 L4 60 Q14 0 8 -60 Z', 'M-32 -50 L-19 -50 L-21 50 L-32 50 Z') +
  path('M-18 -12 Q0 -18 18 -12 L19 22 Q0 28 -19 22 Z', '#141a22', 2.4) + line('M-12 -8 L-15 14', WET_ROCK[2], 3) + path('M-17 -38 L15 -26', 'none', 1.8) +
  path('M-42 48 Q-36 28 -14 30 Q2 36 20 28 Q42 34 40 48 Q20 60 -10 58 Q-36 58 -42 48 Z', '#4a6272', 0) + line('M-26 42 Q-10 36 4 42', '#8fa6ba', 3);

/** The names match across the sets' lists in `looks.ts`. */
export const props = {
  day: {
    cactus: [80, 104, cactus()],
    rock: [92, 64, rock()],
    tyres: [84, 70, tyres()],
    bones: [76, 56, bones()],
    wreck: [104, 128, wreck()],
    sign: [84, 104, sign()],
  },
  dusk: {
    spire: [236, 128, spire()],
    deadTree: [204, 104, deadTree()],
    ruin: [204, 112, ruin()],
    boulder: [196, 64, boulder()],
    scrub: [136, 52, scrub()],
    brazier: [156, 96, brazier()],
  },
  night: {
    pine: [76, 116, pine()],
    wetRock: [92, 64, wetRock()],
    lamp: [132, 152, lamp()],
    pylon: [84, 120, pylon()],
    reeds: [64, 64, reeds()],
    sunkWreck: [104, 132, sunkWreck()],
  },
};
