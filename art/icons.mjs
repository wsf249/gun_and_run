import { INK, MAT, group, limb, line, mirror, oval, path, rect, row, slab, solid } from './style.mjs';
import { shots } from './shots.mjs';

/** 64 × 64 with a little room around it, made to be read at 40 CSS px: one thing each, thick lines, nothing small. */
const { teal: TEAL, white: WHITE, slate: SLATE, steel: STEEL, red: RED, bone: BONE, green: GREEN, purple: PURPLE, fire: FIRE, rust: RUST } = MAT;
const INKED = 3.2;
const scaled = (x, y, size, inner, turn = 0) => group(x, y, `<g transform="scale(${size})">${inner}</g>`, turn);
/** Reuses a drawing from the game. */
const shot = (name, x, y, size, turn = 0) => scaled(x, y, size, shots[name][2], turn);

const helmet = (x, y, size = 1) =>
  scaled(x, y, size,
    solid('M-15 12 Q-20 28 -22 30 L22 30 Q20 28 15 12 Z', TEAL, INKED, 'M6 8 L24 8 L24 34 L4 34 Z') +
    solid('M-17 8 Q-18 -20 0 -20.5 Q18 -20 17 8 Q16 18 0 18.5 Q-16 18 -17 8 Z', WHITE, INKED, 'M6 -24 L22 -24 L22 22 L3 22 Q12 4 6 -24 Z', '', rect(-5, -24, 10, 46, 0, TEAL[0], 0) + rect(-20, 1, 40, 9, 0, SLATE[0], 0)));
const skull = (x, y, size = 1) =>
  scaled(x, y, size,
    solid('M-17 -4 Q-17 -20 0 -20 Q17 -20 17 -4 Q17 5 10 9 L9 18 L-9 18 L-10 9 Q-17 5 -17 -4 Z', BONE, INKED, 'M4 -24 L22 -24 L22 22 L3 22 Z') +
    oval(-7, -3, 4.8, 5.2, INK, 0) + oval(7, -3, 4.8, 5.2, INK, 0) + line('M-3.4 11 L-3.4 17 M3.4 11 L3.4 17', INK, 2.4));
const plus = (x, y, r, mat, w = r * 0.72) => {
  const p = (k) => `M${-w / 2} ${-r} h${w} v${r - w / 2} h${r - w / 2} v${w} h${-(r - w / 2)} v${r - w / 2} h${-w} v${-(r - w / 2)} h${-(r - w / 2)} v${-w} h${r - w / 2} Z`;
  return group(x, y, solid(p(), mat, 2.8, `M${w * 0.1} ${-r - 2} L${r + 2} ${-r - 2} L${r + 2} ${r + 2} L${w * 0.1} ${r + 2} Z`));
};
const boltShape = (mat, ink = INKED) => solid('M4 -28 L-17 4 L-4 4 L-8 28 L17 -7 L3 -7 L12 -28 Z', mat, ink, 'M6 -30 L24 -30 L24 0 L-10 32 L2 -2 Z');
const flame = (x, y, size) =>
  scaled(x, y, size, path('M-16 18 Q-23 2 -9 -8 Q-7 -2 -3 -3 Q-6 -18 3 -26 Q2 -12 10 -6 Q13 -10 12 -15 Q23 2 16 18 Q0 27 -16 18 Z', FIRE[1], INKED / size) + path('M-10 17 Q-14 6 -5 0 Q0 -8 2 -14 Q3 -5 9 2 Q14 8 10 17 Q0 22 -10 17 Z', FIRE[0], 0) + path('M-5 17 Q-6 9 0 3 Q6 9 5 17 Q0 20 -5 17 Z', FIRE[2], 0));
