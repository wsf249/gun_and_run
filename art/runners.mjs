import { INK, MAT, group, inside, limb, line, mirror, oval, path, rect, solid } from './style.mjs';

/** Four-frame run: how far the left leg is ahead, and how high the body bobs. */
const CYCLE = [
  [1, 0],
  [0.15, -1.5],
  [-1, 0],
  [-0.15, -1.5],
];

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
  return legs(step, MAT.slate[0], MAT.rubber[0], true) + group(0, bob, top);
}

const TORSO = 'M-11 -4 Q-11 -9 -5 -9.5 L5 -9.5 Q11 -9 11 -4 L8 8 Q0 11 -8 8 Z';
const HEAD = 'M-8.4 -9 Q-8.6 -18 0 -18.2 Q8.6 -18 8.4 -9 Q7.6 -1.6 0 -1 Q-7.6 -1.6 -8.4 -9 Z';
const { rust: RUST, red: RED, bone: BONE, leather: LEATHER, steel: STEEL, skin: SKIN } = MAT;

const vest = (mat, strap) =>
  solid(TORSO, mat, 1.8, 'M4 -12 L14 -12 L14 12 L2 12 Z', 'M-12 -12 L-6 -12 L-7 12 L-14 12 Z', strap);
/** A pale painted mask: at crowd size the face is a light dot with two dark eyes. */
const face = (scarf) =>
  path(HEAD, BONE[0], 0) +
  inside(path(HEAD, '#000', 0), path('M3 -20 L10 -20 L10 2 L2 2 Z', BONE[1], 0) + (scarf && rect(-9, -5, 18, 7, 0, scarf, 0))) +
  oval(-3.4, -8.6, 2.5, 2.3, INK, 0) +
  oval(3.4, -8.6, 2.5, 2.3, INK, 0) +
  path(HEAD, 'none', 1.9);
const arm = (d) => limb(d, SKIN[0], 4.2, 1.5);

/** Mohawk and a club swung high. */
const raider = ([step]) =>
  group(-11, -6 + step * 2, limb('M0 3 L-2 -11', BONE[1], 4.2, 1.5) + oval(-2.4, -12, 3.6, 4.4, STEEL[2], 1.6), -8) +
  arm(`M10 -4 L12.5 ${2 + step * 3}`) +
  vest(RUST, line('M-8 -8 L7 7 M8 -8 L-7 7', LEATHER[1], 3)) +
  arm('M-10 -4 L-12 -5') +
  face(RED[1]) +
  path('M-3 -12 L-4.6 -18 L-2.4 -17.6 L-2.6 -23 L0.4 -20 L2.6 -23.4 L2.8 -17.8 L4.8 -18.2 L3 -12 Q0 -10.4 -3 -12 Z', RED[0], 1.7) +
  path('M-1.4 -13 L-1.6 -18 L0 -16 Z', RED[2], 0) +
  path('M1.6 -12.6 L3 -16 L2 -20 Z', RED[1], 0);

/** Horned helmet, and a wheel cover for a shield. */
const brute = ([step]) =>
  arm(`M-10 -4 L-13 ${2 - step * 3}`) +
  vest(LEATHER, line('M-10 0 L10 0', RUST[0], 3)) +
  mirror(path('M6 -14 Q13 -14 13 -23 Q18 -14 12 -9 L7 -8 Z', BONE[0], 1.7)) +
  face('') +
  solid('M-8.8 -11 Q-9 -19.5 0 -19.6 Q9 -19.5 8.8 -11 Q0 -14 -8.8 -11 Z', RUST, 1.8, 'M3 -22 L12 -22 L12 -8 L4 -8 Z') +
  group(9, 3 + step * 1.5, oval(0, 0, 8, 8, RUST[1], 1.9) + oval(-0.6, -0.8, 5, 5, STEEL[0], 1.3) + oval(-0.8, -1, 1.7, 1.7, INK, 0));

