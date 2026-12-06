// Current level and undo stack. M1: in memory only; M2 adds saving and resume.
import { feed, initialState, isWon, isStuck, pour, undoMove } from '../core/rules';
import type { LevelDef, LevelState, Move, MoveResult } from '../core/types';

export class Session {
  state: LevelState;
  undoStack: Move[] = [];

  constructor(readonly def: LevelDef) {
    this.state = initialState(def);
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
