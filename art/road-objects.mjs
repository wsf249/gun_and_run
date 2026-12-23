import { INK, MAT, group, inside, limb, line, mirror, oval, path, rect, rivet, row, slab, solid, tyre } from './style.mjs';

/** Things that stand on the road: gates, crates, barricades and hazards. */
const { slate: SLATE, steel: STEEL, purple: PURPLE, rust: RUST, red: RED, leather: LEATHER, yellow: YELLOW, char: CHAR } = MAT;

/** Half a gate is half the road. Its panel sits between the posts and takes the tint of its value. */
const [GW, GH] = [330, 104];
const clipToPanel = (inner) => inside(rect(-GW / 2, -GH / 2, GW, GH, 0, '#000', 0), rect(-GW / 2, -GH / 2, GW, GH, 0, '#ffffff', 0) + inner);
const SOFT = '#dcdcdc';
/**
 * Tint works by multiplying, so panels are white with grey patterns, one per kind of gate. Panels and
 * lights are kept at half size, being plain shapes that the view stretches.
 */
const panels = {
  gatePanelGood: row(5, (i) => [-52, 0, 52].map((y) => path(`M${-157 + i * 66} ${y + 24} l25 -24 l25 24 l0 20 l-25 -24 l-25 24 Z`, SOFT, 0)).join('')),
  gatePanelBad: row(9, (i) => path(`M${-210 + i * 48} -60 l24 0 l-40 120 l-24 0 Z`, SOFT, 0)),
  gatePanelNeutral: '',
  gatePanelTimes: row(12, (i) => { const a = (i * Math.PI) / 6; const p = (t) => `${(Math.cos(t) * 230).toFixed(1)} ${(Math.sin(t) * 230).toFixed(1)}`; return path(`M0 0 L${p(a)} L${p(a + Math.PI / 12)} Z`, '#bdbdbd', 0); }) + oval(0, 0, 70, 46, '#ffffff', 0),
};
const post = () =>
  slab(-10, -62, 20, 116, 4, SLATE, 2.8) +
  rect(-14, 44, 28, 16, 4, STEEL[0], 2.6) + rect(-14, 44, 28, 5, 3, STEEL[2], 0) +
  rect(-6, -26, 12, 58, 2, SLATE[1], 1.6);
/** Posts at both ends and a beam across the top. Drawn over the panel. */
const gateFrame = () =>
  slab(-152, -62, 304, 15, 3, SLATE, 2.8) + row(7, (i) => rivet(-132 + i * 44, -53)) + mirror(group(154, 0, post()));
/** Lamps on the beam and posts, white so they can take the gate's colour. */
const gateLights = () =>
  rect(-138, -45, 276, 5, 2.5, '#ffffff', 0) + mirror(rect(150, -22, 8, 50, 3, '#ffffff', 0) + oval(154, -55, 5, 4, '#ffffff', 0));

/** Hit box 108 × 92. The dark plate in the middle is where the number goes. */
const CRACKS = [
  'M-50 2 L-38 -8 L-42 -22 L-26 -30 L-30 -43 M-26 -30 L-8 -26 L0 -36',
  'M50 -14 L38 -4 L43 10 L33 22 L38 40 M33 22 L16 26 L8 40 M38 -4 L36 -22',
  'M-46 40 L-34 28 L-42 14 M-34 28 L-18 31 L-12 42 M18 -44 L22 -32 L14 -24',
];
const crate = (stage) => {
  const light = CRACKS.slice(0, stage).map((d) => path(d, 'none', 0, { stroke: INK, strokeWidth: 8, strokeLinejoin: 'round', strokeLinecap: 'round' }) + line(d, '#ffffff', 3.6)).join('');
  return (
    solid('M-54 -46 L54 -46 L54 42 Q54 46 50 46 L-50 46 Q-54 46 -54 42 Z', PURPLE, 3.4, 'M26 -50 L60 -50 L60 50 L30 50 Z', 'M-60 -50 L-45 -50 L-45 50 L-60 50 Z',
      // Lid above, front face below.
      rect(-60, -50, 120, 26, 0, PURPLE[2], 0, { opacity: 0.55 }) + rect(-60, 24, 120, 30, 0, PURPLE[1], 0, { opacity: 0.55 })) +
    path('M-53 -24 L53 -24 M-53 25 L53 25', 'none', 2) +
    // Steel straps and corners.
    mirror(rect(27, -46, 10, 92, 0, SLATE[0], 2) + rect(27, -46, 4, 92, 0, SLATE[2], 0)) +
    mirror(solid('M54 -46 L38 -46 L38 -40 L48 -30 L54 -30 Z', STEEL, 2.2) + solid('M54 46 L38 46 L38 40 L48 30 L54 30 Z', STEEL, 2.2, 'M38 30 L60 30 L60 50 L38 50 Z')) +
    light +
    rect(-32, -17, 64, 35, 7, '#241c3d', 2.6) + (stage < 3 ? '' : line('M-32 -4 L-24 0 L-32 7 M32 -8 L25 -2', PURPLE[2], 2))
  );
};

