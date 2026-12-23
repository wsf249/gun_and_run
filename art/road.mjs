import { INK, MAT, dice, group, inside, limb, oval, path, rect } from './style.mjs';

/** Wide enough to reach past the screen edges where the road is narrowest. Repeats every HEIGHT. */
export const ROAD_TILE = { width: 880, height: 2048 };
const { width: W, height: H } = ROAD_TILE;
const HALF = 330;
const [LEFT, RIGHT] = [W / 2 - HALF, W / 2 + HALF];

const SAND = { base: '#cfae82', shade: '#b8946a', light: '#dfc49c', pebble: '#9c7a57' };
const TAR = { base: '#5a565f', shade: '#514d57', light: '#64606a', crack: '#413d48', paint: '#cfc6b4' };

const f = (n) => n.toFixed(1);

/** Drawn three times, one tile apart, so nothing is cut at the seam. */
const wrapped = (inner) => [-H, 0, H].map((y) => `<g transform="translate(0 ${y})">${inner}</g>`).join('');

/** A flat, irregular patch. */
function patch(d, x, y, rx, ry, points = 9, rough = 0.28) {
  const at = Array.from({ length: points }, (_, i) => {
    const a = (i / points) * Math.PI * 2;
    const r = 1 - d.next() * rough;
    return [x + Math.cos(a) * rx * r, y + Math.sin(a) * ry * r];
  });
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const start = mid(at[points - 1], at[0]);
  return `M${f(start[0])} ${f(start[1])} ${at
    .map((p, i) => {
      const m = mid(p, at[(i + 1) % points]);
      return `Q${f(p[0])} ${f(p[1])} ${f(m[0])} ${f(m[1])}`;
    })
    .join(' ')} Z`;
}

function crack(d, x, y, length) {
  let [px, py, angle] = [x, y, d.float(0, Math.PI * 2)];
  let main = `M${f(px)} ${f(py)}`;
  let twigs = '';
  for (let i = 0; i < length; i++) {
    angle += d.float(-0.7, 0.7);
    px += Math.cos(angle) * d.float(10, 22);
    py += Math.sin(angle) * d.float(10, 22);
    main += ` L${f(px)} ${f(py)}`;
    if (d.next() < 0.4) twigs += `M${f(px)} ${f(py)} l${f(d.float(-16, 16))} ${f(d.float(-16, 16))} `;
  }
  const stroke = (p, w) => path(p, 'none', 0, { stroke: TAR.crack, strokeWidth: w, strokeLinejoin: 'round', strokeLinecap: 'round' });
  return stroke(main, 2.4) + (twigs === '' ? '' : stroke(twigs, 1.5));
}

/** Broken road edge: a wobbly line that ends where it began, so it tiles. */
function edgeLine(d, x, wobble) {
  const n = 64;
  const xs = Array.from({ length: n }, () => x + d.float(-wobble, wobble));
  return Array.from({ length: n + 1 }, (_, i) => [xs[i % n], (i * H) / n]);
}

