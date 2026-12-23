import { INK, MAT, group, inside, limb, line, mirror, oval, path, rect, rivet, row, slab, solid, tyre } from '../style.mjs';

/** Raider vehicles come at you, so their noses point down the screen. Wheels are part of the body. */
const { rust: RUST, leather: LEATHER, red: RED, bone: BONE, slate: SLATE, steel: STEEL, char: CHAR, skin: SKIN } = MAT;
const GLASS = ['#2b1a1d', '#1c1114', '#7d4a40'];

const wheels = (list) => list.map(([x, y, w, h]) => mirror(group(x, y, tyre(w, h)))).join('');
const lamp = (x, y, r = 4.6) => oval(x, y, r, r * 0.85, '#ffe2a8', 1.8);
const spike = (x, y, w, h, mat = STEEL) => path(`M${x - w / 2} ${y} L${x} ${y + h} L${x + w / 2} ${y} Z`, mat[0], 2) + path(`M${x} ${y + h - 3} L${x + w / 2 - 1.5} ${y + 1} L${x} ${y + 1} Z`, mat[1], 0);
/** The raiders' mark: a pale mask with two dark eyes. Reads as a face even at thumbnail size. */
export const mask = (x, y, size) =>
  group(
    x, y,
    `<g transform="scale(${size})">${
      solid('M-10 -6 Q-10 -13 0 -13 Q10 -13 10 -6 Q10 1 6 4 L5 9 L-5 9 L-6 4 Q-10 1 -10 -6 Z', BONE, 2.4 / size ** 0.5, 'M3 -14 L12 -14 L12 12 L2 12 Z') +
      oval(-4.4, -3.6, 2.9, 3.1, INK, 0) + oval(4.4, -3.6, 2.9, 3.1, INK, 0) + line('M-2 5 L-2 8.4 M2 5 L2 8.4', INK, 1.5)
    }</g>`,
  );

/** A wedge with a spiked ram on its nose: 92 wide, 124 long, like its hit box. */
const RAM_HULL = 'M-25 -60 L25 -60 Q31 -58 31 -50 L28 -14 L35 34 L-35 34 L-28 -14 L-31 -50 Q-31 -58 -25 -60 Z';
const rammer = () =>
  [
    wheels([[35, -40, 16, 34], [38, 16, 14, 28]]),
    // Twin fuel barrels and a pipe rack on the back.
    mirror(limb('M22 -50 L30 -64', STEEL[0], 5, 1.8) + oval(30.5, -65, 2.4, 2, INK, 0)),
    solid(
      RAM_HULL, RUST, 3, 'M12 -64 L40 -64 L40 40 L16 40 Z', 'M-36 -64 L-24 -64 L-22 -14 L-29 40 L-40 40 Z',
      path('M-40 -4 L40 -22 L40 -8 L-40 10 Z', LEATHER[0], 0, { opacity: 0.55 }) + path('M-28 20 L-14 16 L-10 27 L-24 30 Z', MAT.primer[1], 0),
    ),
    slab(-15, -56, 30, 26, 4, SLATE, 2.4) + row(3, (i) => rect(-10, -47 + i * 5, 20, 2.4, 1, INK, 0)),
    path('M-20 -24 L20 -24 L24 -2 Q0 4 -24 -2 Z', GLASS[0], 2.4),
    line('M-15 -20 L-18 -5', GLASS[2], 4, { opacity: 0.7 }),
    rect(-22, -13, 44, 5, 1.5, RUST[1], 1.8),
    line('M-24 6 L-27 26 M24 6 L27 26', INK, 1.6),
    mask(0, 17, 1),
    mirror(lamp(25, 30)),
    // The ram.
    row(5, (i) => spike(-34 + i * 17, 46, 14, 17)),
    solid('M-46 32 L46 32 L44 49 L-44 49 Z', RED, 2.8, 'M14 28 L50 28 L50 54 L14 54 Z', 'M-48 30 L48 30 L48 35 L-48 35 Z', row(4, (i) => path(`M${-36 + i * 21} 28 l8 0 l-8 24 l-8 0 Z`, BONE[0], 0, { opacity: 0.9 }))),
  ].join('');

