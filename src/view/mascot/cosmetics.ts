// Hat / glasses / neck cosmetics (§8.3). Each is an SVG file in src/assets/cosmetics/, drawn
// in a 200 × 200 box and placed on the slot's anchor with the catalog entry's offset, scale
// and rotation. Files are found by name, so a new cosmetic = one catalog entry + one file.
import { equippedCosmetics, type CosmeticItem, type Equipped } from '../../data/catalog';
import type { MascotSlots } from './mascot';

const SVG_NS = 'http://www.w3.org/2000/svg';
const BOX = 200;

const FILES = import.meta.glob('../../assets/cosmetics/*.svg', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

/** URL of a cosmetic's SVG file, or undefined when the file is missing. */
export function cosmeticUrl(file: string): string | undefined {
  return FILES[`../../assets/cosmetics/${file}`];
}

/** The placement transform inside the slot (mascot viewBox units). */
export function cosmeticTransform(item: CosmeticItem): string {
  const { x, y, scale, rotate = 0 } = item.asset;
  return `translate(${x} ${y}) rotate(${rotate}) scale(${scale}) translate(${-BOX / 2} ${-BOX / 2})`;
}

/** Empty all three slots and draw the equipped cosmetics into them. */
export function drawCosmetics(slots: MascotSlots, eq: Partial<Equipped>): void {
  slots.hat.replaceChildren();
  slots.glasses.replaceChildren();
  slots.neck.replaceChildren();
  for (const item of equippedCosmetics(eq as Equipped)) {
    const url = cosmeticUrl(item.asset.file);
    if (!url) continue;
    const img = document.createElementNS(SVG_NS, 'image');
    img.setAttribute('href', url);
    img.setAttribute('width', String(BOX));
    img.setAttribute('height', String(BOX));
    img.setAttribute('transform', cosmeticTransform(item));
    img.setAttribute('class', `cosmetic cosmetic--${item.slot}`);
    img.dataset.item = item.id;
    slots[item.slot].append(img);
  }
}
