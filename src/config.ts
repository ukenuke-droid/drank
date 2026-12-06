// Every tunable number and name lives here (PROJECT.md §11).
import type { LevelDef } from './core/types';

export const APP_NAME = 'Drank';
export const PLAYER_NAME = 'Vicky';
export const MASCOT_NAME = 'Little Lukas';

/** Shown in Settings so Lukas can tell which build a phone has. */
export const APP_VERSION = '0.1.0';

/** Units a bottle holds (§3.1). */
export const CAPACITY = 4;

/** Active water colour set until the store exists (M7). See data/palettes.ts. */
export const DEFAULT_COLOR_SET = 'classic';

/**
 * Level 1: the fixed tutorial layout (§7), bottom → top.
 * A = Strawberry (0), B = Lemon (2), D = Blueberry (5, the drink colour).
 */
const A = 0;
const B = 2;
const D = 5;
export const TUTORIAL_LEVEL: LevelDef = {
  level: 1,
  bottles: [[A, D, B, B], [B, A, D, D], [A, B, D, A], [], []],
  drinkColor: D,
  drinkUnits: 4,
};

/** Layout (§6.2). */
export const LAYOUT = {
  /** Most bottles in one row; more than this splits into two rows (top row gets the extra one). */
  maxPerRow: 6,
  /** Largest bottle width in CSS px. */
  maxBottleWidth: 76,
};

/** Animation timings in ms, and sizes (§6.3). */
export const ANIM = {
  selectLiftPx: 18,
  selectMs: 100,
  /** Pour ≈ 450 ms: move beside target + tilt, stream, return. */
  pourMoveMs: 150,
  pourStreamMs: 170,
  pourReturnMs: 130,
  pourTiltDeg: 60,
  /** Feed ≈ 650 ms: arc to his mouth + tilt, stream, return. */
  feedMoveMs: 220,
  feedStreamMs: 250,
  feedReturnMs: 180,
  feedTiltDeg: 70,
  /** Bottle complete: cap drops on + sparkle. */
  completeMs: 300,
  /** Illegal move: target shakes. */
  shakeMs: 200,
  /** Little Lukas refuses the wrong colour (placeholder jar shake). */
  refuseMs: 300,
  /** Belly/jar fill change (with overshoot when growing). */
  fillMs: 400,
};