/** Tall truck behind a wall of plate. The plate is its own sprite, pivoted at its middle. */
const shieldTruck = () =>
  [
    wheels([[37, -46, 16, 34], [37, -8, 16, 34], [36, 36, 14, 26]]),
    // Open bed with fuel and scrap: the soft part.
    solid('M-34 -66 L34 -66 L36 10 L-36 10 Z', RUST, 3, 'M18 -70 L40 -70 L40 14 L20 14 Z', 'M-40 -70 L-28 -70 L-29 14 L-40 14 Z'),
    rect(-25, -58, 50, 58, 3, LEATHER[1], 2.4),
    row(5, (i) => line(`M-23 ${-49 + i * 11} L23 ${-49 + i * 11}`, LEATHER[0], 2)),
    [[-11, -42], [11, -42], [-11, -18], [11, -18]].map(([x, y]) => oval(x, y + 1, 9.5, 9, RED[1], 2.2) + oval(x, y - 1.5, 8, 6.4, RED[0], 1.6) + oval(x + 2, y - 2, 1.8, 1.5, INK, 0)).join(''),
    solid('M-30 8 L30 8 L32 42 L-32 42 Z', RUST, 2.8, 'M12 4 L36 4 L36 46 L14 46 Z', 'M-34 6 L34 6 L34 11 L-34 11 Z'),
    path('M-24 28 L24 28 L26 41 L-26 41 Z', GLASS[0], 2.2) + line('M-17 31 L-19 38', GLASS[2], 3.4, { opacity: 0.7 }),
    path('M-8 12 L-8 24 M8 12 L8 24', 'none', 1.6),
    mirror(limb('M26 40 L30 54', STEEL[0], 6, 2)),
  ].join('');

const shieldPlate = (hurt) =>
  [
    solid(
      hurt ? 'M-50 -13 L-20 -15 L-14 -9 L0 -15 L49 -14 L55 -2 L50 13 L18 15 L10 8 L-6 15 L-49 14 L-55 2 Z' : 'M-49 -15 L49 -15 L55 0 L50 15 L-50 15 L-55 0 Z',
      STEEL, 3.2, 'M14 -20 L60 -20 L60 20 L18 20 Z', 'M-60 -18 L60 -18 L60 -10 L-60 -10 Z',
      row(3, (i) => path(`M${-42 + i * 34} 20 l12 0 l-9 -40 l-12 0 Z`, RUST[hurt ? 1 : 0], 0)),
    ),
    mirror(line('M17 -14 L18 14', INK, 1.8) + rivet(46, -8) + rivet(47, 8) + rivet(22, -8) + rivet(22, 8)),
    hurt ? path('M-34 -13 L-28 -3 L-33 4 L-25 13 M30 -14 L34 -4 L28 2 L33 13 M34 -4 L43 1', 'none', 2.2) + oval(-3, 1, 7, 5, INK, 0) + oval(12, -4, 3, 2.4, INK, 0) : mask(0, 1, 1.05),
  ].join('');

/** One of a pair; the winch on its side takes the end of the chain. Mirror it for the right-hand car. */
const CHAIN_HULL = 'M-20 -50 Q0 -56 20 -50 L25 -12 L23 40 Q14 52 0 52 Q-14 52 -23 40 L-25 -12 Z';
const chainCar = () =>
  [
    wheels([[28, -32, 13, 28], [27, 24, 12, 26]]),
    // Winch and drum towards the other car.
    limb('M18 0 L36 0', SLATE[0], 9, 2),
    oval(36, 0, 10, 12, STEEL[0], 2.6) + oval(35, -1.5, 6, 7.5, STEEL[1], 1.8) + oval(35, -1.5, 2, 2.4, INK, 0),
    solid(CHAIN_HULL, RUST, 3, 'M8 -60 L30 -60 L30 60 L10 60 Z', 'M-30 -54 L-18 -54 L-19 44 L-30 44 Z', rect(-5, -60, 10, 120, 0, LEATHER[0], 0)),
    slab(-13, -46, 26, 18, 3, SLATE, 2.2) + row(2, (i) => rect(-8, -38 + i * 5, 16, 2.2, 1, INK, 0)),
    path('M-17 -18 L17 -18 L19 6 Q0 11 -19 6 Z', GLASS[0], 2.4),
    solid('M-14 -16 L14 -16 L15 -5 L-15 -5 Z', RUST, 2, 'M5 -20 L20 -20 L20 0 L5 0 Z'),
    line('M-13 -1 L-14 4', GLASS[2], 3, { opacity: 0.7 }),
    mask(0, 25, 0.8),
    mirror(lamp(16, 41, 4.2)),
    limb('M-20 53 L20 53', STEEL[0], 5, 2),
  ].join('');

