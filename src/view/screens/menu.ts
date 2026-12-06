// Main menu (§6.1): the title, Little Lukas (pokeable, in his equipped cosmetics, on the
// equipped background), a big Play button showing "Level N", Store and Settings, 😘 counter.
import { APP_NAME, PLAYER_NAME, SPEECH } from '../../config';
import type { Equipped } from '../../data/catalog';
import { getPalette } from '../../data/palettes';
import { applyBackground } from '../backgrounds';
import { KissCounter } from '../celebrate';
import { Mascot } from '../mascot/mascot';
import { createPoker } from '../pokeReaction';
import { Speech, type Tokens } from '../speech';

export interface MenuHooks {
  level(): number;
  kisses(): number;
  look(): Equipped;
  /** The current level's drink colour id (his shirt shows it, as in the game). */
  shirtColor(): number;
  onPlay(): void;
  onStore(): void;
  onSettings(): void;
  blips(): boolean;
  sfx(): boolean;
  onPoke(): void;
}

/** The title, one letter per water colour of the equipped set. */
export function titleHtml(hexes: string[]): string {
  return [...APP_NAME]
    .map((ch, i) => `<span style="--c:${hexes[(i * 3 + 5) % hexes.length]};--i:${i}">${ch}</span>`)
    .join('');
}

export function createMenuScreen(h: MenuHooks): HTMLElement {
  const look = h.look();
  const palette = getPalette(look.colorSet);
  const shirt = palette.colors[h.shirtColor()] ?? palette.colors[0];

  const root = document.createElement('main');
  root.className = 'screen menu';
  root.innerHTML = `
    <header class="hud">
      <span class="hud__side"></span>
      <span></span>
      <span class="hud__side hud__side--right"></span>
    </header>
    <h1 class="menu__title" aria-label="${APP_NAME}">${titleHtml(palette.colors.map((c) => c.hex))}</h1>
    <section class="mascot-zone menu__stage"></section>
    <nav class="menu__buttons">
      <button class="btn btn--primary btn--play" data-action="play" type="button">
        <span class="btn--play__big">Play</span>
        <span class="btn--play__sub">Level ${h.level()}</span>
      </button>
      <div class="menu__row">
        <button class="btn btn--menu" data-action="store" type="button"><span class="btn__icon">🛍️</span>Store</button>
        <button class="btn btn--menu" data-action="settings" type="button"><span class="btn__icon">⚙️</span>Settings</button>
      </div>
    </nav>`;
  applyBackground(root, look.background);

  const counter = new KissCounter(h.kisses());
  root.querySelector('.hud__side--right')!.append(counter.el);

  const stage = root.querySelector<HTMLElement>('.menu__stage')!;
  const mascot = new Mascot(shirt.hex);
  mascot.setCosmetics(look);
  stage.append(mascot.el);
  const speech = new Speech(stage, mascot, { blips: h.blips });
  const tokens: Tokens = { name: PLAYER_NAME, color: shirt.name };
  const poke = createPoker({ mascot, speech, tokens, fill: () => 0, sfx: h.sfx, onPoke: h.onPoke });
  setTimeout(() => {
    if (root.isConnected) speech.trigger('menuGreet', tokens);
  }, SPEECH.levelStartDelayMs);

  root.addEventListener('pointerdown', (e) => {
    const t = e.target as Element;
    const action = t.closest<HTMLElement>('[data-action]')?.dataset.action;
    if (action === 'play') return h.onPlay();
    if (action === 'store') return h.onStore();
    if (action === 'settings') return h.onSettings();
    if (t.closest('[data-belly]')) poke();
  });

  return root;
}

/**
 * "Update ready — Reload" (§10): a small toast on the main menu only, once a new build has
 * installed and is waiting. Reload swaps to it; until then the old build keeps working.
 */
export function addUpdateToast(menuRoot: HTMLElement, onReload: () => void): void {
  if (menuRoot.querySelector('.toast')) return;
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.setAttribute('role', 'status');
  toast.innerHTML = '<span class="toast__text">Update ready</span><button class="toast__btn" type="button">Reload</button>';
  toast.querySelector('button')!.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    onReload();
  });
  menuRoot.append(toast);
}
