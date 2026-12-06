import { afterEach, describe, expect, it, vi } from 'vitest';
import { SAVE_KEY, TUTORIAL_LEVEL } from '../src/config';
import { generateLevel } from '../src/core/generator';
import {
  defaultSave,
  loadSave,
  migrate,
  Saver,
  writeSave,
  type SaveV1,
  type StorageLike,
} from '../src/state/save';
import { getLevel, Session } from '../src/state/session';

class FakeStorage implements StorageLike {
  data = new Map<string, string>();
  writes = 0;
  getItem(k: string): string | null {
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string): void {
    this.writes++;
    this.data.set(k, v);
  }
}

const throwing: StorageLike = {
  getItem: () => {
    throw new Error('blocked');
  },
  setItem: () => {
    throw new Error('quota');
  },
};

afterEach(() => vi.useRealTimers());

describe('save: load and fallback', () => {
  it('first launch gives a fresh default save at level 1', () => {
    const r = loadSave(new FakeStorage());
    expect(r.fresh).toBe(true);
    expect(r.firstLaunch).toBe(true);
    expect(r.save).toEqual(defaultSave());
    expect(r.save.level).toBe(1);
    expect(r.save.version).toBe(1);
  });

  it('round-trips a save, including the session and undo history', () => {
    const st = new FakeStorage();
    const save = defaultSave();
    save.level = 7;
    save.kisses = 30;
    save.equipped.hat = 'hat-party';
    save.session = { level: 7, state: { bottles: [[1, 2], [], [3]], drunk: 4 }, undo: [{ from: 0, to: 'guy', count: 4 }] };
    expect(writeSave(save, st)).toBe(true);
    expect(st.data.has(SAVE_KEY)).toBe(true);
    const r = loadSave(st);
    expect(r.fresh).toBe(false);
    expect(r.save).toEqual(save);
  });

  it('corrupt JSON falls back to a fresh save', () => {
    const st = new FakeStorage();
    st.data.set(SAVE_KEY, '{not json');
    const r = loadSave(st);
    expect(r.fresh).toBe(true);
    expect(r.firstLaunch).toBe(false);
    expect(r.save).toEqual(defaultSave());
  });

  it('unknown versions and non-objects fall back to a fresh save', () => {
    for (const text of ['{"version":99,"level":5}', '42', 'null', '[]', '"hi"']) {
      const st = new FakeStorage();
      st.data.set(SAVE_KEY, text);
      expect(loadSave(st).save).toEqual(defaultSave());
    }
  });

  it('storage that throws on read and write never crashes', () => {
    expect(loadSave(throwing).save).toEqual(defaultSave());
    expect(writeSave(defaultSave(), throwing)).toBe(false);
    expect(loadSave(undefined).save).toEqual(defaultSave());
  });

  it('malformed fields fall back one by one, keeping the good ones', () => {
    const m = migrate({
      version: 1,
      level: 12,
      kisses: -5,
      tutorialDone: 'yes',
      owned: ['bg-sky', 3, ''],
      equipped: { background: 'bg-night', colorSet: 7 },
      settings: { sfx: false },
      session: { level: 12, state: { bottles: 'nope', drunk: 0 }, undo: [] },
      stats: { levelsCompleted: 11, pokes: 2.5 },
    }) as SaveV1;
    expect(m.level).toBe(12);
    expect(m.kisses).toBe(0);
    expect(m.tutorialDone).toBe(false);
    expect(m.owned).toEqual(['bg-sky']);
    expect(m.equipped).toEqual({ background: 'bg-night', colorSet: 'classic' });
    expect(m.settings).toEqual({ sfx: false, blips: true });
    expect(m.session).toBeUndefined();
    expect(m.stats).toEqual({ levelsCompleted: 11, pokes: 0 });
  });
});

describe('save: debounced writes', () => {
  it('writes once, 200 ms after the last change', () => {
    vi.useFakeTimers();
    const st = new FakeStorage();
    const saver = new Saver(st);
    const save = defaultSave();
    saver.schedule(save);
    vi.advanceTimersByTime(150);
    save.level = 2;
    saver.schedule(save);
    vi.advanceTimersByTime(150);
    expect(st.writes).toBe(0);
    vi.advanceTimersByTime(60);
    expect(st.writes).toBe(1);
    expect(loadSave(st).save.level).toBe(2);
  });

  it('flush writes a pending save at once', () => {
    vi.useFakeTimers();
    const st = new FakeStorage();
    const saver = new Saver(st);
    saver.schedule(defaultSave());
    saver.flush();
    expect(st.writes).toBe(1);
    vi.advanceTimersByTime(1000);
    expect(st.writes).toBe(1);
    saver.flush(); // nothing pending
    expect(st.writes).toBe(1);
  });
});

describe('session: save and resume', () => {
  it('resumes the same state and undo history, and undo still works', () => {
    const def = generateLevel(40);
    const s = new Session(def);
    // Play the first few legal moves the solver would make.
    let moves = 0;
    for (let from = 0; from < def.bottles.length && moves < 4; from++) {
      for (let to = 0; to < def.bottles.length && moves < 4; to++) {
        if (s.feed(from) || s.pour(from, to)) moves++;
      }
    }
    expect(s.undoStack.length).toBeGreaterThan(0);

    // Through JSON, like the real save.
    const st = new FakeStorage();
    const save = defaultSave();
    save.level = 40;
    save.session = s.toSave();
    writeSave(save, st);
    const loaded = loadSave(st).save;

    const r = Session.resume(generateLevel(40), loaded.session)!;
    expect(r).not.toBeNull();
    expect(r.state).toEqual(s.state);
    expect(r.undoStack).toEqual(s.undoStack);
    while (r.undo());
    expect(r.state).toEqual({ bottles: def.bottles, drunk: 0 });
  });

  it('resumes a tutorial session with a feed in its history', () => {
    const s = new Session(TUTORIAL_LEVEL);
    s.pour(0, 3);
    s.feed(1);
    const r = Session.resume(TUTORIAL_LEVEL, JSON.parse(JSON.stringify(s.toSave())))!;
    expect(r.state.drunk).toBe(2);
    expect(r.undo()).toEqual({ from: 1, to: 'guy', count: 2 });
    expect(r.undo()).toEqual({ from: 0, to: 3, count: 2 });
  });

  it('rejects saved sessions that do not fit the level', () => {
    const def = generateLevel(10);
    const good = new Session(def);
    good.pour(0, def.bottles.length - 1);
    const saved = good.toSave();
    expect(Session.resume(def, saved)).not.toBeNull();
    expect(Session.resume(def, undefined)).toBeNull();
    expect(Session.resume(def, { ...saved, level: 11 })).toBeNull();
    expect(Session.resume(def, { ...saved, undo: [] })).toBeNull(); // history does not lead back to the start
    expect(Session.resume(def, { ...saved, state: { ...saved.state, bottles: saved.state.bottles.slice(1) } })).toBeNull();
    expect(Session.resume(def, { ...saved, undo: [{ from: 99, to: 0, count: 1 }] })).toBeNull();
    expect(Session.resume(def, { ...saved, state: { ...saved.state, drunk: 99 } })).toBeNull();
    expect(Session.resume(generateLevel(11), { ...saved, level: 11 })).toBeNull();
  });

  it('getLevel caches and matches the generator', () => {
    expect(getLevel(25)).toEqual(generateLevel(25));
    expect(getLevel(25)).toBe(getLevel(25));
    expect(getLevel(1)).toEqual(TUTORIAL_LEVEL);
  });
});
