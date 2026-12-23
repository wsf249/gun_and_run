import { INK, MAT, group, limb, line, oval, path, rect, row, slab, solid } from '../style.mjs';

const { rust, leather, red, bone, slate, steel, char, fire } = MAT;

/** Bosses are drawn from a set of materials, so a wreck is the same drawing burnt out. */
export const ALIVE = { hull: rust, trim: red, deck: leather, bone, metal: steel, dark: slate, glass: ['#2b1a1d', '#1c1114', '#7d4a40'], glow: fire, lamp: '#ffe2a8' };
export const BURNT = { hull: char, trim: ['#5b3530', '#40272a', '#7a4a40'], deck: ['#2a2227', '#201a1f', '#3b3034'], bone: ['#8b7f78', '#6a605c', '#a79c94'], metal: ['#565a61', '#3f4248', '#74787f'], dark: ['#2f2c33', '#232027', '#454049'], glass: ['#191319', '#130e13', '#2b2229'], glow: ['#7a3a22', '#4c2620', '#a85a2a'], lamp: '#5a4a44' };

/** Holes, cracks and small fires over a wreck, placed by hand for each. */
export const holes = (list) =>
  list
    .map(([x, y, r]) =>
      group(
        x, y,
        path(`M${-r} ${-r * 0.3} L${-r * 0.4} ${-r * 0.8} L${r * 0.1} ${-r * 0.5} L${r * 0.7} ${-r * 0.8} L${r} ${r * 0.1} L${r * 0.5} ${r * 0.7} L${-r * 0.2} ${r * 0.5} L${-r * 0.8} ${r * 0.7} Z`, '#120d14', 2.4) +
          oval(0, r * 0.06, r * 0.5, r * 0.36, fire[1], 0) + oval(r * 0.05, r * 0.1, r * 0.28, r * 0.2, fire[2], 0),
      ),
    )
    .join('');
export const cracks = (d) => path(d, 'none', 2.6);

/** The raiders' mark, grown into a crest with horns and a crown of blades. */
export const crest = (m, size) =>
  `<g transform="scale(${size})">${
    [-1, 1].map((s) => `<g transform="scale(${s} 1)">${solid('M10 -8 Q28 -8 27 -30 Q40 -8 26 4 Q18 10 10 5 Z', m.bone, 2.4, 'M12 2 Q30 4 36 -14 L40 12 L10 14 Z')}</g>`).join('') +
    row(3, (i) => path(`M${-13 + i * 9} -14 L${-9 + i * 9} -32 L${-5 + i * 9} -14 Z`, m.trim[i === 2 ? 1 : 0], 2)) +
    solid('M-17 -8 Q-17 -21 0 -21 Q17 -21 17 -8 Q17 4 10 8 L9 18 L-9 18 L-10 8 Q-17 4 -17 -8 Z', m.bone, 2.6, 'M4 -24 L20 -24 L20 22 L3 22 Z') +
    path('M-13 -7 L-3 -3 Q-4 4 -9 3 Q-14 1 -13 -7 Z M13 -7 L3 -3 Q4 4 9 3 Q14 1 13 -7 Z', INK, 0) +
    path('M-2.4 8 L0 3 L2.4 8 Z', INK, 0) + line('M-5 11 L-5 17 M0 11 L0 17 M5 11 L5 17', INK, 2)
  }</g>`;

/** Heavy tyre with a spiked hub cap showing on its outer side (`side` -1 left, 1 right). */
export const bigTyre = (x, y, w, h, side, m = ALIVE) =>
  group(
    x, y,
    path(`M${side * (w / 2 - 2)} -7 L${side * (w / 2 + 9)} 0 L${side * (w / 2 - 2)} 7 Z`, m.metal[0], 2.2) +
      rect(-w / 2, -h / 2, w, h, 6, MAT.rubber[0], 2.8) +
      rect(-w / 2 + 2, -h / 2 + 3, 4, h - 6, 2, MAT.rubber[2], 0) +
      row(Math.round(h / 9), (i) => rect(-w / 2 + 1, -h / 2 + 5 + i * 9, w - 2, 3, 0, MAT.rubber[1], 0)),
  );

/** Exhaust stack leaning up the screen, mouth glowing. */
export const stack = (x, y, h, m = ALIVE) =>
  limb(`M${x} ${y} L${x} ${y - h}`, m.metal[0], 9, 2.4) + line(`M${x - 2.4} ${y - 2} L${x - 2.4} ${y - h + 2}`, m.metal[2], 2.2) + slab(x - 7, y - h * 0.5, 14, 5, 1.5, m.dark, 2) + oval(x, y - h - 2, 4.4, 3.2, INK, 0) + oval(x, y - h - 1.6, 2.6, 1.7, m.glow[0], 0);

/** What sits under every opened hatch: a hot engine block that is plainly the thing to shoot. */
export const hotBlock = (w, h, m = ALIVE) =>
  rect(-w / 2, -h / 2, w, h, 6, '#1a0f14', 2.6) +
  rect(-w / 2 + 6, -h / 2 + 6, w - 12, h - 12, 5, m.glow[1], 0) +
  rect(-w / 2 + 11, -h / 2 + 10, w - 22, h - 20, 5, m.glow[0], 0) +
  rect(-w / 2 + 18, -h / 2 + 15, w - 36, h - 30, 4, m.glow[2], 0) +
  row(3, (i) => slab(-w / 2 + 3, -h / 2 + 8 + (i * (h - 27)) / 2, w - 6, 7, 3, m.dark, 2.2));
