// Water colour sets (§8.2). Every set has exactly 10 colours; levels store colour ids 0..9.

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

export const CLASSIC: Palette = {
  id: 'classic',
  name: 'Classic',
  colors: [
    { id: 0, name: 'Strawberry', hex: '#E5484D' },
    { id: 1, name: 'Orange', hex: '#F2913D' },
    { id: 2, name: 'Lemon', hex: '#F5D547' },
    { id: 3, name: 'Lime', hex: '#4CB86B' },
    { id: 4, name: 'Mint', hex: '#3CC9C0' },
    { id: 5, name: 'Blueberry', hex: '#3E7BFA' },
    { id: 6, name: 'Grape', hex: '#8E5BD9' },
    { id: 7, name: 'Bubblegum', hex: '#F27DB5' },
    { id: 8, name: 'Cola', hex: '#8A5A3C' },
    { id: 9, name: 'Cloud', hex: '#B8C0CC' },
  ],
};

/** All sets. Pastel, Juice Bar and Neon are added in M7. */
export const PALETTES: Palette[] = [CLASSIC];

export function getPalette(id: string): Palette {
  return PALETTES.find((p) => p.id === id) ?? CLASSIC;
}
