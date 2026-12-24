import { INK, MAT, group, inside, limb, line, mirror, oval, path, rect, rivet, row, slab, solid } from '../style.mjs';
import { ALIVE, BURNT, bigTyre, cracks, holes, stack } from './parts.mjs';

/** The Hive: a six-sided carrier with a comb for a roof and three doors along the edge facing you. */
const HULL = 'M-74 -134 L74 -134 L146 -40 L140 84 L-140 84 L-146 -40 Z';
const hex = (x, y, r, fill, ink = 2.4) =>
  path(`M${[0, 1, 2, 3, 4, 5].map((i) => { const a = (i * Math.PI) / 3; return `${(x + Math.cos(a) * r).toFixed(1)} ${(y + Math.sin(a) * r * 0.9).toFixed(1)}`; }).join(' L')} Z`, fill, ink);

/** Comb cells: [column, row]. Lit ones have raiders waiting inside. */
const CELLS = [[0, -1], [0, 0], [0, 1], [-1, -0.5], [-1, 0.5], [1, -0.5], [1, 0.5], [-2, 0], [2, 0], [-2, 1], [2, 1], [-1, -1.5], [1, -1.5]];
const comb = (m) =>
  CELLS.map(([c, r], i) => {
    const [x, y] = [c * 38, r * 40 - 30];
    const lit = i % 3 === 0;
    return hex(x, y, 24, m.metal[1], 2.8) + hex(x, y - 1.5, 19, lit ? m.glow[1] : m.deck[1], 2) + (lit ? hex(x, y, 12, m.glow[0], 0) + hex(x, y + 1, 6, m.glow[2], 0) : line(`M${x - 9} ${y - 10} L${x + 6} ${y - 10}`, m.deck[0], 3));
  }).join('');

const body = (m, wreck = '') =>
  [
    [-1, 1].map((s) => bigTyre(s * 140, -44, 32, 62, s, m) + bigTyre(s * 142, 26, 32, 62, s, m)).join(''),
    stack(-58, -120, 30, m) + stack(-40, -124, 30, m) + stack(40, -124, 30, m) + stack(58, -120, 30, m),
    solid(HULL, m.hull, 4, 'M60 -140 L160 -140 L160 100 L84 100 Z', 'M-160 -60 L-74 -142 L-60 -142 L-128 -36 L-124 100 L-160 100 Z'),
    path('M-66 -120 L66 -120 L128 -36 L124 38 L-124 38 L-128 -36 Z', m.deck[0], 3),
    comb(m),
    // Side blades along the shoulders.
    mirror(row(3, (i) => solid(`M${84 + i * 24} ${-120 + i * 31} L${112 + i * 24} ${-124 + i * 31} L${98 + i * 24} ${-102 + i * 31} Z`, m.bone, 2.4))),
    // Door wall. The doors themselves hang on it as separate sprites.
    solid('M-140 40 L140 40 L140 96 L-140 96 Z', m.hull, 3.4, 'M88 30 L150 30 L150 104 L92 104 Z', 'M-150 38 L150 38 L150 47 L-150 47 Z'),
    row(4, (i) => slab(-141 + i * 88.4, 44, 17, 54, 3, m.metal, 2.6) + rivet(-132.5 + i * 88.4, 58) + rivet(-132.5 + i * 88.4, 84)),
    mirror(oval(132, 30, 7, 6, m.glow[2], 2.2)),
    wreck,
  ].join('');

const frame = (inner) => rect(-37, -32, 74, 62, 4, '#160d13', 3) + inner;
const closed = () =>
  frame('') +
  solid('M-34 -29 L34 -29 L34 27 L-34 27 Z', MAT.red, 0, 'M10 -32 L40 -32 L40 32 L12 32 Z', 'M-36 -30 L36 -30 L36 -24 L-36 -24 Z') +
  row(4, (i) => line(`M-33 ${-17 + i * 12} L33 ${-17 + i * 12}`, MAT.red[1], 3)) +
  rect(-34, -29, 68, 56, 3, 'none', 2.6) +
  path('M0 -30 L0 28', 'none', 2.8) +
  hex(0, -1, 17, MAT.bone[0], 2.8) + path('M0 -16.3 L8.5 -16.3 L17 -1 L8.5 14.3 L0 14.3 Z', MAT.bone[1], 0) + oval(-5.4, -3, 4, 4.2, INK, 0) + oval(5.4, -3, 4, 4.2, INK, 0) + line('M-4 7 L-4 11 M0 7 L0 12 M4 7 L4 11', INK, 2);
