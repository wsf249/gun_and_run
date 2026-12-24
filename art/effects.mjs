import { INK, MAT, dice, group, inside, line, oval, path, rect, row, solid } from './style.mjs';

const { fire: FIRE, teal: TEAL, white: WHITE, steel: STEEL, slate: SLATE, rust: RUST, leather: LEATHER, purple: PURPLE, yellow: YELLOW } = MAT;
const f = (n) => n.toFixed(1);

/** A cloud of round lumps, as one flat shape. */
const puffs = (seed, n, spread, size, fill, more = {}) => {
  const d = dice(seed);
  return row(n, (i) => {
    const a = (i / n) * Math.PI * 2 + d.float(-0.25, 0.25);
    const r = spread * d.float(0.75, 1.1);
    const s = size * d.float(0.75, 1.15);
    return oval(+f(Math.cos(a) * r), +f(Math.sin(a) * r * 0.92), +f(s), +f(s * 0.95), fill, 0, more);
  });
};
const star = (points, out, inn, fill, seed = 3) => {
  const d = dice(seed);
  return path(`M${Array.from({ length: points * 2 }, (_, i) => { const a = (i * Math.PI) / points; const r = (i % 2 ? inn : out) * d.float(0.82, 1.08); return `${f(Math.cos(a) * r)} ${f(Math.sin(a) * r)}`; }).join(' L')} Z`, fill, 0);
};
const SMOKE = ['#57515c', '#3a353f', '#7d7683'];

/** Flash, fireball, then smoke with holes in it: six frames, about 60 ms each. */
const explosion = [
  star(9, 40, 22, '#ffffff') + star(9, 28, 14, FIRE[2], 5),
  puffs(1, 9, 26, 19, FIRE[0]) + oval(0, 0, 32, 30, FIRE[0], 0) + puffs(2, 7, 16, 14, FIRE[2]) + oval(0, 0, 20, 19, '#fff6cf', 0),
  puffs(3, 10, 38, 22, FIRE[1]) + oval(0, 0, 44, 41, FIRE[1], 0) + puffs(4, 9, 26, 18, FIRE[0]) + oval(0, 0, 30, 28, FIRE[0], 0) + puffs(5, 6, 14, 12, FIRE[2]),
  puffs(6, 11, 46, 22, SMOKE[1]) + puffs(7, 10, 34, 20, FIRE[1]) + oval(0, 0, 34, 32, FIRE[1], 0) + puffs(8, 6, 18, 13, FIRE[0]) + puffs(9, 3, 8, 6, FIRE[2]),
  puffs(10, 11, 48, 20, SMOKE[1]) + puffs(11, 9, 32, 17, SMOKE[0]) + puffs(12, 4, 14, 8, FIRE[1]),
  puffs(13, 9, 48, 14, SMOKE[1], { opacity: 0.75 }) + puffs(14, 5, 30, 9, SMOKE[0], { opacity: 0.75 }),
];

/** Licks upwards from the bottom middle; loop the four frames. */
const flame = (lean, tall) =>
  path(`M-15 18 Q-22 2 ${-9 + lean} -8 Q${-7 + lean} -2 ${-3 + lean} -3 Q${-6 + lean * 1.5} -18 ${3 + lean * 2} ${-24 - tall} Q${2 + lean} -12 ${10 + lean} -6 Q${13 + lean} -10 ${12 + lean} -15 Q22 2 15 18 Q0 25 -15 18 Z`, FIRE[1], 0) +
  path(`M-10 18 Q-14 6 ${-5 + lean * 0.7} 0 Q${lean} -8 ${2 + lean * 1.4} ${-15 - tall * 0.7} Q${3 + lean} -5 ${9 + lean * 0.6} 2 Q14 8 10 18 Q0 23 -10 18 Z`, FIRE[0], 0) +
  path(`M-6 18 Q-7 9 ${lean * 0.6} ${1 - tall * 0.3} Q7 9 6 18 Q0 21 -6 18 Z`, FIRE[2], 0);
const smoke = (seed) => puffs(seed, 6, 13, 12, SMOKE[1]) + oval(0, 0, 16, 15, SMOKE[1], 0) + group(-3, -4, puffs(seed + 1, 5, 9, 8, SMOKE[0]) + oval(0, 0, 10, 9, SMOKE[0], 0)) + oval(-7, -9, 5, 4, SMOKE[2], 0);

