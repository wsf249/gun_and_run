/**
 * Turns the drawings in `art/` into the images the game loads, and lists their names in
 * `src/view/art/frames.ts`. The results are committed, so only whoever changes a drawing needs
 * to run `npm run art`.
 */
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { appIcons, shareImage } from '../art/app-icon.mjs';
import { fangs } from '../art/bosses/fangs.mjs';
import { hive } from '../art/bosses/hive.mjs';
import { overlord } from '../art/bosses/overlord.mjs';
import { plow } from '../art/bosses/plow.mjs';
import { longhorn } from '../art/cars/longhorn.mjs';
import { mule } from '../art/cars/mule.mjs';
import { nomad } from '../art/cars/nomad.mjs';
import { rustbucket } from '../art/cars/rustbucket.mjs';
import { skitter } from '../art/cars/skitter.mjs';
import { effects } from '../art/effects.mjs';
import { vehicles } from '../art/enemies/vehicles.mjs';
import { gear } from '../art/gear.mjs';
import { icons } from '../art/icons.mjs';
import { branding } from '../art/logo.mjs';
import { props } from '../art/props.mjs';
import { roadObjects } from '../art/road-objects.mjs';
import { ROAD_LOOKS, ROAD_TILE, roadTile } from '../art/road.mjs';
import { runners } from '../art/runners.mjs';
import { shots } from '../art/shots.mjs';
import { ui } from '../art/ui.mjs';

const OUT = fileURLToPath(new URL('../public/assets/art/', import.meta.url));
const ICONS = fileURLToPath(new URL('../public/icons/', import.meta.url));
const FRAMES_TS = fileURLToPath(new URL('../src/view/art/frames.ts', import.meta.url));
/** Sprites are stored at twice their size on the road, so they stay clean when turned or shrunk. */
const DENSITY = 2;
/** The largest texture every phone can hold. */
const MAX_SIZE = 2048;
const GAP = 4;
/** 256 colours in a lossless WebP: under half the size of full colour, and the same to look at. */
async function save(image, file) {
  const reduced = await image.png({ palette: true, colours: 256, effort: 10, dither: 1 }).toBuffer();
  const { size } = await sharp(reduced).webp({ lossless: true, effort: 6 }).toFile(`${OUT}${file}.webp`);
  return Math.round(size / 1024);
}

const SHEETS = {
  /** Everything a run can need at any moment. */
  run: { ...runners, ...rustbucket, ...skitter, ...mule, ...longhorn, ...nomad, ...vehicles, ...roadObjects, ...shots, ...gear, ...effects },
  elites: { ...plow, ...fangs, ...hive },
  overlord,
  /** The interface, in menus and during a run. */
  menu: { ...icons, ...branding, ...ui },
};

const svg = (w, h, inner, scale, origin = 'middle') =>
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w * scale}" height="${h * scale}" viewBox="${origin === 'middle' ? `${-w / 2} ${-h / 2}` : '0 0'} ${w} ${h}">${inner}</svg>`,
  );

