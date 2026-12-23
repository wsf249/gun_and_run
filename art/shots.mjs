import { INK, MAT, group, limb, line, mirror, oval, path, rect, row, slab, solid } from './style.mjs';

/** Everything fired, thrown or carried along. Shots point up the screen. */
const { teal: TEAL, tealDark: DARK, white: WHITE, slate: SLATE, steel: STEEL, red: RED, bone: BONE, fire: FIRE } = MAT;

/** Bright core in a coloured edge instead of an ink line, so fast shots stay light on the road. */
const streak = (w, h, edge, core = '#ffffff') =>
  rect(-w / 2, -h / 2, w, h, w / 2, edge, 0) + rect(-w / 2 + w * 0.24, -h / 2 + w * 0.24, w * 0.52, h * 0.72, w * 0.26, core, 0);

const rocket = () =>
  path('M-7 6 L-13 17 L-6 15 Z M7 6 L13 17 L6 15 Z', TEAL[1], 1.8) +
  solid('M-6.5 -6 Q-6 -16 0 -20 Q6 -16 6.5 -6 L6 15 L-6 15 Z', WHITE, 2.2, 'M2 -22 L10 -22 L10 20 L2 20 Z', '', path('M-10 -24 L10 -24 L10 -8 L-10 -8 Z', TEAL[0], 0) + path('M2 -24 L10 -24 L10 -8 L2 -8 Z', TEAL[1], 0));
const ball = (r, mat) => oval(0, 0, r, r * 0.95, mat[0], 2.4) + path(`M${r * 0.2} ${-r * 0.9} A${r * 0.9} ${r * 0.86} 0 0 1 ${r * 0.2} ${r * 0.86} Q${r * 0.7} 0 ${r * 0.2} ${-r * 0.9} Z`, mat[1], 0) + oval(-r * 0.35, -r * 0.4, r * 0.26, r * 0.2, mat[2], 0);

const bomb = () =>
  ball(13, SLATE) + rect(-4, -17, 8, 5, 1.5, STEEL[0], 1.8) + limb('M0 -17 Q2 -22 7 -21', BONE[1], 2, 1.4) + path('M7 -27 L9 -23 L14 -22 L10 -19 L10 -15 L7 -18 L3 -17 L5 -21 Z', FIRE[2], 1.4) + rect(-13, -1.6, 26, 4.4, 0, RED[0], 0) + path('M-13 0 A13 12.4 0 0 0 13 0', 'none', 2.4);
const molotov = () =>
  path('M-3 -10 Q-8 -17 -1 -26 Q0 -20 4 -20 Q8 -15 3 -10 Z', FIRE[0], 1.6) + path('M-1 -11 Q-3 -15 0.6 -19 Q3 -15 1.6 -11 Z', FIRE[2], 0) +
  solid('M-3 -10 L3 -10 L3 -4 Q8 -1 8 4 L8 14 Q8 16 6 16 L-6 16 Q-8 16 -8 14 L-8 4 Q-8 -1 -3 -4 Z', TEAL, 2.2, 'M2 -12 L10 -12 L10 20 L2 20 Z', '', rect(-10, 5, 20, 6, 0, WHITE[0], 0));
/** The car's own mines are teal, so nobody steers round them. */
const cargoMine = () =>
  row(6, (i) => group(0, 0, path('M-3 -11 L0 -17 L3 -11 Z', STEEL[0], 1.8), i * 60)) + oval(0, 1.4, 12.5, 11.6, DARK[1], 2.2) + oval(0, 0, 12.5, 11, TEAL[0], 2.2) + oval(-4, -4, 3.4, 2.4, TEAL[2], 0) + oval(0, 0, 5, 4.4, WHITE[0], 1.8);

const drone = () =>
  mirror(limb('M0 0 L16 -13 M0 0 L16 13', SLATE[0], 4, 1.8) + oval(17, -14, 4, 3.8, STEEL[0], 1.8) + oval(17, 14, 4, 3.8, STEEL[0], 1.8)) +
  limb('M0 -6 L0 -17', STEEL[0], 3.4, 1.6) +
  solid('M-9 -8 Q0 -13 9 -8 L8 8 Q0 13 -8 8 Z', WHITE, 2.4, 'M2 -14 L12 -14 L12 14 L2 14 Z', '', rect(-10, 1, 20, 4, 0, TEAL[0], 0)) + oval(0, -4, 3.4, 3, TEAL[0], 1.6);
