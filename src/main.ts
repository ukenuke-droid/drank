// Boot + screen manager. M2: endless levels with saving and resume (no menu yet; that is M7).
// M5: the tutorial runs on level 1 of a fresh save; pokes are counted in stats.pokes.
import './styles/main.css';
import { registerSW } from 'virtual:pwa-register';
import { installAudioUnlock } from './audio/audio';
import { PREGEN_DELAY_MS } from './config';
import { loadSave, requestPersistentStorage, Saver } from './state/save';
import { getLevel, pregenerateLevel, Session } from './state/session';
import { preloadFaces } from './view/mascot/faceArt';
import { createGameScreen } from './view/screens/game';

function boot(): void {
  const app = document.getElementById('app');
  if (!app) return;

  // Load and bake Little Lukas's faces straight away; create/resume audio on the first touch.
  void preloadFaces();
  installAudioUnlock();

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
    // The scripted tutorial (§7) runs when level 1 starts fresh on a save that hasn't finished it.
    const tutorial = def.level === 1 && !save.tutorialDone && session.undoStack.length === 0;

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
        blips: () => save.settings.blips,
        sfx: () => save.settings.sfx,
        onPoke() {
          save.stats.pokes += 1;
          saver.schedule(save);
        },
      }, { tutorial }),
    );

    // Generate the next level in the background so "Next Level" is instant (§4.2).
    pregenerateLevel(save.level + 1, PREGEN_DELAY_MS);
  }

  startLevel();

  // Stop iOS double-tap / pinch zoom gestures that slip past touch-action.
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('dblclick', (e) => e.preventDefault());

  // Dev tools (Face Tuner) only with ?debug=1; loaded separately so normal play never pulls them in.
  if (new URLSearchParams(location.search).get('debug') === '1') {
    void import('./dev/debug').then((m) => m.installDebug());
  }

  // Service worker: precaches everything for offline play.
  // registerType is 'prompt'; the "Update ready" toast is added in M8.
  registerSW({ immediate: true });
}

boot();
