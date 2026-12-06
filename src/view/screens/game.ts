// Game screen (§6.2): HUD, mascot zone, board zone, Undo / Restart.
// The view never changes level state itself: it goes through Session → core/rules.ts.
import { playGlug, playPop, playPour, playWinJingle } from '../../audio/sfx';
import { ANIM, CELEBRATE, LAYOUT, DEFAULT_BACKGROUND, DEFAULT_COLOR_SET, IDLE, PLAYER_NAME, SPEECH, TUTORIAL } from '../../config';
import type { Reward } from '../../core/economy';
import { canFeed, canPour, canSelect, isComplete, topColor } from '../../core/rules';
import type { Equipped } from '../../data/catalog';
import { getPalette } from '../../data/palettes';
import type { Session } from '../../state/session';
import { applyBackground } from '../backgrounds';
import { Board } from '../board';
import { celebrate, createWinOverlay, KissCounter, stopConfetti } from '../celebrate';
import { Mascot } from '../mascot/mascot';
import { createPoker } from '../pokeReaction';
import { Speech, type Tokens } from '../speech';
import { TutorialRunner, type TutorialEvent } from '../tutorialRunner';

const HOME_ICON =
  '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M3.5 11.2 12 4l8.5 7.2" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M6 10v8.5a1.5 1.5 0 0 0 1.5 1.5H10v-5h4v5h2.5a1.5 1.5 0 0 0 1.5-1.5V10" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"/></svg>';

export interface GameHooks {
  /** After every move, undo and restart (the caller saves). */
  onChange(session: Session): void;
  /** The level was just won: the caller records progress, adds the kisses and saves. */
  onWin(session: Session): Reward;
  /** "Next Level" was tapped after the celebration. */
  onNext(): void;
  /** The current 😘 total (HUD counter). */
  kisses(): number;
  /** Voice blips switch (Settings). */
  blips(): boolean;
  /** Sound effects switch (Settings). */
  sfx(): boolean;
  /** His belly was poked (the caller counts stats.pokes and saves). */
  onPoke(): void;
  /** The HUD's Home button, or Menu on the win card: back to the main menu. */
  onHome(): void;
}

export interface GameOptions {
  /** What is equipped (background, colour set, cosmetics). Defaults to the free ones. */
  look?: Equipped;
  /** Run the scripted tutorial (§7) on this level (TUTORIAL_LEVEL, no moves made yet). */
  tutorial?: boolean;
  /** The tutorial script ended: finished = played to the end, false = skipped. */
  onTutorialEnd?(finished: boolean): void;
}

