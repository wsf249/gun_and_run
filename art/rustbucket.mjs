import { INK, MAT, group, inside, limb, mirror, oval, path, rect } from './style.mjs';

const [TEAL, TEAL_SHADE, TEAL_LIGHT] = MAT.teal;
const [WHITE, WHITE_SHADE] = MAT.white;
const [STEEL, STEEL_SHADE, STEEL_LIGHT] = MAT.steel;

/** Coke-bottle muscle car seen from above and slightly behind, nose up. */
const SHELL =
  'M-20 -62 Q0 -67 20 -62 Q31 -59 32 -46 L32 -22 Q29 -10 29 0 Q29 12 34 22 L34 46 Q34 58 25 60 L-25 60 Q-34 58 -34 46 L-34 22 Q-29 12 -29 0 Q-29 -10 -32 -22 L-32 -46 Q-31 -59 -20 -62 Z';

const bolt = (x, y) => oval(x, y, 1.3, 1.3, STEEL_LIGHT, 0) + oval(x + 0.4, y + 0.5, 0.7, 0.7, STEEL_SHADE, 0);

const body = () => {
  const shading =
    path(SHELL, TEAL, 0) +
    path('M10 -70 L40 -70 L40 70 L18 70 Q26 20 20 0 Q22 -30 10 -70 Z', TEAL_SHADE, 0) +
    path('M-32 -50 Q-30 -60 -18 -61 L-22 -56 Q-28 -50 -28 -24 Q-25 -8 -26 2 Q-27 14 -30 24 L-30 50 L-36 50 L-36 -50 Z', TEAL_LIGHT, 0) +
    // Twin racing stripes run nose to tail.
    rect(-10, -70, 8, 140, 0, WHITE, 0) +
    rect(2, -70, 8, 140, 0, WHITE_SHADE, 0) +
    // Bare metal where the paint has gone.
    path('M-34 30 L-24 33 L-20 42 L-27 47 L-34 44 Z', MAT.primer[0], 0) +
    path('M22 -52 L33 -48 L33 -34 L26 -36 Z', MAT.primer[1], 0);
  const cabin = 'M-20 -14 Q0 -20 20 -14 L23 18 Q24 30 18 33 L-18 33 Q-24 30 -23 18 Z';
  return [
    // Side pipes and tail.
    mirror(limb('M33 -14 L36 -8 L36 26', STEEL, 4, 1.8)),
    rect(-27, 55, 54, 11, 4, MAT.slate[0], 2.4),
    rect(-27, 55, 54, 4, 2, MAT.slate[2], 0),
    mirror(rect(14, 58, 11, 5, 1.5, '#fff3d6', 1.4)),
    rect(-8, 57, 16, 7, 1, WHITE, 1.4),
    path(SHELL, TEAL, 0),
    inside(path(SHELL, '#000', 0), shading),
    path(SHELL, 'none', 3),
    // Hood lines and the plate bolted over an old hole.
    path('M-22 -54 Q-24 -36 -20 -20 M22 -54 Q24 -36 20 -20', 'none', 1.6),
    path('M-27 26 L-27 50 M27 26 L27 50 M-22 53 L22 53', 'none', 1.6),
    group(-24, 38, rect(-7, -8, 14, 17, 2, MAT.primer[0], 1.8) + rect(-7, -8, 14, 4, 2, MAT.primer[2], 0) + bolt(-4, -5) + bolt(4, -5) + bolt(-4, 6) + bolt(4, 6), -7),
    // Engine breathing through the hood.
    rect(-11, -47, 22, 25, 4, MAT.slate[0], 2.4),
    rect(-11, -47, 22, 6, 3, MAT.slate[2], 0),
    ...[-39, -33, -27].map((y) => rect(-7, y, 14, 3, 1.5, INK, 0)),
    mirror(limb('M13 -40 L17 -38', STEEL, 3, 1.4) + limb('M13 -33 L17 -31', STEEL, 3, 1.4) + limb('M13 -26 L17 -24', STEEL, 3, 1.4)),
    // Cabin: glass all round, roof on top.
    path(cabin, MAT.glass[0], 2.6),
    inside(path(cabin, '#000', 0), path('M-22 -14 L-9 -20 L-15 2 L-26 2 Z', MAT.glass[2], 0, { opacity: 0.75 }) + path('M12 -18 L16 -18 L11 2 L7 2 Z', MAT.glass[2], 0, { opacity: 0.45 })),
    path('M-17 0 Q0 -4 17 0 L18 20 Q0 25 -18 20 Z', TEAL, 2.4),
    inside(
      path('M-17 0 Q0 -4 17 0 L18 20 Q0 25 -18 20 Z', '#000', 0),
      rect(-10, -6, 8, 34, 0, WHITE, 0) + rect(2, -6, 8, 34, 0, WHITE_SHADE, 0) + path('M12 -6 L20 -6 L20 26 L13 26 Z', TEAL_SHADE, 0) + path('M-18 -2 L-14 -2 L-14 24 L-19 24 Z', TEAL_LIGHT, 0),
    ),
    path('M-17 0 Q0 -4 17 0 L18 20 Q0 25 -18 20 Z', 'none', 2.2),
    // Spare wheel and fuel can strapped to the boot.
    oval(7, 43, 11, 10, MAT.rubber[0], 2.4) + oval(7, 42, 7.5, 6.6, MAT.rubber[2], 0) + oval(7, 42.6, 5, 4.4, STEEL, 1.6) + oval(7, 42.4, 1.7, 1.5, INK, 0),
    rect(-15, 35, 10, 16, 2, WHITE, 2) + path('M-13 38 L-7 48 M-7 38 L-13 48', 'none', 1.3),
    // Headlights and a push bar.
    mirror(rect(15, -62, 11, 6, 3, '#fffbe6', 1.8)),
    limb('M-29 -58 L-24 -70 L24 -70 L29 -58', STEEL, 4.5, 2),
    limb('M-9 -70 L-9 -64 M9 -70 L9 -64', STEEL, 3, 1.6),
    path('M-24 -71.4 L22 -71.4', 'none', 0, { stroke: STEEL_LIGHT, strokeWidth: 1.6, strokeLinecap: 'round' }),
  ].join('');
};

