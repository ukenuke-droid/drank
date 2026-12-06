// Boot + screen manager. The app opens on the main menu (§6.1); from there: Play (the current
// level), Store (§8.4) and Settings (§8.5). Kisses are earned at level completion only (§8.1).
import './styles/main.css';
import { registerSW } from 'virtual:pwa-register';
import { installAudioUnlock } from './audio/audio';
import { ANIM, PREGEN_DELAY_MS, TUTORIAL_LEVEL } from './config';
import { levelReward, purchase } from './core/economy';
import { equip, sanitizeEquipped } from './data/catalog';
import { defaultSave, loadSave, requestPersistentStorage, Saver } from './state/save';
import { getLevel, pregenerateLevel, Session } from './state/session';
import { reducedMotion } from './view/anim';
import { preloadFaces } from './view/mascot/faceArt';
import { createGameScreen, type GameHooks } from './view/screens/game';
import { addUpdateToast, createMenuScreen } from './view/screens/menu';
import { createSettingsScreen } from './view/screens/settings';
import { createStoreScreen } from './view/screens/store';

type Current =
  | { screen: 'menu' | 'store' | 'settings' }
  | { screen: 'game'; session: Session; replay: boolean };

function boot(): void {
  const app = document.getElementById('app');
  if (!app) return;

  // Load and bake Little Lukas's faces straight away; create/resume audio on the first touch.
  void preloadFaces();
  installAudioUnlock();

  const loaded = loadSave();
  let save = loaded.save;
  const saver = new Saver();
  // A save from another build may name items that don't exist (any more): fall back to defaults.
  save.equipped = sanitizeEquipped(save.equipped, save.owned);
  if (loaded.fresh) {
    requestPersistentStorage();
    saver.schedule(save);
  }

  // iOS can kill a backgrounded app at any time: write pending changes as soon as we are hidden.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') saver.flush();
  });
  window.addEventListener('pagehide', () => saver.flush());

  let current: Current = { screen: 'menu' };
  /** A new build is installed and waiting (see registerSW below). */
  let updateReady = false;
  let reloading = false;
  /** The screen on show (the update toast goes on it when it is the menu). */
  let currentEl: HTMLElement | null = null;
  let switching: Animation | null = null;

  /**
   * Gentle screen change: the new screen fades and rises in over the old one, which then goes.
   * Taps are ignored for that moment, so a double tap can't hit both screens.
   */
  const show = (el: HTMLElement) => {
    // A change while another is still running: finish that one at once.
    switching?.finish();
    const old = [...app.children] as HTMLElement[];
    currentEl = el;
    app.append(el);
    if (!old.length) return;
    for (const o of old) o.classList.add('is-leaving');
    app.classList.add('is-switching');
    const reduced = reducedMotion();
    const a = el.animate(
      reduced
        ? [{ opacity: 0 }, { opacity: 1 }]
        : [
            { opacity: 0, transform: `translateY(${ANIM.screenRisePx}px)` },
            { opacity: 1, transform: 'none' },
          ],
      { duration: reduced ? ANIM.screenReducedMs : ANIM.screenMs, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
    );
    switching = a;
    const done = () => {
      for (const o of old) o.remove();
      if (switching === a) {
        switching = null;
        app.classList.remove('is-switching');
      }
    };
    a.finished.then(done, done);
  };
  const persist = () => {
    saver.schedule(save);
    saver.flush();
  };

  // Shared bits every screen with Little Lukas needs.
  const common = {
    blips: () => save.settings.blips,
    sfx: () => save.settings.sfx,
    onPoke() {
      save.stats.pokes += 1;
      saver.schedule(save);
    },
  };
  const look = () => save.equipped;
  const shirtColor = () => getLevel(save.level).drinkColor;

  function showMenu(): void {
    current = { screen: 'menu' };
    show(
      createMenuScreen({
        ...common,
        level: () => save.level,
        kisses: () => save.kisses,
        look,
        shirtColor,
        onPlay: playLevel,
        onStore: showStore,
        onSettings: showSettings,
      }),
    );
    if (updateReady) addUpdateToast(currentEl!, reloadForUpdate);
    // Have the current level ready for Play.
    pregenerateLevel(save.level, PREGEN_DELAY_MS);
  }

  function showStore(): void {
    current = { screen: 'store' };
    show(
      createStoreScreen({
        ...common,
        kisses: () => save.kisses,
        owned: () => save.owned,
        look,
        shirtColor,
        buy(item) {
          const result = purchase(save.kisses, save.owned, item);
          if (result.ok) {
            save.kisses = result.kisses;
            save.owned = result.owned;
            save.equipped = equip(save.equipped, item); // bought → equipped straight away
            persist();
          }
          return result;
        },
        setLook(eq) {
          save.equipped = eq;
          persist();
        },
        onBack: showMenu,
      }),
    );
  }

  function showSettings(): void {
    current = { screen: 'settings' };
    show(
      createSettingsScreen({
        settings: () => save.settings,
        setSetting(key, on) {
          save.settings[key] = on;
          saver.schedule(save);
        },
        look,
        onReplayTutorial: replayTutorial,
        onReset() {
          // Everything goes except the two sound switches (they are preferences, not progress).
          const settings = { ...save.settings };
          save = defaultSave();
          save.settings = settings;
          persist();
          showMenu();
        },
        onBack: showMenu,
      }),
    );
  }

  /** The game screen for a session. `replay` = Settings → Replay tutorial (§7). */
  function showGame(session: Session, opts: { replay?: boolean; tutorial?: boolean } = {}): void {
    const replay = !!opts.replay;
    current = { screen: 'game', session, replay };
    const hooks: GameHooks = replay
      ? {
          ...common,
          // A side level: nothing is saved, the level number doesn't change, no reward.
          onChange() {},
          onWin: () => ({ parts: [], total: 0 }),
          kisses: () => save.kisses,
          onNext: playLevel,
          onHome: showMenu,
        }
      : {
          ...common,
          onChange(s) {
            save.session = s.toSave();
            saver.schedule(save);
          },
          onWin(s) {
            // +10, +20 on every 10th level, +25 the first time the tutorial level is finished.
            const firstTutorial = s.def.level === 1 && !save.tutorialDone;
            const reward = levelReward(s.def.level, firstTutorial);
            save.kisses += reward.total;
            if (s.def.level === 1) save.tutorialDone = true;
            save.stats.levelsCompleted += 1;
            save.level = s.def.level + 1;
            delete save.session;
            persist();
            return reward;
          },
          kisses: () => save.kisses,
          onNext: playLevel,
          onHome: showMenu,
        };
    show(createGameScreen(session, hooks, { tutorial: !!opts.tutorial, look: save.equipped }));
  }

  /** Play the current level (resumed if it was in progress). */
  function playLevel(): void {
    const def = getLevel(save.level);
    const session = Session.resume(def, save.session) ?? new Session(def);
    save.session = session.toSave();
    saver.schedule(save);
    // The scripted tutorial (§7) runs when level 1 starts fresh on a save that hasn't finished it.
    const tutorial = def.level === 1 && !save.tutorialDone && session.undoStack.length === 0;
    showGame(session, { tutorial });
    // Generate the next level in the background so "Next Level" is instant (§4.2).
    pregenerateLevel(save.level + 1, PREGEN_DELAY_MS);
  }

  function replayTutorial(): void {
    showGame(new Session(TUTORIAL_LEVEL), { replay: true, tutorial: true });
  }

  /** Draw the current screen again (debug tools change the save underneath it). */
  function refresh(): void {
    if (current.screen === 'game') showGame(current.session, { replay: current.replay });
    else if (current.screen === 'store') showStore();
    else if (current.screen === 'settings') showSettings();
    else showMenu();
  }

  showMenu();

  // Stop iOS double-tap / pinch zoom gestures that slip past touch-action.
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('dblclick', (e) => e.preventDefault());

  // Dev tools (§11) only with ?debug=1; loaded separately so normal play never pulls them in.
  if (new URLSearchParams(location.search).get('debug') === '1') {
    void import('./dev/debug').then((m) =>
      m.installDebug({
        jumpTo(n) {
          save.level = n;
          delete save.session;
          persist();
          playLevel();
        },
        addKisses(n) {
          save.kisses += n;
          persist();
          refresh();
        },
        game: () => (current.screen === 'game' ? current.session : null),
        sessionChanged(s) {
          if (current.screen === 'game' && !current.replay) {
            save.session = s.toSave();
            persist();
          }
          refresh();
        },
      }),
    );
  }

  // Service worker: precaches everything for offline play. registerType is 'prompt': a new
  // build installs in the background and waits. Then "Update ready — Reload" shows on the main
  // menu only (§10); it is never shown, and the app never reloads, during a level.
  function reloadForUpdate(): void {
    if (reloading) return;
    reloading = true;
    saver.flush();
    void updateSW(true);
  }
  const updateSW = registerSW({
    immediate: true,
    onNeedRefresh() {
      updateReady = true;
      if (current.screen === 'menu' && currentEl) addUpdateToast(currentEl, reloadForUpdate);
    },
    onRegisteredSW(_url, reg) {
      // A Home Screen app can sit in the background for days: look for a new build whenever
      // it comes back to the front (cheap; only when online).
      if (!reg) return;
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && navigator.onLine) void reg.update().catch(() => undefined);
      });
    },
  });
}

boot();
