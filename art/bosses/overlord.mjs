import { INK, MAT, group, limb, line, mirror, oval, path, rect, rivet, row, slab, solid } from '../style.mjs';
import { ALIVE, BURNT, bigTyre, cracks, crest, holes, hotBlock, stack } from './parts.mjs';

/**
 * The Overlord: a road train you chase. It drives up the screen, so the turret car is nearest, the
 * bomb car next and the cab furthest. Its guns point back at you.
 */
const W = 118;
const tyres = (m, rows) => rows.map((y) => [-1, 1].map((s) => bigTyre(s * (W + 2), y, 34, 58, s, m)).join('')).join('');

/** Armoured flatcar both trailers share. */
const flatcar = (m, deck, wreck) =>
  [
    tyres(m, [-66, 4, 70]),
    solid('M-108 -112 L108 -112 L118 -98 L118 98 L108 112 L-108 112 L-118 98 L-118 -98 Z', m.hull, 4, 'M66 -120 L130 -120 L130 120 L72 120 Z', 'M-130 -120 L-104 -120 L-104 120 L-130 120 Z'),
    path('M-92 -98 L92 -98 L98 -90 L98 82 L92 90 L-92 90 L-98 82 L-98 -90 Z', m.deck[0], 3),
    row(9, (i) => line(`M-95 ${-80 + i * 20} L95 ${-80 + i * 20}`, m.deck[1], 3)),
    // Shield plates down both sides, with blades between.
    mirror(row(3, (i) => solid(`M106 ${-100 + i * 70} L126 ${-94 + i * 70} L126 ${-44 + i * 70} L106 ${-38 + i * 70} Z`, i === 1 ? m.trim : m.metal, 3, `M118 ${-110 + i * 70} L130 ${-110 + i * 70} L130 ${-30 + i * 70} L118 ${-30 + i * 70} Z`) + rivet(113, -86 + i * 70) + rivet(113, -52 + i * 70))),
    deck,
    // Tail wall, towards you.
    solid('M-106 92 L106 92 L112 100 L104 122 L-104 122 L-112 100 Z', m.metal, 3.4, 'M50 86 L120 86 L120 128 L56 128 Z', 'M-120 88 L120 88 L120 97 L-120 97 Z', row(6, (i) => path(`M${-104 + i * 38} 126 l15 0 l13 -40 l-15 0 Z`, m.trim[0], 0))),
    mirror(rect(82, 102, 14, 10, 3, m.glow[2], 2.2)),
    wreck,
  ].join('');

const ring = (x, y, m) => oval(x, y, 42, 40, m.metal[1], 3) + oval(x, y, 33, 31, m.dark[1], 2.4) + row(8, (i) => rivet(x + Math.cos((i * Math.PI) / 4) * 37.5, y + Math.sin((i * Math.PI) / 4) * 35.5));

const turretDeck = (m) =>
  ring(-50, 6, m) + ring(50, 6, m) +
  slab(-30, -90, 60, 34, 4, m.dark, 2.8) + row(4, (i) => rect(-24 + i * 13, -82, 8, 18, 4, m.trim[0], 1.8)) +
  mirror(slab(56, -88, 34, 26, 3, m.hull, 2.6) + line('M62 -76 L84 -76', INK, 2));

const bombDeck = (m) =>
  rect(-66, -62, 132, 112, 6, INK, 0) +
  mirror(limb('M80 -78 L80 70', m.metal[0], 8, 2.6) + row(3, (i) => slab(72, -60 + i * 54, 16, 12, 2, m.dark, 2.2))) +
  row(5, (i) => group(-56 + i * 28, -80, oval(0, 0, 11, 10, m.dark[0], 2.4) + oval(-3.4, -3.4, 3.2, 2.4, m.dark[2], 0) + rect(-2.5, -13, 5, 5, 1, m.metal[0], 1.6)));