const wheel = (w, h) =>
  rect(-w / 2, -h / 2, w, h, 4, MAT.rubber[0], 2.2) +
  rect(-w / 2 + 1.5, -h / 2 + 2, 3, h - 4, 1.5, MAT.rubber[2], 0) +
  [-0.32, -0.1, 0.12, 0.34].map((t) => rect(-w / 2 + 1, t * h - 1, w - 2, 2, 0, MAT.rubber[1], 0)).join('');

const gun = () =>
  limb('M0 6 L0 -24', STEEL, 5, 2) +
  path('M-1.2 6 L-1.2 -24', 'none', 0, { stroke: STEEL_LIGHT, strokeWidth: 1.6 }) +
  rect(-5, -28, 10, 9, 2, MAT.slate[0], 2) +
  rect(-6.5, 0, 13, 20, 3, MAT.slate[0], 2.2) +
  rect(-6.5, 0, 13, 5, 2.5, MAT.slate[2], 0) +
  rect(-3, 8, 6, 8, 1, WHITE, 1.2);

const flash = () =>
  path('M0 -34 L5 -16 L15 -20 L8 -8 L11 2 L0 -2 L-11 2 L-8 -8 L-15 -20 L-5 -16 Z', '#fff6cf', 0) +
  path('M0 -24 L3 -12 L6 -4 L0 -5 L-6 -4 L-3 -12 Z', '#ffffff', 0);

export const rustbucket = {
  carBody: [92, 156, body()],
  carWheel: [22, 40, wheel(13, 30)],
  carGun: [24, 60, gun()],
  carShadow: [104, 160, path(SHELL, '#120d1a', 0, { opacity: 0.36, transform: 'scale(1.16 1.05)' })],
  muzzle: [36, 44, `<g transform="translate(0 14)">${flash()}</g>`],
};