const barrel = (x, y, h, turn = 0) => group(x, y, slab(-5.5, -h, 11, h, 2, STEEL, INKED) + slab(-7.5, -h - 3, 15, 9, 2, SLATE, 2.8), turn);
const starShape = (r, mat) => { const p = Array.from({ length: 10 }, (_, i) => { const a = (i * Math.PI) / 5 - Math.PI / 2; const q = i % 2 ? r * 0.5 : r; return `${(Math.cos(a) * q).toFixed(1)} ${(Math.sin(a) * q).toFixed(1)}`; }); return solid(`M${p.join(' L')} Z`, mat, INKED, `M0 ${-r} L${r * 1.1} ${-r} L${r * 1.1} ${r} L0 ${r * 0.5} Z`); };
const shieldShape = (mat, inner = '') => solid('M0 -28 Q12 -20 24 -20 Q26 12 0 28 Q-26 12 -24 -20 Q-12 -20 0 -28 Z', mat, INKED, 'M0 -32 L32 -32 L32 32 L0 32 Z', '', inner);
const wave = (r, color, w = 5) => path(`M${-r * 0.8} ${-r * 0.6} A${r} ${r} 0 0 1 ${r * 0.8} ${-r * 0.6}`, 'none', 0, { stroke: INK, strokeWidth: w + 5, strokeLinecap: 'round' }) + path(`M${-r * 0.8} ${-r * 0.6} A${r} ${r} 0 0 1 ${r * 0.8} ${-r * 0.6}`, 'none', 0, { stroke: color, strokeWidth: w, strokeLinecap: 'round' });
const arrow = (mat) => solid('M-9 26 L-9 0 L-22 0 L0 -26 L22 0 L9 0 L9 26 Z', mat, INKED, 'M0 -30 L26 -30 L26 30 L0 30 Z');

