// Store (§8.4): Little Lukas at the top previews whatever is tapped; three tabs (Backgrounds,
// Colours, Little Lukas); a grid of cards with the price, "Owned" or "Equipped"; a bar with
// Buy (asks once) → equipped straight away, or Equip / Unequip for owned items. Not enough 😘:
// the price shakes and he says a storeBroke line.
import { PLAYER_NAME, SPEECH } from '../../config';
import type { PurchaseResult } from '../../core/economy';
import {
  equip,
  isEquipped,
  isOwnedItem,
  itemsOfKind,
  STORE_TABS,
  unequip,
  type CatalogItem,
  type Equipped,
  type ItemKind,
} from '../../data/catalog';
import { getPalette } from '../../data/palettes';
import { play, reducedMotion } from '../anim';
import { applyBackground, backgroundLook } from '../backgrounds';
import { KissCounter } from '../celebrate';
import { confirmDialog } from '../dialog';
import { cosmeticUrl } from '../mascot/cosmetics';
import { Mascot } from '../mascot/mascot';
import { createPoker } from '../pokeReaction';
import { Speech, type Tokens } from '../speech';

export interface StoreHooks {
  kisses(): number;
  owned(): readonly string[];
  look(): Equipped;
  /** The current level's drink colour id (his shirt). */
  shirtColor(): number;
  /** Pay for the item and equip it (the caller saves). */
  buy(item: CatalogItem): PurchaseResult;
  /** Equip / unequip (the caller saves). */
  setLook(eq: Equipped): void;
  onBack(): void;
  blips(): boolean;
  sfx(): boolean;
  onPoke(): void;
}

const BACK_ICON =
  '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';

/** The "not enough 😘" shake; half as wide with prefers-reduced-motion (§10). */
const shake = (): Keyframe[] => {
  const k = reducedMotion() ? 0.5 : 1;
  return [0, -7, 6, -4, 3, 0].map((x) => ({ transform: `translateX(${x * k}px)` }));
};

export function priceText(price: number): string {
  return `${price} 😘`;
}

