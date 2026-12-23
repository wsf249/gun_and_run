import { INK, MAT, group, inside, limb, line, mirror, oval, path, rect, row, slab, solid } from './style.mjs';

/**
 * Plates, buttons and bars. All but the round ones are stretched by their middle, so corners hold
 * everything that must keep its shape; how big those are is in `src/view/ui/plates.ts`.
 */
const { teal: TEAL, tealDark: TEAL_DARK, white: WHITE, slate: SLATE, steel: STEEL, red: RED, purple: PURPLE, green: GREEN } = MAT;
const EDGE = 4;

const bolt = (x, y, r = 4.6) =>
  oval(x, y, r, r, STEEL[1], 2.2) + oval(x - 0.6, y - 0.8, r - 1.8, r - 1.8, STEEL[0], 0) + line(`M${x - 2} ${y + 1.6} L${x + 2} ${y - 1.6}`, INK, 1.6);

/** A thick plate: lit top edge, a side below that you could press it down by. */
const slabOf = (size, r, face, side, light, depth, extra = '') => {
  const [a, w] = [-size / 2 + EDGE / 2, size - EDGE];
  return (
    rect(a, a, w, w, r, side, 0) +
    inside(rect(a, a, w, w, r, '#000', 0), rect(a, a, w, w - depth, r, face, 0) + rect(a, a, w, 5.5, 0, light, 0) + extra) +
    rect(a, a, w, w, r, 'none', EDGE)
  );
};
const bolts = (at) => [-at, at].map((x) => bolt(x, -at) + bolt(x, at - 3)).join('');

const button = ([face, side, light]) => slabOf(96, 20, face, side, light, 13);
const plate = (face, side, light) => slabOf(112, 18, face, side, light, 9) + bolts(41);

/** Sunk into the plate around it. */
const well = (fill, shade) => rect(-22, -22, 44, 44, 11, fill, EDGE) + inside(rect(-22, -22, 44, 44, 11, '#000', 0), rect(-22, -22, 44, 8, 0, shade, 0)) + rect(-22, -22, 44, 44, 11, 'none', EDGE);

const stretched = {
  panel: [112, 112, plate('#333c47', '#1f262e', '#4d5966')],
  panel_teal: [112, 112, plate(TEAL_DARK[0], TEAL_DARK[1], TEAL_DARK[2])],
  panel_purple: [112, 112, plate('#3b3260', '#241d40', '#5f4fae')],
  button_teal: [96, 96, button(TEAL)],
  button_slate: [96, 96, button(['#56636f', '#38424c', '#7d8c99'])],
  button_red: [96, 96, button(RED)],
  button_purple: [96, 96, button(PURPLE)],
  button_off: [96, 96, button(['#39414a', '#2a3038', '#454e58'])],
  well: [48, 48, well('#1b2027', '#12161b')],
  /** Ends are half circles; for switches and sliders. */
  groove: [56, 56, rect(-26, -26, 52, 52, 26, '#1b2027', EDGE) + path('M-24 -6 A24 24 0 0 1 24 -6 A28 26 0 0 0 -24 -6 Z', '#12161b', 0)],
  /** White, to be tinted. */
  block: [28, 28, rect(-12.5, -12.5, 25, 25, 7, '#ffffff', 3) + rect(-11, 5, 22, 6, 0, '#000000', 0, { opacity: 0.16 }) + rect(-12.5, -12.5, 25, 25, 7, 'none', 3)],
  pill: [24, 24, rect(-12, -12, 24, 24, 9, '#ffffff', 0)],
};

const round = (r, [face, side, light], ring) =>
  oval(0, 4, r, r, side, EDGE) + oval(0, -2, r, r, face, EDGE) + path(`M${-r * 0.78} ${-r * 0.4} A${r * 0.86} ${r * 0.86} 0 0 1 ${r * 0.78} ${-r * 0.4}`, 'none', 0, { stroke: light, strokeWidth: 5, strokeLinecap: 'round' }) + ring;
