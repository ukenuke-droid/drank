import { describe, expect, it } from 'vitest';
import { CAPACITY, DIFFICULTY, TUTORIAL_LEVEL } from '../src/config';
import { colourChanges, difficultyFor, generateLevel } from '../src/core/generator';
import { hash, mulberry32 } from '../src/core/rng';
import { feed, initialState, isWon, pour } from '../src/core/rules';
import { solve } from '../src/core/solver';
import type { LevelDef, LevelState, Move } from '../src/core/types';

/** Replays a move list with the real rules; returns the final state or null if any move is illegal. */
function replay(def: LevelDef, moves: Move[]): LevelState | null {
  let s = initialState(def);
  for (const m of moves) {
    const r = m.to === 'guy' ? feed(s, def, m.from) : pour(s, def, m.from, m.to);
    if (!r || r.move.count !== m.count) return null;
    s = r.state;
  }
  return s;
}

describe('rng', () => {
  it('mulberry32 is deterministic and in [0, 1)', () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    for (let i = 0; i < 1000; i++) {
      const x = a();
      expect(x).toBe(b());
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
    expect(mulberry32(1)()).not.toBe(mulberry32(2)());
  });

  it('hash is stable and order-sensitive', () => {
    expect(hash(1, 2, 3)).toBe(hash(1, 2, 3));
    expect(hash(1, 2, 3)).not.toBe(hash(1, 3, 2));
    expect(hash(1, 2, 0)).not.toBe(hash(1, 2, 1));
    expect(Number.isInteger(hash(7))).toBe(true);
    expect(hash(7)).toBeGreaterThanOrEqual(0);
  });
});

describe('difficulty table', () => {
  it('matches §4.1 and never exceeds 12 bottles', () => {
    const total = (n: number) => {
      const r = difficultyFor(n);
      return r.sortColours + r.drinkUnits / 4 + r.emptyBottles;
    };
    expect([1, 2, 5, 6, 15, 16, 30, 31, 50, 51, 80, 81, 1000].map(total)).toEqual([
      5, 6, 6, 7, 7, 8, 8, 10, 10, 11, 11, 12, 12,
    ]);
    for (const r of DIFFICULTY) expect(r.sortColours + r.drinkUnits / 4 + r.emptyBottles).toBeLessThanOrEqual(12);
  });
});

describe('solver', () => {
  it('solves the tutorial layout', () => {
    const res = solve(TUTORIAL_LEVEL);
    expect(res.moves).not.toBeNull();
    expect(isWon(replay(TUTORIAL_LEVEL, res.moves!)!, TUTORIAL_LEVEL)).toBe(true);
  });

  it('reports an impossible layout as unsolvable', () => {
    // Two colours interleaved with no free space: no legal move at all.
    const def: LevelDef = { level: 0, bottles: [[0, 1, 0, 1], [1, 0, 1, 0]], drinkColor: 2, drinkUnits: 4 };
    const res = solve(def);
    expect(res.moves).toBeNull();
    expect(res.overBudget).toBe(false);
  });

  it('stops at the state budget', () => {
    const def = generateLevel(120);
    const res = solve(def, undefined, { maxStates: 3 });
    expect(res.overBudget || res.moves !== null).toBe(true);
    if (res.overBudget) expect(res.moves).toBeNull();
  });
});

describe('generator', () => {
  it('level 1 is the tutorial layout', () => {
    expect(generateLevel(1)).toEqual(TUTORIAL_LEVEL);
  });

  // Levels 2–200: all generate, are solvable, and are identical when generated twice (§12 M2).
  it('levels 2–200 are valid, solvable and deterministic', () => {
    let maxVisited = 0;
    let worstLevel = 0;
    for (let n = 2; n <= 200; n++) {
      const def = generateLevel(n);
      const again = generateLevel(n);
      expect(again).toEqual(def);

      const row = difficultyFor(n);
      expect(def.level).toBe(n);
      expect(def.drinkUnits).toBe(row.drinkUnits);
      expect(def.bottles.length).toBeLessThanOrEqual(12);
      expect(def.bottles.filter((b) => b.length === 0).length).toBe(row.emptyBottles);

      // Unit counts: 4 per sort colour, drinkUnits of the drink colour, all ids 0..9.
      const counts = new Map<number, number>();
      for (const b of def.bottles) {
        expect(b.length === 0 || b.length === CAPACITY).toBe(true);
        for (const u of b) counts.set(u, (counts.get(u) ?? 0) + 1);
      }
      for (const [c, k] of counts) {
        expect(c).toBeGreaterThanOrEqual(0);
        expect(c).toBeLessThan(10);
        expect(k).toBe(c === def.drinkColor ? def.drinkUnits : CAPACITY);
      }
      expect(counts.get(def.drinkColor)).toBe(def.drinkUnits);

      // Rejection rules hold.
      const filled = def.bottles.filter((b) => b.length > 0);
      expect(filled.some((b) => b.every((u) => u === b[0]))).toBe(false);
      expect(colourChanges(filled)).toBeGreaterThanOrEqual(2 * filled.length);

      // Solvable: the solver's moves really win with the real rules.
      const res = solve(def);
      expect(res.moves, `level ${n}`).not.toBeNull();
      expect(isWon(replay(def, res.moves!)!, def)).toBe(true);
      if (res.visited > maxVisited) {
        maxVisited = res.visited;
        worstLevel = n;
      }
    }
    console.log(`solver: most states visited for an accepted level = ${maxVisited} (level ${worstLevel})`);
  }, 120_000);

  it('different levels differ', () => {
    expect(generateLevel(40)).not.toEqual(generateLevel(41));
  });
});