export function createStoreScreen(h: StoreHooks): HTMLElement {
  let tab: ItemKind = 'background';
  let selected: CatalogItem | null = null;

  const root = document.createElement('main');
  root.className = 'screen store';
  root.innerHTML = `
    <header class="hud">
      <span class="hud__side"><button class="hud-btn" data-action="back" type="button" aria-label="Back">${BACK_ICON}</button></span>
      <span class="hud__level">Store</span>
      <span class="hud__side hud__side--right"></span>
    </header>
    <section class="mascot-zone store__stage">
      <div class="store__swatches" hidden></div>
    </section>
    <nav class="store__tabs" role="tablist">
      ${STORE_TABS.map((t) => `<button class="store__tab" role="tab" data-tab="${t.kind}" type="button">${t.label}</button>`).join('')}
    </nav>
    <section class="store__grid"></section>
    <footer class="store__bar">
      <span class="store__sel"></span>
      <button class="btn btn--primary store__action" data-action="act" type="button" hidden></button>
    </footer>`;

  const q = <T extends Element>(sel: string) => root.querySelector(sel) as T;
  const stage = q<HTMLElement>('.store__stage');
  const swatches = q<HTMLElement>('.store__swatches');
  const grid = q<HTMLElement>('.store__grid');
  const selName = q<HTMLElement>('.store__sel');
  const actionBtn = q<HTMLButtonElement>('.store__action');
  const counter = new KissCounter(h.kisses());
  q<HTMLElement>('.hud__side--right').append(counter.el);

  const shirtId = h.shirtColor();
  const shirtOf = (paletteId: string) => {
    const p = getPalette(paletteId);
    return p.colors[shirtId] ?? p.colors[0];
  };
  const mascot = new Mascot(shirtOf(h.look().colorSet).hex);
  stage.append(mascot.el);
  const speech = new Speech(stage, mascot, { blips: h.blips });
  const tokens = (): Tokens => ({ name: PLAYER_NAME, color: shirtOf(h.look().colorSet).name });
  const poke = createPoker({ mascot, speech, tokens: tokens(), fill: () => 0, sfx: h.sfx, onPoke: h.onPoke });
  setTimeout(() => {
    if (root.isConnected) speech.trigger('storeOpen', tokens());
  }, SPEECH.levelStartDelayMs);

  /** Show the equipped look, with the selected item tried on. */
  function preview(): void {
    let eq = h.look();
    if (selected) eq = equip(eq, selected);
    applyBackground(root, eq.background);
    mascot.setCosmetics(eq);
    mascot.setShirtColor(shirtOf(eq.colorSet).hex);
    const showSwatches = selected?.kind === 'colorSet';
    swatches.hidden = !showSwatches;
    if (showSwatches) {
      swatches.innerHTML = getPalette(eq.colorSet)
        .colors.map((c) => `<span class="swatch" style="--c:${c.hex}" title="${c.name}"></span>`)
        .join('');
    }
  }

  function tagFor(item: CatalogItem, eq: Equipped, owned: readonly string[]): string {
    if (isEquipped(eq, item)) return '<span class="card__tag is-equipped">Equipped</span>';
    if (isOwnedItem(owned, item)) return '<span class="card__tag is-owned">Owned</span>';
    return `<span class="card__tag card__price">${priceText(item.price)}</span>`;
  }

  function cardArt(item: CatalogItem): HTMLElement {
    const art = document.createElement('span');
    art.className = `card__art card__art--${item.kind}`;
    if (item.kind === 'background') {
      art.style.background = backgroundLook(item).css;
    } else if (item.kind === 'colorSet') {
      art.innerHTML = getPalette(item.asset.palette)
        .colors.map((c) => `<span class="drop" style="--c:${c.hex}"></span>`)
        .join('');
    } else {
      const url = cosmeticUrl(item.asset.file);
      if (url) art.innerHTML = `<img src="${url}" alt="" draggable="false">`;
    }
    return art;
  }

  function renderGrid(): void {
    const eq = h.look();
    const owned = h.owned();
    for (const b of root.querySelectorAll<HTMLElement>('.store__tab')) {
      const on = b.dataset.tab === tab;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-selected', String(on));
    }
    grid.replaceChildren(
      ...itemsOfKind(tab).map((item) => {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'card';
        card.dataset.id = item.id;
        card.classList.toggle('is-selected', selected?.id === item.id);
        card.append(cardArt(item));
        const name = document.createElement('span');
        name.className = 'card__name';
        name.textContent = item.name;
        card.append(name);
        card.insertAdjacentHTML('beforeend', tagFor(item, eq, owned));
        return card;
      }),
    );
  }

  function renderBar(): void {
    if (!selected) {
      selName.textContent = 'Tap something to try it on!';
      actionBtn.hidden = true;
      return;
    }
    const eq = h.look();
    selName.textContent = selected.name;
    actionBtn.hidden = false;
    actionBtn.disabled = false;
    actionBtn.classList.remove('btn--soft');
    if (!isOwnedItem(h.owned(), selected)) {
      actionBtn.innerHTML = `Buy · <span class="store__price">${priceText(selected.price)}</span>`;
    } else if (!isEquipped(eq, selected)) {
      actionBtn.textContent = 'Equip';
    } else if (selected.kind === 'cosmetic') {
      actionBtn.textContent = 'Unequip';
      actionBtn.classList.add('btn--soft');
    } else {
      actionBtn.textContent = 'Equipped';
      actionBtn.disabled = true;
    }
  }

  function render(): void {
    renderGrid();
    renderBar();
    preview();
  }

  function broke(item: CatalogItem): void {
    for (const el of [actionBtn, grid.querySelector(`[data-id="${item.id}"] .card__price`)]) {
      if (el) void play(el as HTMLElement, shake(), { duration: 380, easing: 'ease-out' });
    }
    speech.trigger('storeBroke', tokens(), { ignoreCooldown: true });
  }

  let asking = false;
  async function act(): Promise<void> {
    const item = selected;
    if (!item || asking) return;
    const eq = h.look();
    if (!isOwnedItem(h.owned(), item)) {
      if (h.kisses() < item.price) return broke(item);
      asking = true;
      const yes = await confirmDialog(`Buy for ${priceText(item.price)}?`, { yes: 'Buy', no: 'Not now' });
      asking = false;
      if (!yes || !root.isConnected) return;
      const before = h.kisses();
      const result = h.buy(item);
      if (!result.ok) {
        if (result.reason === 'broke') broke(item);
        render();
        return;
      }
      void counter.add(h.kisses() - before, 450);
      speech.trigger('storeBuy', tokens(), { ignoreCooldown: true });
      render();
      return;
    }
    if (!isEquipped(eq, item)) h.setLook(equip(eq, item));
    else if (item.kind === 'cosmetic') h.setLook(unequip(eq, item));
    render();
  }

  root.addEventListener('pointerdown', (e) => {
    const t = e.target as Element;
    const action = t.closest<HTMLElement>('[data-action]')?.dataset.action;
    if (action === 'back') return h.onBack();
    if (action === 'act') return void act();
    const tabBtn = t.closest<HTMLElement>('[data-tab]');
    if (tabBtn) {
      const next = tabBtn.dataset.tab as ItemKind;
      if (next !== tab) {
        tab = next;
        selected = null;
        grid.scrollTop = 0;
        render();
      }
      return;
    }
    if (t.closest('[data-belly]')) poke();
  });

  // Cards use click (not pointerdown) so a finger scrolling the grid doesn't pick one.
  grid.addEventListener('click', (e) => {
    const card = (e.target as Element).closest<HTMLElement>('.card');
    if (!card) return;
    const item = itemsOfKind(tab).find((i) => i.id === card.dataset.id) ?? null;
    selected = selected?.id === item?.id ? null : item;
    render();
  });

  render();
  return root;
}