const rotor = () => oval(0, 0, 11, 10, '#e6fffb', 0, { opacity: 0.35 }) + path('M-11 -2 L11 2 M-3 10 L3 -10', 'none', 0, { stroke: '#e6fffb', strokeWidth: 2, opacity: 0.8, strokeLinecap: 'round' });
const saw = () =>
  path(`M${Array.from({ length: 10 }, (_, i) => { const p = (a, r) => `${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`; const a = (i * Math.PI) / 5; return `${p(a, 15)} L${p(a + 0.12, 22)} L${p(a + 0.5, 16)}`; }).join(' L')} Z`, STEEL[0], 2.4) +
  path('M0 -14 A14 14 0 0 1 0 14 Z', STEEL[1], 0) + oval(0, 0, 9, 9, TEAL[0], 2.2) + oval(-2.4, -2.6, 3, 2.4, TEAL[2], 0) + oval(0, 0, 2.6, 2.6, INK, 0);
const sideTurret = () =>
  limb('M0 2 L0 -19', STEEL[0], 5, 2) + rect(-4.5, -23, 9, 7, 1.5, SLATE[0], 1.8) + oval(0, 6, 11.5, 11, SLATE[0], 2.4) + solid('M-8 3 Q0 -4 8 3 L7 11 Q0 16 -7 11 Z', TEAL, 2, 'M2 -4 L12 -4 L12 18 L2 18 Z');
/** Held out ahead of a soldier; drawn over the rifle hand. */
const riotShield = () =>
  solid('M-14 5 Q-14 -6 0 -9 Q14 -6 14 5 Q0 0 -14 5 Z', WHITE, 2.2, 'M4 -12 L18 -12 L18 8 L5 8 Z', '', path('M-4 -12 L4 -12 L4 6 L-4 6 Z', TEAL[0], 0)) + path('M-9 -2.6 Q0 -6 9 -2.6', 'none', 1.2);
/** One plate of the Plating power; three or four ring the car, tops outwards. */
const plate = () =>
  solid('M-30 9 Q-32 -4 -18 -9 Q0 -14 18 -9 Q32 -4 30 9 Q0 -2 -30 9 Z', TEAL, 2.6, 'M8 -16 L36 -16 L36 14 L10 14 Z', 'M-34 -4 Q-20 -14 0 -13 L0 -9 Q-18 -9 -30 2 Z', path('M-5 -16 L5 -16 L5 10 L-5 10 Z', WHITE[0], 0)) + mirror(oval(19, -2, 1.8, 1.6, INK, 0));

export const shots = {
  shotTwin: [14, 38, streak(9, 32, TEAL[2])],
  shotPellet: [16, 22, streak(10, 15, TEAL[2])],
  shotMinigun: [12, 50, streak(6, 44, TEAL[2])],
  shotRail: [26, 132, path('M0 -64 L8 -36 L6 62 L-6 62 L-8 -36 Z', TEAL[2], 0, { opacity: 0.55 }) + path('M0 -58 L3.6 -34 L2.4 58 L-2.4 58 L-3.6 -34 Z', '#ffffff', 0)],
  shotSquad: [12, 28, streak(7, 21, TEAL[0], '#c9fff6')],
  shotEnemy: [28, 28, oval(0, 0, 11, 11, RED[0], 2.4) + oval(0, 0, 6.5, 6.5, FIRE[0], 0) + oval(-1, -1, 3.4, 3.4, '#fff6cf', 0)],
  shotEnemyShell: [30, 44, group(0, 0, solid('M-8 8 Q-8 -8 0 -16 Q8 -8 8 8 L8 14 L-8 14 Z', SLATE, 2.4, 'M2 -18 L12 -18 L12 18 L2 18 Z', '', rect(-12, 2, 24, 6, 0, RED[0], 0)), 180)],
  rocket: [36, 48, rocket()],
  shell: [30, 30, ball(11, TEAL)],
  bomb: [44, 56, group(0, 4, bomb())],
  molotov: [28, 50, group(0, 4, molotov())],
  cargoMine: [42, 42, cargoMine()],
  drone: [50, 46, drone()],
  droneRotor: [28, 26, rotor()],
  sawBlade: [54, 54, saw()],
  sideTurret: [34, 52, sideTurret()],
  riotShield: [36, 24, riotShield()],
  plate: [70, 32, plate()],
};
