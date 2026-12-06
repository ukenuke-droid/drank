import { describe, expect, it } from 'vitest';
import { DEFAULT_BACKGROUND, DEFAULT_COLOR_SET, PALETTE_SIZE, TUTORIAL_LEVEL } from '../src/config';
import { purchase } from '../src/core/economy';
import {
  CATALOG,
  equip,
  equippedCosmetics,
  getItem,
  isEquipped,
  isOwnedItem,
  itemsOfKind,
  sanitizeEquipped,
  STORE_TABS,
  unequip,
  type Equipped,
} from '../src/data/catalog';
import { getPalette, PALETTES } from '../src/data/palettes';
import { fillState, formatMoves } from '../src/dev/debug';
import { defaultSave } from '../src/state/save';
import { Session } from '../src/state/session';

const SVGS = import.meta.glob('../src/assets/cosmetics/*.svg', {
  eager: true,
  query: '?raw',
  import: 'default',
}) as Record<string, string>;

const base: Equipped = { background: DEFAULT_BACKGROUND, colorSet: DEFAULT_COLOR_SET };

describe('catalog (§8.3)', () => {
  it('has every starter background with the spec prices', () => {
    const bgs = itemsOfKind('background').map((i) => [i.id, i.name, i.price]);
    expect(bgs).toEqual([
      ['bg-sky', 'Soft Sky', 0],
      ['bg-sunset', 'Sunset', 60],
      ['bg-picnic', 'Picnic Blanket', 80],
      ['bg-night', 'Starry Night', 100],
      ['bg-hearts', 'Hearts', 120],
    ]);
  });

  it('has every starter cosmetic with the spec slot and price', () => {
    const items = itemsOfKind('cosmetic').map((i) => [i.id, i.slot, i.name, i.price]);
    expect(items).toEqual([
      ['hat-party', 'hat', 'Party Hat', 40],
      ['hat-beanie', 'hat', 'Beanie', 60],
      ['hat-chef', 'hat', 'Chef Hat', 80],
      ['hat-flowers', 'hat', 'Flower Crown', 120],
      ['hat-crown', 'hat', 'Crown', 250],
      ['glasses-round', 'glasses', 'Round Glasses', 60],
      ['glasses-star', 'glasses', 'Star Shades', 90],
      ['glasses-heart', 'glasses', 'Heart Sunglasses', 100],
      ['neck-bowtie', 'neck', 'Bow Tie', 50],
      ['neck-scarf', 'neck', 'Cosy Scarf', 70],
    ]);
  });

  it('every cosmetic has its SVG file, drawn in a 200 × 200 box, named after its id', () => {
    for (const item of itemsOfKind('cosmetic')) {
      expect(item.asset.file).toBe(`${item.id}.svg`);
      const svg = SVGS[`../src/assets/cosmetics/${item.asset.file}`];
      expect(svg, item.asset.file).toBeDefined();
      expect(svg).toContain('viewBox="0 0 200 200"');
      expect(item.asset.scale).toBeGreaterThan(0);
    }
  });

  it('colour sets are in the catalog with the §8.2 prices', () => {
    expect(itemsOfKind('colorSet').map((i) => [i.id, i.name, i.price])).toEqual([
      ['classic', 'Classic', 0],
      ['pastel', 'Pastel', 100],
      ['juice-bar', 'Juice Bar', 120],
      ['neon', 'Neon', 150],
    ]);
  });

  it('ids are unique and the three store tabs cover every item', () => {
    const ids = CATALOG.map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(STORE_TABS.map((t) => t.label)).toEqual(['Backgrounds', 'Colours', 'Little Lukas']);
    expect(STORE_TABS.flatMap((t) => itemsOfKind(t.kind)).length).toBe(CATALOG.length);
  });

  it('the default save owns the free defaults', () => {
    const s = defaultSave();
    for (const item of CATALOG) expect(isOwnedItem(s.owned, item), item.id).toBe(item.price === 0);
  });
});

