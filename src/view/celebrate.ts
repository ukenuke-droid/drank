// Level complete (§6.4): "Great Job!!" banner, confetti, "+10 😘" chips flying to the counter,
// then Next Level / Menu. The game screen locks input, waits 300 ms and starts Little Lukas's
// happy wobble; this module does the rest.
import confetti from 'canvas-confetti';
import { CELEBRATE } from '../config';
import type { Reward, RewardPart } from '../core/economy';
import { EASE_BACK, EASE_IN_OUT, play, wait } from './anim';
import { celebrationTimeline } from './wobble';

const reducedMotion = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

// --- The 😘 counter in the HUD ------------------------------------------------------------

export class KissCounter {
  readonly el: HTMLElement;
  private readonly num: HTMLElement;
  private shown: number;
  private queue: Promise<void> = Promise.resolve();

  constructor(value: number) {
    this.shown = value;
    this.el = document.createElement('span');
    this.el.className = 'kisses';
    this.el.setAttribute('aria-label', 'Kisses');
    this.el.innerHTML = '<span class="kisses__icon">😘</span><b class="kisses__num"></b>';
    this.num = this.el.querySelector('.kisses__num')!;
    this.num.textContent = String(value);
  }

  /** Where the chips fly to (screen coordinates of the emoji). */
  targetRect(): DOMRect {
    return this.el.querySelector('.kisses__icon')!.getBoundingClientRect();
  }

  /** Count up by `amount` over `ms`. Count-ups queue (one after another); each resolves when done. */
  add(amount: number, ms: number): Promise<void> {
    this.queue = this.queue.then(() => this.countUp(amount, ms));
    return this.queue;
  }

  private countUp(amount: number, ms: number): Promise<void> {
    const from = this.shown;
    const to = from + amount;
    void play(this.el, [{ transform: 'scale(1)' }, { transform: 'scale(1.25)' }, { transform: 'scale(1)' }], {
      duration: 320,
      easing: EASE_BACK,
    });
    const start = performance.now();
    return new Promise((resolve) => {
      let finished = false;
      let raf = 0;
      const done = () => {
        if (finished) return;
        finished = true;
        cancelAnimationFrame(raf);
        this.shown = to;
        this.num.textContent = String(to);
        resolve();
      };
      const step = (now: number) => {
        if (finished) return;
        const p = Math.min(1, (now - start) / ms);
        this.num.textContent = String(Math.round(from + (to - from) * p));
        if (p < 1) raf = requestAnimationFrame(step);
        else done();
      };
      raf = requestAnimationFrame(step);
      // Frames can be throttled (background, low power): the number still lands on time.
      setTimeout(done, ms + 100);
    });
  }
}

// --- Confetti: one full-screen canvas for the whole app (§2) -----------------------------

let canvas: HTMLCanvasElement | null = null;
let shoot: ReturnType<typeof confetti.create> | null = null;
let confettiTimer = 0;

function confettiFn(): ReturnType<typeof confetti.create> {
  if (!canvas || !shoot) {
    canvas = document.createElement('canvas');
    canvas.className = 'confetti';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.append(canvas);
    shoot = confetti.create(canvas, { resize: true, useWorker: false });
  }
  return shoot;
}

/** Confetti for `ms`: one big burst, then small bursts from both sides until the time is up. */
export function runConfetti(colors: string[], ms: number, reduced: boolean): void {
  stopConfetti();
  const fire = confettiFn();
  const scale = reduced ? 0.4 : 1;
  void fire({
    particleCount: Math.round(110 * scale),
    spread: 80,
    startVelocity: 42,
    origin: { x: 0.5, y: 0.45 },
    colors,
    scalar: 1.05,
  });
  const end = performance.now() + ms;
  const burst = () => {
    if (performance.now() >= end) return;
    for (const side of [0, 1]) {
      void fire({
        particleCount: Math.round(14 * scale),
        angle: side ? 120 : 60,
        spread: 55,
        startVelocity: 48,
        origin: { x: side, y: 0.62 },
        colors,
      });
    }
    confettiTimer = window.setTimeout(burst, 220);
  };
  confettiTimer = window.setTimeout(burst, 180);
}