const powers = {
  plating: shieldShape(TEAL, rect(-6, -34, 12, 70, 0, WHITE[0], 0)) + line('M-15 -8 L-15 -12 M15 -8 L15 -12', INK, 3.4),
  saw_blades: shot('sawBlade', 0, 0, 1.28),
  oil_fire: path('M-28 18 Q-26 8 -10 10 Q6 4 20 10 Q31 14 26 22 Q12 30 -8 27 Q-26 28 -28 18 Z', '#2c2533', INKED) + flame(0, -5, 1.02),
  volatile_cargo: shot('cargoMine', -8, 8, 1.5) + scaled(17, -15, 0.62, starShape(24, FIRE)),
  nitro_lance: group(0, 0, path('M-9 28 Q-24 0 -8 -14 Q-4 -24 0 -30 Q4 -24 8 -14 Q24 0 9 28 Z', TEAL[0], INKED) + path('M-6 26 Q-14 4 0 -16 Q14 4 6 26 Z', TEAL[2], 0) + path('M-3.6 26 Q-6 10 0 0 Q6 10 3.6 26 Z', '#ffffff', 0)) + slab(-13, 21, 26, 9, 3, SLATE, 2.8),
  tesla_coil: slab(-14, 16, 28, 13, 3, SLATE, INKED) + row(3, (i) => slab(-9 + i, 8 - i * 7, 18 - i * 2, 6, 2.5, TEAL, 2.4)) + oval(0, -14, 11, 9.5, STEEL[0], INKED) + oval(-3.5, -17, 3.5, 2.6, STEEL[2], 0) + mirror(limb('M12 -16 L20 -24 L20 -14 L28 -20', '#d9fbff', 3.4, 2.2)),
  emp_pulse: wave(27, TEAL[2]) + `<g transform="rotate(180)">${wave(27, TEAL[2])}</g>` + scaled(0, 0, 0.7, boltShape(WHITE, 4)),
  salvage_crew: group(0, 0, solid('M-6 -4 L-6 26 Q0 32 6 26 L6 -4 Q17 -9 15 -22 L7 -14 L-1 -16 L-3 -24 L4 -30 Q-12 -32 -14 -18 Q-15 -8 -6 -4 Z', STEEL, INKED, 'M1 -34 L24 -34 L24 34 L1 34 Z'), 38) + plus(-16, -15, 11, GREEN),
  ram_plate: row(3, (i) => solid(`M${-22 + i * 16} -4 L${-16 + i * 16} -29 L${-8 + i * 16 - 2} -4 Z`, STEEL, 2.8, `M${-16 + i * 16} -30 L${-4 + i * 16} -30 L${-4 + i * 16} 0 L${-16 + i * 16} 0 Z`)) + solid('M-29 -8 L29 -8 L24 14 L-24 14 Z', TEAL, INKED, 'M8 -12 L32 -12 L32 18 L6 18 Z', '', path('M-8 -12 L4 -12 L0 18 L-12 18 Z', WHITE[0], 0)) + mirror(limb('M13 16 L10 27', SLATE[0], 6, 2.6)),
  recruiter: helmet(-7, 0, 0.98) + plus(19, -14, 12, GREEN),
  war_drums: group(-8, -20, limb('M-14 -2 L8 14', BONE[0], 4.4, 2.6), 0) + group(8, -20, limb('M14 -2 L-8 14', BONE[0], 4.4, 2.6), 0) + solid('M-24 2 L-20 24 Q0 34 20 24 L24 2 Z', TEAL, INKED, 'M5 0 L28 0 L28 34 L5 34 Z') + line('M-20 10 L-10 26 L0 12 L10 26 L20 10', WHITE[0], 3) + oval(0, 2, 24, 10, WHITE[0], INKED) + oval(0, 2, 14, 5, WHITE[1], 0),
  last_stand: scaled(0, 2, 1.18, starShape(25, FIRE)) + helmet(0, 0, 0.72),
  field_medic: slab(-26, -15, 52, 40, 6, WHITE, INKED) + limb('M-10 -16 L-10 -24 L10 -24 L10 -16', SLATE[0], 4, 2.4) + plus(0, 5, 14, GREEN),
  riot_shields: mirror(solid('M8 -16 Q26 -16 29 -10 L27 18 Q18 22 8 20 Z', TEAL, INKED, 'M18 -20 L34 -20 L34 26 L18 26 Z')) + solid('M-16 -24 Q0 -30 16 -24 L16 16 Q10 27 0 29 Q-10 27 -16 16 Z', WHITE, INKED, 'M4 -32 L22 -32 L22 32 L4 32 Z', '', rect(-20, -2, 40, 9, 0, TEAL[0], 0)) + rect(-9, -18, 18, 8, 2.5, '#17323b', 2.6),
  molotovs: shot('molotov', 2, 2, 1.42, 16),
  sharpshooters: oval(0, 0, 20, 20, '#17323b', 0) + oval(0, 0, 21, 21, 'none', 0, { stroke: INK, strokeWidth: 11 }) + oval(0, 0, 21, 21, 'none', 0, { stroke: TEAL[0], strokeWidth: 5.4 }) + row(4, (i) => group(0, 0, limb('M0 -29 L0 -13', WHITE[0], 4, 2.4), i * 90)) + oval(0, 0, 4, 4, RED[2], 2.4),
  gate_jammer: mirror(slab(19, -22, 10, 48, 2.5, SLATE, 2.8)) + rect(-19, -14, 38, 34, 0, GREEN[0], 2.6) + rect(-19, 10, 38, 10, 0, GREEN[1], 0) + slab(-29, -26, 58, 11, 2.5, SLATE, 2.8) + solid('M0 -10 L12 4 L5 4 L5 16 L-5 16 L-5 4 L-12 4 Z', WHITE, 2.6, 'M0 -12 L14 -12 L14 20 L0 20 Z'),
  extra_barrel: barrel(-17, 16, 34) + barrel(17, 16, 34) + barrel(0, 16, 42) + slab(-26, 9, 52, 17, 4, TEAL, INKED) + rect(-6, 13, 12, 8, 2, WHITE[0], 2),
  ricochet: path('M-24 24 L-4 -10 L12 12', 'none', 0, { stroke: INK, strokeWidth: 11, strokeLinejoin: 'round', strokeLinecap: 'round' }) + path('M-24 24 L-4 -10 L12 12', 'none', 0, { stroke: TEAL[2], strokeWidth: 5.6, strokeLinejoin: 'round', strokeLinecap: 'round', strokeDasharray: '11 7' }) + solid('M24 28 L4 21 L21 6 Z', WHITE, INKED, 'M16 12 L30 0 L30 34 L10 26 Z') + slab(-24, -28, 40, 13, 3, STEEL, INKED),
  executioner: skull(-5, 8, 0.98) + group(3, -8, limb('M26 -20 L-1 1', MAT.leather[2], 5, 2.8) + solid('M10 -20 Q-6 -20 -16 -4 Q-10 -2 -7 6 Q-4 10 -5 16 Q12 12 18 -8 Z', STEEL, INKED, 'M12 -22 L24 -10 L-2 20 L-8 14 L6 0 Z', '')),
  side_guns: shot('sideTurret', -17, 6, 1.12, -38) + shot('sideTurret', 17, 6, 1.12, 38) + slab(-8, 14, 16, 13, 3, TEAL, 2.8),
  mortar_crew: group(-6, 12, slab(-9, -26, 18, 36, 4, SLATE, INKED) + slab(-12, -30, 24, 10, 3, STEEL, 2.8), 34) + slab(-28, 18, 38, 10, 4, TEAL, 2.8) + shot('shell', 19, -18, 0.92),
  drone_wingman: shot('drone', 0, 2, 1.34) + mirror(oval(22, -17, 9, 4, '#e6fffb', 0, { opacity: 0.75 }) + oval(22, 20, 9, 4, '#e6fffb', 0, { opacity: 0.75 })),
};
const boosts = {
  recruits: helmet(-15, 4, 0.66) + helmet(15, 4, 0.66) + helmet(0, -2, 0.86),
  repair: group(0, 0, solid('M-6 -4 L-6 26 Q0 32 6 26 L6 -4 Q17 -9 15 -22 L7 -14 L-1 -16 L-3 -24 L4 -30 Q-12 -32 -14 -18 Q-15 -8 -6 -4 Z', GREEN, INKED, 'M1 -34 L24 -34 L24 34 L1 34 Z'), 38),
  damage: scaled(0, 0, 1.12, starShape(25, FIRE)) + shot('shotTwin', 0, 0, 0.86),
};