/** Red hood and a long spear. */
const hood = ([step]) =>
  limb(`M12 ${10 + step} L12.6 ${-19 + step}`, LEATHER[2], 2.4, 1.4) +
  path(`M9.6 ${-17 + step} L12.8 ${-27 + step} L16 ${-17 + step} Z`, STEEL[2], 1.5) +
  arm(`M-10 -4 L-12.5 ${2 - step * 3}`) +
  vest(RUST, path('M-12 1 L12 1 L12 5 L-12 5 Z', LEATHER[1], 0)) +
  solid('M-11 -5 Q-12 -20 0 -23 Q12 -20 11 -5 Q6 0 0 0 Q-6 0 -11 -5 Z', RED, 1.9, 'M3 -26 L14 -26 L14 2 L6 2 Z', 'M-12 -8 Q-10 -20 -1 -23 L-6 -22 Q-14 -18 -14 -4 Z') +
  solid('M-6.6 -8 Q-6.8 -15 0 -15.4 Q6.8 -15 6.6 -8 Q6 -2.6 0 -2.2 Q-6 -2.6 -6.6 -8 Z', BONE, 1.6, 'M3 -18 L10 -18 L10 0 L2 0 Z', '', oval(-2.9, -8.6, 2.3, 2.2, INK, 0) + oval(2.9, -8.6, 2.3, 2.2, INK, 0)) +
  arm('M10 -4 L12.4 -3');

/** The one that dodges: thin, bare-headed, two knives and a long red scarf that shows which way it goes. */
const leaperTop = (step, flying) =>
  path(`M-3 -6 Q-12 ${-12 - step * 2} -20 ${-10 + step * 3} L-17 ${-6 + step * 3} Q-10 -7 -2 -2 Z`, RED[2], 1.6) +
  mirror(arm(flying ? 'M8 -5 L15 -13' : `M8 -4 L13 ${step * 2}`) + (flying ? path('M13 -14 L18 -26 L18.6 -13 Z', STEEL[2], 1.5) : path(`M11.6 ${1 + step * 2} L14 ${12 + step * 2} L16 ${step * 2} Z`, STEEL[2], 1.5))) +
  solid('M-8.5 -5 Q-8 -9 -4 -9.5 L4 -9.5 Q8 -9 8.5 -5 L6 8 Q0 10 -6 8 Z', LEATHER, 1.8, 'M3 -12 L12 -12 L12 12 L2 12 Z', '', line('M-8 3 L8 -2', BONE[1], 2.4)) +
  face(RED[0]) +
  line('M-7 -13 L6 -16', RED[1], 2.6) +
  path('M-7.6 -13 Q-6 -20 2 -20 L8 -13 Q0 -16 -7.6 -13 Z', LEATHER[0], 1.6);
const leaper = ([step]) => leaperTop(step, false);

/** Wraps one kind of raider into a pose of the shared run. */
const running = (top, trousers = LEATHER[0]) => (pose) => legs(pose[0], trousers, MAT.rubber[0], false) + group(0, pose[1], top(pose));

const frames = (name, draw) => Object.fromEntries(CYCLE.map((pose, i) => [`${name}${i}`, [54, 60, draw(pose)]]));

export const runners = {
  ...frames('soldier', soldier),
  ...frames('raider', running(raider)),
  ...frames('brute', running(brute, MAT.slate[1])),
  ...frames('hood', running(hood)),
  ...frames('leaper', running(leaper, RUST[1])),
  leaperJump: [58, 64, mirror(limb('M4 6 L11 9 L8 16', RUST[1], 4.6, 1.6) + oval(8, 17.5, 3.5, 3.8, MAT.rubber[0], 1.6)) + leaperTop(1, true)],
  runnerShadow: [30, 18, oval(0, 0, 12, 6.4, '#120d1a', 0, { opacity: 0.32 })],
};
