import { rustbucket } from './cars/rustbucket.mjs';
import { branding } from './logo.mjs';
import { runners } from './runners.mjs';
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

const runner = (x, y, frame) => group(x, y, runners[frame][2]);
/** What a link to the game looks like when it is shared: 1200 × 630, with 0,0 in the middle. */
const share = [
  rect(-610, -330, 1220, 660, 0, '#dd9a4e', 0),
  row(24, (i) => group(300, 40, path('M0 0 L-60 -1300 L60 -1300 Z', '#f2b765', 0), i * 15)),
  path('M120 -330 L480 -330 L520 330 L80 330 Z', '#4b4752', 8),
  path('M143 -330 L153 -330 L118 330 L104 330 Z M447 -330 L457 -330 L496 330 L482 330 Z', '#e9dcc0', 0),
  row(5, (i) => rect(295, -310 + i * 150, 10, 76, 3, '#e9dcc0', 0)),
  `<g transform="translate(300 40) scale(2.5)">${oval(6, 8, 46, 66, '#120d1a', 0, { opacity: 0.35 })}${car}${[[-60, -14, 0], [-66, 30, 1], [62, -22, 2], [66, 18, 3], [-50, 66, 2], [52, 62, 0], [2, 88, 1]].map(([x, y, step]) => runner(x, y, `soldier${step}`)).join('')}</g>`,
  `<g transform="translate(-265 -10) scale(1.02)">${branding.logo[2]}</g>`,
].join('');
export const shareImage = [1200, 630, share];