/** Ramp down, eyes in the dark. */
const open = () =>
  frame(rect(-32, -27, 64, 50, 3, MAT.fire[1], 0) + rect(-32, -27, 64, 26, 3, '#4a1a16', 0) + rect(-32, -27, 64, 12, 3, '#200f14', 0)) +
  [[-19, -8], [0, -12], [19, -8]].map(([x, y]) => oval(x, y + 14, 10, 12, '#2a1218', 0) + oval(x, y, 7.6, 7.2, MAT.bone[0], 1.8) + oval(x - 2.8, y, 1.9, 2, INK, 0) + oval(x + 2.8, y, 1.9, 2, INK, 0)).join('') +
  solid('M-33 16 L33 16 L40 44 L-40 44 Z', MAT.steel, 2.8, 'M10 12 L46 12 L46 48 L12 48 Z', '', row(3, (i) => line(`M-44 ${23 + i * 7} L44 ${23 + i * 7}`, MAT.steel[1], 2.4)));
const wrecked = () =>
  frame(oval(0, 0, 26, 19, MAT.fire[1], 0) + oval(0, 3, 17, 11, MAT.fire[0], 0) + oval(1, 5, 9, 5.6, MAT.fire[2], 0)) +
  solid('M-36 -31 L-8 -31 L-16 -14 L-22 -18 L-26 4 L-20 12 L-30 30 L-36 30 Z', MAT.char, 2.4, '', 'M-38 -32 L-30 -32 L-30 32 L-38 32 Z') +
  solid('M36 -31 L14 -31 L20 -16 L27 -10 L22 8 L28 30 L36 30 Z', MAT.char, 2.4, 'M28 -34 L40 -34 L40 34 L28 34 Z') +
  group(-4, 35, solid('M-26 -6 L20 -8 L28 4 L-18 8 Z', MAT.red, 2.4, 'M4 -10 L30 -10 L30 10 L4 10 Z'), 5);

/** Once the doors are gone: the deck has burst open and the furnace under it is there to be shot at. */
const furnace = () =>
  hex(0, 0, 66, MAT.char[1], 4) + hex(0, 0, 56, '#160d13', 3) + inside(hex(0, 0, 55, '#000', 0), oval(0, 4, 52, 46, MAT.fire[1], 0) + oval(0, 6, 42, 36, MAT.fire[0], 0) + oval(0, 7, 30, 25, MAT.fire[2], 0) + oval(0, 8, 16, 13, '#fffbe0', 0)) +
  row(3, (i) => limb(`M${-22 + i * 22} -50 L${-22 + i * 22} 54`, MAT.char[0], 5, 2.2)) +
  // Plates bent outwards all round it.
  row(6, (i) => group(0, 0, solid('M-19 -50 L19 -50 L13 -74 L-4 -68 L-14 -77 Z', MAT.rust, 2.8, 'M4 -80 L24 -80 L24 -46 L6 -46 Z', 'M-21 -53 L21 -53 L21 -49 L-21 -49 Z'), 30 + i * 60));

export const hive = {
  hiveFurnace: [176, 176, furnace()],
  hiveBody: [348, 332, body(ALIVE)],
  hiveDoorClosed: [84, 72, closed()],
  hiveDoorOpen: [90, 96, open()],
  hiveDoorWrecked: [84, 92, wrecked()],
  hiveWreck: [348, 332, body(BURNT, holes([[0, -40, 46], [-82, -4, 24], [74, -58, 26], [-92, 66, 30], [0, 68, 30], [90, 66, 30]]) + cracks('M-110 -40 L-90 -52 L-80 -40 M110 0 L96 14 L108 30 M-30 20 L-10 30 L-20 44'))],
};
