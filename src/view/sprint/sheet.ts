import Phaser from 'phaser';

/** Every grey-box shape sits on one generated texture, so hundreds of them draw in one batch. */
export const SHEET = 'sprint-sheet';
export const DIGITS = 'sprint-digits';

export type Frame =
  | 'px'
  | 'fill'
  | 'soldier0'
  | 'soldier1'
  | 'raider0'
  | 'raider1'
  | 'car'
  | 'rammer'
  | 'crate0'
  | 'crate1'
  | 'crate2'
  | 'crate3'
  | 'barricade'
  | 'carBullet'
  | 'squadBullet'
  | 'dot'
  | 'glow'
  | 'ring'
  | 'chevron';

type Paint = (ctx: CanvasRenderingContext2D, w: number, h: number) => void;

const INK = '#14161a';

function blob(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, fill: string): void {
  ctx.fillStyle = fill;
  ctx.strokeStyle = INK;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

function box(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string,
): void {
  ctx.fillStyle = fill;
  ctx.strokeStyle = INK;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
  ctx.stroke();
}

/** Seen from above: two boots, shoulders, a gun and a helmet. `ahead` is -1 up the road, 1 down. */
function runner(body: string, head: string, gun: string, ahead: 1 | -1, stride: 1 | -1): Paint {
  return (ctx, w, h) => {
    const [cx, cy] = [w / 2, h / 2];
    ctx.lineWidth = 1.8;
    blob(ctx, cx - 5, cy + stride * 7, 3.5, 5, INK);
    blob(ctx, cx + 5, cy - stride * 7, 3.5, 5, INK);
    box(ctx, cx + 5, cy + (ahead < 0 ? -15 : 1), 4, 14, 1, gun);
    blob(ctx, cx, cy, 11.5, 7.8, body);
    blob(ctx, cx, cy + ahead, 5.2, 5.2, head);
  };
}

const crate = (stage: number): Paint => (ctx, w, h) => {
  ctx.lineWidth = 5;
  box(ctx, 4, 4, w - 8, h - 8, 8, '#8b7bd8');
  ctx.lineWidth = 3;
  box(ctx, 14, 14, w - 28, h - 28, 4, '#a598ea');
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  const cracks = [
    [[8, 30], [34, 40], [28, 58], [46, 66]],
    [[w - 8, 26], [w - 32, 38], [w - 26, 60], [w - 48, 72]],
    [[w / 2 - 10, 6], [w / 2 + 6, 28], [w / 2 - 6, 48], [w / 2 + 10, 88]],
  ];
  for (const line of cracks.slice(0, stage)) {
    ctx.beginPath();
    line.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x!, y!) : ctx.lineTo(x!, y!)));
    ctx.stroke();
  }
};

