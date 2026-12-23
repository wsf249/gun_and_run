import { INK, MAT, group, limb, line, mirror, oval, path, rect, rivet, row, slab, solid } from '../style.mjs';
import { ALIVE, BURNT, bigTyre, cracks, crest, holes, hotBlock, stack } from './parts.mjs';

/** The Plow: a tracked bulldozer coming at you. The blade is a face with a mouth as wide as two lanes. */
const track = (m) =>
  group(
    0, 0,
    rect(-24, -108, 48, 208, 16, MAT.rubber[0], 3.2) +
      row(13, (i) => rect(-23, -99 + i * 15.5, 46, 7, 2, i % 2 ? MAT.rubber[2] : MAT.rubber[1], 0)) +
      // Guard with blades standing out over the track.
      solid('M-22 -84 L16 -92 L16 78 L-22 70 Z', m.hull, 2.8, 'M4 -96 L20 -96 L20 82 L4 82 Z', 'M-26 -84 L-15 -86 L-15 72 L-26 72 Z') +
      row(4, (i) => path(`M-20 ${-66 + i * 38} L-38 ${-55 + i * 38} L-20 ${-46 + i * 38} Z`, m.metal[0], 2.4) + rivet(8, -74 + i * 44)),
  );

const body = (m, wreck = '') =>
  [
    `<g transform="translate(92 0) scale(-1 1)">${track(m)}</g>`,
    group(-92, 0, track(m)),
    stack(-54, -84, 26, m) + stack(54, -84, 26, m) + stack(-38, -92, 26, m) + stack(38, -92, 26, m),
    // Arms that carry the blade.
    mirror(limb('M52 40 L66 112', m.metal[0], 13, 2.8) + limb('M52 40 L60 78', m.dark[0], 17, 2.6)),
    solid('M-62 -92 L62 -92 L70 -20 L62 76 L-62 76 L-70 -20 Z', m.hull, 3.6, 'M26 -96 L76 -96 L76 80 L30 80 Z', 'M-76 -96 L-54 -96 L-60 -20 L-54 80 L-76 80 Z',
      path('M-80 -30 L80 -30 L80 -22 L-80 -22 Z', m.hull[1], 0)),
    row(5, (i) => rivet(-46 + i * 23, -26)),
    // Engine bay; its hatch is a separate sprite.
    rect(-40, -84, 80, 52, 6, INK, 0),
    // Cab.
    solid('M-44 -14 L44 -14 L52 58 L-52 58 Z', m.hull, 3, 'M18 -20 L60 -20 L60 64 L22 64 Z', 'M-60 -16 L60 -16 L60 -9 L-60 -9 Z'),
    solid('M-41 20 L41 20 L47 52 L-47 52 Z', m.glass, 2.8, '', 'M-34 20 L-20 20 L-26 52 L-42 52 Z'),
    row(4, (i) => limb(`M${-28 + i * 18.6} 20 L${-31 + i * 20.6} 52`, m.metal[0], 3.2, 1.8)),
    slab(-26, -8, 52, 20, 4, m.trim, 2.6),
    row(4, (i) => path(`M${-20 + i * 12} -7 l6 0 l-5 18 l-6 0 Z`, m.bone[0], 0)),
    mirror(oval(56, 66, 9, 7.6, m.lamp, 2.6) + line('M52 64 L55 62', m.glow[2], 2.4)),
    wreck,
  ].join('');

const blade = (m, wreck = '') =>
  [
    // Teeth first, so the blade's lip covers their roots.
    row(9, (i) => solid(`M${-136 + i * 32} 20 L${-120 + i * 32 + (i - 4) * 1.4} 46 L${-120 + i * 32 + 16} 20 Z`, m.bone, 2.6, `M${-120 + i * 32} 16 L${-100 + i * 32} 16 L${-120 + i * 32 + (i - 4)} 48 Z`)),
    solid(
      'M-140 -34 Q0 -18 140 -34 L152 10 Q150 24 138 27 Q0 38 -138 27 Q-150 24 -152 10 Z', m.metal, 3.8,
      'M40 -40 L160 -40 L160 40 L52 40 Z', 'M-160 -40 L160 -40 L148 -24 Q0 -8 -148 -24 Z',
      // A painted snarl: red mouth and two angry eyes.
      path('M-150 6 Q0 24 150 6 L150 40 L-150 40 Z', m.trim[0], 0) + path('M40 16 L160 0 L160 40 L52 40 Z', m.trim[1], 0) +
        mirror(path('M20 -14 L78 -27 L70 -4 Q44 6 28 -2 Z', m.bone[0], 2.6) + path('M42 -18 L60 -22 L58 -8 L47 -6 Z', INK, 0)),
    ),
    mirror(line('M108 -29 L114 27', INK, 2.4) + rivet(124, -20) + rivet(134, 14) + rivet(94, -12)),
    wreck,
  ].join('');

const hatch = (m) =>
  solid('M-42 -28 L42 -28 L46 -20 L46 20 L42 28 L-42 28 L-46 20 L-46 -20 Z', m.metal, 3, 'M16 -32 L50 -32 L50 32 L20 32 Z', 'M-50 -32 L50 -32 L50 -22 L-50 -22 Z', row(3, (i) => path(`M${-46 + i * 32} 30 l12 0 l-14 -60 l-12 0 Z`, m.hull[0], 0))) +
  mirror(rivet(38, -20) + rivet(38, 20)) +
  group(0, 5, crest(m, 0.86));

/** Both leaves thrown back, cylinders glowing. */
const engine = () =>
  mirror(solid('M42 -26 L62 -34 L62 34 L42 26 Z', ALIVE.metal, 2.6, 'M52 -40 L70 -40 L70 40 L52 40 Z')) +
  hotBlock(84, 56) +
  mirror(limb('M40 -14 L48 -14 M40 2 L48 2 M40 16 L48 16', ALIVE.metal[0], 4, 1.8));

export const plow = {
  plowBody: [272, 256, body(ALIVE)],
  plowBlade: [324, 104, blade(ALIVE)],
  plowEngineClosed: [104, 80, hatch(ALIVE)],
  plowEngineOpen: [136, 80, engine()],
  plowWreck: [
    340, 312,
    group(0, -10, body(BURNT, holes([[4, -58, 34], [-60, 20, 16], [40, 30, 20]]) + cracks('M-50 -90 L-40 -70 L-48 -50 M60 0 L46 10 L52 28 M-20 -8 L-10 6 L-18 16'))) +
      group(-4, 88, blade(BURNT, cracks('M-90 -30 L-80 -10 L-92 6 L-84 30 M60 -30 L70 -8 L58 8') + holes([[96, 2, 18]])), -5),
  ],
};
