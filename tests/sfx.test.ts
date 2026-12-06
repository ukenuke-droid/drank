import { describe, expect, it } from 'vitest';
import { glugBloops, midiHz, playBoing, playGlug, playPop, playPour, playWinJingle, pourSweep } from '../src/audio/sfx';
import { SFX } from '../src/config';

describe('sound effects (§12 M8)', () => {
  it('every sound is silent (and safe) before audio is unlocked', () => {
    // No AudioContext in the test environment: the game must work with no sound at all (§10).
    expect(() => {
      playPour(0, 2, 170);
      playGlug(4);
      playPop();
      playWinJingle();
      playBoing(0.5);
    }).not.toThrow();
  });

  it('pour pitch rises as the target fills', () => {
    const [a, b] = pourSweep(0, 2);
    const [c, d] = pourSweep(2, 4);
    expect(a).toBe(SFX.pour.sweepHz[0]);
    expect(d).toBe(SFX.pour.sweepHz[1]);
    expect(b).toBeGreaterThan(a);
    expect(c).toBe(b);
    expect(d).toBeGreaterThan(c);
  });

  it('one soft glug per unit he drinks, at most three', () => {
    expect(glugBloops(1)).toBe(1);
    expect(glugBloops(2)).toBe(2);
    expect(glugBloops(4)).toBe(SFX.glug.maxBloops);
    expect(glugBloops(8)).toBe(SFX.glug.maxBloops);
  });

  it('win jingle: a short major arpeggio ending on a chord, under a second', () => {
    expect(midiHz(69)).toBeCloseTo(440);
    expect(midiHz(81)).toBeCloseTo(880);
    const end = Math.max(...SFX.win.notes.map(([, at, ms]) => at + ms));
    expect(end).toBeLessThanOrEqual(1000);
    const roots = SFX.win.notes.map(([n]) => n % 12);
    // Only C, E and G: a happy major chord.
    expect(new Set(roots)).toEqual(new Set([0, 4, 7]));
  });

  it('every gain stays soft', () => {
    for (const g of [SFX.pour.gain, SFX.glug.gain, SFX.pop.gain, SFX.win.gain]) {
      expect(g).toBeGreaterThan(0);
      expect(g).toBeLessThanOrEqual(0.2);
    }
  });
});
