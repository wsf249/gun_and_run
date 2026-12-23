import { INK, MAT, group, inside, limb, oval, path, rect } from './style.mjs';

/** Four-frame run: how far the left leg is ahead, and how high the body bobs. */
const CYCLE = [
  [1, 0],
  [0.15, -1.5],
  [-1, 0],
  [-0.15, -1.5],
];

const shadow = () => oval(3, 15, 11.5, 6, '#120d1a', 0, { opacity: 0.3 });

/** `away`: seen from behind (soldiers) or coming at you (raiders). */
const legs = (step, trousers, boot, away) => {
  const leg = (x, s) => {
    const y = 13 - s * 4.5 * (away ? 1 : -1);
    return limb(`M${x} 7 L${x} ${y}`, trousers, 4.6, 1.6) + oval(x, y + 1.5, 3.5, 3.8, boot, 1.6);
  };
  // The leg further up the screen goes behind the other one.
  const [a, b] = [leg(-4.2, step), leg(4.2, -step)];
  return step * (away ? 1 : -1) > 0 ? a + b : b + a;
};

function soldier([step, bob]) {
  const [TEAL, SHADE, LIGHT] = MAT.teal;
  const [WHITE, WHITE_SHADE] = MAT.white;
  const torso = 'M-10.5 -3 Q-11 -9 -5 -9.5 L5 -9.5 Q11 -9 10.5 -3 L8 8 Q0 11 -8 8 Z';
  const helmet = 'M-8.6 -10 Q-8.8 -20 0 -20.2 Q8.8 -20 8.6 -10 Q8 -4.4 0 -4.2 Q-8 -4.4 -8.6 -10 Z';
  const top =
    // Rifle held up and ahead, in both hands.
    limb('M9 -6 L9.6 -21', MAT.slate[0], 3, 1.5) +
    rect(7.2, -15, 5, 9, 1.2, MAT.steel[0], 1.4) +
    limb(`M-9 -3 L-10.5 ${1 - step * 3}`, SHADE, 4.2, 1.5) +
    path(torso, TEAL, 0) +
    inside(path(torso, '#000', 0), path('M4 -12 L14 -12 L14 12 L3 12 Z', SHADE, 0) + path('M-12 -12 L-6 -12 L-8 12 L-14 12 Z', LIGHT, 0)) +
    path(torso, 'none', 1.8) +
    limb('M9 -3 L10 -8', TEAL, 4.2, 1.5) +
    // Pack with a rolled blanket.
    rect(-6, -3, 12, 10, 2.5, MAT.tealDark[0], 1.7) +
    rect(-7, 4.2, 14, 4.4, 2.2, WHITE, 1.5) +
    path('M-3 4.4 L-3 8.4 M3 4.4 L3 8.4', 'none', 1.1) +
    // Scarf tail streaming back.
    path(`M-5 -5 Q-11 ${-3 + step} -13 ${3 - step * 2} L-9 ${4 - step * 2} Q-7 0 -2 -3 Z`, LIGHT, 1.4) +
    path(helmet, WHITE, 0) +
    inside(path(helmet, '#000', 0), path('M3 -22 L12 -22 L12 -2 L1 -2 Q6 -10 3 -22 Z', WHITE_SHADE, 0) + rect(-2.4, -22, 4.8, 20, 0, TEAL, 0) + rect(-10, -7.4, 20, 5, 0, MAT.slate[0], 0)) +
    path(helmet, 'none', 1.9);
  return shadow() + legs(step, MAT.slate[0], MAT.rubber[0], true) + group(0, bob, top);
}

function raider([step, bob]) {
  const [RUST, SHADE, LIGHT] = MAT.rust;
  const [RED, RED_SHADE, RED_LIGHT] = MAT.red;
  const [BONE, BONE_SHADE] = MAT.bone;
  const torso = 'M-11 -4 Q-11 -9 -5 -9.5 L5 -9.5 Q11 -9 11 -4 L8 8 Q0 11 -8 8 Z';
  const head = 'M-8.4 -9 Q-8.6 -18 0 -18.2 Q8.6 -18 8.4 -9 Q7.6 -1.6 0 -1 Q-7.6 -1.6 -8.4 -9 Z';
  const top =
    // Club swung high on one side.
    group(-11, -6 + step * 2, limb('M0 3 L-2 -11', MAT.bone[1], 4.2, 1.5) + oval(-2.4, -12, 3.6, 4.4, MAT.steel[2], 1.6), -8) +
    limb(`M10 -4 L12.5 ${2 + step * 3}`, MAT.skin[0], 4.2, 1.5) +
    path(torso, RUST, 0) +
    inside(path(torso, '#000', 0), path('M4 -12 L14 -12 L14 12 L2 12 Z', SHADE, 0) + path('M-12 -12 L-6 -12 L-7 12 L-14 12 Z', LIGHT, 0)) +
    path('M-8 -8 L7 7 M8 -8 L-7 7', 'none', 0, { stroke: MAT.leather[1], strokeWidth: 3 }) +
    path(torso, 'none', 1.8) +
    limb('M-10 -4 L-12 -5', MAT.skin[0], 4.2, 1.5) +
    // A pale painted mask: at crowd size the face is a light dot with two dark eyes.
    path(head, BONE, 0) +
    inside(path(head, '#000', 0), path('M3 -20 L10 -20 L10 2 L2 2 Z', BONE_SHADE, 0) + rect(-9, -5, 18, 7, 0, RED_SHADE, 0)) +
    oval(-3.4, -8.6, 2.5, 2.3, INK, 0) +
    oval(3.4, -8.6, 2.5, 2.3, INK, 0) +
    path(head, 'none', 1.9) +
    // Mohawk.
    path('M-3 -12 L-4.6 -18 L-2.4 -17.6 L-2.6 -23 L0.4 -20 L2.6 -23.4 L2.8 -17.8 L4.8 -18.2 L3 -12 Q0 -10.4 -3 -12 Z', RED, 1.7) +
    path('M-1.4 -13 L-1.6 -18 L0 -16 Z', RED_LIGHT, 0) +
    path('M1.6 -12.6 L3 -16 L2 -20 Z', RED_SHADE, 0);
  return shadow() + legs(step, MAT.leather[0], MAT.rubber[0], false) + group(0, bob, top);
}

const frames = (name, draw) => Object.fromEntries(CYCLE.map((pose, i) => [`${name}${i}`, [54, 56, draw(pose)]]));

export const runners = { ...frames('soldier', soldier), ...frames('raider', raider) };
