// Debug tools, only with ?debug=1 (§11): jump to any level, add 😘, fill Little Lukas
// instantly, show the solver's solution, open the Face Tuner. A small "Debug" button
// (bottom left) opens the panel. Never loaded without the flag.
import { solve } from '../core/solver';
import type { LevelState, Move } from '../core/types';
import type { Session } from '../state/session';

export interface DebugApi {
  /** Start level n (drops the level in progress). */
  jumpTo(n: number): void;
  addKisses(n: number): void;
  /** The session on screen, or null when no level is showing. */
  game(): Session | null;
  /** The debug tools changed this session's state: save it and redraw. */
  sessionChanged(s: Session): void;
}

/** Little Lukas full at once: every drink-colour unit leaves the bottles and goes into him. */
export function fillState(s: Session): LevelState {
  const d = s.def.drinkColor;
  return { bottles: s.state.bottles.map((b) => b.filter((c) => c !== d)), drunk: s.def.drinkUnits };
}

/** "1→4, feed 2, …" with bottles counted from 1, as on screen. */
export function formatMoves(moves: readonly Move[]): string {
  return moves.map((m) => (m.to === 'guy' ? `feed ${m.from + 1}` : `${m.from + 1}→${m.to + 1}`)).join(', ');
}

export function installDebug(api: DebugApi): void {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'debug-btn';
  btn.textContent = 'Debug';

  const panel = document.createElement('div');
  panel.className = 'debug-panel';
  panel.hidden = true;
  panel.innerHTML = `
    <div class="debug-panel__row">
      <label>Level <input class="debug-panel__level" type="number" min="1" step="1" inputmode="numeric"></label>
      <button type="button" data-dbg="jump">Go</button>
    </div>
    <div class="debug-panel__row">
      <button type="button" data-dbg="k100">+100 😘</button>
      <button type="button" data-dbg="k1000">+1000 😘</button>
    </div>
    <div class="debug-panel__row">
      <button type="button" data-dbg="fill">Fill Little Lukas</button>
      <button type="button" data-dbg="solve">Show solution</button>
    </div>
    <div class="debug-panel__row">
      <button type="button" data-dbg="tuner">Face Tuner</button>
      <button type="button" data-dbg="close">Close</button>
    </div>
    <p class="debug-panel__out"></p>`;
  const out = panel.querySelector<HTMLElement>('.debug-panel__out')!;
  const levelInput = panel.querySelector<HTMLInputElement>('.debug-panel__level')!;

  btn.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    panel.hidden = !panel.hidden;
    out.textContent = '';
  });

  panel.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    const what = (e.target as Element).closest<HTMLElement>('[data-dbg]')?.dataset.dbg;
    if (!what) return;
    e.preventDefault();
    const s = api.game();
    switch (what) {
      case 'jump': {
        const n = Math.floor(Number(levelInput.value));
        if (!Number.isFinite(n) || n < 1) {
          out.textContent = 'Type a level number (1 or more).';
          return;
        }
        api.jumpTo(n);
        out.textContent = `Level ${n}.`;
        break;
      }
      case 'k100':
        api.addKisses(100);
        break;
      case 'k1000':
        api.addKisses(1000);
        break;
      case 'fill':
        if (!s) {
          out.textContent = 'Open a level first.';
          return;
        }
        s.state = fillState(s);
        s.undoStack = []; // the new state has no move history
        api.sessionChanged(s);
        out.textContent = 'Full! (Undo history cleared.)';
        break;
      case 'solve': {
        if (!s) {
          out.textContent = 'Open a level first.';
          return;
        }
        const r = solve(s.def, s.state);
        out.textContent = r.overBudget
          ? 'Solver ran out of budget.'
          : r.moves
            ? r.moves.length
              ? `${r.moves.length} moves: ${formatMoves(r.moves)}`
              : 'Already solved.'
            : 'No solution from here (try Undo).';
        break;
      }
      case 'tuner':
        panel.hidden = true;
        void import('./faceTuner').then((m) => m.openFaceTuner());
        break;
      case 'close':
        panel.hidden = true;
        break;
    }
  });

  document.body.append(btn, panel);
}