const cog = (r) => {
  const teeth = row(8, (i) => group(0, 0, rect(-6, -r - 6, 12, 14, 2, STEEL[0], INKED), i * 45));
  return oval(0, 0, r, r, STEEL[0], INKED) + teeth + oval(0, 0, r, r, STEEL[0], 0) + path(`M0 ${-r + 1.6} A${r - 1.6} ${r - 1.6} 0 0 1 0 ${r - 1.6} Z`, STEEL[1], 0);
};
const speaker = () => solid('M-26 -9 L-15 -9 L0 -23 L0 23 L-15 9 L-26 9 Z', WHITE, INKED, 'M-8 -30 L4 -30 L4 30 L-8 30 Z');
const arc = (d) => path(d, 'none', 0, { stroke: INK, strokeWidth: 10, strokeLinecap: 'round' }) + path(d, 'none', 0, { stroke: WHITE[0], strokeWidth: 5, strokeLinecap: 'round' });
/** A nut and an offcut: the game's money. */
const scrap = (x, y, size) => {
  const nut = Array.from({ length: 6 }, (_, i) => `${(Math.cos((i * Math.PI) / 3) * 17).toFixed(1)} ${(Math.sin((i * Math.PI) / 3) * 17).toFixed(1)}`).join(' L');
  return scaled(x, y, size, solid('M-24 10 L18 14 L24 25 L-20 26 Z', RUST, INKED, 'M4 8 L30 8 L30 30 L2 30 Z') + group(0, -6, solid(`M${nut} Z`, STEEL, INKED, 'M3 -22 L22 -22 L22 22 L5 22 Z', 'M-20 -20 L6 -20 L-3 -10 L-20 0 Z') + oval(0, 0, 7.4, 7.4, INK, 0), 12));
};
const round = 'M17 -14 A22 22 0 1 0 22 4';

