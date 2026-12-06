// Boot + screen manager. M1: the game screen with the tutorial layout as the only level.
import './styles/main.css';
import { registerSW } from 'virtual:pwa-register';
import { TUTORIAL_LEVEL } from './config';
import { createGameScreen } from './view/screens/game';

function boot(): void {
  const app = document.getElementById('app');
  if (!app) return;

  app.replaceChildren(createGameScreen(TUTORIAL_LEVEL));

  // Stop iOS double-tap / pinch zoom gestures that slip past touch-action.
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('dblclick', (e) => e.preventDefault());

  // Service worker: precaches everything for offline play.
  // registerType is 'prompt'; the "Update ready" toast is added in M8.
  registerSW({ immediate: true });
}

boot();
