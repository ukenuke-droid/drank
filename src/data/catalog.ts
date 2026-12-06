// Store catalog (§8.3). One entry per item: { id, kind, slot?, name, price, asset }.
// Adding an item = adding one entry here (+ its asset file for cosmetics / image backgrounds).
// Pure data and helpers: no DOM. Cosmetic SVG files and image backgrounds are looked up by
// file name in view/mascot/cosmetics.ts and view/backgrounds.ts.
import { DEFAULT_BACKGROUND, DEFAULT_COLOR_SET } from '../config';
import { PALETTES } from './palettes';

export type Slot = 'hat' | 'glasses' | 'neck';
export const SLOTS: readonly Slot[] = ['hat', 'glasses', 'neck'];

export type ItemKind = 'background' | 'colorSet' | 'cosmetic';

/**
 * A background is either CSS drawn in code (`css`, a `background` shorthand value) or an image
 * file in src/assets/backgrounds/ (`image`, the file name, shown cover-fitted).
 * `dark` = light text on top of it.
 */
export type BackgroundAsset = { css: string; dark?: boolean } | { image: string; dark?: boolean };

/**
 * A cosmetic is an SVG in src/assets/cosmetics/<file>, drawn in a 200 × 200 box. The box's
 * centre (100, 100) is placed on the slot's anchor (hat: top of the head, glasses: eye line,
 * neck: under the chin), moved by (x, y), scaled by `scale` and turned by `rotate` degrees.
 * Units are the mascot's 300 × 300 viewBox (his head is about 92 wide).
 */
export interface CosmeticAsset {
  file: string;
  x: number;
  y: number;
  scale: number;
  rotate?: number;
}

interface Base {
  id: string;
  name: string;
  /** In 😘. 0 = free (owned from the start). */
  price: number;
}

export interface BackgroundItem extends Base {
  kind: 'background';
  asset: BackgroundAsset;
}

export interface ColorSetItem extends Base {
  kind: 'colorSet';
  /** Palette id in data/palettes.ts (the colour set id is the palette id). */
  asset: { palette: string };
}

export interface CosmeticItem extends Base {
  kind: 'cosmetic';
  slot: Slot;
  asset: CosmeticAsset;
}

export type CatalogItem = BackgroundItem | ColorSetItem | CosmeticItem;

// --- Backgrounds (drawn in code) -----------------------------------------------------------

const svgUrl = (svg: string) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;

const STARS = svgUrl(
  `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160">
    <g fill="#FFF6C8">
      <path d="M30 18 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3z"/>
      <path d="M118 64 l2.4 6.4 6.4 2.4 -6.4 2.4 -2.4 6.4 -2.4 -6.4 -6.4 -2.4 6.4 -2.4z"/>
      <path d="M64 120 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z"/>
    </g>
    <g fill="#fff">
      <circle cx="80" cy="30" r="1.6"/><circle cx="140" cy="20" r="1.2"/><circle cx="14" cy="80" r="1.4"/>
      <circle cx="56" cy="70" r="1"/><circle cx="100" cy="104" r="1.5"/><circle cx="148" cy="134" r="1.2"/>
      <circle cx="20" cy="146" r="1"/><circle cx="106" cy="150" r="1"/>
    </g>
  </svg>`,
);

const MOON = svgUrl(
  `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120">
    <circle cx="60" cy="60" r="30" fill="#FFF1B8" opacity="0.18"/>
    <path d="M70 34 A28 28 0 1 0 82 78 A22 22 0 1 1 70 34 Z" fill="#FFF1B8"/>
  </svg>`,
);

const HEARTS = svgUrl(
  `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120">
    <g fill="#FF8FB8" opacity="0.55">
      <path d="M30 44 c-9 -7 -16 -11 -16 -19 c0 -6 4 -9 8 -9 c4 0 7 3 8 6 c1 -3 4 -6 8 -6 c4 0 8 3 8 9 c0 8 -7 12 -16 19z"/>
      <path d="M92 100 c-6 -5 -11 -8 -11 -13 c0 -4 3 -6 5.5 -6 c2.5 0 4.5 2 5.5 4 c1 -2 3 -4 5.5 -4 c2.5 0 5.5 2 5.5 6 c0 5 -5 8 -11 13z"/>
    </g>
    <g fill="#FFFFFF" opacity="0.7">
      <path d="M88 40 c-4 -3 -7 -5 -7 -8 c0 -3 2 -4 3.5 -4 c1.6 0 3 1 3.5 2.5 c0.5 -1.5 2 -2.5 3.5 -2.5 c1.5 0 3.5 1 3.5 4 c0 3 -3 5 -7 8z"/>
      <path d="M28 104 c-3 -2.4 -5.5 -4 -5.5 -6.5 c0 -2 1.5 -3 2.8 -3 c1.3 0 2.3 0.8 2.7 2 c0.4 -1.2 1.4 -2 2.7 -2 c1.3 0 2.8 1 2.8 3 c0 2.5 -2.5 4 -5.5 6.5z"/>
    </g>
  </svg>`,
);