const ui = {
  scrap: scrap(0, 0, 1),
  soldier: helmet(0, -3),
  crate: slab(-26, -23, 52, 47, 4, PURPLE, INKED) + rect(-26, -23, 52, 13, 4, PURPLE[2], 0, { opacity: 0.6 }) + path('M-25 -9 L25 -9', 'none', 2.4) + mirror(rect(11, -23, 8, 47, 0, SLATE[0], 2.4)) + rect(-26, -23, 52, 47, 4, 'none', INKED) + rect(-9, -5, 18, 17, 4, '#241c3d', 2.8) + scaled(0, 3.4, 0.24, starShape(24, WHITE)),
  elite: mirror(solid('M13 -8 Q26 -10 24 -29 Q36 -8 22 6 Q17 9 12 6 Z', RED, 2.8)) + skull(0, 6, 1.02),
  lock: limb('M-12 -4 L-12 -13 Q-12 -25 0 -25 Q12 -25 12 -13 L12 -4', STEEL[0], 5.6, 2.8) + slab(-21, -6, 42, 33, 5, SLATE, INKED) + oval(0, 7, 5, 5, WHITE[0], 0) + rect(-2.4, 8, 4.8, 11, 2, WHITE[0], 0),
  star: starShape(28, WHITE),
  star_empty: scaled(0, 0, 1, starShape(28, ['#3a3f4a', '#30343e', '#4a505c'])),
  settings: cog(18) + oval(0, 0, 7.4, 7.4, INK, 0),
  sound: speaker() + arc('M8 -9 Q15 0 8 9') + arc('M17 -18 Q31 0 17 18'),
  sound_off: speaker() + arc('M11 -9 L27 9 M27 -9 L11 9'),
  pause: mirror(slab(6, -23, 14, 46, 3.5, WHITE, INKED)),
  play: solid('M-17 -25 L24 0 L-17 25 Z', WHITE, INKED, 'M-20 0 L30 0 L30 30 L-20 30 Z'),
  restart: path(round, 'none', 0, { stroke: INK, strokeWidth: 14, strokeLinecap: 'round' }) + path(round, 'none', 0, { stroke: WHITE[0], strokeWidth: 7.6, strokeLinecap: 'round' }) + solid('M8 -13 L25 -27 L28 -5 Z', WHITE, INKED),
  home: solid('M-19 -2 L-19 25 L19 25 L19 -2 Z', WHITE, INKED, 'M6 -6 L24 -6 L24 30 L6 30 Z') + solid('M0 -28 L29 0 L22 6 L0 -14 L-22 6 L-29 0 Z', TEAL, INKED, 'M0 -30 L34 -30 L34 10 L0 -14 Z') + rect(-6.5, 7, 13, 18, 1.5, SLATE[0], 2.6),
  store: slab(-23, -4, 46, 31, 3, SLATE, INKED) + rect(-15, 4, 30, 16, 2, MAT.glass[0], 2.6) + line('M-9 16 L-3 9 M-2 16 L1 12', MAT.glass[2], 2.6) + solid('M-22 -26 L22 -26 L29 -4 Q29 5 21.8 5 Q14.5 5 14.5 -3 Q14.5 5 7.2 5 Q0 5 0 -3 Q0 5 -7.2 5 Q-14.5 5 -14.5 -3 Q-14.5 5 -21.8 5 Q-29 5 -29 -4 Z', WHITE, INKED, '', '', path('M-22 -28 L-11 -28 L-14.5 8 L-32 8 Z M0 -28 L11 -28 L14.5 8 L0 8 Z', TEAL[0], 0) + path('M-32 -1 L32 -1 L32 8 L-32 8 Z', INK, 0, { opacity: 0.18 }) + line('M-14.5 -3 L-11 -26 M0 -3 L0 -26 M14.5 -3 L11 -26', INK, 2.2)),
  back: solid('M8 -26 L-20 0 L8 26 L18 16 L1 0 L18 -16 Z', WHITE, INKED, 'M-22 0 L30 0 L30 30 L-22 30 Z'),
};
const upgrades = {
  start_squad: helmet(-8, 2, 0.94) + group(18, -15, solid('M-10 12 L-10 -14 L12 -6 L-6 2 L-6 12 Z', GREEN, 2.8)),
  squad_cap: mirror(helmet(18, 10, 0.5)) + helmet(0, 9, 0.62) + scaled(0, -19, 0.5, arrow(GREEN)),
  rerolls: solid('M-22 -10 L0 -22 L22 -10 L22 14 L0 27 L-22 14 Z', PURPLE, INKED, 'M0 2 L26 -12 L26 18 L0 30 Z', 'M-24 -10 L0 -24 L24 -10 L0 3 Z') + path('M-21 -9.6 L0 2.6 L21 -9.6 M0 2.6 L0 26', 'none', 2.6) + oval(0, -9.6, 5, 3, WHITE[0], 0) + oval(-15, 1, 2.8, 3.6, WHITE[0], 0) + oval(-7, 14, 2.8, 3.6, WHITE[0], 0) + oval(11, 8.4, 3, 4, WHITE[0], 0),
  scrap_income: scrap(-6, 5, 0.86) + plus(18, -16, 11, GREEN),
  weapon: barrel(-10, 16, 38) + barrel(10, 16, 38) + slab(-20, 8, 40, 18, 4, TEAL, INKED),
  armor: shieldShape(STEEL) + mirror(oval(13, -10, 2.4, 2.4, INK, 0)) + oval(0, 12, 2.4, 2.4, INK, 0),
  speed: path('M-27 16 A27 27 0 1 1 27 16 L16 16 A16 16 0 1 0 -16 16 Z', SLATE[0], INKED) + path('M-22 8 A22 22 0 0 1 -9 -11', 'none', 0, { stroke: TEAL[0], strokeWidth: 6 }) + path('M-5 -13 A22 22 0 0 1 14 -8', 'none', 0, { stroke: WHITE[0], strokeWidth: 6 }) + solid('M-5 14 L17 -14 L5 18 Z', RED, 2.8) + oval(0, 16, 6, 6, STEEL[0], 2.8),
  special: boltShape(TEAL),
};

