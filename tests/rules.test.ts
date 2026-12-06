import { describe, expect, it } from 'vitest';
import { TUTORIAL_LEVEL } from '../src/config';
import {
  canFeed,
  canPour,
  canSelect,
  feed,
  hasLegalMove,
  initialState,
  isComplete,
  isStuck,
  isWon,
  pour,
  pourCount,
  topColor,
  topRunLength,
  undoMove,
} from '../src/core/rules';
import type { LevelDef, LevelState } from '../src/core/types';
import { Session } from '../src/state/session';

const D = 5; // drink colour in these tests
const def = (bottles: number[][], drinkUnits = 4): LevelDef => ({ level: 1, bottles, drinkColor: D, drinkUnits });
const st = (bottles: number[][], drunk = 0): LevelState => ({ bottles, drunk });

describe('top run', () => {
  it('reads the top colour and run length', () => {
    expect(topColor([])).toBeUndefined();
    expect(topRunLength([])).toBe(0);
    expect(topColor([0, 1, 1])).toBe(1);
    expect(topRunLength([0, 1, 1])).toBe(2);
    expect(topRunLength([2, 2, 2, 2])).toBe(4);
  });
});

describe('complete bottles', () => {
  const d = def([]);
  it('4 of one sort colour is complete', () => expect(isComplete([1, 1, 1, 1], d)).toBe(true));
  it('3 of one colour is not', () => expect(isComplete([1, 1, 1], d)).toBe(false));
  it('mixed is not', () => expect(isComplete([1, 1, 1, 2], d)).toBe(false));
  it('4 of the drink colour is not complete', () => expect(isComplete([D, D, D, D], d)).toBe(false));
  it('complete and empty bottles cannot be selected', () => {
    const s = st([[1, 1, 1, 1], [], [2], [D, D, D, D]]);
    expect(canSelect(s, d, 0)).toBe(false);
    expect(canSelect(s, d, 1)).toBe(false);
    expect(canSelect(s, d, 2)).toBe(true);
    expect(canSelect(s, d, 3)).toBe(true);
  });
});

describe('pouring', () => {
  const d = def([]);
  it('pours onto the same colour', () => {
    const r = pour(st([[0, 1], [2, 1]]), d, 0, 1)!;
    expect(r.state.bottles).toEqual([[0], [2, 1, 1]]);
    expect(r.move).toEqual({ from: 0, to: 1, count: 1 });
  });
  it('pours into an empty bottle', () => {
    const r = pour(st([[0, 1, 1], []]), d, 0, 1)!;
    expect(r.state.bottles).toEqual([[0], [1, 1]]);
  });
  it('moves min(topRun, free space)', () => {
    expect(pourCount(st([[1, 1, 1], [0, 0, 1]]), d, 0, 1)).toBe(1);
    expect(pourCount(st([[0, 1, 1, 1], [1]]), d, 0, 1)).toBe(3);
    expect(pourCount(st([[1, 1, 1, 1], []]), def([]), 0, 1)).toBe(0); // complete source
  });
  it('is illegal from an empty bottle', () => expect(canPour(st([[], []]), d, 0, 1)).toBe(false));
  it('is illegal into a full bottle', () => expect(canPour(st([[1], [0, 0, 2, 1]]), d, 0, 1)).toBe(false));
  it('is illegal onto a different colour', () => expect(canPour(st([[1], [2]]), d, 0, 1)).toBe(false));
  it('is illegal onto itself', () => expect(canPour(st([[1], []]), d, 0, 0)).toBe(false));
  it('is illegal from a complete bottle', () => expect(canPour(st([[1, 1, 1, 1], []]), d, 0, 1)).toBe(false));
  it('drink-colour units pour like any colour, and a full drink bottle can still be poured', () => {
    expect(pour(st([[0, D], [D]]), d, 0, 1)!.state.bottles).toEqual([[0], [D, D]]);
    expect(canPour(st([[D, D, D, D], []]), d, 0, 1)).toBe(true);
  });
  it('an illegal pour returns null and leaves the state alone', () => {
    const s = st([[1], [2]]);
    expect(pour(s, d, 0, 1)).toBeNull();
    expect(s.bottles).toEqual([[1], [2]]);
  });
  it('does not mutate the input state', () => {
    const s = st([[0, 1], []]);
    pour(s, d, 0, 1);
    expect(s.bottles).toEqual([[0, 1], []]);
  });
});

