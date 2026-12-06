import { describe, expect, it } from 'vitest';
import { REWARDS } from '../src/config';
import { canAfford, isOwned, levelReward, purchase } from '../src/core/economy';
import { celebrationTimeline, happyWobble } from '../src/view/wobble';

describe('rewards (§8.1)', () => {
  it('the §8.1 values', () => {
    expect(REWARDS).toEqual({ levelComplete: 10, bonusEvery: 10, bonusLevel: 20, firstTutorial: 25 });
  });

  it('a normal level gives 10', () => {
    expect(levelReward(2)).toEqual({ parts: [{ kind: 'level', amount: 10 }], total: 10 });
    expect(levelReward(17).total).toBe(10);
  });

  it('every 10th level gives 10 + 20', () => {
    for (const n of [10, 20, 30, 100, 250]) {
      const r = levelReward(n);
      expect(r.total).toBe(30);
      expect(r.parts.map((p) => p.kind)).toEqual(['level', 'tenth']);
    }
    expect(levelReward(11).total).toBe(10);
    expect(levelReward(9).total).toBe(10);
  });

  it('the first tutorial completion gives 10 + 25, only when it is the first', () => {
    const first = levelReward(1, true);
    expect(first.total).toBe(35);
    expect(first.parts).toEqual([
      { kind: 'level', amount: 10 },
      { kind: 'tutorial', amount: 25 },
    ]);
    expect(levelReward(1, false).total).toBe(10);
  });
});

describe('purchases (§8.4)', () => {
  it('canAfford', () => {
    expect(canAfford(60, 60)).toBe(true);
    expect(canAfford(59, 60)).toBe(false);
    expect(canAfford(0, 0)).toBe(true);
  });

  it('buying takes the price and adds the id', () => {
    const owned = ['bg-sky', 'classic'];
    const r = purchase(100, owned, { id: 'bg-sunset', price: 60 });
    expect(r).toEqual({ ok: true, kisses: 40, owned: ['bg-sky', 'classic', 'bg-sunset'] });
    expect(owned).toEqual(['bg-sky', 'classic']); // not mutated
    if (r.ok) expect(isOwned(r.owned, 'bg-sunset')).toBe(true);
  });

  it('not enough kisses: nothing changes', () => {
    expect(purchase(59, [], { id: 'bg-sunset', price: 60 })).toEqual({ ok: false, reason: 'broke' });
  });

  it('cannot buy the same thing twice', () => {
    expect(purchase(500, ['hat-crown'], { id: 'hat-crown', price: 250 })).toEqual({
      ok: false,
      reason: 'owned',
    });
  });

  it('a free item costs nothing', () => {
    expect(purchase(0, [], { id: 'bg-sky', price: 0 })).toEqual({ ok: true, kisses: 0, owned: ['bg-sky'] });
  });
});

describe('happy wobble (§6.4)', () => {
  it('starts and ends at rest, sways both ways and bounces up', () => {
    expect(happyWobble(0, false)).toEqual({ deg: 0, lift: 0 });
    expect(happyWobble(-5, false)).toEqual({ deg: 0, lift: 0 });
    expect(happyWobble(99999, false)).toEqual({ deg: 0, lift: 0 });
    let minDeg = 0;
    let maxDeg = 0;
    let maxLift = 0;
    for (let t = 0; t < 1400; t += 5) {
      const w = happyWobble(t, false);
      minDeg = Math.min(minDeg, w.deg);
      maxDeg = Math.max(maxDeg, w.deg);
      maxLift = Math.max(maxLift, w.lift);
      expect(w.lift).toBeGreaterThanOrEqual(0);
    }
    expect(minDeg).toBeLessThan(-2);
    expect(maxDeg).toBeGreaterThan(2);
    expect(maxLift).toBeGreaterThan(4);
  });

  it('two bounces', () => {
    let bounces = 0;
    let prev = 0;
    let rising = false;
    for (let t = 0; t <= 1400; t += 2) {
      const l = happyWobble(t, false).lift;
      if (l > prev) rising = true;
      else if (l < prev && rising) {
        bounces++;
        rising = false;
      }
      prev = l;
    }
    expect(bounces).toBe(2);
  });

  it('smaller with reduced motion', () => {
    const big = happyWobble(300, false);
    const small = happyWobble(300, true);
    expect(Math.abs(small.deg)).toBeLessThan(Math.abs(big.deg));
    expect(small.lift).toBeLessThan(big.lift);
  });
});

describe('celebration timeline (§6.4)', () => {
  it('chips one after another, buttons after the last one lands', () => {
    const t = celebrationTimeline(3);
    expect(t.chipAt).toHaveLength(3);
    expect(t.chipAt[1]).toBeGreaterThan(t.chipAt[0]);
    expect(t.buttonsAt).toBeGreaterThan(t.chipAt[2]);
    expect(celebrationTimeline(1).buttonsAt).toBeLessThan(t.buttonsAt);
  });
});
