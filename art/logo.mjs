import { INK, MAT, group, inside, limb, line, mirror, oval, path, rect, row } from './style.mjs';

/** Heavy stencilled capitals on a 60 × 72 grid, cut by hand so no font is needed. */
const GLYPHS = {
  G: 'M12 0 L52 0 L60 9 L60 22 L42 22 L42 17 L20 17 L18 20 L18 52 L20 55 L42 55 L42 46 L32 46 L32 32 L60 32 L60 63 L51 72 L10 72 L0 62 L0 11 Z',
  U: 'M0 0 L18 0 L18 52 L22 55 L38 55 L42 52 L42 0 L60 0 L60 61 L49 72 L11 72 L0 61 Z',
  N: 'M0 0 L18 0 L42 38 L42 0 L60 0 L60 72 L43 72 L18 33 L18 72 L0 72 Z',
  R: 'M0 0 L50 0 L60 10 L60 36 L52 44 L62 72 L43 72 L34 46 L18 46 L18 72 L0 72 Z M18 16 L18 31 L40 31 L42 29 L42 18 L40 16 Z',
  A: 'M18 0 L42 0 L62 72 L43 72 L39 58 L21 58 L17 72 L-2 72 Z M30 17 L25 43 L35 43 Z',
  D: 'M0 0 L46 0 L60 14 L60 58 L46 72 L0 72 Z M18 17 L18 55 L37 55 L42 50 L42 22 L37 17 Z',
};
const { teal: TEAL, white: WHITE, steel: STEEL, slate: SLATE, fire: FIRE } = MAT;
const word = (text, step, draw) => [...text].map((c, i) => `<g transform="translate(${i * step} 0)">${draw(GLYPHS[c], i)}</g>`).join('');
const outline = (d, w, color = INK) => path(d, 'none', 0, { stroke: color, strokeWidth: w, strokeLinejoin: 'round', fillRule: 'evenodd' });

/** Letters with a thick extruded side, a lit upper half and a few bullet holes. */
const bigWord = (text, size, face, side, scars) => {
  const step = 68;
  const width = text.length * step - 8;
  return `<g transform="scale(${size}) translate(${-width / 2} -36)">${
    word(text, step, (d) => outline(d, 22)) +
    `<g transform="translate(0 9)">${word(text, step, (d) => outline(d, 20) + path(d, side, 0, { fillRule: 'evenodd' }) + outline(d, 6, side))}</g>` +
    word(text, step, (d) =>
      outline(d, 10) + path(d, face[0], 0, { fillRule: 'evenodd' }) +
      inside(path(d, '#000', 0, { clipRule: 'evenodd' }), path('M-6 40 L70 30 L70 80 L-6 80 Z', face[1], 0) + rect(-6, -2, 80, 8, 0, face[2], 0)))
  }${scars.map(([x, y, r]) => oval(x, y, r, r, INK, 0) + path(`M${x - r * 0.9} ${y + r * 0.5} A${r} ${r} 0 0 0 ${x + r} ${y}`, 'none', 0, { stroke: face[2], strokeWidth: 1.8 })).join('')}</g>`;
};

const logo = () =>
  [
    // Tyre tracks tearing away behind the words.
    group(0, 0, [-1, 1].map((s) => row(15, (i) => rect(s * 150 - 20 + (i % 2) * 14, -168 + i * 24, 26, 12, 2, '#120d1a', 0, { opacity: 0.32 }))).join(''), 8),
    // Rifle crossed under the join of the two lines.
    group(-6, 4, limb('M-206 0 L206 0', STEEL[0], 13, 4.5) + line('M-200 -3 L200 -3', STEEL[2], 3.4) + rect(196, -13, 26, 26, 4, SLATE[0], 4.5) + rect(-226, -15, 60, 32, 6, SLATE[0], 4.5), -5),
    group(0, -88, bigWord('GUN', 1.62, WHITE, SLATE[0], [[9, 63, 3.2], [77, 24, 2.8], [187, 58, 3.2]]), -3),
    group(6, 94, bigWord('RUN', 1.72, TEAL, MAT.tealDark[1], [[9, 60, 3.2], [119, 24, 3], [145, 60, 2.8]]), -3),
    // AND on a riveted plate.
    group(4, 5, rect(-74, -26, 148, 52, 9, INK, 0) + rect(-69, -21, 138, 42, 6, SLATE[0], 0) + inside(rect(-69, -21, 138, 42, 6, '#000', 0), rect(-69, 3, 138, 20, 0, SLATE[1], 0) + rect(-69, -21, 138, 5, 0, SLATE[2], 0)) + mirror(oval(61, 0, 3, 3, STEEL[2], 0)) + `<g transform="scale(.44) translate(-98 -36)">${word('AND', 68, (d) => outline(d, 12) + path(d, WHITE[0], 0, { fillRule: 'evenodd' }))}</g>`, -3),
    // Muzzle flash off the end of the rifle.
    group(232, -20, path('M0 -14 L22 -30 L18 -10 L46 0 L18 10 L22 30 L0 14 Z', FIRE[2], 4) + path('M2 -7 L14 -10 L26 0 L14 10 L2 7 Z', '#ffffff', 0), -5),
  ].join('');

export const branding = {
  logo: [600, 416, logo()],
};
