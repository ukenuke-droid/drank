// Shared game types (PROJECT.md §9). Pure: no DOM, no audio, no storage.

/** 0..9, index into the active palette. */
export type ColorId = number;

/** Bottom → top, length 0..CAPACITY. */
export type Bottle = ColorId[];

/** One move. `to: 'guy'` is a feed to Little Lukas. Undo reverses it. */
export interface Move {
  from: number;
  to: number | 'guy';
  count: number;
}

export interface LevelDef {
  level: number;
  bottles: Bottle[];
  drinkColor: ColorId;
  /** 4 or 8. */
  drinkUnits: number;
}

export interface LevelState {
  bottles: Bottle[];
  /** 0..drinkUnits */
  drunk: number;
}

/** Result of a legal move: the new state plus the move (for the undo stack). */
export interface MoveResult {
  state: LevelState;
  move: Move;
}