const cab = (m, wreck = '') =>
  [
    [-84, 58].map((y) => [-1, 1].map((s) => bigTyre(s * 122, y, 42, 84, s, m)).join('')).join(''),
    // Battering nose, far end.
    solid('M-96 -138 L-60 -158 L60 -158 L96 -138 L90 -118 L-90 -118 Z', m.metal, 3.6, 'M36 -164 L100 -164 L100 -110 L42 -110 Z', 'M-100 -160 L100 -160 L100 -152 L-100 -152 Z'),
    row(5, (i) => path(`M${-60 + i * 26} -156 L${-52 + i * 26} -174 L${-44 + i * 26} -156 Z`, m.bone[i > 2 ? 1 : 0], 2.4)),
    solid('M-88 -124 L88 -124 L110 -72 L112 104 L98 122 L-98 122 L-112 104 L-110 -72 Z', m.hull, 4, 'M56 -130 L120 -130 L120 130 L70 130 Z', 'M-120 -130 L-82 -130 L-98 -70 L-98 130 L-120 130 Z'),
    // Bonnet with two rows of stacks.
    path('M-60 -116 L60 -116 L74 -66 L-74 -66 Z', m.dark[0], 3) + row(4, (i) => line(`M${-46 - i * 3} ${-106 + i * 11} L${46 + i * 3} ${-106 + i * 11}`, INK, 4)),
    mirror(stack(88, -46, 44, m) + stack(72, -40, 44, m)),
    // Control house with a wrap of glass, and the crest on its roof.
    solid('M-72 -54 L72 -54 L82 22 L-82 22 Z', m.glass, 3.2, '', 'M-64 -54 L-40 -54 L-50 -38 L-68 -38 Z'),
    solid('M-62 -40 L62 -40 L70 14 L-70 14 Z', m.trim, 3, 'M26 -46 L80 -46 L80 20 L32 20 Z', 'M-80 -42 L80 -42 L80 -34 L-80 -34 Z'),
    group(0, -8, crest(m, 1.18)),
    // Engine room facing you; its hatch is a separate sprite.
    rect(-54, 30, 108, 80, 6, INK, 0),
    mirror(slab(60, 32, 38, 34, 4, m.metal, 2.8) + slab(60, 72, 38, 38, 4, m.hull, 2.8) + rivet(68, 60) + rivet(90, 60) + limb('M70 84 L88 84 M70 96 L88 96', m.dark[0], 3, 1.6)),
    mirror(rect(74, 113, 18, 10, 3, m.glow[2], 2.4)),
    wreck,
  ].join('');

/** Points down the screen at rest; turn it around its middle to aim. */
const turret = (m, wreck = '') =>
  mirror(limb('M11 14 L11 52', m.metal[0], 9, 2.6) + line('M8.6 18 L8.6 48', m.metal[2], 2) + slab(4, 46, 14, 11, 2, m.dark, 2.4)) +
  solid('M-26 -22 L-14 -32 L14 -32 L26 -22 L28 12 L18 24 L-18 24 L-28 12 Z', m.hull, 3.2, 'M8 -36 L34 -36 L34 30 L10 30 Z', 'M-32 -30 L-18 -36 L-20 24 L-32 24 Z') +
  slab(-15, -24, 30, 22, 4, m.trim, 2.6) + rect(-10, -14, 20, 5, 2, INK, 0) +
  oval(0, 11, 9, 7.4, m.glow[1], 2.4) + oval(0, 11.4, 5, 3.8, m.glow[2], 0) +
  wreck;

const door = (m, w, h, inner = '') =>
  solid(`M${-w} ${-h} L${w} ${-h} L${w} ${h} L${-w} ${h} Z`, m.metal, 3, `M${w * 0.36} ${-h - 4} L${w + 4} ${-h - 4} L${w + 4} ${h + 4} L${w * 0.44} ${h + 4} Z`, `M${-w - 4} ${-h - 4} L${w + 4} ${-h - 4} L${w + 4} ${-h + 7} L${-w - 4} ${-h + 7} Z`, row(5, (i) => path(`M${-w - 8 + i * w * 0.52} ${h + 4} l${w * 0.18} 0 l${h * 0.7} ${-h * 2 - 8} l${-w * 0.18} 0 Z`, m.hull[0], 0))) +
  path(`M0 ${-h} L0 ${h}`, 'none', 3) + mirror(rivet(w - 8, -h + 14) + rivet(w - 8, h - 8)) + inner;