/** Each fills an eighth of the road, 82 wide, and stands in a crooked line with its neighbours. */
const barricadeShadow = rect(-41, 6, 84, 20, 6, '#120d1a', 0, { opacity: 0.32 });
const barricadeSpikes = () =>
  barricadeShadow +
  row(3, (i) => solid(`M${-34 + i * 26} -6 L${-26 + i * 26} -30 L${-18 + i * 26} -6 Z`, STEEL, 2, `M${-26 + i * 26} -32 L${-14 + i * 26} -4 L${-26 + i * 26} -4 Z`)) +
  mirror(limb('M30 -14 L30 20', LEATHER[2], 6, 2)) +
  solid('M-41 -12 L41 -9 L41 3 L-41 1 Z', RUST, 2.4, 'M12 -14 L44 -14 L44 6 L12 6 Z', 'M-44 -14 L44 -11 L44 -8 L-44 -10 Z') +
  solid('M-41 5 L41 3 L41 16 L-41 18 Z', LEATHER, 2.4, 'M12 0 L44 0 L44 20 L12 20 Z', '', row(3, (i) => path(`M${-32 + i * 26} 20 l9 0 l7 -18 l-9 0 Z`, RED[0], 0))) +
  mirror(rivet(30, -4) + rivet(30, 11));
const barricadeTyres = () =>
  barricadeShadow +
  [[-26, 4], [26, 4], [0, 6]].map(([x, y]) => oval(x, y + 5, 16, 13, MAT.rubber[1], 2.4) + oval(x, y, 16, 13, MAT.rubber[0], 2.4) + oval(x - 1, y - 1.4, 11.6, 9, MAT.rubber[2], 0) + oval(x, y, 7, 5.4, INK, 0)).join('') +
  [[-13, -9], [13, -9]].map(([x, y]) => oval(x, y + 5, 16, 13, MAT.rubber[1], 2.4) + oval(x, y, 16, 13, RED[1], 2.4) + oval(x - 1, y - 1.4, 11.6, 9, RED[0], 0) + oval(x, y, 7, 5.4, INK, 0)).join('') +
  limb('M-36 -24 L-30 20', LEATHER[2], 5, 2) + path('M-37 -26 L-20 -22 L-36 -13 Z', RUST[0], 2);

/** The weak spot of a line: a sagging, split plank between two green lamps, 144 wide. The middle is all but open. */
const weakPlank = (x, d, turn) => group(x, -2, solid(d, LEATHER, 2.4, 'M-40 2 L40 2 L40 14 L-40 14 Z', 'M-40 -12 L40 -12 L40 -7 L-40 -7 Z'), turn);
const barricadeWeak = () =>
  rect(-64, -24, 128, 48, 4, '#22c55e', 0, { opacity: 0.5 }) + rect(-64, 16, 128, 8, 0, '#86efac', 0, { opacity: 0.85 }) +
  row(3, (i) => path(`M${-52 + i * 36} 10 l16 -20 l16 20 l0 -11 l-16 -20 l-16 20 Z`, '#86efac', 0, { opacity: 0.8 })) +
  weakPlank(-46, 'M-24 -8 L14 -8 L8 -2 L20 1 L9 8 L-24 8 Z', 13) + weakPlank(46, 'M24 -8 L-10 -8 L-18 -3 L-7 0 L-15 8 L24 8 Z', -13) +
  mirror(slab(60, -28, 13, 52, 3, SLATE, 2.6) + oval(66.5, -29, 8.5, 8.5, MAT.green[0], 2.6) + oval(64.5, -31.5, 3.2, 2.6, MAT.green[2], 0));

