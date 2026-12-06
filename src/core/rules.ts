// Legal moves, apply, undo, win check, stuck check (PROJECT.md §3). Pure logic.
// Every function is immutable: it returns a new state and never changes its input.
import { CAPACITY } from '../config';
import type { Bottle, ColorId, LevelDef, LevelState, Move, MoveResult } from './types';

function cloneState(state: LevelState): LevelState {
  return { bottles: state.bottles.map((b) => b.slice()), drunk: state.drunk };
}

/** Starting state of a level. */
export function initialState(def: LevelDef): LevelState {
  return { bottles: def.bottles.map((b) => b.slice()), drunk: 0 };
}

export function topColor(bottle: Bottle): ColorId | undefined {
  return bottle.length ? bottle[bottle.length - 1] : undefined;
}

/** Number of same-coloured units at the top of the bottle. */
export function topRunLength(bottle: Bottle): number {
  const top = topColor(bottle);
  if (top === undefined) return 0;
  let n = 0;
  for (let i = bottle.length - 1; i >= 0 && bottle[i] === top; i--) n++;
  return n;
}

/** 4 units of one sort colour (§3.2.6). 4 drink-colour units are NOT complete (§3.2.7). */
export function isComplete(bottle: Bottle, def: LevelDef): boolean {
  if (bottle.length !== CAPACITY) return false;
  const c = bottle[0];
  return c !== def.drinkColor && bottle.every((u) => u === c);
}

/** A bottle can be picked up when it has water and is not complete. */
export function canSelect(state: LevelState, def: LevelDef, i: number): boolean {
  const b = state.bottles[i];
  return b !== undefined && b.length > 0 && !isComplete(b, def);
}

/** Units a pour from → to would move; 0 when the pour is illegal (§3.2.3–4). */
export function pourCount(state: LevelState, def: LevelDef, from: number, to: number): number {
  if (from === to) return 0;
  const src = state.bottles[from];
  const dst = state.bottles[to];
  if (!src || !dst) return 0;
  if (src.length === 0 || isComplete(src, def)) return 0;
  if (dst.length >= CAPACITY || isComplete(dst, def)) return 0;
  if (dst.length > 0 && topColor(dst) !== topColor(src)) return 0;
  return Math.min(topRunLength(src), CAPACITY - dst.length);
}

export function canPour(state: LevelState, def: LevelDef, from: number, to: number): boolean {
  return pourCount(state, def, from, to) > 0;
}

/** Pour from → to. Returns null when illegal (nothing moves). */
export function pour(state: LevelState, def: LevelDef, from: number, to: number): MoveResult | null {
  const count = pourCount(state, def, from, to);
  if (count === 0) return null;
  const next = cloneState(state);
  const units = next.bottles[from].splice(next.bottles[from].length - count, count);
  next.bottles[to].push(...units);
  return { state: next, move: { from, to, count } };
}

/** Units Little Lukas would drink from this bottle; 0 when he refuses (§3.3). */
export function feedCount(state: LevelState, def: LevelDef, from: number): number {
  const src = state.bottles[from];
  if (!src || src.length === 0) return 0;
  if (topColor(src) !== def.drinkColor) return 0;
  const run = topRunLength(src);
  // He always has room for the whole run in a valid level; guard anyway.
  if (state.drunk + run > def.drinkUnits) return 0;
  return run;
}

export function canFeed(state: LevelState, def: LevelDef, from: number): boolean {
  return feedCount(state, def, from) > 0;
}

/** Feed the whole top run of `from` to Little Lukas. Returns null when he refuses. */
export function feed(state: LevelState, def: LevelDef, from: number): MoveResult | null {
  const count = feedCount(state, def, from);
  if (count === 0) return null;
  const next = cloneState(state);
  next.bottles[from].length -= count;
  next.drunk += count;
  return { state: next, move: { from, to: 'guy', count } };
}

/** Reverse a move made from the state just before it (§3.5). */
export function undoMove(state: LevelState, def: LevelDef, move: Move): LevelState {
  const next = cloneState(state);
  if (move.to === 'guy') {
    next.drunk -= move.count;
    for (let k = 0; k < move.count; k++) next.bottles[move.from].push(def.drinkColor);
  } else {
    const dst = next.bottles[move.to];
    const units = dst.splice(dst.length - move.count, move.count);
    next.bottles[move.from].push(...units);
  }
  return next;
}

/** Little Lukas is full and every bottle is empty or complete (§3.4). */
export function isWon(state: LevelState, def: LevelDef): boolean {
  if (state.drunk !== def.drinkUnits) return false;
  return state.bottles.every((b) => b.length === 0 || isComplete(b, def));
}

/** True when any pour or feed is legal. */
export function hasLegalMove(state: LevelState, def: LevelDef): boolean {
  const n = state.bottles.length;
  for (let from = 0; from < n; from++) {
    if (canFeed(state, def, from)) return true;
    for (let to = 0; to < n; to++) {
      if (canPour(state, def, from, to)) return true;
    }
  }
  return false;
}

/** No legal move and not won (§3.5). */
export function isStuck(state: LevelState, def: LevelDef): boolean {
  return !isWon(state, def) && !hasLegalMove(state, def);
}
