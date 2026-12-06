// Runs the scripted tutorial (§7) on top of a game screen.
// - Everything is dimmed except a spotlight on the highlighted thing (a bottle, or Little
//   Lukas while he talks), and only that thing accepts taps.
// - A small Skip button is always visible while it runs.
// - The game screen reports what the player did (select / pour / feed) with notify().
// Reusable: M7's "Replay tutorial" makes a game screen on TUTORIAL_LEVEL with { tutorial: true }.
import { TUTORIAL_STEPS, type TutorialStep } from '../data/tutorial';
import { fillTokens, type Speech, type Tokens } from './speech';

export type TutorialEvent =
  | { type: 'select'; bottle: number }
  | { type: 'pour'; to: number }
  | { type: 'feed' };

/** What the runner needs from the game screen. */
export interface TutorialHost {
  /** The game screen's root (taps are filtered here, the dim layer is added here). */
  root: HTMLElement;
  speech: Speech;
  tokens: Tokens;
  /** The element to spotlight for bottle i. */
  bottleEl(i: number): Element | null;
  /** Little Lukas (his SVG). */
  mascotEl: Element;
}

/** Does this tap event belong to what the step waits for? (null = nothing may be tapped) */
export function allowedSelector(step: TutorialStep): string | null {
  switch (step.wait.kind) {
    case 'select':
    case 'pour':
      return `[data-bottle="${step.wait.bottle}"]`;
    case 'feed':
      return '[data-mascot]';
    case 'tap':
      return null;
  }
}

export class TutorialRunner {
  private readonly overlay: HTMLDivElement;
  private readonly spot: HTMLDivElement;
  private index = -1;
  /** False while the game animates the step's action (the dim is lifted meanwhile). */
  private waiting = false;
  private running = false;
  private readonly onTap = (e: PointerEvent) => this.filter(e);
  private readonly resize = new ResizeObserver(() =>
    requestAnimationFrame(() => this.reposition()),
  );

  constructor(
    private readonly host: TutorialHost,
    private readonly onEnd: (finished: boolean) => void,
    private readonly steps: readonly TutorialStep[] = TUTORIAL_STEPS,
  ) {
    this.overlay = document.createElement('div');
    this.overlay.className = 'tutorial is-off';
    this.overlay.innerHTML =
      '<div class="tutorial__spot"></div><button class="tutorial__skip" type="button">Skip</button>';
    this.spot = this.overlay.querySelector('.tutorial__spot') as HTMLDivElement;
  }

  /** Is the script running? (Idle lines and the level-start line stay quiet meanwhile.) */
  get active(): boolean {
    return this.running;
  }

  start(): void {
    if (this.running || !this.host.root.isConnected) return;
    this.running = true;
    this.host.root.append(this.overlay);
    // Capture phase: we see every tap before the game does, and can swallow it.
    this.host.root.addEventListener('pointerdown', this.onTap, { capture: true });
    this.resize.observe(this.host.root);
    this.show(0);
  }

  /** The game reports what the player just did (after its animation has finished). */
  notify(e: TutorialEvent): void {
    if (!this.running) return;
    const w = this.steps[this.index]?.wait;
    if (!w) return;
    const done =
      (w.kind === 'select' && e.type === 'select' && e.bottle === w.bottle) ||
      (w.kind === 'pour' && e.type === 'pour' && e.to === w.bottle) ||
      (w.kind === 'feed' && e.type === 'feed');
    if (done) this.next();
  }

  /** Stop the script (Skip). The level goes on as free play. */
  skip(): void {
    this.end(false);
  }

  private next(): void {
    if (this.index + 1 >= this.steps.length) this.end(true);
    else this.show(this.index + 1);
  }

  private show(i: number): void {
    this.index = i;
    const step = this.steps[i];
    this.waiting = true;
    this.host.speech.say(fillTokens(step.text, this.host.tokens), 'tutorial', step.face);
    this.overlay.classList.remove('is-off');
    this.reposition();
  }

  private end(finished: boolean): void {
    if (!this.running) return;
    this.running = false;
    this.waiting = false;
    this.host.root.removeEventListener('pointerdown', this.onTap, { capture: true });
    this.resize.disconnect();
    this.overlay.remove();
    this.host.speech.dismiss();
    this.onEnd(finished);
  }

  /** Move the spotlight onto the step's target (Little Lukas for "tap anywhere" steps). */
  private reposition(): void {
    if (!this.running) return;
    this.host.speech.reposition();
    const step = this.steps[this.index];
    if (!step) return;
    const w = step.wait;
    const target =
      w.kind === 'select' || w.kind === 'pour'
        ? this.host.bottleEl(w.bottle)
        : this.host.mascotEl;
    if (!target) return;
    const base = this.host.root.getBoundingClientRect();
    const r = target.getBoundingClientRect();
    const isBottle = w.kind === 'select' || w.kind === 'pour';
    const pad = isBottle ? 8 : 0;
    const s = this.spot.style;
    s.left = `${r.left - base.left - pad}px`;
    s.top = `${r.top - base.top - pad}px`;
    s.width = `${r.width + pad * 2}px`;
    s.height = `${r.height + pad * 2}px`;
    s.borderRadius = isBottle ? '22px' : '50%';
    this.spot.classList.toggle('is-target', w.kind !== 'tap');
  }

  /** Only the highlighted thing accepts taps; Skip always works. */
  private filter(e: PointerEvent): void {
    const t = e.target as Element;
    const swallow = () => {
      e.stopPropagation();
      e.preventDefault();
    };
    if (t.closest('.tutorial__skip')) {
      swallow();
      this.skip();
      return;
    }
    const step = this.steps[this.index];
    if (!this.waiting || !step) return swallow();

    // While he is still typing, a tap on the bubble (or any tap in a "tap" step) shows the
    // whole line first.
    if (this.host.speech.isTyping && (step.wait.kind === 'tap' || t.closest('.speech'))) {
      swallow();
      this.host.speech.finish();
      return;
    }

    const sel = allowedSelector(step);
    if (sel === null) {
      // "Tap anywhere". The last step's tap goes through to the game ("then free play"),
      // so a tap on his tummy pokes him straight away.
      const last = this.index === this.steps.length - 1;
      if (!last) swallow();
      this.next();
      return;
    }
    if (!t.closest(sel)) return swallow();
    // Let the game handle it; lift the dim while its animation runs.
    if (step.wait.kind !== 'select') {
      this.waiting = false;
      this.overlay.classList.add('is-off');
    }
  }
}
