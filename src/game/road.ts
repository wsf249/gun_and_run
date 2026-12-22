import Phaser from 'phaser';
import {
  GAME_WIDTH,
  LANE_LINE_COLOR,
  ROAD_COLOR,
  ROAD_EDGE_COLOR,
  ROAD_HALF_WIDTH_BOTTOM,
  ROAD_HALF_WIDTH_TOP,
  ROAD_TOP_Y,
  roadBottomY,
} from './constants';

/** Static perspective road, shoulders and the two lane dividers. */
export function drawRoad(scene: Phaser.Scene): void {
  const cx = GAME_WIDTH / 2;
  const bottomY = roadBottomY();
  const g = scene.add.graphics();
  g.fillStyle(ROAD_EDGE_COLOR, 1);
  g.fillTriangle(0, ROAD_TOP_Y, cx - ROAD_HALF_WIDTH_TOP, ROAD_TOP_Y, 0, bottomY);
  g.fillTriangle(
    GAME_WIDTH,
    ROAD_TOP_Y,
    cx + ROAD_HALF_WIDTH_TOP,
    ROAD_TOP_Y,
    GAME_WIDTH,
    bottomY,
  );
  g.fillStyle(ROAD_COLOR, 1);
  g.beginPath();
  g.moveTo(cx - ROAD_HALF_WIDTH_TOP, ROAD_TOP_Y);
  g.lineTo(cx + ROAD_HALF_WIDTH_TOP, ROAD_TOP_Y);
  g.lineTo(cx + ROAD_HALF_WIDTH_BOTTOM, bottomY);
  g.lineTo(cx - ROAD_HALF_WIDTH_BOTTOM, bottomY);
  g.closePath();
  g.fillPath();

  g.lineStyle(3, LANE_LINE_COLOR, 0.55);
  for (const laneT of [1 / 3, 2 / 3]) {
    g.beginPath();
    g.moveTo(
      cx + Phaser.Math.Linear(-ROAD_HALF_WIDTH_TOP, ROAD_HALF_WIDTH_TOP, laneT),
      ROAD_TOP_Y + 24,
    );
    g.lineTo(
      cx + Phaser.Math.Linear(-ROAD_HALF_WIDTH_BOTTOM, ROAD_HALF_WIDTH_BOTTOM, laneT),
      bottomY - 8,
    );
    g.strokePath();
  }
}
