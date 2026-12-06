// Water colour sets (§8.2). Every set has exactly 10 colours; levels store colour ids 0..9,
// so switching the set recolours a level in progress. Prices live in data/catalog.ts.
// Each set spreads its colours around the colour wheel (plus one dark and one light colour)
// so all 10 are easy to tell apart on a phone at arm's length.

export interface PaletteColor {
  id: number;
  /** Flavour name, used for {color} in speech. */
  name: string;
  hex: string;
}

export interface Palette {
  id: string;
  name: string;
  colors: PaletteColor[];
}

const set = (id: string, name: string, colors: [string, string][]): Palette => ({
  id,
  name,
  colors: colors.map(([n, hex], i) => ({ id: i, name: n, hex })),
});

export const CLASSIC: Palette = set('classic', 'Classic', [
  ['Strawberry', '#E5484D'],
  ['Orange', '#F2913D'],
  ['Lemon', '#F5D547'],
  ['Lime', '#4CB86B'],
  ['Mint', '#3CC9C0'],
  ['Blueberry', '#3E7BFA'],
  ['Grape', '#8E5BD9'],
  ['Bubblegum', '#F27DB5'],
  ['Cola', '#8A5A3C'],
  ['Cloud', '#B8C0CC'],
]);

/** Soft, milky colours (still clearly different hues). */
export const PASTEL: Palette = set('pastel', 'Pastel', [
  ['Strawberry Milk', '#F47A78'],
  ['Peach', '#FFB27A'],
  ['Banana Cream', '#F6DE72'],
  ['Pistachio', '#A3D47F'],
  ['Mint Cream', '#7DDCCB'],
  ['Sky Soda', '#86B3F7'],
  ['Lavender', '#A688F2'],
  ['Cotton Candy', '#F29BE6'],
  ['Mocha', '#A87456'],
  ['Earl Grey', '#999599'],
]);

/** Fruity and juicy. */
export const JUICE_BAR: Palette = set('juice-bar', 'Juice Bar', [
  ['Watermelon', '#EF4444'],
  ['Mango', '#FFA21A'],
  ['Pineapple', '#FFE03A'],
  ['Kiwi', '#86C440'],
  ['Aloe', '#2FCFA2'],
  ['Blue Raspberry', '#26B4F2'],
  ['Açaí', '#5E48D2'],
  ['Dragon Fruit', '#E23FB4'],
  ['Tamarind', '#8B5629'],
  ['Coconut', '#EEE5D3'],
]);

/** Glow-stick brights. */
export const NEON: Palette = set('neon', 'Neon', [
  ['Cherry Bomb', '#FF1F4B'],
  ['Blaze', '#FF7A00'],
  ['Electric Lemon', '#EEFF00'],
  ['Toxic Lime', '#3BFF2E'],
  ['Aqua Glow', '#00F0E0'],
  ['Laser Blue', '#2363FF'],
  ['Ultraviolet', '#A100FF'],
  ['Hot Pink', '#FF33C8'],
  ['Midnight', '#22204A'],
  ['Moonbeam', '#EAF2FF'],
]);

/** All sets, in store order. */
export const PALETTES: Palette[] = [CLASSIC, PASTEL, JUICE_BAR, NEON];

export function getPalette(id: string): Palette {
  return PALETTES.find((p) => p.id === id) ?? CLASSIC;
}
