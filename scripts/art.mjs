/**
 * Turns the drawings in `art/` into the images the game loads. The results are committed, so only
 * whoever changes a drawing needs to run `npm run art`.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { ROAD_TILE, props, roadTile } from '../art/road.mjs';
import { runners } from '../art/runners.mjs';
import { rustbucket } from '../art/rustbucket.mjs';

const OUT = fileURLToPath(new URL('../public/assets/sprint/', import.meta.url));
/** Sprites are stored at twice their size on the road, so they stay clean when turned or shrunk. */
const DENSITY = 2;
const SHEET_WIDTH = 1024;
const GAP = 4;

const svg = (w, h, inner, scale, origin = 'middle') =>
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w * scale}" height="${h * scale}" viewBox="${origin === 'middle' ? `${-w / 2} ${-h / 2}` : '0 0'} ${w} ${h}">${inner}</svg>`,
  );

const sprites = Object.entries({ ...runners, ...rustbucket, ...props }).sort(([, a], [, b]) => b[1] - a[1]);
const frames = {};
const layers = [];
let [x, y, row] = [GAP, GAP, 0];
for (const [name, [w, h, inner]] of sprites) {
  const [pw, ph] = [w * DENSITY, h * DENSITY];
  if (x + pw + GAP > SHEET_WIDTH) [x, y, row] = [GAP, y + row + GAP, 0];
  frames[name] = { frame: { x, y, w: pw, h: ph }, sourceSize: { w: pw, h: ph }, spriteSourceSize: { x: 0, y: 0, w: pw, h: ph } };
  layers.push({ input: svg(w, h, inner, DENSITY), left: x, top: y });
  x += pw + GAP;
  row = Math.max(row, ph);
}
const height = y + row + GAP;

mkdirSync(OUT, { recursive: true });
const png = { palette: true, colours: 256, effort: 10 };
const sheet = await sharp({ create: { width: SHEET_WIDTH, height, channels: 4, background: '#0000' } })
  .composite(layers)
  .png(png)
  .toFile(`${OUT}sprites.png`);
writeFileSync(`${OUT}sprites.json`, `${JSON.stringify({ frames, meta: { image: 'sprites.png', size: { w: SHEET_WIDTH, h: height }, scale: '1' } })}\n`);
const road = await sharp(svg(ROAD_TILE.width, ROAD_TILE.height, roadTile(), 1, 'corner')).png(png).toFile(`${OUT}road.png`);
console.log(`sprites ${SHEET_WIDTH}×${height}, ${Math.round(sheet.size / 1024)} KB; road ${Math.round(road.size / 1024)} KB`);