/** Cuts away empty edges; the frame remembers them, so 0,0 of the drawing stays the anchor. */
async function trimmed(name, [w, h, inner]) {
  const [fullW, fullH] = [w * DENSITY, h * DENSITY];
  const { data } = await sharp(svg(w, h, inner, DENSITY)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let [left, top, right, bottom] = [fullW, fullH, -1, -1];
  for (let y = 0; y < fullH; y++) {
    for (let x = 0; x < fullW; x++) {
      if (data[(y * fullW + x) * 4 + 3] === 0) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  const fillsFrame = left === 0 && top === 0 && right === fullW - 1 && bottom === fullH - 1;
  if (!fillsFrame && (left === 0 || top === 0 || right === fullW - 1 || bottom === fullH - 1)) {
    console.warn(`${name} may be cut off at its edge (${left},${top} to ${right},${bottom} of ${fullW}×${fullH})`);
  }
  const box = { left, top, width: right - left + 1, height: bottom - top + 1 };
  const input = await sharp(data, { raw: { width: fullW, height: fullH, channels: 4 } }).extract(box).png().toBuffer();
  return { name, input, box, fullW, fullH };
}

/** Rows of similar height. */
function pack(sprites, width) {
  let [x, y, row] = [GAP, GAP, 0];
  const placed = [];
  for (const sprite of [...sprites].sort((a, b) => b.box.height - a.box.height)) {
    const { width: w, height: h } = sprite.box;
    if (x + w + GAP > width) [x, y, row] = [GAP, y + row + GAP, 0];
    placed.push({ ...sprite, x, y });
    x += w + GAP;
    row = Math.max(row, h);
  }
  return { placed, width, height: y + row + GAP };
}

async function writeSheet(file, drawings) {
  const sprites = await Promise.all(Object.entries(drawings).map(([name, drawing]) => trimmed(name, drawing)));
  const sheet = [512, 1024, 2048].map((width) => pack(sprites, width)).find((s) => s.height <= s.width * 1.2 && s.height <= MAX_SIZE);
  if (sheet === undefined) throw new Error(`${file} does not fit ${MAX_SIZE}×${MAX_SIZE}; split it`);
  const { placed, width, height } = sheet;
  const frames = {};
  for (const { name, box, fullW, fullH, x, y } of placed) {
    // Stretched into solid areas, so it is cut from the inside: its edges must not blend with nothing.
    const inset = name === 'fill' ? 8 : 0;
    const [w, h] = [box.width - inset * 2, box.height - inset * 2];
    const whole = inset > 0;
    frames[name] = {
      frame: { x: x + inset, y: y + inset, w, h },
      trimmed: !whole,
      sourceSize: whole ? { w, h } : { w: fullW, h: fullH },
      spriteSourceSize: whole ? { x: 0, y: 0, w, h } : { x: box.left, y: box.top, w, h },
    };
  }
  const empty = sharp({ create: { width, height, channels: 4, background: '#0000' } });
  const size = await save(empty.composite(placed.map(({ input, x, y }) => ({ input, left: x, top: y }))), file);
  writeFileSync(`${OUT}${file}.json`, `${JSON.stringify({ frames, meta: { image: `${file}.webp`, size: { w: width, h: height }, scale: '1' } })}\n`);
  console.log(`${file}: ${placed.length} sprites, ${width}×${height}, ${size} KB`);
}

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
for (const [name, drawings] of Object.entries(SHEETS)) await writeSheet(name, drawings);
for (const look of ROAD_LOOKS) {
  await writeSheet(`props-${look}`, props[look]);
  const size = await save(sharp(svg(ROAD_TILE.width, ROAD_TILE.height, roadTile(look), 1, 'corner')), `road-${look}`);
  console.log(`road-${look}: ${size} KB`);
}

mkdirSync(ICONS, { recursive: true });
for (const [name, [size, inner]] of Object.entries(appIcons)) {
  await sharp(svg(100, 100, inner, size / 100)).png({ palette: true, colours: 256, effort: 10 }).toFile(`${ICONS}${name}.png`);
}
const [shareWidth, shareHeight, shared] = shareImage;
await sharp(svg(shareWidth, shareHeight, shared, 1)).png({ palette: true, colours: 256, effort: 10 }).toFile(`${ICONS}share.png`);

const list = (names) => `[\n${names.map((n) => `    '${n}',\n`).join('')}  ]`;
const sets = (groups) => Object.entries(groups).map(([key, drawings]) => `  ${key}: ${list(Object.keys(drawings))},\n`).join('');
writeFileSync(
  FRAMES_TS,
  `// Written by \`npm run art\`. Don't edit by hand.

/** Every sprite, by the sheet it is on. */
export const FRAMES = {
${sets(SHEETS)}} as const;

/** Roadside props of each road look. */
export const PROPS = {
${sets(props)}} as const;
`,
);
