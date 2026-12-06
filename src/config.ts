// Every tunable number and name lives here (PROJECT.md §11).
import type { LevelDef } from './core/types';

export const APP_NAME = 'Drank';
export const PLAYER_NAME = 'Vicky';
export const MASCOT_NAME = 'Little Lukas';

/** Shown in Settings so Lukas can tell which build a phone has. */
export const APP_VERSION = '0.2.0';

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

/** Seed for every generated level: level n's layout depends only on n and this (§4.2). */
export const SEED_BASE = 0x5d1a5017;

/** Number of colour slots in every palette (§8.2). */
export const PALETTE_SIZE = 10;

export interface DifficultyRow {
  /** First level this row applies to (it runs until the next row's minLevel). */
  minLevel: number;
  sortColours: number;
  /** 4 or 8. */
  drinkUnits: number;
  emptyBottles: number;
}

/**
 * Difficulty table (§4.1). Level 1 is the fixed tutorial layout and does not use its row.
 * Total bottles = sortColours + drinkUnits / 4 + emptyBottles (never more than 12).
 */
export const DIFFICULTY: readonly DifficultyRow[] = [
  { minLevel: 1, sortColours: 2, drinkUnits: 4, emptyBottles: 2 }, //  5 bottles (tutorial)
  { minLevel: 2, sortColours: 3, drinkUnits: 4, emptyBottles: 2 }, //  6
  { minLevel: 6, sortColours: 4, drinkUnits: 4, emptyBottles: 2 }, //  7
  { minLevel: 16, sortColours: 5, drinkUnits: 4, emptyBottles: 2 }, //  8
  { minLevel: 31, sortColours: 6, drinkUnits: 8, emptyBottles: 2 }, // 10
  { minLevel: 51, sortColours: 7, drinkUnits: 8, emptyBottles: 2 }, // 11
  { minLevel: 81, sortColours: 8, drinkUnits: 8, emptyBottles: 2 }, // 12
];

/** Generator (§4.2): attempts per row before dropping one sort colour. */
export const GEN_MAX_ATTEMPTS = 50;

/** Solver budget per attempt (§4.3). Over budget counts as unsolvable. */
export const SOLVER_MAX_STATES = 150_000;
export const SOLVER_MAX_MS = 250;

/** Delay before the next level is generated in the background (§4.2). */
export const PREGEN_DELAY_MS = 500;

/** Save (§9). */
export const SAVE_KEY = 'sipsort.save';
export const SAVE_DEBOUNCE_MS = 200;
export const DEFAULT_BACKGROUND = 'bg-sky';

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
