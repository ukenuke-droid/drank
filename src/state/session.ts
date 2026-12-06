// Current level and undo stack, with save/resume (PROJECT.md §3.5, §9).
import { CAPACITY } from '../config';
import { generateLevel } from '../core/generator';
import { feed, initialState, isWon, isStuck, pour, undoMove } from '../core/rules';
import type { LevelDef, LevelState, Move, MoveResult } from '../core/types';
import type { SessionSave } from './save';

const cloneState = (s: LevelState): LevelState => ({ bottles: s.bottles.map((b) => b.slice()), drunk: s.drunk });

export class Session {
  state: LevelState;
  undoStack: Move[] = [];

  constructor(readonly def: LevelDef) {
    this.state = initialState(def);
  }

  /**
   * Rebuilds a session from the save, or returns null when the saved data does not fit this level.
   * Check: the state has valid bottles, and undoing every saved move leads back exactly to the level's start.
   */
  static resume(def: LevelDef, saved: SessionSave | undefined): Session | null {
    if (!saved || saved.level !== def.level) return null;
    const { state, undo } = saved;
    if (state.bottles.length !== def.bottles.length) return null;
    if (state.drunk < 0 || state.drunk > def.drinkUnits) return null;
    if (state.bottles.some((b) => b.length > CAPACITY)) return null;
    try {
      let s = cloneState(state);
      for (let i = undo.length - 1; i >= 0; i--) {
        const m = undo[i];
        if (m.from >= s.bottles.length || (m.to !== 'guy' && m.to >= s.bottles.length)) return null;
        if (m.to !== 'guy' && s.bottles[m.to].length < m.count) return null;
        s = undoMove(s, def, m);
        if (s.drunk < 0 || s.bottles.some((b) => b.length > CAPACITY)) return null;
      }
      if (JSON.stringify(s) !== JSON.stringify(initialState(def))) return null;
    } catch {
      return null;
    }
    const session = new Session(def);
    session.state = cloneState(state);
    session.undoStack = undo.map((m) => ({ ...m }));
    return session;
  }

  /** What goes into the save's `session` field. */
  toSave(): SessionSave {
    return { level: this.def.level, state: cloneState(this.state), undo: this.undoStack.map((m) => ({ ...m })) };
  }

  pour(from: number, to: number): MoveResult | null {
    return this.commit(pour(this.state, this.def, from, to));
  }

  feed(from: number): MoveResult | null {
    return this.commit(feed(this.state, this.def, from));
  }

  /** Reverses the last move and returns it, or null when there is nothing to undo. */
  undo(): Move | null {
    const move = this.undoStack.pop();
    if (!move) return null;
    this.state = undoMove(this.state, this.def, move);
    return move;
  }

  /** Back to the starting layout (same layout: levels are seeded). Clears the undo history. */
  restart(): void {
    this.state = initialState(this.def);
    this.undoStack = [];
  }

  get won(): boolean {
    return isWon(this.state, this.def);
  }

  get stuck(): boolean {
    return isStuck(this.state, this.def);
  }

  private commit(result: MoveResult | null): MoveResult | null {
    if (result) {
      this.state = result.state;
      this.undoStack.push(result.move);
    }
    return result;
  }
}

// Level cache: the next level is generated in the background so "Next Level" is instant (§4.2).
const levelCache = new Map<number, LevelDef>();

/** The level definition for n (cached). */
export function getLevel(n: number): LevelDef {
  let def = levelCache.get(n);
  if (!def) {
    def = generateLevel(n);
    levelCache.set(n, def);
    // Keep only a few levels around.
    for (const k of levelCache.keys()) if (k < n - 1) levelCache.delete(k);
  }
  return def;
}

/** Generate level n in the background after `delayMs`. */
export function pregenerateLevel(n: number, delayMs: number): void {
  setTimeout(() => getLevel(n), delayMs);
}