/** Colour set prices (§8.2). Classic is free and the default. */
const COLOR_SET_PRICES: Record<string, number> = { classic: 0, pastel: 100, 'juice-bar': 120, neon: 150 };

const GINGHAM = 'rgba(236, 92, 112, 0.24)';

export const CATALOG: readonly CatalogItem[] = [
  // Backgrounds (behind the whole game screen)
  {
    id: 'bg-sky',
    kind: 'background',
    name: 'Soft Sky',
    price: 0,
    asset: { css: 'linear-gradient(180deg, #cfe8ff 0%, #fde1ee 100%)' },
  },
  {
    id: 'bg-sunset',
    kind: 'background',
    name: 'Sunset',
    price: 60,
    asset: {
      css:
        'radial-gradient(circle at 82% 13%, #fff3b8 0 34px, rgba(255, 238, 170, 0.55) 36px, rgba(255, 220, 160, 0) 120px), ' +
        'linear-gradient(180deg, #ffc58f 0%, #ffa3a8 42%, #e7a3e0 72%, #b8a6f4 100%)',
    },
  },
  {
    id: 'bg-picnic',
    kind: 'background',
    name: 'Picnic Blanket',
    price: 80,
    asset: {
      css:
        `repeating-linear-gradient(0deg, ${GINGHAM} 0 24px, transparent 24px 48px), ` +
        `repeating-linear-gradient(90deg, ${GINGHAM} 0 24px, transparent 24px 48px), #fffaf5`,
    },
  },
  {
    id: 'bg-night',
    kind: 'background',
    name: 'Starry Night',
    price: 100,
    asset: {
      css:
        `${MOON} no-repeat right 16px top 64px / 84px 84px, ${STARS} 0 0 / 160px 160px, ` +
        'linear-gradient(180deg, #1d2160 0%, #3b2f7a 55%, #6a4b9a 100%)',
      dark: true,
    },
  },
  {
    id: 'bg-hearts',
    kind: 'background',
    name: 'Hearts',
    price: 120,
    asset: { css: `${HEARTS} 0 0 / 120px 120px, linear-gradient(180deg, #ffe0ee 0%, #ffc9df 100%)` },
  },
  // Water colour sets (§8.2)
  ...PALETTES.map(
    (p): ColorSetItem => ({
      id: p.id,
      kind: 'colorSet',
      name: p.name,
      price: COLOR_SET_PRICES[p.id] ?? 0,
      asset: { palette: p.id },
    }),
  ),
  // Cosmetics for Little Lukas
  { id: 'hat-party', kind: 'cosmetic', slot: 'hat', name: 'Party Hat', price: 40, asset: { file: 'hat-party.svg', x: 11, y: -8, scale: 0.42, rotate: 14 } },
  { id: 'hat-beanie', kind: 'cosmetic', slot: 'hat', name: 'Beanie', price: 60, asset: { file: 'hat-beanie.svg', x: 0, y: 3, scale: 0.6 } },
  { id: 'hat-chef', kind: 'cosmetic', slot: 'hat', name: 'Chef Hat', price: 80, asset: { file: 'hat-chef.svg', x: 0, y: -6, scale: 0.55 } },
  { id: 'hat-flowers', kind: 'cosmetic', slot: 'hat', name: 'Flower Crown', price: 120, asset: { file: 'hat-flowers.svg', x: 0, y: 14, scale: 0.55 } },
  { id: 'hat-crown', kind: 'cosmetic', slot: 'hat', name: 'Crown', price: 250, asset: { file: 'hat-crown.svg', x: -4, y: -4, scale: 0.4, rotate: -8 } },
  { id: 'glasses-round', kind: 'cosmetic', slot: 'glasses', name: 'Round Glasses', price: 60, asset: { file: 'glasses-round.svg', x: -2, y: 6, scale: 0.5 } },
  { id: 'glasses-star', kind: 'cosmetic', slot: 'glasses', name: 'Star Shades', price: 90, asset: { file: 'glasses-star.svg', x: -2, y: 4, scale: 0.5 } },
  { id: 'glasses-heart', kind: 'cosmetic', slot: 'glasses', name: 'Heart Sunglasses', price: 100, asset: { file: 'glasses-heart.svg', x: -2, y: 5, scale: 0.49 } },
  { id: 'neck-bowtie', kind: 'cosmetic', slot: 'neck', name: 'Bow Tie', price: 50, asset: { file: 'neck-bowtie.svg', x: 0, y: 6, scale: 0.36 } },
  { id: 'neck-scarf', kind: 'cosmetic', slot: 'neck', name: 'Cosy Scarf', price: 70, asset: { file: 'neck-scarf.svg', x: 0, y: -4, scale: 0.55 } },
];

