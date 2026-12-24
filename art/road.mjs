import { dice, inside, oval, path, rect } from './style.mjs';

/** Wide enough to reach past the screen edges where the road is narrowest. Repeats every HEIGHT. */
export const ROAD_TILE = { width: 880, height: 2048 };
const { width: W, height: H } = ROAD_TILE;
const HALF = 330;
const [LEFT, RIGHT] = [W / 2 - HALF, W / 2 + HALF];

/** One road in three palettes. `edge` picks what the roadside is made of. */
const LOOKS = {
  day: {
    ground: { base: '#cfae82', shade: '#b8946a', light: '#dfc49c', pebble: '#9c7a57' },
    tar: { base: '#5a565f', shade: '#514d57', light: '#64606a', crack: '#413d48', paint: '#cfc6b4' },
    edge: drifts,
  },
  /** The sun is low on the left: that cliff is in shade, the other one glows. */
  dusk: {
    ground: { base: '#8f6470', shade: '#75505f', light: '#a87880', pebble: '#5d3f50' },
    tar: { base: '#534b5e', shade: '#494255', light: '#60566a', crack: '#383246', paint: '#e0bfa6' },
    edge: cliffs,
  },
  night: {
    ground: { base: '#2f4148', shade: '#263640', light: '#3b5058', pebble: '#1e2b34' },
    tar: { base: '#373b4a', shade: '#2f3341', light: '#424859', crack: '#232634', paint: '#a9b3bf' },
    edge: puddles,
  },
};
export const ROAD_LOOKS = Object.keys(LOOKS);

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

function crack(d, color, x, y, length) {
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
  const stroke = (p, w) => path(p, 'none', 0, { stroke: color, strokeWidth: w, strokeLinejoin: 'round', strokeLinecap: 'round' });
  return stroke(main, 2.4) + (twigs === '' ? '' : stroke(twigs, 1.5));
}

/** Broken road edge: a wobbly line that ends where it began, so it tiles. */
function edgeLine(d, x, wobble) {
  const n = 64;
  const xs = Array.from({ length: n }, () => x + d.float(-wobble, wobble));
  return Array.from({ length: n + 1 }, (_, i) => [xs[i % n], (i * H) / n]);
}

/** Something on both sides of the road, spread along its length. `at(x, y)` counts x outwards from the road's edge. */
const alongEdges = (d, n, make) =>
  wrapped(
    Array.from({ length: n }, (_, i) => {
      const side = i % 2 === 0 ? -1 : 1;
      const y = (i * H) / n + d.float(0, 60);
      return make(side, (x, dy) => `${f(W / 2 + side * (HALF + x))} ${f(y + dy)}`);
    }).join(''),
  );

/** Sand blown over the broken edge, in low drifts that point the way the wind goes. */
function drifts(d, { ground }) {
  return alongEdges(d, 20, (_, at) => {
    // Long and flat against the edge, swelling a little onto the road.
    const [long, reach] = [d.float(70, 150), d.float(4, 34)];
    const drift = (r, l) => `M${at(30, -l)} C${at(12, -l * 0.7)} ${at(16 - r, -l * 0.55)} ${at(16 - r, -l * 0.1)} C${at(16 - r, l * 0.3)} ${at(10, l * 0.5)} ${at(30, l)} Z`;
    return path(drift(reach + 22, long), ground.shade, 0) + path(drift(reach + 14, long * 0.92), ground.base, 0);
  });
}

/** Rock steps rising away from the road, with rubble at their foot. */
function cliffs(d, { ground }) {
  const step = (x, wobble) => {
    const xs = Array.from({ length: 32 }, () => x + d.float(-wobble, wobble));
    return Array.from({ length: 33 }, (_, i) => [xs[i % 32], (i * H) / 32]);
  };
  const band = (side, line, fill) => {
    const pts = line.map(([x, y]) => `${f(W / 2 + side * (HALF + x))} ${f(y)}`).join(' L');
    const out = W / 2 + side * (W / 2 + 10);
    return path(`M${pts} L${out} ${H} L${out} 0 Z`, fill, 0);
  };
  const lit = { '-1': ['#5a3d50', '#6d4a5c', '#543849', '#664557'], 1: ['#e09a78', '#b0767a', '#d08a74', '#a06a74'] };
  return (
    [-1, 1].map((side) => [[24, 7], [34, 7], [62, 9], [72, 9]].map(([x, wobble], i) => band(side, step(x, wobble), lit[side][i])).join('')).join('') +
    alongEdges(d, 44, (side, at) => path(`M${at(8, 0)} L${at(12, -9)} L${at(20, -10)} L${at(25, 0)} L${at(18, 7)} Z`, d.pick(side < 0 ? [ground.pebble, ground.shade] : [ground.light, ground.shade]), 0, { opacity: 0.9 }))
  );
}

/** Rain standing in the ruts and along the verge. */
function puddles(d, { ground, tar }) {
  const pool = (x, y, rx, ry, dark, sky) => path(patch(d, x, y, rx, ry, 9, 0.35), dark, 0) + path(patch(d, x - rx * 0.12, y - ry * 0.12, rx * 0.72, ry * 0.62, 8, 0.4), sky, 0) + path(patch(d, x - rx * 0.25, y - ry * 0.25, rx * 0.3, ry * 0.16, 6, 0.3), '#8fa6ba', 0, { opacity: 0.55 });
  const verge = alongEdges(d, 18, (side, at) => {
    const [x, y] = at(d.float(26, 60), 0).split(' ').map(Number);
    return pool(x, y, d.float(16, 30), d.float(22, 60), ground.pebble, '#4a6272');
  });
  const road = wrapped(Array.from({ length: 13 }, (_, i) => pool(d.float(LEFT + 50, RIGHT - 50), (i * H) / 13 + d.float(0, 90), d.float(22, 48), d.float(12, 30), tar.shade, '#4a5468')).join(''));
  return verge + road;
}

export function roadTile(look) {
  const { ground: SAND, tar: TAR, edge } = LOOKS[look];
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
        many(17, () => crack(d, TAR.crack, d.float(LEFT + 20, RIGHT - 20), d.float(0, H), 7)) +
        dashes +
        sideLine(LEFT + 16) +
        sideLine(RIGHT - 16) +
        many(12, () => path(patch(d, d.float(LEFT + 60, RIGHT - 60), d.float(0, H), d.float(20, 60), d.float(5, 12)), SAND.base, 0, { opacity: 0.16 })),
    ),
  );
  return sand + path(poly(gravelL, gravelR), SAND.pebble, 0) + tarShape + tar + edge(d, LOOKS[look]);
}
