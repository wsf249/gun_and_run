import { LOGICAL_WIDTH, getLayout } from '../view/layout';

export const GAME_WIDTH = LOGICAL_WIDTH;

/** Logical canvas height: 1280–1600 by device shape, fixed for the length of a run. */
export function gameHeight(): number {
  return getLayout().height;
}

/** Road trapezoid half-widths (centered). Bottom = full screen width; top ≈ 50% screen width. */
export const ROAD_HALF_WIDTH_BOTTOM = GAME_WIDTH / 2;
/** 50% of screen total width at the horizon → half-width is 25% of `GAME_WIDTH`. */
export const ROAD_HALF_WIDTH_TOP = GAME_WIDTH * 0.25;

/** Road spans full viewport height (no separate sky band). */
export const ROAD_TOP_Y = 0;
export function roadBottomY(): number {
  return gameHeight();
}

/** Player anchor Y (feet line). */
export function playerY(): number {
  return roadBottomY() - 24;
}

/** Player hitbox half-width (lane clamp + touch overlap vs `PLAYER_DISPLAY_*`). */
export const PLAYER_HALF_WIDTH = 28;

/** On-screen soldier sprite size (game pixels); source PNG can be any resolution. */
export const PLAYER_DISPLAY_WIDTH = PLAYER_HALF_WIDTH * 2;
export const PLAYER_DISPLAY_HEIGHT = 48;

/** Soldier idle ↔ walk texture swap period while movement input is active (ms). */
export const SOLDIER_MOVE_TEXTURE_FLIP_MS = 180;

/** Lane divider color (subtle). */
export const LANE_LINE_COLOR = 0x3d4a5c;
export const ROAD_COLOR = 0x2a2f38;
export const ROAD_EDGE_COLOR = 0x1c222b;

/**
 * Half-width of the playable road at baseline (bottom), for clamping player X.
 */
export function roadHalfWidthAtBottom(): number {
  return ROAD_HALF_WIDTH_BOTTOM;
}

/**
 * Half-width of the road at a given Y (linear interpolation top→bottom).
 */
export function roadHalfWidthAtY(y: number): number {
  const span = roadVerticalSpan();
  const t = span <= 0 ? 1 : Math.min(1, Math.max(0, (y - ROAD_TOP_Y) / span));
  return ROAD_HALF_WIDTH_TOP + t * (ROAD_HALF_WIDTH_BOTTOM - ROAD_HALF_WIDTH_TOP);
}

/**
 * Road half-width at Y with extrapolation above the horizon (spawn band) and cap at bottom.
 */
export function roadHalfWidthAlongPerspective(y: number): number {
  const span = roadVerticalSpan();
  const rawT = (y - ROAD_TOP_Y) / span;
  const t = Math.min(1, Math.max(-0.45, rawT));
  return ROAD_HALF_WIDTH_TOP + t * (ROAD_HALF_WIDTH_BOTTOM - ROAD_HALF_WIDTH_TOP);
}

/** Scale vs horizon line; enemies use this so size tracks road widening. */
export function enemyPerspectiveScale(y: number): number {
  const w = roadHalfWidthAlongPerspective(y);
  return Math.max(0.12, w / ROAD_HALF_WIDTH_TOP);
}

/** Full vertical span of the road (for percentage bands). */
function roadVerticalSpan(): number {
  return roadBottomY() - ROAD_TOP_Y;
}

/** Enemies at or below this Y switch to chasing the player (bottom 10% of road). */
export function enemyChaseThresholdY(): number {
  return roadBottomY() - 0.1 * roadVerticalSpan();
}

/** Aim-assist only considers enemies with `y >=` this (bottom 15% of road). */
export function aimAssistBandMinY(): number {
  return roadBottomY() - 0.15 * roadVerticalSpan();
}

/** Horizontal pursuit speed when swarming (px/s). */
export const ENEMY_CHASE_LATERAL_SPEED = 440;
/** Keep enemy sprite centers above this offset from canvas bottom while swarming. */
export const ENEMY_ONSCREEN_BOTTOM_MARGIN = 56;