export function roadTile() {
  const d = dice(20);
  const poly = (l, r) => `M${l.map(([x, y]) => `${f(x)} ${f(y)}`).join(' L')} L${[...r].reverse().map(([x, y]) => `${f(x)} ${f(y)}`).join(' L')} Z`;
  const many = (n, make) => Array.from({ length: n }, (_, i) => make(i)).join('');
  const roadside = () => (d.next() < 0.5 ? d.float(0, LEFT - 6) : d.float(RIGHT + 6, W));

  const sand =
    rect(0, 0, W, H, 0, SAND.base, 0) +
    wrapped(
      many(32, () => path(patch(d, roadside(), d.float(0, H), d.float(30, 70), d.float(24, 60)), d.pick([SAND.shade, SAND.light]), 0, { opacity: 0.55 })) +
        many(190, () => oval(roadside(), d.float(0, H), d.float(1.2, 3.6), d.float(1, 2.6), d.pick([SAND.pebble, SAND.light, SAND.shade]), 0)),
    );

  const [gravelL, gravelR] = [edgeLine(d, LEFT - 9, 6), edgeLine(d, RIGHT + 9, 6)];
  const [tarL, tarR] = [edgeLine(d, LEFT, 3.5), edgeLine(d, RIGHT, 3.5)];
  const tarShape = path(poly(tarL, tarR), TAR.base, 0);

  const lanes = [W / 2 - HALF / 3, W / 2 + HALF / 3];
  const dashes = lanes
    .map((x) =>
      many(16, (i) => {
        const y = i * 128 + 20;
        const chips = many(5, () => path(patch(d, x + d.float(-5, 5), y + d.float(0, 58), d.float(1.5, 3.5), d.float(2, 6), 6), TAR.base, 0));
        return rect(x - 4, y, 8, 58, 1.5, TAR.paint, 0, { opacity: 0.62 }) + chips;
      }),
    )
    .join('');
  const sideLine = (x) =>
    many(32, (i) => (d.next() < 0.22 ? '' : rect(x - 2.5, i * 64 + d.float(0, 5), 5, 64 - d.float(4, 14), 1, TAR.paint, 0, { opacity: 0.5 })));
  // Tyre marks swerve but come back to where they started.
  const skid = (x, y, sway, len) =>
    [0, 44]
      .map((off) =>
        path(`M${x + off} ${y} C${x + off} ${y + len * 0.3} ${x + off + sway} ${y + len * 0.4} ${x + off + sway} ${y + len}`, 'none', 0, {
          stroke: TAR.crack, strokeWidth: 8, opacity: 0.3, strokeLinecap: 'round',
        }),
      )
      .join('');

  const tar = inside(
    path(poly(tarL, tarR), '#000', 0),
    wrapped(
      many(38, () => path(patch(d, d.float(LEFT, RIGHT), d.float(0, H), d.float(35, 95), d.float(30, 90)), d.pick([TAR.shade, TAR.light]), 0, { opacity: 0.6 })) +
        many(220, () => oval(d.float(LEFT, RIGHT), d.float(0, H), d.float(0.8, 1.8), d.float(0.8, 1.6), d.pick([TAR.light, TAR.crack]), 0)) +
        skid(250, 120, 70, 330) +
        skid(560, 900, -60, 260) +
        skid(330, 1500, -80, 380) +
        many(17, () => crack(d, d.float(LEFT + 20, RIGHT - 20), d.float(0, H), 7)) +
        dashes +
        sideLine(LEFT + 16) +
        sideLine(RIGHT - 16) +
        many(12, () => path(patch(d, d.float(LEFT + 60, RIGHT - 60), d.float(0, H), d.float(20, 60), d.float(5, 12)), SAND.base, 0, { opacity: 0.16 })),
    ),
  );
  // Sand blown over the broken edge, in low drifts that point the way the wind goes.
  const drifts = wrapped(
    many(20, (i) => {
      // Long and flat against the edge, swelling a little onto the road.
      const side = i % 2 === 0 ? -1 : 1;
      const [y, long, reach] = [(i * H) / 20 + d.float(0, 60), d.float(70, 150), d.float(4, 34)];
      const at = (px, py) => `${f(W / 2 + side * (HALF + 16 - px))} ${f(y + py)}`;
      const drift = (r, l) =>
`M${at(-14, -l)} C${at(4, -l * 0.7)} ${at(r, -l * 0.55)} ${at(r, -l * 0.1)} C${at(r, l * 0.3)} ${at(6, l * 0.5)} ${at(-14, l)} Z`;
      return path(drift(reach + 22, long), SAND.shade, 0) + path(drift(reach + 14, long * 0.92), SAND.base, 0);
    }),
  );
  return sand + path(poly(gravelL, gravelR), SAND.pebble, 0) + tarShape + tar + drifts;
}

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
    .map(([x, y]) => group(x, y, oval(0, 0, 15, 14, MAT.rubber[0], 2.4) + oval(-1, -1.5, 11, 10, MAT.rubber[2], 0) + oval(0, 0, 6.5, 6, SAND.shade, 2)))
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
    path('M-42 46 Q-36 26 -16 28 Q-4 24 4 34 Q22 26 40 44 Q44 56 20 57 Q-20 60 -42 46 Z', SAND.base, 0) + path('M-16 28 Q-4 24 4 34 Q22 26 40 44', 'none', 0, { stroke: SAND.light, strokeWidth: 3, strokeLinecap: 'round' })
  );
};
const sign = () =>
  ground(24, 6, 12, 38) +
  limb('M0 38 L0 -4', WRECK[0], 5, 2.2) +
  group(0, -16, rect(-26, -15, 52, 28, 4, MAT.bone[0], 2.6) + rect(-26, 6, 52, 7, 3, MAT.bone[1], 0) + path('M-14 -1 L10 -1 M4 -8 L12 -1 L4 6', 'none', 4) + oval(-19, -9, 1.5, 1.5, INK, 0) + oval(19, 7, 1.5, 1.5, INK, 0), -5);

export const props = {
  cactus: [72, 100, cactus()],
  rock: [84, 60, rock()],
  tyres: [76, 66, tyres()],
  bones: [72, 52, bones()],
  wreck: [96, 124, wreck()],
  sign: [76, 100, sign()],
  puff: [40, 40, oval(0, 0, 18, 18, '#ffffff', 0) ],
};
