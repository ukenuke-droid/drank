import { describe, expect, it } from 'vitest';
import { boingHz } from '../src/audio/sfx';
import { POKE } from '../src/config';
import { jiggleMs, PokeTracker, pokeSquash } from '../src/view/poke';

describe('poke lines (§5.5 poke / pokeFull / pokeSpam)', () => {
  it('the first poke of the level always speaks, later ones 60%', () => {
    const p = new PokeTracker();
    expect(p.poke(0, false)).toEqual({ trigger: 'poke', chance: 1, ignoreCooldown: false });
    // Not said yet (e.g. the cooldown stopped it): still 100%.
    expect(p.poke(5000, false).chance).toBe(1);
    p.said('poke');
    expect(p.poke(10000, false).chance).toBe(0.6);
  });

  it('pokeFull (60%) while he is full', () => {
    const p = new PokeTracker();
    expect(p.poke(0, true)).toEqual({ trigger: 'pokeFull', chance: 0.6, ignoreCooldown: false });
  });

  it('pokeSpam on the 5th poke within 3 s, skipping the cooldown, then counts afresh', () => {
    const p = new PokeTracker();
    for (let i = 0; i < 4; i++) expect(p.poke(i * 500, false).trigger).toBe('poke');
    expect(p.poke(2000, true)).toEqual({ trigger: 'pokeSpam', chance: 1, ignoreCooldown: true });
    expect(p.poke(2100, false).trigger).toBe('poke');
  });

  it('pokes spread over more than 3 s are not spam', () => {
    const p = new PokeTracker();
    for (let i = 0; i < 10; i++) expect(p.poke(i * 800, false).trigger).toBe('poke');
  });
});

describe('poke squash (§5.6)', () => {
  it('starts at scaleX 1.08 / scaleY 0.94 when empty', () => {
    const s = pokeSquash(0, 0);
    expect(s.sx).toBeCloseTo(POKE.squashX, 5);
    expect(s.sy).toBeCloseTo(POKE.squashY, 5);
  });

  it('jiggles (goes past 1 the other way) and settles at 1', () => {
    const ms = jiggleMs(0);
    const samples = Array.from({ length: 100 }, (_, i) => pokeSquash((i / 100) * ms, 0).sx);
    expect(Math.min(...samples)).toBeLessThan(1);
    expect(pokeSquash(ms, 0)).toEqual({ sx: 1, sy: 1 });
    expect(pokeSquash(-1, 0)).toEqual({ sx: 1, sy: 1 });
  });

  it('is bigger and slower when full', () => {
    expect(pokeSquash(0, 1).sx).toBeGreaterThan(pokeSquash(0, 0).sx);
    expect(pokeSquash(0, 1).sy).toBeLessThan(pokeSquash(0, 0).sy);
    expect(jiggleMs(1)).toBeGreaterThan(jiggleMs(0));
  });

  it('is smaller with reduced motion', () => {
    expect(pokeSquash(0, 0.5, true).sx - 1).toBeCloseTo((pokeSquash(0, 0.5).sx - 1) / 2, 5);
  });

  it('boing is higher when empty, lower when full', () => {
    expect(boingHz(0)).toBeGreaterThan(boingHz(0.5));
    expect(boingHz(0.5)).toBeGreaterThan(boingHz(1));
  });
});
