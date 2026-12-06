// Depth-first solver (PROJECT.md §4.3). Pure logic.
// Used by the generator to reject unsolvable layouts, by tests, and later maybe by hints.
import { SOLVER_MAX_MS, SOLVER_MAX_STATES } from '../config';
import { feed, initialState, isComplete, isWon, pour } from './rules';
import type { LevelDef, LevelState, Move } from './types';

export interface SolveOptions {
  maxStates?: number;
  maxMs?: number;
  /** Clock in ms (injectable for tests). */
  now?: () => number;
}

export interface SolveResult {
  /** Moves from the start state to a win, or null when unsolvable / over budget. */
  moves: Move[] | null;
  /** Distinct states visited. */
  visited: number;
  /** True when the search stopped because of the budget. */
  overBudget: boolean;
}

/** Canonical key: bottle strings sorted (bottle order does not matter) plus `drunk`. */
export function stateKey(state: LevelState): string {
  return state.bottles.map((b) => b.join('')).sort().join('|') + '#' + state.drunk;
}

function singleColour(b: number[]): boolean {
  for (let i = 1; i < b.length; i++) if (b[i] !== b[0]) return false;
  return true;
}

export function solve(def: LevelDef, start: LevelState = initialState(def), opts: SolveOptions = {}): SolveResult {
  const maxStates = opts.maxStates ?? SOLVER_MAX_STATES;
  const maxMs = opts.maxMs ?? SOLVER_MAX_MS;
  const now = opts.now ?? (() => Date.now());
  const t0 = now();
  const visited = new Set<string>();
  const path: Move[] = [];
  let overBudget = false;

  function dfs(state: LevelState): boolean {
    if (isWon(state, def)) return true;
    const key = stateKey(state);
    if (visited.has(key)) return false;
    visited.add(key);
    if (visited.size > maxStates || ((visited.size & 1023) === 0 && now() - t0 > maxMs)) {
      overBudget = true;
      return false;
    }

    const n = state.bottles.length;

    // Forced move: feeding is always safe, so when any top is the drink colour, feed it first.
    for (let i = 0; i < n; i++) {
      const r = feed(state, def, i);
      if (r) {
        path.push(r.move);
        if (dfs(r.state)) return true;
        path.pop();
        return false;
      }
    }

    // Pours: onto matching colours first, then into (only the first) empty bottle.
    for (let from = 0; from < n; from++) {
      const src = state.bottles[from];
      if (src.length === 0 || isComplete(src, def)) continue;
      let emptyTarget = -1;
      for (let to = 0; to < n; to++) {
        if (to === from) continue;
        if (state.bottles[to].length === 0) {
          if (emptyTarget < 0) emptyTarget = to;
          continue;
        }
        const r = pour(state, def, from, to);
        if (!r) continue;
        path.push(r.move);
        if (dfs(r.state)) return true;
        path.pop();
        if (overBudget) return false;
      }
      if (emptyTarget >= 0 && !singleColour(src)) {
        const r = pour(state, def, from, emptyTarget);
        if (r) {
          path.push(r.move);
          if (dfs(r.state)) return true;
          path.pop();
          if (overBudget) return false;
        }
      }
    }
    return false;
  }

  const ok = dfs(start);
  return { moves: ok ? path.slice() : null, visited: visited.size, overBudget };
}
