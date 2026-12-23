import Phaser from 'phaser';
import { INK } from './palette';

export const DIGITS = 'sprint-digits';

const DIGIT_CHARS = '0123456789+-x÷!';
const CELL_W = 64;
const CELL_H = 80;
const OUTLINE = 12;

/** Numbers change many times a second; as a bitmap font that costs nothing to redraw. */
function paintDigits(scene: Phaser.Scene): void {
  const texture = scene.textures.createCanvas(DIGITS, CELL_W * DIGIT_CHARS.length, CELL_H);
  if (texture === null) return;
  const ctx = texture.getContext();
  ctx.font = '900 68px system-ui, "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = OUTLINE;
  ctx.strokeStyle = INK;
  ctx.fillStyle = '#fff';
  const widths = [...DIGIT_CHARS].map((char, i) => {
    const x = i * CELL_W + OUTLINE / 2;
    ctx.strokeText(char, x, CELL_H / 2 + 3);
    ctx.fillText(char, x, CELL_H / 2 + 3);
    return ctx.measureText(char).width;
  });
  texture.refresh();

  // Parse returns a whole cache entry, though its type says otherwise.
  const entry = Phaser.GameObjects.RetroFont.Parse(scene, {
    image: DIGITS,
    width: CELL_W,
    height: CELL_H,
    chars: DIGIT_CHARS,
    charsPerRow: DIGIT_CHARS.length,
  }) as unknown as { readonly data: Phaser.Types.GameObjects.BitmapText.BitmapFontData };
  [...DIGIT_CHARS].forEach((char, i) => {
    const glyph = entry.data.chars[char.charCodeAt(0)];
    if (glyph !== undefined) Object.assign(glyph, { xAdvance: widths[i]! + 2 });
  });
  scene.cache.bitmapFont.add(DIGITS, entry);
}

/** Safe to call every time a scene starts. */
export function ensureDigits(scene: Phaser.Scene): void {
  if (!scene.textures.exists(DIGITS)) paintDigits(scene);
}