const muzzle = () =>
  path('M0 -34 L5 -16 L15 -20 L8 -8 L11 2 L0 -2 L-11 2 L-8 -8 L-15 -20 L-5 -16 Z', '#fff6cf', 0) + path('M0 -24 L3 -12 L6 -4 L0 -5 L-6 -4 L-3 -12 Z', '#ffffff', 0);
const blast = () =>
  path('M0 -40 L7 -24 L22 -34 L18 -19 L34 -18 L19 -8 L22 2 L0 -3 L-22 2 L-19 -8 L-34 -18 L-18 -19 L-22 -34 L-7 -24 Z', FIRE[2], 0) + path('M0 -28 L6 -16 L16 -20 L12 -8 L12 0 L0 -3 L-12 0 L-12 -8 L-16 -20 L-6 -16 Z', '#ffffff', 0);
/** One rifle in the squad: small, and as teal as its shot. */
const rifleFlash = () =>
  path('M0 -25 L4 -13 L14 -15 L7 -6 L10 3 L0 0 L-10 3 L-7 -6 L-14 -15 L-4 -13 Z', TEAL[0], 0) + path('M0 -20 L3 -11 L8 -10 L4 -5 L0 -2 L-4 -5 L-8 -10 L-3 -11 Z', '#ffffff', 0);
const railFlash = () =>
  path('M0 -46 L5 -14 L24 -8 L5 -3 L0 3 L-5 -3 L-24 -8 L-5 -14 Z', TEAL[2], 0) + path('M0 -34 L3 -12 L12 -8 L3 -5 L0 0 L-3 -5 L-12 -8 L-3 -12 Z', '#ffffff', 0);
/** Nitro lance: anchored at its bottom middle, stretched ahead of the car. */
const lance = (w) =>
  path(`M-12 88 Q${-30 - w} 20 ${-14 + w} -40 Q${-8 - w} -70 ${w} -90 Q${10 + w} -66 ${16 + w} -40 Q${30 - w} 20 12 88 Z`, TEAL[0], 0, { opacity: 0.75 }) +
  path(`M-9 88 Q${-19 + w} 24 ${-8 + w} -24 Q-3 -52 ${w} -66 Q${6 - w} -44 ${9 + w} -22 Q${20 + w} 24 9 88 Z`, TEAL[2], 0) +
  path('M-6 88 Q-10 34 0 -28 Q10 34 6 88 Z', '#ffffff', 0);

const half = (inner) => `<g transform="scale(.5)">${inner}</g>`;
const BEAMS =
  `<linearGradient id="beam" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".4"/><stop offset=".5" stop-color="#fff" stop-opacity=".17"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>` +
  [-1, 1].map((s) => path(`M${s * 14} 186 L${s * 30} 186 L${s * 122} -176 Q${s * 60} -190 ${s * -8} -176 Z`, 'url(#beam)', 0)).join('');

/** A dashed ring and a cross: where a bomb will land. Spin it slowly and shrink an inner ring onto it. */
const landing = () =>
  oval(0, 0, 54, 54, YELLOW[0], 0, { opacity: 0.2 }) +
  oval(0, 0, 54, 54, 'none', 0, { stroke: INK, strokeWidth: 9 }) + oval(0, 0, 54, 54, 'none', 0, { stroke: YELLOW[0], strokeWidth: 5, strokeDasharray: '20 8.27' }) +
  row(4, (i) => group(0, 0, path('M-8 -36 L8 -36 L0 -20 Z', YELLOW[0], 2.4), i * 90)) + oval(0, 0, 6, 6, YELLOW[0], 2.4);

