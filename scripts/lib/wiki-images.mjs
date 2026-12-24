/**
 * Draws the wiki's pictures into `docs/wiki/images/`, from the same drawings as the game's sheets.
 * What is on them is said in `tools/wiki/game/pictures.ts`.
 */
import { mkdirSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { SHEETS } from '../../art/sheets.mjs';
import { load } from './bundle.mjs';

const WIKI = fileURLToPath(new URL('../../docs/wiki/', import.meta.url));
const DRAWINGS = Object.assign({}, ...Object.values(SHEETS));
/** Sharp on phones, too. */
const DENSITY = 2;
/** Room for the largest boss, in road units. */
const SPACE = 1000;
/** The plate stands out from a light page and from a dark one, and every drawing stands out from it. */
const PLATE = { fill: '#5f6b78', radius: 12, padding: 8 };

const svg = (w, h, inner, scale = 1) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w * scale}" height="${h * scale}" viewBox="0 0 ${w} ${h}">${inner}</svg>`);

async function draw({ image, height, parts, lying }) {
  const { width, file } = image;
  const drawn = parts.map(({ frame, x, y, flip }) => `<g transform="translate(${x} ${y})${flip ? ' scale(-1 1)' : ''}">${DRAWINGS[frame][2]}</g>`).join('');
  const whole = `<g transform="translate(${SPACE / 2} ${SPACE / 2})${lying ? ' rotate(90)' : ''}">${drawn}</g>`;
  const cut = await sharp(svg(SPACE, SPACE, whole, DENSITY)).trim().png().toBuffer();
  const [w, h] = [width, height].map((side) => (side - 2 * PLATE.padding) * DENSITY);
  const input = await sharp(cut).resize(w, h, { fit: 'inside' }).png().toBuffer();
  const plate = svg(width, height, `<rect width="${width}" height="${height}" rx="${PLATE.radius}" fill="${PLATE.fill}"/>`, DENSITY);
  const { size } = await sharp(plate).composite([{ input }]).png({ palette: true, colours: 128, effort: 10 }).toFile(`${WIKI}${file}`);
  return size;
}

export async function drawWikiImages() {
  const { PICTURES } = await load('tools/wiki/game/pictures.ts');
  const folder = `${WIKI}images/`;
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  let bytes = 0;
  for (const picture of PICTURES.values()) bytes += await draw(picture);
  console.log(`docs/wiki/images: ${PICTURES.size} pictures, ${Math.round(bytes / 1024)} KB`);
}