/** A power card, blank side up. */
const card = (mark, turn = 0) => group(0, 0, slab(-19, -27, 38, 54, 5, PURPLE, INKED) + rect(-13.5, -21, 27, 42, 3, '#241c3d', 2.2) + mark, turn);
/** What only the store sells; the rest of it goes by the icons of the upgrades that do the same. */
const supplies = {
  start_power: card(scaled(0, 0, 0.62, boltShape(WHITE, 4)), -9) + group(18, 17, oval(0, 0, 12, 12, TEAL[0], 2.8) + path('M-3.6 -6 L6.4 0 L-3.6 6 Z', WHITE[0], 0)),
  order: slab(-26, -13, 46, 41, 4, PURPLE, INKED) + rect(-26, -13, 46, 11, 4, PURPLE[2], 0, { opacity: 0.6 }) + mirror(rect(6, -13, 7, 41, 0, SLATE[0], 2.4)) + rect(-26, -13, 46, 41, 4, 'none', INKED) + group(12, -10, slab(-14, -19, 28, 36, 3, WHITE, 2.8) + rect(-6, -23, 12, 8, 2, SLATE[0], 2.4) + path('M-7 0 L-2 6 L8 -7', 'none', 0, { stroke: TEAL[1], strokeWidth: 5, strokeLinecap: 'round', strokeLinejoin: 'round' }), 8),
  leave_out: card(scaled(0, 0, 0.62, starShape(24, WHITE))) + path('M-25 21 L25 -21', 'none', 0, { stroke: INK, strokeWidth: 13, strokeLinecap: 'round' }) + path('M-25 21 L25 -21', 'none', 0, { stroke: STEEL[2], strokeWidth: 6.6, strokeLinecap: 'round' }),
};

const named = (prefix, set) => Object.fromEntries(Object.entries(set).map(([id, inner]) => [`${prefix}_${id}`, [76, 76, inner]]));
export const icons = {
  ...named('power', powers),
  ...named('boost', boosts),
  ...named('ui', ui),
  ...named('upgrade', upgrades),
  ...named('supply', supplies),
};
