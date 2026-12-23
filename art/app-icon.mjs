import { rustbucket } from './cars/rustbucket.mjs';
import { MAT, group, mirror, oval, path, rect, row } from './style.mjs';

/** The game's picture on a home screen: the first car, guns blazing, coming down the desert road. Drawn on 100 × 100. */
const { teal: TEAL, fire: FIRE } = MAT;
const part = (name) => rustbucket[name][2];
const flash = path('M0 -34 L5 -16 L15 -20 L8 -8 L11 2 L0 -2 L-11 2 L-8 -8 L-15 -20 L-5 -16 Z', FIRE[2], 2.4) + path('M0 -24 L3 -12 L6 -4 L0 -5 L-6 -4 L-3 -12 Z', '#ffffff', 0);

const car = [
  ...[[-33, -36], [33, -36], [-34, 38], [34, 38]].map(([x, y]) => group(x, y, part('rustbucketWheel'))),
  part('rustbucketBody'),
  mirror(group(11, -44, part('rustbucketGun')) + group(11, -80, flash)),
].join('');

const ground =
  rect(-60, -60, 120, 120, 0, '#dd9a4e', 0) +
  row(12, (i) => group(0, 6, path('M0 0 L-9 -110 L9 -110 Z', '#f2b765', 0), i * 30)) +
  // The road, a little narrower further off.
  path('M-29 -60 L29 -60 L36 60 L-36 60 Z', '#4b4752', 3) +
  mirror(path('M23.5 -60 L25.5 -60 L31.5 60 L29 60 Z', '#e9dcc0', 0)) +
  row(4, (i) => rect(-1.6, -58 + i * 32, 3.2, 17, 1, '#e9dcc0', 0));

/** How far the car and its flashes stretch, and where their middle is. */
const CAR = { height: 176, middle: -22 };
/** `share` of the picture's height the car fills: less where a phone may cut the corners off. */
const icon = (share) => {
  const scale = (share * 100) / CAR.height;
  return ground + `<g transform="scale(${scale}) translate(0 ${-CAR.middle})">${oval(8, 8, 46, 66, '#120d1a', 0, { opacity: 0.35 })}${car}</g>`;
};

const framed = (inner) =>
  `<clipPath id="tile"><rect x="-49" y="-49" width="98" height="98" rx="21"/></clipPath><g clip-path="url(#tile)">${inner}</g>` +
  rect(-48, -48, 96, 96, 20, 'none', 4) + rect(-45.4, -45.4, 90.8, 90.8, 17.6, 'none', 0, { stroke: TEAL[2], strokeWidth: 1.6 });

/** File name: size in pixels, drawing. */
export const appIcons = {
  'icon-192': [192, framed(icon(0.84))],
  'icon-512': [512, framed(icon(0.84))],
  'maskable-512': [512, icon(0.68)],
  'apple-touch-icon': [180, icon(0.84)],
};