// --- Lookups and equip rules (pure) --------------------------------------------------------

export function getItem(id: string | undefined): CatalogItem | undefined {
  return id === undefined ? undefined : CATALOG.find((i) => i.id === id);
}

export function itemsOfKind<K extends ItemKind>(kind: K): Extract<CatalogItem, { kind: K }>[] {
  return CATALOG.filter((i): i is Extract<CatalogItem, { kind: K }> => i.kind === kind);
}

/** Store tabs (§8.4), in order. */
export const STORE_TABS: readonly { kind: ItemKind; label: string }[] = [
  { kind: 'background', label: 'Backgrounds' },
  { kind: 'colorSet', label: 'Colours' },
  { kind: 'cosmetic', label: 'Little Lukas' },
];

/** Items that are free are owned from the start. */
export function isOwnedItem(owned: readonly string[], item: CatalogItem): boolean {
  return item.price === 0 || owned.includes(item.id);
}

export interface Equipped {
  background: string;
  colorSet: string;
  hat?: string;
  glasses?: string;
  neck?: string;
}

export function isEquipped(eq: Equipped, item: CatalogItem): boolean {
  switch (item.kind) {
    case 'background':
      return eq.background === item.id;
    case 'colorSet':
      return eq.colorSet === item.id;
    case 'cosmetic':
      return eq[item.slot] === item.id;
  }
}

/** Equip an item (one per slot; replaces what was there). Returns a new object. */
export function equip(eq: Equipped, item: CatalogItem): Equipped {
  switch (item.kind) {
    case 'background':
      return { ...eq, background: item.id };
    case 'colorSet':
      return { ...eq, colorSet: item.id };
    case 'cosmetic':
      return { ...eq, [item.slot]: item.id };
  }
}

/**
 * Take an item off. Only cosmetics can be unequipped: backgrounds and colour sets always
 * have one equipped (§8.4), so for them this returns `eq` unchanged.
 */
export function unequip(eq: Equipped, item: CatalogItem): Equipped {
  if (item.kind !== 'cosmetic' || eq[item.slot] !== item.id) return eq;
  const next = { ...eq };
  delete next[item.slot];
  return next;
}

/**
 * Make sure every equipped id is a real, owned item of the right kind (a save from a build
 * with a different catalog, or a hand-edited one). Unknown ones fall back to the defaults.
 */
export function sanitizeEquipped(eq: Equipped, owned: readonly string[]): Equipped {
  const ok = (id: string | undefined, kind: ItemKind, slot?: Slot) => {
    const item = getItem(id);
    return !!item && item.kind === kind && isOwnedItem(owned, item) && (!slot || (item.kind === 'cosmetic' && item.slot === slot));
  };
  const out: Equipped = {
    background: ok(eq.background, 'background') ? eq.background : DEFAULT_BACKGROUND,
    colorSet: ok(eq.colorSet, 'colorSet') ? eq.colorSet : DEFAULT_COLOR_SET,
  };
  for (const s of SLOTS) if (ok(eq[s], 'cosmetic', s)) out[s] = eq[s];
  return out;
}

/** The equipped cosmetics, in drawing order. */
export function equippedCosmetics(eq: Equipped): CosmeticItem[] {
  return SLOTS.map((s) => getItem(eq[s])).filter((i): i is CosmeticItem => i?.kind === 'cosmetic');
}