/** Repeats every 26 px across. */
const chainLink = () =>
  rect(-11, -7, 18, 14, 7, 'none', 0, { stroke: INK, strokeWidth: 8 }) +
  rect(-11, -7, 18, 14, 7, 'none', 0, { stroke: STEEL[0], strokeWidth: 4 }) +
  line('M-6 -7.4 L2 -7.4', STEEL[2], 1.8) +
  limb('M6 0 L18 0', STEEL[0], 4, 2) +
  line('M7 -1 L17 -1', STEEL[2], 1.4) +
  path('M-2 9 L1 16 L4 9 Z', RED[0], 1.8);

/** Flat truck with a throwing arm; `bomberArm` swings around the axle in the middle of its bed. */
const bomber = () =>
  [
    wheels([[37, -44, 16, 34], [36, 30, 14, 28]]),
    solid('M-34 -64 L34 -64 L36 8 L-36 8 Z', RUST, 3, 'M20 -70 L40 -70 L40 14 L22 14 Z', 'M-40 -70 L-29 -70 L-30 14 L-40 14 Z'),
    rect(-26, -57, 52, 58, 3, LEATHER[1], 2.4),
    // Spare bombs in the bed corners.
    [[-17, -47], [17, -47], [-17, -8]].map(([x, y]) => oval(x, y, 8.5, 8, SLATE[0], 2) + oval(x - 2.6, y - 2.8, 2.6, 2, SLATE[2], 0) + oval(x, y - 7.6, 2, 1.4, RED[2], 0)).join(''),
    mirror(limb('M22 -40 L22 -14', STEEL[0], 5, 2)),
    solid('M-29 6 L29 6 L31 44 Q18 54 0 54 Q-18 54 -31 44 Z', RUST, 2.8, 'M10 0 L36 0 L36 60 L12 60 Z', 'M-34 4 L34 4 L34 9 L-34 9 Z'),
    path('M-23 22 L23 22 L25 36 Q0 41 -25 36 Z', GLASS[0], 2.2) + line('M-17 25 L-18 33', GLASS[2], 3.4, { opacity: 0.7 }),
    path('M-14 45 L-12 50 L-8 45 L-4 51 L0 45 L4 51 L8 45 L12 50 L14 45 Z', BONE[0], 1.8),
    mirror(lamp(23, 46, 4.4)),
  ].join('');
const bomberArm = () =>
  limb('M-22 26 L22 26', SLATE[0], 6, 2.2) +
  limb('M0 28 L0 -14', LEATHER[2], 7, 2.2) +
  line('M-2 24 L-2 -12', '#b06a42', 1.8) +
  slab(-7, 24, 14, 10, 2, STEEL, 2) +
  path('M-13 -20 Q0 -36 13 -20 Q14 -6 0 -5 Q-14 -6 -13 -20 Z', LEATHER[1], 2.4) +
  oval(0, -20, 10, 9.5, SLATE[0], 2.2) + oval(-3.4, -23.4, 3, 2.4, SLATE[2], 0) + rect(-2.5, -32, 5, 4, 1, STEEL[0], 1.4);

/** A stage on wheels. The three skins are separate so they can thump. */
const drumTruck = () =>
  [
    wheels([[40, -48, 16, 34], [40, -8, 16, 34], [36, 40, 14, 26]]),
    // Horn stacks at the back.
    mirror(limb('M26 -60 L34 -74', LEATHER[2], 6, 2) + path('M27 -72 L38 -84 L45 -74 L36 -66 Z', BONE[0], 2.2)),
    solid('M-37 -66 L37 -66 L40 14 L-40 14 Z', RUST, 3, 'M20 -70 L46 -70 L46 20 L22 20 Z', 'M-46 -70 L-32 -70 L-34 20 L-46 20 Z'),
    rect(-30, -60, 60, 68, 3, LEATHER[1], 2.4),
    row(6, (i) => line(`M-28 ${-51 + i * 11} L28 ${-51 + i * 11}`, LEATHER[0], 2)),
    solid('M-28 14 L28 14 L31 46 Q0 56 -31 46 Z', RUST, 2.8, 'M10 8 L36 8 L36 60 L12 60 Z', 'M-34 12 L34 12 L34 17 L-34 17 Z'),
    path('M-22 28 L22 28 L24 41 Q0 46 -24 41 Z', GLASS[0], 2.2) + line('M-16 31 L-17 38', GLASS[2], 3.4, { opacity: 0.7 }),
    mirror(path('M17 12 L23 12 L22 22 L18 26 Z', RED[0], 1.6)),
    limb('M-27 53 L27 53', STEEL[0], 5, 2) + row(3, (i) => spike(-18 + i * 18, 54, 9, 9)),
  ].join('');