/** Live bombs, fuses lit: nose cones up, red bands. */
const bombs = () =>
  rect(-65, -56, 130, 112, 6, '#1a0f14', 3) + rect(-58, -49, 116, 98, 4, MAT.fire[1], 0, { opacity: 0.55 }) +
  mirror(solid('M66 -56 L86 -62 L86 62 L66 56 Z', MAT.steel, 2.6, 'M76 -66 L92 -66 L92 66 L76 66 Z')) +
  [-24, 24].map((y) => row(3, (i) => group(-38 + i * 38, y, solid('M-13 -10 Q-13 -22 0 -24 Q13 -22 13 -10 L13 14 Q0 20 -13 14 Z', MAT.slate, 2.6, 'M4 -26 L16 -26 L16 22 L4 22 Z', 'M-14 -20 L-8 -22 L-8 18 L-14 18 Z', rect(-14, -4, 28, 8, 0, MAT.red[0], 0) + rect(4, -4, 12, 8, 0, MAT.red[1], 0)) + oval(0, -22, 4, 3, MAT.fire[2], 1.8)))).join('');

const burst = (w, h) => rect(-w, -h, w * 2, h * 2, 6, '#160d13', 3) + holes([[-w * 0.3, 0, h * 0.8], [w * 0.4, h * 0.2, h * 0.6]]) + solid(`M${-w} ${-h} L${-w * 0.3} ${-h} L${-w * 0.55} ${-h * 0.5} L${-w * 0.7} ${h * 0.3} L${-w} ${h * 0.6} Z`, MAT.char, 2.6) + solid(`M${w} ${-h} L${w * 0.2} ${-h} L${w * 0.5} ${-h * 0.4} L${w} ${h * 0.1} Z`, MAT.char, 2.6, `M${w * 0.6} ${-h - 4} L${w + 4} ${-h - 4} L${w + 4} ${h} L${w * 0.6} ${h} Z`);

export const overlord = {
  overlordTurretCar: [300, 260, flatcar(ALIVE, turretDeck(ALIVE), '')],
  overlordTurretCarWreck: [300, 260, flatcar(BURNT, turretDeck(BURNT), holes([[-50, 6, 34], [52, 0, 30], [0, -70, 22], [10, 70, 20]]) + cracks('M-90 60 L-70 48 L-76 30 M84 -60 L70 -44 L82 -30'))],
  overlordBombCar: [300, 260, flatcar(ALIVE, bombDeck(ALIVE), '')],
  overlordBombCarWreck: [300, 260, flatcar(BURNT, bombDeck(BURNT), holes([[0, -4, 58], [-78, 62, 20], [78, -80, 20]]) + cracks('M-92 -40 L-74 -30 L-84 -10 M92 40 L74 52 L84 70'))],
  overlordCab: [312, 356, group(0, 26, cab(ALIVE))],
  overlordCabWreck: [312, 356, group(0, 26, cab(BURNT, holes([[0, 70, 44], [-60, -90, 24], [66, -20, 26], [-70, 40, 20]]) + cracks('M-30 -110 L-20 -90 L-34 -70 M40 14 L52 30 L44 46 M-20 -46 L-28 -30')))],
  overlordHitch: [44, 68, limb('M-10 -24 L-10 24 M10 -24 L10 24', MAT.steel[0], 7, 2.4) + slab(-17, -9, 34, 18, 4, MAT.slate, 2.6)],
  overlordTurret: [68, 126, turret(ALIVE)],
  overlordTurretWreck: [68, 126, turret(BURNT, holes([[2, -6, 22]]) + cracks('M-18 14 L-8 20'))],
  overlordRackClosed: [140, 120, door(ALIVE, 65, 55, group(0, 6, crest(ALIVE, 1)))],
  overlordRackOpen: [180, 134, bombs()],
  overlordRackWrecked: [140, 120, burst(65, 55)],
  overlordCoreClosed: [118, 90, door(ALIVE, 54, 40, slab(-12, -8, 24, 20, 4, MAT.red, 2.6))],
  overlordCoreOpen: [152, 96, mirror(solid('M54 -40 L72 -46 L72 46 L54 40 Z', MAT.steel, 2.6, 'M63 -50 L80 -50 L80 50 L63 50 Z')) + hotBlock(108, 80)],
  overlordCoreWrecked: [118, 90, burst(54, 40)],
};
