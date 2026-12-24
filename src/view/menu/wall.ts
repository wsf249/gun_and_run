import type Phaser from 'phaser';
import { COLORS } from '../art/palette';
import { LOGICAL_WIDTH } from '../layout';

const ROW = 180;
const SEAMS = [180, 540] as const;
const RIVETS = [20, 160, 200, 520, 560, 700] as const;

/** The garage wall: riveted panels, so quiet that they stay behind whatever hangs on them. */
export function drawWall(scene: Phaser.Scene, top: number, bottom: number): Phaser.GameObjects.Graphics {
  const wall = scene.add.graphics();
  wall.fillStyle(COLORS.garage).fillRect(0, top, LOGICAL_WIDTH, bottom - top);
  wall.lineStyle(4, COLORS.ink, 0.35);
  for (let y = top + 90; y < bottom; y += ROW) wall.lineBetween(0, y, LOGICAL_WIDTH, y);
  for (const x of SEAMS) wall.lineBetween(x, top, x, bottom);
  wall.fillStyle(COLORS.ink, 0.35);
  for (let y = top + 110; y < bottom; y += ROW) for (const x of RIVETS) wall.fillCircle(x, y, 5);
  return wall;
}
