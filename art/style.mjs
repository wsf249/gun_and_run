/**
 * The shared look: flat colour, one darker shade, one lighter shade, a chunky dark outline, light
 * from the top left. Coordinates are logical pixels with 0,0 in the middle of each sprite.
 */
export const INK = '#1d1820';

/** Each material is [base, shade, light]. */
export const MAT = {
  teal: ['#27bfae', '#158276', '#6fe9d8'],
  tealDark: ['#176d68', '#0f4a49', '#2a958c'],
  white: ['#eef7f3', '#b5cbc9', '#ffffff'],
  slate: ['#3b4550', '#272e38', '#5b6977'],
  steel: ['#8d9aa6', '#5d6874', '#c7d1d8'],
  rubber: ['#2d2a31', '#1d1a21', '#4a4650'],
  glass: ['#17323b', '#0e2028', '#5fb4bd'],
  primer: ['#7d8c8c', '#596767', '#a3b1ae'],
  rust: ['#dd6130', '#a33c1c', '#f59a62'],
  leather: ['#63301f', '#421d14', '#8a4a2f'],
  red: ['#d92c2c', '#971a22', '#ff6a55'],
  skin: ['#d99a6c', '#a86a45', '#f0bd92'],
  bone: ['#ecdcc0', '#bfa585', '#fff6e4'],
};

const attrs = (o) =>
  Object.entries(o)
    .map(([k, v]) => ` ${k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}="${v}"`)
    .join('');

const line = (w) => (w > 0 ? { stroke: INK, strokeWidth: w, strokeLinejoin: 'round', strokeLinecap: 'round' } : {});

export const rect = (x, y, w, h, r, fill, ink = 2, more = {}) =>
  `<rect${attrs({ x, y, width: w, height: h, rx: r, fill, ...line(ink), ...more })}/>`;

export const oval = (x, y, rx, ry, fill, ink = 2, more = {}) =>
  `<ellipse${attrs({ cx: x, cy: y, rx, ry, fill, ...line(ink), ...more })}/>`;

export const path = (d, fill, ink = 2, more = {}) => `<path${attrs({ d, fill, ...line(ink), ...more })}/>`;

/** An open stroke with an ink edge around it, for limbs, pipes and barrels. */
export const limb = (d, color, width, ink = 2) =>
  `<path${attrs({ d, fill: 'none', stroke: INK, strokeWidth: width + ink * 2, strokeLinecap: 'round', strokeLinejoin: 'round' })}/>` +
  `<path${attrs({ d, fill: 'none', stroke: color, strokeWidth: width, strokeLinecap: 'round', strokeLinejoin: 'round' })}/>`;

export const group = (x, y, inner, turn = 0, more = '') =>
  `<g transform="translate(${x} ${y}) rotate(${turn})"${more}>${inner}</g>`;

export const mirror = (inner) => `${inner}<g transform="scale(-1 1)">${inner}</g>`;

/** Draws `inner` only where `shape` is; how shading stays inside the outline. */
let clips = 0;
export const inside = (shape, inner) => {
  clips += 1;
  return `<clipPath id="c${clips}">${shape}</clipPath><g clip-path="url(#c${clips})">${inner}</g>`;
};

/** Small repeatable generator, so the same script always draws the same picture. */
export function dice(seed) {
  let s = seed >>> 0;
  const next = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return { next, float: (a, b) => a + (b - a) * next(), pick: (list) => list[Math.floor(next() * list.length)] };
}
