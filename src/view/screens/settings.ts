// Settings (§8.5): sound effects and voice blips switches, Replay tutorial, Reset all progress
// (asks twice), the Home Screen note and the app version.
import { APP_VERSION } from '../../config';
import type { Equipped } from '../../data/catalog';
import { applyBackground } from '../backgrounds';
import { confirmDialog } from '../dialog';

export interface SettingsHooks {
  settings(): { sfx: boolean; blips: boolean };
  setSetting(key: 'sfx' | 'blips', on: boolean): void;
  look(): Equipped;
  onReplayTutorial(): void;
  /** Wipe the save (already confirmed twice). */
  onReset(): void;
  onBack(): void;
}

const BACK_ICON =
  '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';

export const HOME_SCREEN_NOTE =
  'Always open the game from the Home Screen icon. Progress is saved on this phone only.';

export function createSettingsScreen(h: SettingsHooks): HTMLElement {
  const root = document.createElement('main');
  root.className = 'screen settings';
  root.innerHTML = `
    <header class="hud">
      <span class="hud__side"><button class="hud-btn" data-action="back" type="button" aria-label="Back">${BACK_ICON}</button></span>
      <span class="hud__level">Settings</span>
      <span class="hud__side"></span>
    </header>
    <div class="settings__body">
      <section class="settings__card">
        <div class="settings__row">
          <span>Sound effects</span>
          <button class="switch" role="switch" data-setting="sfx" type="button" aria-label="Sound effects"><span></span></button>
        </div>
        <div class="settings__row">
          <span>Voice blips</span>
          <button class="switch" role="switch" data-setting="blips" type="button" aria-label="Voice blips"><span></span></button>
        </div>
      </section>
      <section class="settings__card">
        <button class="btn settings__wide" data-action="replay" type="button">Replay tutorial</button>
        <button class="btn btn--danger-soft settings__wide" data-action="reset" type="button">Reset all progress</button>
      </section>
      <p class="settings__note">${HOME_SCREEN_NOTE}</p>
      <p class="settings__version">Version ${APP_VERSION}</p>
    </div>`;
  applyBackground(root, h.look().background);

  function renderSwitches(): void {
    const s = h.settings();
    for (const b of root.querySelectorAll<HTMLElement>('[data-setting]')) {
      const on = s[b.dataset.setting as 'sfx' | 'blips'];
      b.setAttribute('aria-checked', String(on));
      b.classList.toggle('is-on', on);
    }
  }

  let asking = false;
  async function reset(): Promise<void> {
    if (asking) return;
    asking = true;
    const first = await confirmDialog('Reset all progress?', {
      detail: 'Your level, your 😘 and everything from the store will be gone.',
      yes: 'Reset',
      no: 'Cancel',
      danger: true,
    });
    const second =
      first &&
      (await confirmDialog('Are you really sure?', {
        detail: "This can't be undone.",
        yes: 'Yes, reset',
        no: 'Keep my progress',
        danger: true,
      }));
    asking = false;
    if (second && root.isConnected) h.onReset();
  }

  root.addEventListener('pointerdown', (e) => {
    const t = e.target as Element;
    const sw = t.closest<HTMLElement>('[data-setting]');
    if (sw) {
      const key = sw.dataset.setting as 'sfx' | 'blips';
      h.setSetting(key, !h.settings()[key]);
      renderSwitches();
      return;
    }
    const action = t.closest<HTMLElement>('[data-action]')?.dataset.action;
    if (action === 'back') return h.onBack();
    if (action === 'replay') return h.onReplayTutorial();
    if (action === 'reset') return void reset();
  });

  renderSwitches();
  return root;
}