export const effects = {
  ...Object.fromEntries(explosion.map((inner, i) => [`explosion${i}`, [152, 148, inner]])),
  ...Object.fromEntries([[0, 0], [3, 5], [0, 2], [-3, 6]].map(([lean, tall], i) => [`fire${i}`, [48, 68, flame(lean, tall)]])),
  ...Object.fromEntries([21, 24, 27].map((seed, i) => [`smoke${i}`, [60, 60, smoke(seed)]])),
  muzzle: [36, 44, group(0, 14, muzzle())],
  muzzleBlast: [72, 48, group(0, 19, blast())],
  muzzleRifle: [34, 36, group(0, 11, rifleFlash())],
  muzzleRail: [52, 54, group(0, 21, railFlash())],
  lance0: [70, 184, lance(3)],
  lance1: [70, 184, lance(-4)],
  oilPatch: [96, 64, path('M-42 4 Q-44 -14 -24 -16 Q-12 -28 8 -22 Q30 -26 36 -8 Q46 6 28 14 Q18 26 -4 20 Q-28 26 -42 4 Z', '#17131c', 0, { opacity: 0.85 }) + line('M-26 -4 Q-16 -14 2 -12', '#4a4658', 4) + line('M14 8 Q22 6 25 0', '#4a4658', 3)],
  landingMarker: [122, 122, landing()],
  debrisPlate: [28, 24, solid('M-10 -7 L6 -9 L11 1 L3 9 L-9 5 Z', RUST, 2, 'M2 -10 L14 -10 L14 10 L0 10 Z')],
  debrisBar: [30, 16, group(0, 0, solid('M-12 -3 L11 -4 L12 2 L-11 4 Z', STEEL, 1.8, 'M-14 1 L14 0 L14 6 L-14 6 Z'))],
  debrisGear: [24, 24, row(6, (i) => group(0, 0, rect(-2.4, -10, 4.8, 6, 1, SLATE[2], 1.6), i * 60)) + oval(0, 0, 6.6, 6.4, SLATE[2], 2) + oval(0, 0, 2.6, 2.6, INK, 0)],
  /** Bright, where the debris is dull: this one is worth something. */
  salvageGear: [40, 40, row(8, (i) => group(0, 0, rect(-3.6, -17, 7.2, 9, 1.6, WHITE[0], 2.4), i * 45)) + oval(0, 0, 11.6, 11.6, WHITE[0], 2.6) + inside(oval(0, 0, 10.4, 10.4, '#000', 0), path('M4 -14 L16 -14 L16 14 L0 14 Q9 2 4 -14 Z', WHITE[1], 0)) + oval(0, 0, 5, 5, TEAL[0], 2.4)],
  debrisPlank: [32, 14, solid('M-14 -4 L12 -4 L14 0 L10 4 L-13 4 Z', LEATHER, 1.8, '', 'M-16 -5 L16 -5 L16 -2 L-16 -2 Z')],
  debrisTyre: [30, 28, oval(0, 0, 12, 11, MAT.rubber[0], 2) + oval(-1, -1.4, 9, 7.6, MAT.rubber[2], 0) + oval(0, 0, 5, 4.4, INK, 0)],
  shardLarge: [34, 30, solid('M-13 -6 L4 -11 L13 -1 L6 10 L-9 8 Z', PURPLE, 2.2, 'M2 -14 L16 -14 L16 14 L0 14 Z', 'M-16 -8 L4 -13 L4 -8 L-14 -3 Z')],
  shardSmall: [22, 20, solid('M-7 -5 L6 -6 L8 3 L-4 7 Z', PURPLE, 1.8, 'M1 -8 L12 -8 L12 10 L0 10 Z')],
  // White, to be tinted.
  puff: [40, 40, oval(0, 0, 18, 18, '#ffffff', 0)],
  dot: [24, 24, oval(0, 0, 10, 10, '#ffffff', 0)],
  ring: [132, 132, oval(0, 0, 58, 58, 'none', 0, { stroke: '#ffffff', strokeWidth: 9 })],
  chevron: [68, 44, path('M-32 -20 L0 4 L32 -20 L32 -4 L0 20 L-32 -4 Z', '#ffffff', 0)],
  glow: [100, 100, `<radialGradient id="glow"><stop offset="0" stop-color="#fff"/><stop offset=".4" stop-color="#fff" stop-opacity=".45"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>${oval(0, 0, 49, 49, 'url(#glow)', 0)}`],
  // Light and weather, kept at half size because soft shapes stretch without harm.
  /** Two headlight beams; the bottom middle sits at the car's nose. */
  beams: [130, 190, half(BEAMS)],
  /** A few slanted drops; several of these fall over the whole screen. */
  rain: [90, 150, half(row(5, (i) => path(`M${-70 + i * 34} ${-130 + ((i * 83) % 190)} l-9 56 l2 0 Z`, '#cfe3f5', 0, { opacity: 0.4 + (i % 2) * 0.25 })))],
  /** Stretched into bars and backgrounds; the packer cuts it from the inside, so edges never blend. */
  fill: [12, 12, rect(-6, -6, 12, 12, 0, '#ffffff', 0)],
};