const drum = () =>
  oval(0, 4, 17, 15, LEATHER[0], 2.6) +
  row(5, (i) => line(`M${-12 + i * 6} 8 L${-10 + i * 5} 17`, BONE[1], 1.6)) +
  oval(0, -1, 17, 14, RED[0], 2.6) +
  oval(0, -1.5, 13, 10.4, BONE[0], 1.8) +
  path('M0 -9 A 8 7 0 0 1 0 6 Z', BONE[1], 0) +
  oval(0, -1.5, 5, 4.2, RED[1], 0);
/** `up`: sticks raised, or down on the skins. */
const drummer = (up) =>
  mirror(up ? limb('M9 0 L19 -7', SKIN[0], 5, 1.7) + limb('M19 -7 L23 -20', BONE[0], 2.6, 1.6) + oval(23.5, -21, 3.4, 3.2, RED[0], 1.6) : limb('M9 0 L18 7', SKIN[0], 5, 1.7) + limb('M18 7 L25 17', BONE[0], 2.6, 1.6) + oval(25.5, 18, 3.4, 3.2, RED[0], 1.6)) +
  solid('M-11 -3 Q0 -9 11 -3 L9 12 Q0 16 -9 12 Z', LEATHER, 2, 'M3 -10 L14 -10 L14 18 L3 18 Z') +
  group(0, up ? -8 : -5, mask(0, 0, 0.92) + path('M-9 -9 L-13 -17 L-5 -12 L0 -20 L5 -12 L13 -17 L9 -9 Q0 -14 -9 -9 Z', RED[0], 1.8));

export const vehicles = {
  rammerBody: [104, 140, rammer()],
  shieldTruckBody: [96, 142, shieldTruck()],
  shieldPlate: [118, 40, shieldPlate(false)],
  shieldPlateHurt: [118, 40, shieldPlate(true)],
  chainCar: [100, 122, chainCar()],
  chainLink: [48, 40, chainLink()],
  bomberBody: [98, 136, bomber()],
  bomberArm: [60, 78, bomberArm()],
  drumTruckBody: [104, 172, drumTruck()],
  drumSkin: [42, 44, drum()],
  drummerUp: [62, 62, drummer(true)],
  drummerDown: [66, 56, drummer(false)],
  /** One soft shadow for every raider vehicle, scaled to fit. */
  vehicleShadow: [112, 148, rect(-48, -66, 96, 132, 14, '#120d1a', 0, { opacity: 0.36 })],
  /** Any small vehicle after it blows up. */
  vehicleWreck: [
    104, 128,
    wheels([[36, -34, 14, 28]]) + group(-38, 28, tyre(14, 28), -24) +
      solid('M-28 -54 L-6 -58 L2 -50 L24 -56 L32 -20 L27 8 L33 40 L12 50 L4 42 L-14 52 L-32 44 L-27 4 L-34 -18 Z', CHAR, 3, 'M10 -62 L40 -62 L40 60 L14 60 Z', 'M-36 -58 L-24 -58 L-24 50 L-40 50 Z', path('M-30 14 L-8 8 L-2 26 L-26 34 Z', RUST[1], 0)) +
      path('M-18 -24 L16 -26 L20 4 L4 10 L-20 6 Z', INK, 0) +
      oval(-3, -8, 11, 8, MAT.fire[1], 0) + oval(-2, -7, 6, 4.4, MAT.fire[2], 0) +
      path('M-22 -44 L-8 -34 M16 20 L24 34 M-10 34 L2 28', 'none', 2),
  ],
};