describe('palettes (§8.2)', () => {
  const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  /** "Redmean" colour distance (a cheap perceptual approximation). */
  const dist = (a: string, b: string) => {
    const [r1, g1, b1] = rgb(a);
    const [r2, g2, b2] = rgb(b);
    const rm = (r1 + r2) / 2;
    return Math.sqrt((2 + rm / 256) * (r1 - r2) ** 2 + 4 * (g1 - g2) ** 2 + (2 + (255 - rm) / 256) * (b1 - b2) ** 2);
  };

  it('every set has exactly 10 colours with ids 0..9, hex values and flavour names', () => {
    expect(PALETTES.map((p) => p.id)).toEqual(['classic', 'pastel', 'juice-bar', 'neon']);
    for (const p of PALETTES) {
      expect(p.colors.length).toBe(PALETTE_SIZE);
      p.colors.forEach((c, i) => {
        expect(c.id).toBe(i);
        expect(c.hex).toMatch(/^#[0-9A-F]{6}$/);
        expect(c.name.length).toBeGreaterThan(2);
      });
      expect(new Set(p.colors.map((c) => c.name)).size).toBe(PALETTE_SIZE);
    }
  });

  it('keeps Classic exactly as the spec table', () => {
    expect(getPalette('classic').colors.map((c) => c.hex)).toEqual([
      '#E5484D', '#F2913D', '#F5D547', '#4CB86B', '#3CC9C0', '#3E7BFA', '#8E5BD9', '#F27DB5', '#8A5A3C', '#B8C0CC',
    ]);
  });

  it('all 10 colours of a set are clearly different from each other', () => {
    for (const p of PALETTES) {
      for (let i = 0; i < 10; i++) {
        for (let j = i + 1; j < 10; j++) {
          const d = dist(p.colors[i].hex, p.colors[j].hex);
          expect(d, `${p.id}: ${p.colors[i].name} vs ${p.colors[j].name}`).toBeGreaterThanOrEqual(85);
        }
      }
    }
  });

  it('an unknown set falls back to Classic', () => {
    expect(getPalette('nope').id).toBe('classic');
  });
});

describe('equip rules (§8.4)', () => {
  const hat = getItem('hat-party')!;
  const crown = getItem('hat-crown')!;
  const sunset = getItem('bg-sunset')!;

  it('one item per slot: equipping a hat replaces the hat', () => {
    const a = equip(base, hat);
    expect(a.hat).toBe('hat-party');
    const b = equip(a, crown);
    expect(b.hat).toBe('hat-crown');
    expect(isEquipped(b, hat)).toBe(false);
    expect(a.hat).toBe('hat-party'); // no mutation
  });

  it('cosmetics can be unequipped; backgrounds and colour sets cannot', () => {
    const a = equip(equip(base, hat), sunset);
    expect(unequip(a, hat).hat).toBeUndefined();
    expect(unequip(a, sunset)).toBe(a);
    expect(unequip(a, getItem('classic')!)).toBe(a);
  });

  it('buy → owned → equipped straight away', () => {
    const r = purchase(100, defaultSave().owned, sunset);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.kisses).toBe(40);
    const eq = equip(base, sunset);
    expect(isOwnedItem(r.owned, sunset) && isEquipped(eq, sunset)).toBe(true);
  });

  it('not enough kisses: nothing changes', () => {
    expect(purchase(59, defaultSave().owned, sunset)).toEqual({ ok: false, reason: 'broke' });
  });

  it('sanitizes unknown, unowned or wrong-slot equipped ids', () => {
    const owned = ['bg-sky', 'classic', 'hat-party'];
    expect(
      sanitizeEquipped(
        { background: 'bg-gone', colorSet: 'neon', hat: 'hat-party', glasses: 'hat-party', neck: 'neck-scarf' },
        owned,
      ),
    ).toEqual({ background: 'bg-sky', colorSet: 'classic', hat: 'hat-party' });
  });

  it('lists the equipped cosmetics in drawing order', () => {
    const eq: Equipped = { ...base, neck: 'neck-bowtie', hat: 'hat-chef', glasses: 'glasses-star' };
    expect(equippedCosmetics(eq).map((i) => i.id)).toEqual(['hat-chef', 'glasses-star', 'neck-bowtie']);
  });
});

describe('debug tools (§11)', () => {
  it('fill: every drink unit goes into Little Lukas and the rest is untouched', () => {
    const s = new Session(TUTORIAL_LEVEL);
    const st = fillState(s);
    expect(st.drunk).toBe(TUTORIAL_LEVEL.drinkUnits);
    expect(st.bottles.flat()).not.toContain(TUTORIAL_LEVEL.drinkColor);
    expect(st.bottles.flat().length).toBe(TUTORIAL_LEVEL.bottles.flat().length - TUTORIAL_LEVEL.drinkUnits);
  });

  it('formats a solution with bottles counted from 1', () => {
    expect(formatMoves([{ from: 0, to: 3, count: 2 }, { from: 1, to: 'guy', count: 2 }])).toBe('1→4, feed 2');
  });
});