/** A car that lost, slewed across a lane. */
const wreck = () => {
  const hull = 'M-24 -56 L10 -60 L27 -50 L31 -14 L27 22 L33 48 L18 60 L-12 57 L-28 60 L-33 30 L-28 0 L-34 -28 Z';
  return group(
    0, 0,
    group(-35, -34, tyre(13, 27), -12) + group(37, 34, tyre(13, 27), 16) +
      solid(hull, CHAR, 3.2, 'M8 -66 L50 -66 L50 66 L10 66 Q20 0 8 -66 Z', 'M-50 -60 L-20 -60 L-23 60 L-50 60 Z', path('M-40 32 L-6 38 L-10 70 L-46 70 Z', RUST[1], 0) + path('M4 -66 L40 -60 L40 -34 L14 -40 Z', RUST[0], 0)) +
      slab(-14, -50, 25, 21, 3, MAT.rubber, 2.2) + row(3, (i) => line(`M-8 ${-41 + i * 5} L6 ${-41 + i * 5}`, INK, 2.4)) +
      path('M-22 -18 Q0 -24 22 -18 L24 18 Q0 25 -24 18 Z', INK, 2.4) + solid('M-14 -8 L15 -10 L17 10 L-16 12 Z', CHAR, 2, 'M4 -14 L20 -14 L20 16 L4 16 Z') +
      path('M-24 -44 L-18 -32 L-23 -24 M18 30 L10 40 L18 50 M-8 28 L-14 44', 'none', 2) +
      path('M32 -8 L56 -20 L58 -14 L34 4 Z', CHAR[0], 2.4) +
      // Someone tied warning tape across it.
      limb('M-33 26 L31 17', YELLOW[0], 6, 2) + row(5, (i) => line(`M${-26 + i * 12} ${27.5 - i * 1.7} L${-22 + i * 12} ${22 - i * 1.7}`, INK, 4)),
    -24,
  );
};
const mine = (lit) =>
  row(8, (i) => group(0, 0, path('M-3.5 -16 L0 -24 L3.5 -16 Z', STEEL[0], 2), i * 45)) +
  oval(0, 2, 18, 17, SLATE[1], 2.6) + oval(0, 0, 18, 16, SLATE[0], 2.6) +
  path('M-14 -7 Q-8 -14 2 -13', 'none', 0, { stroke: SLATE[2], strokeWidth: 3, strokeLinecap: 'round' }) +
  oval(0, 0, 8, 7, lit ? RED[2] : RED[1], 2.2) + (lit ? oval(-1.4, -1.4, 3.4, 2.8, '#ffffff', 0) : oval(-2, -2, 2, 1.6, RED[0], 0));
/** Repeats every 96 px to wall off part of the road. */
const barrier = (lit) =>
  solid('M-48 -10 L48 -10 L48 22 L-48 22 Z', ['#a8a39a', '#837d76', '#cfc9bc'], 3, 'M-50 8 L50 8 L50 26 L-50 26 Z', 'M-50 -12 L50 -12 L50 -6 L-50 -6 Z') +
  inside(rect(-48, -6, 96, 14, 0, '#000', 0), rect(-48, -6, 96, 14, 0, YELLOW[0], 0) + row(5, (i) => path(`M${-52 + i * 24} 10 l12 0 l12 -20 l-12 0 Z`, INK, 0))) +
  path('M-48 -6 L48 -6 M-48 8 L48 8', 'none', 1.8) +
  mirror(rect(27, -20, 14, 11, 3, SLATE[0], 2.2) + oval(34, -20, 6.5, 6, lit ? YELLOW[2] : YELLOW[1], 2.2));

export const roadObjects = {
  ...Object.fromEntries(Object.entries(panels).map(([name, inner]) => [name, [GW / 2, GH / 2, `<g transform="scale(.5)">${clipToPanel(inner)}</g>`]])),
  gateFrame: [340, 132, gateFrame()],
  gateLights: [170, 66, `<g transform="scale(.5)">${gateLights()}</g>`],
  ...Object.fromEntries([0, 1, 2, 3].map((stage) => [`crate${stage}`, [116, 100, crate(stage)]])),
  crateShadow: [124, 104, rect(-59, -49, 118, 98, 8, '#120d1a', 0, { opacity: 0.36 })],
  barricadeSpikes: [90, 66, barricadeSpikes()],
  barricadeTyres: [90, 66, barricadeTyres()],
  barricadeWeak: [160, 84, barricadeWeak()],
  roadWreck: [140, 144, wreck()],
  mine: [56, 56, mine(false)],
  mineLit: [56, 56, mine(true)],
  barrier: [102, 56, barrier(false)],
  barrierLit: [102, 56, barrier(true)],
};
