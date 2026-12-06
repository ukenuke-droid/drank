import { describe, expect, it } from 'vitest';
import { MASCOT } from '../src/config';
import { criticalDamping, Spring } from '../src/view/anim';
import { bodyGeometry, darken } from '../src/view/mascot/body';

describe('belly growth table (§5.2)', () => {
  it('matches the table at 0 and 1', () => {
    const a = bodyGeometry(0);
    const b = bodyGeometry(1);
    expect([a.w, a.h, b.w, b.h]).toEqual([110, 100, 190, 170]);
    expect(a.armDeg).toBe(20);
    expect(b.armDeg).toBe(60);
    expect(b.bottom - a.bottom).toBe(6); // sits 6 px lower when full
    expect(b.footX).toBeGreaterThan(a.footX); // feet slightly apart
    expect(a.blush).toBeCloseTo(0.4);
    expect(b.blush).toBeCloseTo(0.8);
  });

  it('the shirt covers the belly until 0.5, then shows the lower 30% at 1', () => {
    for (const t of [0, 0.25, 0.5]) {
      const g = bodyGeometry(t);
      expect(g.hemY).toBeGreaterThan(g.bottom);
    }
    const mid = bodyGeometry(0.75);
    expect(mid.hemY).toBeLessThan(mid.bottom);
    const full = bodyGeometry(1);
    expect((full.bottom - full.hemY) / full.h).toBeCloseTo(0.3);
  });

  it('belly button: hidden → innie once exposed → outie from 0.85 (radius 5 → 8)', () => {
    expect(bodyGeometry(0).button).toBe('hidden');
    expect(bodyGeometry(0.5).button).toBe('hidden');
    expect(bodyGeometry(0.75).button).toBe('innie');
    expect(bodyGeometry(0.85).button).toBe('outie');
    expect(bodyGeometry(0.85).buttonR).toBeCloseTo(5);
    expect(bodyGeometry(1).buttonR).toBeCloseTo(8);
    expect(bodyGeometry(1).button).toBe('outie');
  });

  it('grows smoothly and fits the 300 × 300 box, even with spring overshoot', () => {
    let prev = bodyGeometry(0);
    for (let t = 0.02; t <= 1.15; t += 0.02) {
      const g = bodyGeometry(t);
      expect(g.w).toBeGreaterThan(prev.w);
      expect(g.w - prev.w).toBeLessThan(3);
      const headTop = g.headCy - MASCOT.headR - 6;
      const armReach = g.shoulderX + Math.sin((g.armDeg * Math.PI) / 180) * (MASCOT.armLen + 12);
      expect(headTop).toBeGreaterThan(0);
      expect(g.cx - g.w / 2).toBeGreaterThan(0);
      expect(g.cx + armReach).toBeLessThan(300);
      expect(g.bottom).toBeLessThan(300);
      prev = g;
    }
  });

  it('head is about 45% of his height (half full)', () => {
    const g = bodyGeometry(0.5);
    const headTop = g.headCy - MASCOT.headR;
    const feetBottom = MASCOT.bodyBottom + 3 + 10;
    const ratio = (2 * MASCOT.headR) / (feetBottom - headTop);
    expect(ratio).toBeGreaterThan(0.4);
    expect(ratio).toBeLessThan(0.5);
  });
});

describe('Spring', () => {
  const run = (s: Spring, secs: number) => {
    let max = s.value;
    let min = s.value;
    for (let i = 0; i < secs * 60; i++) {
      s.step(1 / 60);
      max = Math.max(max, s.value);
      min = Math.min(min, s.value);
    }
    return { max, min };
  };

  it('overshoots a little when growing, then settles on the target', () => {
    const s = new Spring(0.5, MASCOT.spring);
    s.target = 1;
    const { max } = run(s, 2);
    expect(max).toBeGreaterThan(1.02);
    expect(max).toBeLessThan(1.15);
    expect(s.value).toBe(1);
    expect(s.atRest).toBe(true);
  });

  it('shrinks with no overshoot when critically damped (undo)', () => {
    const s = new Spring(1, { stiffness: 120, damping: criticalDamping(120) });
    s.target = 0.5;
    const { min } = run(s, 2);
    expect(min).toBeGreaterThanOrEqual(0.5);
    expect(s.value).toBe(0.5);
  });

  it('does not depend on the frame rate', () => {
    const a = new Spring(0, MASCOT.spring);
    const b = new Spring(0, MASCOT.spring);
    a.target = b.target = 1;
    for (let i = 0; i < 18; i++) a.step(1 / 60);
    for (let i = 0; i < 36; i++) b.step(1 / 120);
    expect(a.value).toBeCloseTo(b.value, 6);
  });
});

describe('darken', () => {
  it('mixes toward black', () => {
    expect(darken('#ffffff', 0)).toBe('#ffffff');
    expect(darken('#ffffff', 1)).toBe('#000000');
    expect(darken('#3E7BFA', 0.5)).toBe('#1f3e7d');
  });
});