const FRAMES: Record<Exclude<Frame, 'fill'>, readonly [number, number, Paint]> = {
  px: [
    8,
    8,
    (ctx, w, h) => {
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, w, h);
    },
  ],
  soldier0: [32, 36, runner('#2dd4bf', '#f0fffd', '#e6fffb', -1, 1)],
  soldier1: [32, 36, runner('#2dd4bf', '#f0fffd', '#e6fffb', -1, -1)],
  raider0: [32, 36, runner('#e0602f', '#8f1d1d', '#7a3b26', 1, 1)],
  raider1: [32, 36, runner('#e0602f', '#8f1d1d', '#7a3b26', 1, -1)],
  car: [
    80,
    122,
    (ctx, w, h) => {
      ctx.lineWidth = 4;
      for (const y of [16, h - 42]) {
        box(ctx, 3, y, 14, 28, 4, '#2a2d33');
        box(ctx, w - 17, y, 14, 28, 4, '#2a2d33');
      }
      box(ctx, 11, 8, w - 22, h - 14, 14, '#2dd4bf');
      box(ctx, 19, 34, w - 38, 20, 5, '#134e4a');
      box(ctx, 19, 56, w - 38, 32, 5, '#f0fffd');
      ctx.fillStyle = '#f0fffd';
      ctx.fillRect(w / 2 - 5, 11, 10, 21);
      box(ctx, 21, 0, 9, 28, 2, '#cbd5e1');
      box(ctx, w - 30, 0, 9, 28, 2, '#cbd5e1');
    },
  ],
  rammer: [
    108,
    140,
    (ctx, w, h) => {
      ctx.lineWidth = 4;
      for (const y of [16, h - 58]) {
        box(ctx, 4, y, 16, 34, 4, '#2a2d33');
        box(ctx, w - 20, y, 16, 34, 4, '#2a2d33');
      }
      box(ctx, 14, 6, w - 28, h - 34, 8, '#a63d1f');
      box(ctx, 26, 16, w - 52, 44, 4, '#7f1d1d');
      box(ctx, 26, 68, w - 52, 18, 4, '#2a0f0f');
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.moveTo(4, h - 34);
      ctx.lineTo(w - 4, h - 34);
      for (let i = 0; i <= 5; i++) {
        ctx.lineTo(w - 4 - (i * (w - 8)) / 5, i % 2 === 0 ? h - 20 : h - 3);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    },
  ],
  crate0: [112, 96, crate(0)],
  crate1: [112, 96, crate(1)],
  crate2: [112, 96, crate(2)],
  crate3: [112, 96, crate(3)],
  barricade: [
    84,
    46,
    (ctx, w, h) => {
      ctx.lineWidth = 4;
      box(ctx, 2, 8, w - 4, h - 16, 4, '#8f3a1e');
      ctx.fillStyle = '#c2502c';
      for (let x = 10; x < w - 14; x += 24) ctx.fillRect(x, 11, 10, h - 22);
      ctx.lineWidth = 3;
      for (const x of [14, w - 22]) box(ctx, x, 1, 8, h - 2, 2, '#5b2a1c');
    },
  ],
  carBullet: [
    10,
    34,
    (ctx, w, h) => {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect(1, 1, w - 2, h - 2, 5);
      ctx.fill();
    },
  ],
  squadBullet: [
    8,
    22,
    (ctx, w, h) => {
      ctx.fillStyle = '#7ff5e6';
      ctx.beginPath();
      ctx.roundRect(1, 1, w - 2, h - 2, 4);
      ctx.fill();
    },
  ],
  dot: [
    20,
    20,
    (ctx, w, h) => {
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, w / 2 - 1, 0, Math.PI * 2);
      ctx.fill();
    },
  ],
  glow: [
    96,
    96,
    (ctx, w, h) => {
      const gradient = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      gradient.addColorStop(0, 'rgba(255,255,255,1)');
      gradient.addColorStop(0.4, 'rgba(255,255,255,0.45)');
      gradient.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, w, h);
    },
  ],
  ring: [
    128,
    128,
    (ctx, w, h) => {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, w / 2 - 6, 0, Math.PI * 2);
      ctx.stroke();
    },
  ],
  chevron: [
    64,
    40,
    (ctx, w, h) => {
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w / 2, h - 16);
      ctx.lineTo(w, 0);
      ctx.lineTo(w, 16);
      ctx.lineTo(w / 2, h);
      ctx.lineTo(0, 16);
      ctx.closePath();
      ctx.fill();
    },
  ],
};

const SHEET_SIZE = 512;
const GAP = 2;

function paintSheet(scene: Phaser.Scene): void {
  const texture = scene.textures.createCanvas(SHEET, SHEET_SIZE, SHEET_SIZE);
  if (texture === null) return;
  const ctx = texture.getContext();
  let [x, y, rowHeight] = [GAP, GAP, 0];
  for (const [name, [w, h, paint]] of Object.entries(FRAMES)) {
    if (x + w + GAP > SHEET_SIZE) {
      [x, y, rowHeight] = [GAP, y + rowHeight + GAP, 0];
    }
    ctx.save();
    ctx.translate(x, y);
    paint(ctx, w, h);
    ctx.restore();
    texture.add(name, 0, x, y, w, h);
    x += w + GAP;
    rowHeight = Math.max(rowHeight, h);
  }
  // Inset, so a stretched pixel never blends with its transparent neighbours.
  const px = texture.get('px');
  texture.add('fill', 0, px.cutX + 2, px.cutY + 2, 4, 4);
  texture.refresh();
}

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

/** Safe to call every time the scene starts. */
export function ensureSheet(scene: Phaser.Scene): void {
  if (!scene.textures.exists(SHEET)) paintSheet(scene);
  if (!scene.textures.exists(DIGITS)) paintDigits(scene);
}