export function createGameScreen(
  session: Session,
  hooks: GameHooks,
  opts: GameOptions = {},
): HTMLElement {
  const look: Equipped = opts.look ?? { background: DEFAULT_BACKGROUND, colorSet: DEFAULT_COLOR_SET };
  const palette = getPalette(look.colorSet);
  const def = session.def;
  const hex = (c: number) => palette.colors[c]?.hex ?? '#999';

  const root = document.createElement('main');
  root.className = 'game';
  root.innerHTML = `
    <header class="hud">
      <span class="hud__side"><button class="hud-btn" data-action="home" type="button" aria-label="Home">${HOME_ICON}</button></span>
      <span class="hud__level">Level ${def.level}</span>
      <span class="hud__side hud__side--right"></span>
    </header>
    <div class="play">
      <section class="mascot-zone"></section>
      <section class="board-zone"></section>
    </div>
    <footer class="controls">
      <button class="btn" data-action="undo" type="button">↶ Undo</button>
      <button class="btn" data-action="restart" type="button">⟲ Restart</button>
    </footer>
    <div class="fx-layer"></div>`;

  applyBackground(root, look.background);
  const q = <T extends Element>(sel: string) => root.querySelector(sel) as T;
  const undoBtn = q<HTMLButtonElement>('[data-action="undo"]');
  const mascotZone = q<HTMLElement>('.mascot-zone');
  const boardZone = q<HTMLElement>('.board-zone');
  const fx = q<HTMLDivElement>('.fx-layer');
  const winEl = createWinOverlay();
  root.append(winEl);
  const counter = new KissCounter(hooks.kisses());
  q<HTMLElement>('.hud__side--right').append(counter.el);
  // Confetti from the previous level stops when this one appears.
  stopConfetti();
  /** Level complete: input is locked from the winning move on. */
  let won = false;
  /** Next Level / Menu are showing. */
  let canLeave = false;

  const mascot = new Mascot(hex(def.drinkColor));
  mascot.setCosmetics(look);
  mascotZone.append(mascot.el);
  const board = new Board(def, palette, fx);
  boardZone.append(board.el);
  board.render(session.state);

  const fillT = () => session.state.drunk / def.drinkUnits;
  /** Sound effects only when the switch is on; the game never depends on them (§10). */
  const sfx = (play: () => void) => {
    if (hooks.sfx()) play();
  };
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
  let selected: number | null = null;
  let busy = false;
  // Idle clock (§5.5 idle / sleepy).
  let lastInput = performance.now();
  let idleSaid = false;
  let sleepySaid = false;
  let wasConnected = false;

  // Tutorial (§7): instead of the level-start line, Little Lukas walks through the script.
  const tutorial = opts.tutorial
    ? new TutorialRunner(
        {
          root,
          speech,
          tokens,
          bottleEl: (i) => root.querySelector(`[data-bottle="${i}"] .bottle__svg`),
          mascotEl: mascot.el,
        },
        (finished) => {
          lastInput = performance.now();
          opts.onTutorialEnd?.(finished);
        },
      )
    : null;
  const notify = (e: TutorialEvent) => tutorial?.notify(e);
  if (tutorial) setTimeout(() => tutorial.start(), TUTORIAL.startDelayMs);
  else {
    setTimeout(() => {
      speech.trigger('levelStart', tokens);
      // A resumed level may already be stuck.
      checkStuck();
    }, SPEECH.levelStartDelayMs);
  }

  // Idle lines (§5.5): 30 s and 90 s with no input, once per level each.
  const idleTimer = window.setInterval(() => {
    if (!root.isConnected) {
      if (wasConnected) clearInterval(idleTimer);
      return;
    }
    wasConnected = true;
    if (busy || won || tutorial?.active || document.visibilityState !== 'visible') return;
    const quiet = performance.now() - lastInput;
    if (!sleepySaid && quiet >= IDLE.sleepyMs) {
      sleepySaid = speech.trigger('sleepy', tokens);
    } else if (!idleSaid && quiet >= IDLE.idleMs) {
      idleSaid = speech.trigger('idle', tokens);
    }
  }, IDLE.checkMs);
  // Coming back to the app is not "30 s of nothing".
  const onVisible = () => {
    if (!root.isConnected && wasConnected) document.removeEventListener('visibilitychange', onVisible);
    else if (document.visibilityState === 'visible') lastInput = performance.now();
  };
  document.addEventListener('visibilitychange', onVisible);

  function deselect(): void {
    if (selected === null) return;
    board.setLifted(selected, false);
    selected = null;
  }

  /** Stuck (§3.5): worried face, a line, and Undo pulses until the next undo/restart. */
  function checkStuck(): void {
    if (session.won || !session.stuck) return;
    undoBtn.classList.add('is-pulsing');
    if (!speech.trigger('stuck', tokens, { ignoreCooldown: true })) mascot.express('worried', 2500);
  }

  function clearStuck(): void {
    undoBtn.classList.remove('is-pulsing');
  }

  /** Level complete (§6.4): lock input, wait 300 ms, then the celebration. */
  function checkWin(): void {
    if (!session.won || won) return;
    won = true;
    busy = true;
    deselect();
    // Kisses are added and saved straight away (closing the app now keeps them).
    const reward = hooks.onWin(session);
    // The panel covers the bottles, not Little Lukas (he is the star of the celebration).
    const panel = winEl.querySelector<HTMLElement>('.win__panel');
    if (panel) {
      const top = boardZone.getBoundingClientRect().top - root.getBoundingClientRect().top;
      panel.style.top = `${Math.max(root.clientHeight * 0.3, Math.min(top, root.clientHeight * 0.55))}px`;
    }
    setTimeout(() => {
      mascot.celebrate();
      sfx(playWinJingle);
      speech.trigger('win', tokens, { ignoreCooldown: true, face: false });
      const colors = [...new Set(def.bottles.flat())].map(hex);
      void celebrate({ overlay: winEl, counter, reward, colors }).then(() => {
        canLeave = true;
      });
    }, CELEBRATE.startDelayMs);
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
        sfx(() => playPour(before, after.bottles[to].length, ANIM.pourStreamMs));
      },
    );
    board.renderBottle(from, session.state);
    busy = false;
    if (isComplete(session.state.bottles[to], def)) {
      board.playComplete(to);
      sfx(playPop);
      if (!session.won) speech.trigger('bottleDone', tokens);
    }
    notify({ type: 'pour', to });
    checkWin();
    checkStuck();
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
      () => {
        mascot.setFill(fillT());
        sfx(() => playGlug(result.move.count));
      },
    );
    mascot.drinkEnd();
    board.renderBottle(from, session.state);
    busy = false;
    afterDrink();
    notify({ type: 'feed' });
    checkWin();
    checkStuck();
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
      notify({ type: 'select', bottle: i });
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

  /** Belly poke (§5.6): squash + jiggle, surprised → giggle, boing, maybe a line. */
  const poke = createPoker({ mascot, speech, tokens, fill: fillT, sfx: hooks.sfx, onPoke: hooks.onPoke });

  function tapMascot(t: Element): void {
    if (selected === null) {
      if (t.closest('[data-belly]')) poke();
      return;
    }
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
    clearStuck();
    const move = session.undo();
    if (!move) return;
    hooks.onChange(session);
    board.render(session.state);
    if (move.to === 'guy') mascot.setFill(fillT());
  }

  function restart(): void {
    deselect();
    clearStuck();
    session.restart();
    almostFullSaid = false;
    hooks.onChange(session);
    board.render(session.state);
    mascot.setFill(0);
  }

  // Any touch counts as input for the idle clock (registered before the tutorial's filter).
  root.addEventListener('pointerdown', () => (lastInput = performance.now()), { capture: true });

  root.addEventListener('pointerdown', (e) => {
    const t = e.target as Element;
    const action = t.closest<HTMLElement>('[data-action]')?.dataset.action;
    if (won) {
      if ((action === 'next' || action === 'menu' || action === 'home') && canLeave) {
        canLeave = false;
        if (action === 'next') hooks.onNext();
        else hooks.onHome();
      }
      return;
    }
    // Home is always fine: every move is already saved the moment it is made.
    if (action === 'home') return hooks.onHome();
    if (busy) return;
    if (action === 'undo') return undo();
    if (action === 'restart') return restart();
    const bottle = t.closest<HTMLElement>('[data-bottle]');
    if (bottle) return tapBottle(Number(bottle.dataset.bottle));
    if (t.closest('[data-mascot]')) return tapMascot(t);
    deselect();
  });

  // Split the space between Little Lukas and the bottles (see LAYOUT in config.ts). Runs only
  // when the play area changes size (not per frame), and writes heights once.
  const play = q<HTMLElement>('.play');
  const room = tutorial ? LAYOUT.tutorialRoomPx : 0;
  new ResizeObserver(() => {
    const W = play.clientWidth;
    const H = play.clientHeight;
    if (!W || !H) return;
    const need = Math.min(board.naturalHeight(W), H * LAYOUT.boardMaxShare) + room;
    const mascotH = Math.max(0, Math.min(H - need, LAYOUT.mascotMaxPx, W));
    // Spare height: half goes above him (a tall hat on a full belly then clears the HUD),
    // half round the bottles.
    const top = Math.max(0, H - need - mascotH) * LAYOUT.spareAbove;
    const boardH = H - mascotH - top;
    mascotZone.style.height = `${mascotH + top}px`;
    mascotZone.style.paddingTop = `${top}px`;
    boardZone.style.height = `${boardH}px`;
    boardZone.style.paddingTop = `${room}px`;
    board.layout(W, boardH - room);
  }).observe(play);

  return root;
}
