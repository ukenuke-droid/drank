// Boot + screen manager. M0: a placeholder screen inside the safe-area shell.
import './styles/main.css';
import { registerSW } from 'virtual:pwa-register';
import { APP_NAME, APP_VERSION, MASCOT_NAME, PLAYER_NAME } from './config';

const SVG_NS = 'http://www.w3.org/2000/svg';

/** Round Little Lukas silhouette (placeholder until the real mascot in M3/M4). */
function placeholderMascot(): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 300 300');
  svg.setAttribute('class', 'shell__mascot');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', MASCOT_NAME);
  svg.innerHTML = `
    <ellipse cx="118" cy="272" rx="26" ry="12" fill="#3a2e3f"/>
    <ellipse cx="182" cy="272" rx="26" ry="12" fill="#3a2e3f"/>
    <ellipse cx="150" cy="200" rx="88" ry="72" fill="#3E7BFA"/>
    <circle cx="150" cy="104" r="70" fill="#fff"/>
    <circle cx="150" cy="104" r="64" fill="#F6D2B5"/>
    <circle cx="112" cy="122" r="12" fill="#F27DB5" opacity="0.5"/>
    <circle cx="188" cy="122" r="12" fill="#F27DB5" opacity="0.5"/>
    <circle cx="127" cy="98" r="7" fill="#3a2e3f"/>
    <circle cx="173" cy="98" r="7" fill="#3a2e3f"/>
    <path d="M130 128 Q150 146 170 128" stroke="#3a2e3f" stroke-width="6" fill="none" stroke-linecap="round"/>
  `;
  return svg;
}

function boot(): void {
  const app = document.getElementById('app');
  if (!app) return;

  const shell = document.createElement('main');
  shell.className = 'shell';

  const title = document.createElement('h1');
  title.className = 'shell__title';
  title.textContent = APP_NAME;

  const sub = document.createElement('p');
  sub.className = 'shell__sub';
  sub.textContent = `Hi ${PLAYER_NAME}! ${MASCOT_NAME} is getting thirsty...`;

  const version = document.createElement('p');
  version.className = 'shell__version';
  version.textContent = `v${APP_VERSION}`;

  shell.append(placeholderMascot(), title, sub, version);
  app.replaceChildren(shell);

  // Stop iOS double-tap / pinch zoom gestures that slip past touch-action.
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('dblclick', (e) => e.preventDefault());

  // Service worker: precaches everything for offline play.
  // registerType is 'prompt'; the "Update ready" toast is added in M8.
  registerSW({ immediate: true });
}

boot();
