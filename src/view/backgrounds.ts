// Backgrounds (§8.3): CSS drawn in code, or an image file from src/assets/backgrounds/.
import { DEFAULT_BACKGROUND } from '../config';
import { getItem, type BackgroundItem } from '../data/catalog';

const IMAGES = import.meta.glob('../assets/backgrounds/*.{png,jpg,jpeg,webp,svg}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

export interface BackgroundLook {
  /** A CSS `background` shorthand value. */
  css: string;
  /** Light text on top. */
  dark: boolean;
}

export function backgroundLook(item: BackgroundItem): BackgroundLook {
  const a = item.asset;
  if ('css' in a) return { css: a.css, dark: !!a.dark };
  const url = IMAGES[`../assets/backgrounds/${a.image}`];
  if (!url) return backgroundLookById(DEFAULT_BACKGROUND);
  return { css: `#cfe8ff url("${url}") center / cover no-repeat`, dark: !!a.dark };
}

export function backgroundLookById(id: string): BackgroundLook {
  const item = getItem(id);
  if (item?.kind === 'background') return backgroundLook(item);
  const sky = getItem(DEFAULT_BACKGROUND) as BackgroundItem;
  return backgroundLook(sky);
}

/** Paint a screen element with a background (and flag dark ones for light text). */
export function applyBackground(el: HTMLElement, id: string): void {
  const look = backgroundLookById(id);
  el.style.background = look.css;
  el.classList.toggle('on-dark', look.dark);
}
