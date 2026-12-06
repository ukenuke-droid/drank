// Game screen (§6.2): HUD, mascot zone, board zone, Undo / Restart.
// The view never changes level state itself: it goes through Session → core/rules.ts.
import { ANIM, DEFAULT_COLOR_SET, PLAYER_NAME, SPEECH } from '../../config';
import { canFeed, canPour, canSelect, isComplete, topColor } from '../../core/rules';
import { getPalette } from '../../data/palettes';
import type { Session } from '../../state/session';
import { Board } from '../board';
import { Mascot } from '../mascot/mascot';
import { Speech, type Tokens } from '../speech';

export interface GameHooks {
  /** After every move, undo and restart (the caller saves). */
  onChange(session: Session): void;
  /** The level was just won (the caller records progress and saves). */
  onWin(session: Session): void;
  /** "Next Level" was tapped on the win card. */
  onNext(): void;
  /** Voice blips switch (Settings). */
  blips(): boolean;
}

export function createGameScreen(session: Session, hooks: GameHooks): HTMLElement {
  const palette = getPalette(DEFAULT_COLOR_SET);
  const def = session.def;
  const hex = (c: number) => palette.colors[c]?.hex ?? '#999';

  const root = document.createElement('main');
  root.className = 'game';
  root.innerHTML = `
    <header class="hud">
      <span class="hud__side"></span>
      <span class="hud__level">Level ${def.level}</span>
      <span class="hud__side"></span>
    </header>
    <section class="mascot-zone"></section>
    <section class="board-zone"></section>
    <footer class="controls">
      <button class="btn" data-action="undo" type="button">↶ Undo</button>
      <button class="btn" data-action="restart" type="button">⟲ Restart</button>
    </footer>
    <div class="fx-layer"></div>
    <div class="win" hidden>
      <div class="win__card">
        <p class="win__title">Great Job!!</p>
        <button class="btn btn--primary" data-action="next" type="button">Next Level</button>
      </div>
    </div>`;

  const q = <T extends Element>(sel: string) => root.querySelector(sel) as T;
  const mascotZone = q<HTMLElement>('.mascot-zone');
  const boardZone = q<HTMLElement>('.board-zone');
  const fx = q<HTMLDivElement>('.fx-layer');
  const winEl = q<HTMLDivElement>('.win');

  const mascot = new Mascot(hex(def.drinkColor));
  mascotZone.append(mascot.el);
  const board = new Board(def, palette, fx);
  boardZone.append(board.el);
  board.render(session.state);

  const fillT = () => session.state.drunk / def.drinkUnits;
  // A resumed level may already have water in Little Lukas.
  if (session.state.drunk > 0) mascot.setFill(fillT(), false);

  // Speech (§5.5). Wired in M4: levelStart, drink, wrongColor, bottleDone, almostFull, full.
  const speech = new Speech(mascotZone, mascot, { blips: hooks.blips });
  const tokens: Tokens = {
    name: PLAYER_NAME,
    color: palette.colors[def.drinkColor]?.name ?? 'water',
  };
  /** almostFull fires once per level, the first time the fill reaches 3/4. */
  let almostFullSaid = fillT() >= SPEECH.almostFullAt;
  setTimeout(() => speech.trigger('levelStart', tokens), SPEECH.levelStartDelayMs);

  let selected: number | null = null;
  let busy = false;

  function deselect(): void {
    if (selected === null) return;
    board.setLifted(selected, false);
    selected = null;
  }

  function checkWin(): void {
    if (!session.won) return;
    busy = true;
    hooks.onWin(session);
    // Placeholder win screen; the full celebration (§6.4) comes in M6.
    setTimeout(() => {
      winEl.hidden = false;
    }, 300);
  }

  async function doPour(from: number, to: number): Promise<void> {
    const before = session.state.bottles[to].length;
    const color = hex(topColor(session.state.bottles[from])!);
    const result = session.pour(from, to);
    if (!result) return;
    hooks.onChange(session);
    // The move is committed; the board still shows the old contents until the stream starts.
    const after = session.state;
    busy = true;
    selected = null;
    await board.pourTo(
      from,
      board.pourTarget(to, after.bottles[to].length),
      color,
      result.move.count,
      {
        moveMs: ANIM.pourMoveMs,
        streamMs: ANIM.pourStreamMs,
        returnMs: ANIM.pourReturnMs,
        tiltDeg: ANIM.pourTiltDeg,
        arc: 0,
      },
      () => {
        board.renderBottle(to, after);
        board.growUnits(to, before, ANIM.pourStreamMs);
      },
    );
    board.renderBottle(from, session.state);
    busy = false;
    if (isComplete(session.state.bottles[to], def)) {
      board.playComplete(to);
      if (!session.won) speech.trigger('bottleDone', tokens);
    }
    checkWin();
  }

  async function doFeed(from: number): Promise<void> {
    const result = session.feed(from);
    if (!result) return;
    hooks.onChange(session);
    busy = true;
    selected = null;
    mascot.drinkStart();
    await board.pourTo(
      from,
      mascot.mouthTarget(),
      hex(def.drinkColor),
      result.move.count,
      {
        moveMs: ANIM.feedMoveMs,
        streamMs: ANIM.feedStreamMs,
        returnMs: ANIM.feedReturnMs,
        tiltDeg: ANIM.feedTiltDeg,
        arc: 40,
      },
      () => mascot.setFill(fillT()),
    );
    mascot.drinkEnd();
    board.renderBottle(from, session.state);
    busy = false;
    afterDrink();
    checkWin();
  }

  /** One line per feed: full beats almostFull beats drink. */
  function afterDrink(): void {
    const t = fillT();
    if (t >= 1) {
      almostFullSaid = true;
      if (!session.won) speech.trigger('full', tokens);
    } else if (!almostFullSaid && t >= SPEECH.almostFullAt) {
      almostFullSaid = true;
      speech.trigger('almostFull', tokens);
    } else {
      speech.trigger('drink', tokens);
    }
  }

  function tapBottle(i: number): void {
    if (selected === null) {
      if (!canSelect(session.state, def, i)) return;
      selected = i;
      board.setLifted(i, true);
      return;
    }
    if (selected === i) {
      deselect();
      return;
    }
    const from = selected;
    if (canPour(session.state, def, from, i)) {
      void doPour(from, i);
    } else {
      deselect();
      void board.shake(i);
    }
  }

  function tapMascot(): void {
    if (selected === null) return; // Poking comes in M5.
    const from = selected;
    if (canFeed(session.state, def, from)) {
      void doFeed(from);
    } else {
      deselect();
      void mascot.refuse();
      speech.trigger('wrongColor', tokens);
    }
  }

  function undo(): void {
    deselect();
    const move = session.undo();
    if (!move) return;
    hooks.onChange(session);
    board.render(session.state);
    if (move.to === 'guy') mascot.setFill(fillT());
  }

  function restart(): void {
    deselect();
    session.restart();
    almostFullSaid = false;
    hooks.onChange(session);
    board.render(session.state);
    mascot.setFill(0);
  }

  root.addEventListener('pointerdown', (e) => {
    const t = e.target as Element;
    const action = t.closest<HTMLElement>('[data-action]')?.dataset.action;
    if (action === 'next') {
      if (!winEl.hidden) hooks.onNext();
      return;
    }
    if (busy) return;
    if (action === 'undo') return undo();
    if (action === 'restart') return restart();
    const bottle = t.closest<HTMLElement>('[data-bottle]');
    if (bottle) return tapBottle(Number(bottle.dataset.bottle));
    if (t.closest('[data-mascot]')) return tapMascot();
    deselect();
  });

  new ResizeObserver(() => {
    board.layout(boardZone.clientWidth, boardZone.clientHeight);
  }).observe(boardZone);

  return root;
}
