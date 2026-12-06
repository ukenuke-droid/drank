// Level generator (PROJECT.md §4.2). Pure logic.
// The layout of level n depends only on n and SEED_BASE: same n → same level, every time.
import {
  CAPACITY,
  DIFFICULTY,
  GEN_MAX_ATTEMPTS,
  PALETTE_SIZE,
  SEED_BASE,
  TUTORIAL_LEVEL,
  type DifficultyRow,
} from '../config';
import { hash, mulberry32, randInt, shuffle } from './rng';
import { solve, type SolveOptions } from './solver';
import type { Bottle, ColorId, LevelDef } from './types';

/** The difficulty row for level n (§4.1). */
export function difficultyFor(n: number): DifficultyRow {
  let row = DIFFICULTY[0];
  for (const r of DIFFICULTY) if (n >= r.minLevel) row = r;
  return row;
}

/** Colour changes between neighbouring units inside each bottle. */
export function colourChanges(bottles: Bottle[]): number {
  let n = 0;
  for (const b of bottles) for (let i = 1; i < b.length; i++) if (b[i] !== b[i - 1]) n++;
  return n;
}

/** One candidate layout for (n, attempt) with the given row; not yet checked. */
export function buildCandidate(n: number, attempt: number, row: DifficultyRow, sortColours: number): LevelDef {
  const rng = mulberry32(hash(SEED_BASE, n, attempt));
  const ids: ColorId[] = shuffle(rng, Array.from({ length: PALETTE_SIZE }, (_, i) => i)).slice(0, sortColours + 1);
  const drinkColor = ids[randInt(rng, ids.length)];
  const units: ColorId[] = [];
  for (const c of ids) {
    const count = c === drinkColor ? row.drinkUnits : CAPACITY;
    for (let k = 0; k < count; k++) units.push(c);
  }
  shuffle(rng, units);
  const bottles: Bottle[] = [];
  for (let i = 0; i < units.length; i += CAPACITY) bottles.push(units.slice(i, i + CAPACITY));
  for (let e = 0; e < row.emptyBottles; e++) bottles.push([]);
  return { level: n, bottles, drinkColor, drinkUnits: row.drinkUnits };
}

/** Why a candidate is rejected, or null when it is accepted (§4.2 step 5). */
export function rejectReason(def: LevelDef, solveOpts?: SolveOptions): 'solid' | 'changes' | 'solver' | null {
  const filled = def.bottles.filter((b) => b.length > 0);
  if (filled.some((b) => b.length === CAPACITY && b.every((u) => u === b[0]))) return 'solid';
  if (colourChanges(filled) < 2 * filled.length) return 'changes';
  if (!solve(def, undefined, solveOpts).moves) return 'solver';
  return null;
}

/**
 * The layout of level n. Level 1 is the fixed tutorial layout (§7).
 * Tries attempts 0..49; after 50 failures drops one sort colour and starts again.
 */
export function generateLevel(n: number, solveOpts?: SolveOptions): LevelDef {
  if (n <= 1) return { ...TUTORIAL_LEVEL, bottles: TUTORIAL_LEVEL.bottles.map((b) => b.slice()) };
  const row = difficultyFor(n);
  for (let sort = row.sortColours; sort >= 1; sort--) {
    for (let attempt = 0; attempt < GEN_MAX_ATTEMPTS; attempt++) {
      const def = buildCandidate(n, attempt, row, sort);
      if (rejectReason(def, solveOpts) === null) return def;
    }
  }
  // Never reached in practice (tests cover levels 2–200). Never crash the game: replay the tutorial layout.
  return { ...TUTORIAL_LEVEL, level: n, bottles: TUTORIAL_LEVEL.bottles.map((b) => b.slice()) };
}
