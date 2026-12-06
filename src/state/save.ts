// Load, save, migrate (PROJECT.md §9). One localStorage key: `sipsort.save`.
// Every read and write is wrapped in try/catch; a save that cannot be read starts fresh.
import { DEFAULT_BACKGROUND, DEFAULT_COLOR_SET, SAVE_DEBOUNCE_MS, SAVE_KEY } from '../config';
import type { LevelState, Move } from '../core/types';

export interface SessionSave {
  level: number;
  state: LevelState;
  undo: Move[];
}

export interface SaveV1 {
  version: 1;
  /** Current level, starts at 1. */
  level: number;
  kisses: number;
  tutorialDone: boolean;
  /** Catalog ids. */
  owned: string[];
  equipped: {
    background: string;
    colorSet: string;
    hat?: string;
    glasses?: string;
    neck?: string;
  };
  settings: { sfx: boolean; blips: boolean };
  /** Level in progress. */
  session?: SessionSave;
  stats: { levelsCompleted: number; pokes: number };
}

export const SAVE_VERSION = 1;

/** The minimal storage the save needs (localStorage, or a fake in tests). */
export type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

export function defaultSave(): SaveV1 {
  return {
    version: 1,
    level: 1,
    kisses: 0,
    tutorialDone: false,
    owned: [DEFAULT_BACKGROUND, DEFAULT_COLOR_SET],
    equipped: { background: DEFAULT_BACKGROUND, colorSet: DEFAULT_COLOR_SET },
    settings: { sfx: true, blips: true },
    stats: { levelsCompleted: 0, pokes: 0 },
  };
}

function browserStorage(): StorageLike | undefined {
  try {
    return globalThis.localStorage ?? undefined;
  } catch {
    return undefined; // Access can throw (e.g. storage disabled).
  }
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isInt = (v: unknown, min = 0): v is number => Number.isInteger(v) && (v as number) >= min;
const isBool = (v: unknown): v is boolean => typeof v === 'boolean';
const isStr = (v: unknown): v is string => typeof v === 'string' && v.length > 0;

function sessionFrom(v: unknown): SessionSave | undefined {
  if (!isObj(v) || !isInt(v.level, 1) || !isObj(v.state) || !Array.isArray(v.undo)) return undefined;
  const { bottles, drunk } = v.state;
  if (!Array.isArray(bottles) || !isInt(drunk)) return undefined;
  if (!bottles.every((b) => Array.isArray(b) && b.every((u) => isInt(u)))) return undefined;
  const undo: Move[] = [];
  for (const m of v.undo) {
    if (!isObj(m) || !isInt(m.from) || !isInt(m.count, 1)) return undefined;
    if (m.to !== 'guy' && !isInt(m.to)) return undefined;
    undo.push({ from: m.from, to: m.to as number | 'guy', count: m.count });
  }
  return { level: v.level, state: { bottles: (bottles as number[][]).map((b) => b.slice()), drunk }, undo };
}

/** Reads a version-1 save field by field; anything malformed falls back to its default. */
function fromV1(raw: Record<string, unknown>): SaveV1 {
  const d = defaultSave();
  const eq = isObj(raw.equipped) ? raw.equipped : {};
  const st = isObj(raw.settings) ? raw.settings : {};
  const stats = isObj(raw.stats) ? raw.stats : {};
  const save: SaveV1 = {
    version: 1,
    level: isInt(raw.level, 1) ? raw.level : d.level,
    kisses: isInt(raw.kisses) ? raw.kisses : d.kisses,
    tutorialDone: isBool(raw.tutorialDone) ? raw.tutorialDone : d.tutorialDone,
    owned: Array.isArray(raw.owned) ? raw.owned.filter(isStr) : d.owned,
    equipped: {
      background: isStr(eq.background) ? eq.background : d.equipped.background,
      colorSet: isStr(eq.colorSet) ? eq.colorSet : d.equipped.colorSet,
    },
    settings: {
      sfx: isBool(st.sfx) ? st.sfx : d.settings.sfx,
      blips: isBool(st.blips) ? st.blips : d.settings.blips,
    },
    stats: {
      levelsCompleted: isInt(stats.levelsCompleted) ? stats.levelsCompleted : 0,
      pokes: isInt(stats.pokes) ? stats.pokes : 0,
    },
  };
  for (const slot of ['hat', 'glasses', 'neck'] as const) if (isStr(eq[slot])) save.equipped[slot] = eq[slot];
  const session = sessionFrom(raw.session);
  if (session) save.session = session;
  return save;
}

/**
 * Turns any stored value into the current save shape, or null when it cannot be used.
 * Future versions add a step here (v1 → v2 …), each with a test.
 */
export function migrate(raw: unknown): SaveV1 | null {
  if (!isObj(raw)) return null;
  if (raw.version === 1) return fromV1(raw);
  return null;
}

export interface LoadResult {
  save: SaveV1;
  /** True when there was no usable save (first launch, or it could not be read). */
  fresh: boolean;
  /** True when there was no save at all (first launch). */
  firstLaunch: boolean;
}

export function loadSave(storage: StorageLike | undefined = browserStorage()): LoadResult {
  let text: string | null = null;
  try {
    text = storage ? storage.getItem(SAVE_KEY) : null;
  } catch {
    text = null;
  }
  if (text === null) return { save: defaultSave(), fresh: true, firstLaunch: true };
  try {
    const save = migrate(JSON.parse(text));
    if (save) return { save, fresh: false, firstLaunch: false };
  } catch {
    // Corrupt JSON: fall through to a fresh save.
  }
  return { save: defaultSave(), fresh: true, firstLaunch: false };
}

/** Writes now. Returns false when the write failed (full or blocked storage). */
export function writeSave(save: SaveV1, storage: StorageLike | undefined = browserStorage()): boolean {
  try {
    if (!storage) return false;
    storage.setItem(SAVE_KEY, JSON.stringify(save));
    return true;
  } catch {
    return false;
  }
}

/** Debounced saving (§9: 200 ms). The latest save wins. */
export class Saver {
  private timer: ReturnType<typeof setTimeout> | null = null;
  private pending: SaveV1 | null = null;

  constructor(
    private readonly storage: StorageLike | undefined = browserStorage(),
    private readonly delayMs = SAVE_DEBOUNCE_MS,
  ) {}

  schedule(save: SaveV1): void {
    this.pending = save;
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = setTimeout(() => this.flush(), this.delayMs);
  }

  /** Writes any pending save right away (used when the app is hidden or closed). */
  flush(): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
    const save = this.pending;
    this.pending = null;
    if (save) writeSave(save, this.storage);
  }
}

/** Ask the browser to keep our storage (§9: on first launch). Never throws. */
export function requestPersistentStorage(): void {
  try {
    void navigator.storage?.persist?.().catch(() => undefined);
  } catch {
    // Not supported: nothing to do.
  }
}
