// Boot + screen manager. M2: endless levels with saving and resume (no menu yet; that is M7).
import './styles/main.css';
import { registerSW } from 'virtual:pwa-register';
import { PREGEN_DELAY_MS } from './config';
import { loadSave, requestPersistentStorage, Saver } from './state/save';
import { getLevel, pregenerateLevel, Session } from './state/session';
import { createGameScreen } from './view/screens/game';

function boot(): void {
  const app = document.getElementById('app');
  if (!app) return;

  const { save, fresh } = loadSave();
  const saver = new Saver();
  if (fresh) {
    requestPersistentStorage();
    saver.schedule(save);
  }

  // iOS can kill a backgrounded app at any time: write pending changes as soon as we are hidden.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') saver.flush();
  });
  window.addEventListener('pagehide', () => saver.flush());

  function startLevel(): void {
    const def = getLevel(save.level);
    const session = Session.resume(def, save.session) ?? new Session(def);
    save.session = session.toSave();
    saver.schedule(save);

    app!.replaceChildren(
      createGameScreen(session, {
        onChange(s) {
          save.session = s.toSave();
          saver.schedule(save);
        },
        onWin(s) {
          if (s.def.level === 1) save.tutorialDone = true;
          save.stats.levelsCompleted += 1;
          save.level = s.def.level + 1;
          delete save.session;
          saver.schedule(save);
          saver.flush();
        },
        onNext: startLevel,
      }),
    );

    // Generate the next level in the background so "Next Level" is instant (§4.2).
    pregenerateLevel(save.level + 1, PREGEN_DELAY_MS);
  }

  startLevel();

  // Stop iOS double-tap / pinch zoom gestures that slip past touch-action.
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('dblclick', (e) => e.preventDefault());

  // Service worker: precaches everything for offline play.
  // registerType is 'prompt'; the "Update ready" toast is added in M8.
  registerSW({ immediate: true });
}

boot();