describe('feeding', () => {
  const d = def([]);
  it('drinks the whole top run of the drink colour', () => {
    const r = feed(st([[0, D, D], []], 1), d, 0)!;
    expect(r.state.bottles[0]).toEqual([0]);
    expect(r.state.drunk).toBe(3);
    expect(r.move).toEqual({ from: 0, to: 'guy', count: 2 });
  });
  it('drinks a full bottle of the drink colour', () => {
    const r = feed(st([[D, D, D, D]]), d, 0)!;
    expect(r.state.bottles[0]).toEqual([]);
    expect(r.state.drunk).toBe(4);
  });
  it('refuses any other colour', () => {
    expect(canFeed(st([[D, 1]]), d, 0)).toBe(false);
    expect(feed(st([[D, 1]]), d, 0)).toBeNull();
  });
  it('refuses an empty bottle', () => expect(canFeed(st([[]]), d, 0)).toBe(false));
});

describe('undo', () => {
  const d = def([]);
  it('reverses a pour', () => {
    const s = st([[0, 1, 1], [2, 1]]);
    const r = pour(s, d, 0, 1)!;
    expect(r.state.bottles).toEqual([[0], [2, 1, 1, 1]]);
    expect(undoMove(r.state, d, r.move)).toEqual(s);
  });
  it('reverses a feed', () => {
    const s = st([[0, D, D]], 2);
    const r = feed(s, d, 0)!;
    expect(undoMove(r.state, d, r.move)).toEqual(s);
  });
  it('session undo walks back through pours and feeds', () => {
    const session = new Session(TUTORIAL_LEVEL);
    const start = initialState(TUTORIAL_LEVEL);
    expect(session.undo()).toBeNull();
    session.pour(0, 3);
    session.feed(1);
    expect(session.state.drunk).toBe(2);
    expect(session.undo()).toEqual({ from: 1, to: 'guy', count: 2 });
    expect(session.state.drunk).toBe(0);
    expect(session.undo()).toEqual({ from: 0, to: 3, count: 2 });
    expect(session.state).toEqual(start);
  });
  it('restart returns to the starting layout and clears undo', () => {
    const session = new Session(TUTORIAL_LEVEL);
    session.pour(0, 3);
    session.restart();
    expect(session.state).toEqual(initialState(TUTORIAL_LEVEL));
    expect(session.undoStack).toEqual([]);
  });
});

describe('win check', () => {
  const d = def([]);
  it('needs him full and every bottle empty or complete', () => {
    expect(isWon(st([[1, 1, 1, 1], []], 4), d)).toBe(true);
    expect(isWon(st([[1, 1, 1, 1], []], 3), d)).toBe(false);
    expect(isWon(st([[1, 1, 1], [1]], 4), d)).toBe(false);
  });
  it('a bottle of 4 drink units does not count as sorted', () => {
    expect(isWon(st([[1, 1, 1, 1], [D, D, D, D]], 0), d)).toBe(false);
  });
});

describe('stuck check', () => {
  it('is stuck when no pour or feed is legal', () => {
    const d = def([]);
    const s = st([[0, 1, 0, 1], [1, 0, 1, 0]]);
    expect(hasLegalMove(s, d)).toBe(false);
    expect(isStuck(s, d)).toBe(true);
  });
  it('a feed counts as a legal move', () => {
    const d = def([]);
    const s = st([[0, 1, 0, D], [1, 0, 1, 0]]);
    expect(isStuck(s, d)).toBe(false);
  });
  it('is not stuck when won', () => {
    const d = def([]);
    expect(isStuck(st([[1, 1, 1, 1]], 4), d)).toBe(false);
  });
});

describe('tutorial level (§7)', () => {
  it('matches the spec layout', () => {
    const [A, B, Dk] = [0, 2, 5];
    expect(TUTORIAL_LEVEL.bottles).toEqual([[A, Dk, B, B], [B, A, Dk, Dk], [A, B, Dk, A], [], []]);
    expect(TUTORIAL_LEVEL.drinkColor).toBe(Dk);
    expect(TUTORIAL_LEVEL.drinkUnits).toBe(4);
  });
  it('can be played to a win', () => {
    const s = new Session(TUTORIAL_LEVEL);
    const steps: Array<[number, number | 'guy']> = [
      [0, 3], [1, 'guy'], [0, 'guy'], [2, 0], [2, 'guy'], [2, 3], [1, 0], [1, 3], [2, 0],
    ];
    for (const [from, to] of steps) {
      expect(s.won).toBe(false);
      const r = to === 'guy' ? s.feed(from) : s.pour(from, to);
      expect(r, `${from}→${to}`).not.toBeNull();
    }
    expect(s.won).toBe(true);
    expect(s.stuck).toBe(false);
  });
});