const knobs = (r, n = 6) => row(n, (i) => bolt(Math.cos((i / n) * Math.PI * 2 + 0.5) * r, Math.sin((i / n) * Math.PI * 2 + 0.5) * r - 2, 3.6));

/** Places on the stage map, 100 across. */
const nodes = {
  node_done: [104, 108, round(46, TEAL, knobs(37))],
  node_next: [104, 108, round(46, WHITE, knobs(37))],
  node_locked: [104, 108, round(46, ['#454f5a', '#2a3038', '#5b6977'], knobs(37))],
  knob: [62, 66, round(25, WHITE, oval(0, -2, 9, 9, WHITE[1], 0))],
};

const INKED = 3.2;
const thick = (d, color = WHITE[0], w = 9) => path(d, 'none', 0, { stroke: INK, strokeWidth: w + 6.4, strokeLinecap: 'round', strokeLinejoin: 'round' }) + path(d, 'none', 0, { stroke: color, strokeWidth: w, strokeLinecap: 'round', strokeLinejoin: 'round' });
const icon = (inner) => [76, 76, inner];
const symbols = {
  ui_check: icon(thick('M-20 2 L-6 17 L21 -16')),
  ui_close: icon(thick('M-16 -16 L16 16 M16 -16 L-16 16')),
  ui_plus: icon(thick('M0 -19 L0 19 M-19 0 L19 0')),
  ui_minus: icon(thick('M-19 0 L19 0')),
  ui_map: icon(
    solid('M-28 -20 L-10 -26 L10 -18 L28 -25 L28 19 L10 26 L-10 18 L-28 25 Z', WHITE, INKED, 'M-10 -30 L10 -22 L10 30 L-10 24 Z') +
      line('M-10 -24 L-10 17 M10 -17 L10 25', INK, 2) + path('M-20 14 Q-14 -4 -2 2 Q8 8 18 -10', 'none', 0, { stroke: TEAL[1], strokeWidth: 5, strokeLinecap: 'round', strokeDasharray: '7 7' }) + oval(19, -12, 4.6, 4.6, RED[0], 2.2),
  ),
  /** The first thing anyone is told: put a finger here and drag. */
  ui_finger: [120, 144,
    group(0, 6,
      solid('M-13 -50 Q-13 -61 -3 -61 Q7 -61 7 -50 L7 -14 Q9 -21 16 -20 Q23 -19 23 -11 Q25 -17 31 -15 Q38 -13 37 -5 Q40 -9 45 -6 Q50 -3 49 6 Q48 32 36 44 L36 54 L-10 54 L-10 45 Q-24 32 -38 9 Q-42 1 -36 -3 Q-29 -7 -22 1 L-13 12 Z', WHITE, 4.4, 'M14 -30 L60 -30 L60 60 L10 60 Q30 30 14 -30 Z') +
        line('M7 -14 L7 4 M23 -10 L23 6 M37 -4 L37 8', INK, 3.2)) +
      group(3, 58, slab(-27, -7, 54, 15, 4, TEAL, 4)),
  ],
  ui_arrow: [70, 70, solid('M-22 -11 L2 -11 L2 -27 L29 0 L2 27 L2 11 L-22 11 Z', TEAL, 4.4, 'M-26 3 L30 3 L30 30 L-26 30 Z')],
  ui_wrench: icon(group(0, 0, solid('M-6.5 -4 L-6.5 24 Q0 32 6.5 24 L6.5 -4 Q18 -9 16 -23 L7 -14 L-1.5 -16 L-3.5 -25 L4 -31 Q-13 -33 -15 -18 Q-15 -8 -6.5 -4 Z', WHITE, INKED, 'M1 -34 L24 -34 L24 34 L1 34 Z'), 38)),
  mode_campaign: icon(
    solid('M-24 27 L-9 -27 L9 -27 L24 27 Z', SLATE, INKED, 'M2 -30 L30 -30 L30 30 L4 30 Z') + line('M0 -20 L0 -12 M0 -4 L0 6 M0 14 L0 24', WHITE[0], 4) +
      limb('M15 -26 L15 4', STEEL[0], 3.4, 2.4) + solid('M15 -29 L33 -21 L15 -12 Z', TEAL, 2.8),
  ),
  mode_endless: icon(path('M0 0 C-9 -15 -27 -15 -27 0 C-27 15 -9 15 0 0 C9 -15 27 -15 27 0 C27 15 9 15 0 0 Z', 'none', 0, { stroke: INK, strokeWidth: 16, strokeLinejoin: 'round' }) + path('M0 0 C-9 -15 -27 -15 -27 0 C-27 15 -9 15 0 0 C9 -15 27 -15 27 0 C27 15 9 15 0 0 Z', 'none', 0, { stroke: TEAL[2], strokeWidth: 9, strokeLinejoin: 'round' })),
  mode_sprint: icon(
    slab(-6, -32, 12, 11, 2.5, STEEL, 2.8) + group(0, 0, slab(-4, -31, 8, 9, 2, STEEL, 2.6), 42) + oval(0, 5, 23, 23, SLATE[0], INKED) + oval(0, 5, 17, 17, WHITE[0], 2.6) +
      path('M0 5 L0 -11 A16 16 0 0 1 13.8 13 Z', TEAL[0], 0) + limb('M0 5 L0 -8', INK, 1, 1.6) + oval(0, 5, 3.4, 3.4, INK, 0),
  ),
  /** Whoever is on the other end of the radio: helmet, goggles pushed up, headset and a grin. */
  radio: icon(
    group(0, -3,
    solid('M-27 36 Q-25 19 -11 16 L11 16 Q25 19 27 36 Z', TEAL, INKED, 'M6 12 L30 12 L30 38 L4 38 Z') +
        solid('M-17 -6 Q-18 21 0 22 Q18 21 17 -6 Z', MAT.skin, INKED, 'M7 -8 L22 -8 L22 24 L2 24 Q9 8 7 -8 Z') +
        solid('M-21 -5 Q-22 -31 0 -31.5 Q22 -31 21 -5 Q0 -11 -21 -5 Z', WHITE, INKED, 'M8 -34 L26 -34 L26 0 L6 0 Z', '', rect(-5, -34, 10, 34, 0, TEAL[0], 0)) +
        oval(-7, 2, 2.7, 3.2, INK, 0) + oval(7, 2, 2.7, 3.2, INK, 0) + path('M-8 10 Q0 17 9 9', 'none', 0, { stroke: INK, strokeWidth: 3, strokeLinecap: 'round' }) +
        path('M-22 6 Q-22 18 -8 17', 'none', 0, { stroke: INK, strokeWidth: 6, strokeLinecap: 'round' }) + path('M-22 6 Q-22 18 -8 17', 'none', 0, { stroke: STEEL[2], strokeWidth: 2.4, strokeLinecap: 'round' }) +
        mirror(slab(17, -8, 10, 18, 4, SLATE, 2.8)),
    ),
  ),
  stat_damage: icon(solid('M0 -29 L7 -12 L25 -18 L15 -2 L29 9 L11 11 L10 29 L-2 16 L-17 27 L-14 10 L-30 4 L-14 -5 L-21 -21 L-6 -13 Z', MAT.fire.map((c, i) => (i === 1 ? '#d9601a' : c)), INKED) + oval(0, 1, 6, 6, '#fff6d6', 0)),
  ui_gain: icon(solid('M-9 26 L-9 2 L-22 2 L0 -26 L22 2 L9 2 L9 26 Z', GREEN, INKED, 'M0 -30 L26 -30 L26 30 L0 30 Z')),
};

/** Behind whatever has just been unlocked. White, drawn at half size. */
const rays = [
  300,
  300,
  row(12, (i) => group(0, 0, path('M-9 0 L-34 -190 L34 -190 L9 0 Z', '#ffffff', 0, { opacity: 0.5 }), i * 30)),
];

export const ui = { ...stretched, ...nodes, ...symbols, rays };