/** Stop new bursts and clear what is on screen (next level). */
export function stopConfetti(): void {
  clearTimeout(confettiTimer);
  shoot?.reset();
}

// --- The celebration overlay ---------------------------------------------------------------

const PART_LABEL: Record<RewardPart['kind'], string> = {
  level: '',
  tenth: 'Level bonus!',
  tutorial: 'Tutorial bonus!',
};

/** The overlay markup (hidden until the level is won). Next Level / Menu use data-action. */
export function createWinOverlay(): HTMLElement {
  const el = document.createElement('div');
  el.className = 'win';
  el.hidden = true;
  el.innerHTML = `
    <div class="win__panel">
      <p class="win__title">Great Job!!</p>
      <div class="win__chips"></div>
      <div class="win__buttons" hidden>
        <button class="btn btn--primary win__next" data-action="next" type="button">Next Level</button>
        <button class="btn win__menu" data-action="menu" type="button" disabled>Menu</button>
      </div>
    </div>`;
  return el;
}

export interface CelebrateParts {
  overlay: HTMLElement;
  counter: KissCounter;
  reward: Reward;
  /** Confetti colours (the level's colours). */
  colors: string[];
}

/**
 * Banner bounces in, confetti for 2.5 s, one "+N 😘" chip per reward part flies to the
 * counter (which counts up), then the buttons appear. Resolves when they are shown.
 */
export async function celebrate({ overlay, counter, reward, colors }: CelebrateParts): Promise<void> {
  const reduced = reducedMotion();
  overlay.hidden = false;
  const title = overlay.querySelector<HTMLElement>('.win__title')!;
  const chipsEl = overlay.querySelector<HTMLElement>('.win__chips')!;
  const buttons = overlay.querySelector<HTMLElement>('.win__buttons')!;

  void play(
    title,
    reduced
      ? [{ opacity: 0 }, { opacity: 1 }]
      : [
          { transform: 'translateY(-60px) scale(0.3)', opacity: 0 },
          { transform: 'translateY(6px) scale(1.12)', opacity: 1, offset: 0.55 },
          { transform: 'translateY(-4px) scale(0.96)', offset: 0.78 },
          { transform: 'translateY(0) scale(1)', opacity: 1 },
        ],
    { duration: reduced ? 250 : 650, easing: 'ease-out', fill: 'both' },
  );
  runConfetti(colors, reduced ? CELEBRATE.confettiReducedMs : CELEBRATE.confettiMs, reduced);

  const tl = celebrationTimeline(reward.parts.length);
  const flights = reward.parts.map(async (part, i) => {
    await wait(tl.chipAt[i]);
    const chip = document.createElement('div');
    chip.className = 'win__chip';
    chip.innerHTML = `<span class="win__chip-amount">+${part.amount} 😘</span>${
      PART_LABEL[part.kind] ? `<span class="win__chip-label">${PART_LABEL[part.kind]}</span>` : ''
    }`;
    chipsEl.append(chip);
    await play(chip, [{ transform: 'scale(0.4)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], {
      duration: 220,
      easing: EASE_BACK,
    });
    // Fly from where it popped up to the counter in the HUD.
    const a = chip.getBoundingClientRect();
    const b = counter.targetRect();
    const dx = b.x + b.width / 2 - (a.x + a.width / 2);
    const dy = b.y + b.height / 2 - (a.y + a.height / 2);
    await play(
      chip,
      [
        { transform: 'translate(0, 0) scale(1)', opacity: 1 },
        { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 30}px) scale(0.8)`, opacity: 1, offset: 0.5 },
        { transform: `translate(${dx}px, ${dy}px) scale(0.35)`, opacity: 0.2 },
      ],
      { duration: CELEBRATE.rewardFlyMs, easing: EASE_IN_OUT, fill: 'forwards' },
    );
    chip.style.visibility = 'hidden';
    await counter.add(part.amount, CELEBRATE.countUpMs);
  });
  await Promise.all(flights);
  await wait(CELEBRATE.buttonsDelayMs);
  // The chips have all landed: the buttons take their place.
  chipsEl.hidden = true;
  buttons.hidden = false;
  void play(buttons, [{ transform: 'translateY(16px)', opacity: 0 }, { transform: 'none', opacity: 1 }], {
    duration: 220,
    easing: 'ease-out',
  });
}
