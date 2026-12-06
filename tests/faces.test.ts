import { describe, expect, it } from 'vitest';
import {
  EXPRESSIONS,
  fallbackChain,
  MOUTH_DEFAULTS,
  mouthParams,
  overrideFor,
  REAL_OVERRIDES,
  resolveFace,
  type Expression,
} from '../src/data/faces';

const all = new Set<string>(EXPRESSIONS);

describe('face fallbacks (§5.3)', () => {
  it('follows the table and always ends at neutral', () => {
    expect(fallbackChain('excited')).toEqual(['excited', 'happy', 'neutral']);
    expect(fallbackChain('giggle')).toEqual(['giggle', 'happy', 'neutral']);
    for (const e of ['surprised', 'yuck', 'worried', 'sleepy'] as Expression[]) {
      expect(fallbackChain(e)).toEqual([e, 'neutral']);
    }
    expect(fallbackChain('neutral')).toEqual(['neutral']);
  });

  it('uses a real photo when there is one, else its fallback photo', () => {
    const real = new Set(['neutral', 'happy']);
    expect(resolveFace('excited', real, all)).toEqual({ name: 'happy', source: 'real' });
    expect(resolveFace('yuck', real, all)).toEqual({ name: 'neutral', source: 'real' });
    expect(resolveFace('happy', real, all)).toEqual({ name: 'happy', source: 'real' });
  });

  it('drops a single photo back to its fallback', () => {
    const real = new Set(EXPRESSIONS.filter((e) => e !== 'happy'));
    expect(resolveFace('happy', real, all)).toEqual({ name: 'neutral', source: 'real' });
    expect(resolveFace('excited', real, all)).toEqual({ name: 'excited', source: 'real' });
  });

  it('uses the drawn placeholders when no photo in the chain exists', () => {
    expect(resolveFace('giggle', new Set(), all)).toEqual({ name: 'giggle', source: 'placeholder' });
    expect(resolveFace('giggle', new Set(), new Set(['neutral']))).toEqual({
      name: 'neutral',
      source: 'placeholder',
    });
    expect(resolveFace('happy', new Set(), new Set())).toBeNull();
  });

  it('ships a placeholder for every expression', () => {
    const files = Object.keys(import.meta.glob('../src/assets/faces/placeholder/*.svg')).map((f) =>
      f.replace(/^.*\/|\.svg$/g, ''),
    );
    for (const e of EXPRESSIONS) expect(files).toContain(e);
  });
});

describe('mouth settings (§5.4)', () => {
  it('has the spec defaults', () => {
    expect(MOUTH_DEFAULTS).toEqual({
      mouthY: 0.72,
      hingeX: 0.2,
      mouthLeft: 0.3,
      mouthRight: 0.7,
      flapAngle: 7,
    });
  });

  it('applies per-face overrides on top of the defaults', () => {
    const p = mouthParams({ name: 'neutral', source: 'real' });
    expect(p.mouthY).toBe(REAL_OVERRIDES.neutral?.mouthY ?? 0.72);
    expect(p.flapAngle).toBe(7);
  });

  it('keeps every override sane', () => {
    for (const source of ['real', 'placeholder'] as const) {
      for (const name of EXPRESSIONS) {
        const p = mouthParams({ name, source });
        expect(p.hingeX).toBeLessThanOrEqual(p.mouthLeft);
        expect(p.mouthLeft).toBeLessThan(p.mouthRight);
        expect(p.mouthY).toBeGreaterThan(0.5);
        expect(p.mouthY).toBeLessThan(0.95);
      }
    }
  });

  it('Face Tuner output lists only what differs from the defaults', () => {
    expect(overrideFor({ ...MOUTH_DEFAULTS })).toEqual({});
    expect(overrideFor({ ...MOUTH_DEFAULTS, mouthY: 0.76123, flapAngle: 8.04 })).toEqual({
      mouthY: 0.761,
      flapAngle: 8,
    });
  });
});
