// Speech bubble + typewriter + voice blips + mouth sync (§5.5).
// The pure parts (tokens, line picking, timing, who may speak) are tested in tests/speech.test.ts.
import { playBlip, isBlipChar } from '../audio/blips';
import { SPEECH, SPEECH_TRIGGERS } from '../config';
import type { Expression } from '../data/faces';
import { PHRASES, type Trigger } from '../data/phrases';

export interface Tokens {
  name: string;
  color: string;
}

export type Priority = 'tutorial' | 'event' | 'idle';
const RANK: Record<Priority, number> = { idle: 1, event: 2, tutorial: 3 };

/** Replace {name} and {color}; unknown tokens stay as they are. */
export function fillTokens(line: string, tokens: Tokens): string {
  return line.replace(/\{(name|color)\}/g, (_, k: keyof Tokens) => tokens[k]);
}

/** A random line from the pool, avoiding `last` when there is a choice. */
export function pickLine(lines: readonly string[], rand: number, last?: string): string {
  const pool = lines.length > 1 && last !== undefined ? lines.filter((l) => l !== last) : lines;
  return pool[Math.min(pool.length - 1, Math.floor(rand * pool.length))] ?? '';
}

export interface TypeStep {
  /** Characters shown after this step. */
  count: number;
  /** When it appears, ms after the start. */
  at: number;
  /** Letters blip and flap the mouth; spaces, digits and punctuation don't. */
  letter: boolean;
}

/** Typewriter timing: SPEECH.cps characters per second, plus a pause after . , ! ? */
export function typeSchedule(text: string): { steps: TypeStep[]; total: number } {
  const per = 1000 / SPEECH.cps;
  const steps: TypeStep[] = [];
  let t = 0;
  const chars = [...text];
  chars.forEach((ch, i) => {
    steps.push({ count: i + 1, at: Math.round(t), letter: isBlipChar(ch) });
    t += per;
    if ('.,!?'.includes(ch)) t += SPEECH.punctuationPauseMs;
  });
  return { steps, total: Math.round(t) };
}

/**
 * May a new line start now? Tutorial lines always may. Others need SPEECH.cooldownMs since
 * the last non-tutorial line started (unless `ignoreCooldown`: pokeSpam, stuck), and may not
 * cut off a higher-priority line still showing.
 */
export function maySpeak(
  priority: Priority,
  now: number,
  lastLineAt: number,
  showing: Priority | null,
  ignoreCooldown = false,
): boolean {
  if (priority === 'tutorial') return true;
  if (!ignoreCooldown && now - lastLineAt < SPEECH.cooldownMs) return false;
  return showing === null || RANK[priority] >= RANK[showing];
}

/** What the bubble needs from Little Lukas. */
export interface Speaker {
  flap(): void;
  express(e: Expression, holdMs: number): void;
  headBox(): DOMRect;
}

export interface TriggerOptions {
  /** Override the trigger's chance (e.g. 100% for the first poke each level). */
  chance?: number;
  /** Show the trigger's face (default). Poke lines say false: the mascot runs its own faces. */
  face?: boolean;
  /** Skip the 6 s cooldown (pokeSpam, stuck). Priority still applies. */
  ignoreCooldown?: boolean;
}

/** Tutorial lines may be longer than normal ones (they get the wide bubble). */
export function clipLine(text: string, priority: Priority): string {
  const max = priority === 'tutorial' ? SPEECH.tutorialMaxChars : SPEECH.maxChars;
  return [...text].slice(0, max).join('');
}

export interface SpeechOptions {
  /** Voice blips switch (Settings, §8.5). The mouth flaps either way. */
  blips(): boolean;
  random?: () => number;
}

/**
 * One bubble beside Little Lukas's head. A new line replaces the current one.
 * Put `el` inside a positioned container (the mascot zone).
 */
export class Speech {
  readonly el: HTMLDivElement;
  private readonly shown: HTMLSpanElement;
  private readonly rest: HTMLSpanElement;
  private timers: number[] = [];
  private showing: Priority | null = null;
  private typing = false;
  private lastLineAt = -Infinity;
  private readonly lastLine = new Map<Trigger, string>();
  private readonly random: () => number;

  constructor(
    private readonly host: HTMLElement,
    private readonly speaker: Speaker,
    private readonly opts: SpeechOptions,
  ) {
    this.random = opts.random ?? Math.random;
    this.el = document.createElement('div');
    this.el.className = 'speech';
    this.el.hidden = true;
    this.el.innerHTML = '<p class="speech__text"><span></span><span class="speech__rest"></span></p>';
    [this.shown, this.rest] = Array.from(this.el.querySelectorAll('span'));
    this.el.addEventListener('pointerdown', (e) => {
      e.stopPropagation(); // not a tap on the board
      if (this.typing) this.finish();
      else if (this.showing !== 'tutorial') this.dismiss();
    });
    host.append(this.el);
  }

  /** A §5.5 trigger: priority + cooldown, then its chance, then a random line. */
  trigger(name: Trigger, tokens: Tokens, opts: TriggerOptions = {}): boolean {
    const def = SPEECH_TRIGGERS[name];
    const now = performance.now();
    if (!maySpeak(def.priority, now, this.lastLineAt, this.showing, opts.ignoreCooldown)) {
      return false;
    }
    if (this.random() >= (opts.chance ?? def.chance)) return false;
    const line = pickLine(PHRASES[name], this.random(), this.lastLine.get(name));
    if (!line) return false;
    this.lastLine.set(name, line);
    this.say(fillTokens(line, tokens), def.priority, opts.face === false ? undefined : def.face);
    return true;
  }

  /** Is a line still being typed? */
  get isTyping(): boolean {
    return this.typing;
  }

  /**
   * Say a line now (replaces the current one). Tutorial lines may be longer, use the wide
   * bubble under him and stay up until the next line (or dismiss/stop).
   */
  say(text: string, priority: Priority, face?: Expression): void {
    this.stop();
    if (priority !== 'tutorial') this.lastLineAt = performance.now();
    const line = clipLine(text, priority);
    const { steps, total } = typeSchedule(line);
    this.showing = priority;
    this.typing = true;
    this.shown.textContent = '';
    this.rest.textContent = line;
    this.el.hidden = false;
    this.el.classList.remove('is-fading');
    this.place();
    if (face) this.speaker.express(face, total + SPEECH.holdMs);

    for (const s of steps) {
      this.timers.push(
        window.setTimeout(() => {
          if (!this.host.isConnected) return this.stop();
          const chars = [...line];
          this.shown.textContent = chars.slice(0, s.count).join('');
          this.rest.textContent = chars.slice(s.count).join('');
          if (s.letter) {
            this.speaker.flap();
            if (this.opts.blips()) playBlip(chars[s.count - 1]);
          }
        }, s.at),
      );
    }
    this.timers.push(window.setTimeout(() => this.finish(), total));
  }

  /** Show the whole text at once, then hold and fade (tutorial lines stay up). */
  finish(): void {
    if (!this.typing) return;
    this.clearTimers();
    this.typing = false;
    this.shown.textContent += this.rest.textContent ?? '';
    this.rest.textContent = '';
    if (this.showing !== 'tutorial') {
      this.timers.push(window.setTimeout(() => this.dismiss(), SPEECH.holdMs));
    }
  }

  /** Fade the bubble out. Another line may start straight away. */
  dismiss(): void {
    if (this.el.hidden) return;
    this.clearTimers();
    this.typing = false;
    this.showing = null;
    this.el.classList.add('is-fading');
    this.timers.push(
      window.setTimeout(() => {
        this.el.hidden = true;
      }, SPEECH.fadeMs),
    );
  }

  /** Stop and hide at once. */
  stop(): void {
    this.clearTimers();
    this.typing = false;
    this.showing = null;
    this.el.hidden = true;
  }

  private clearTimers(): void {
    for (const t of this.timers) clearTimeout(t);
    this.timers = [];
  }

  /** Re-place a showing bubble (after a resize). */
  reposition(): void {
    if (!this.el.hidden) this.place();
  }

  /** To the right of his head, tail pointing at him (§5.5 "next to his head"). */
  private place(): void {
    const zone = this.host.getBoundingClientRect();
    const s = this.el.style;
    const wide = this.showing === 'tutorial';
    this.el.classList.toggle('speech--tutorial', wide);
    if (wide) {
      // Tutorial: a wide bubble just under his feet (over the gap above the bottles),
      // tail pointing up at him, so the long lines fit in 2 lines.
      const width = Math.min(SPEECH.tutorialBubbleMaxPx, zone.width - 24);
      s.maxWidth = '';
      s.width = `${width}px`;
      s.left = `${(zone.width - width) / 2}px`;
      s.top = `${zone.height - SPEECH.tutorialBubbleRisePx}px`;
      return;
    }
    s.width = '';
    const head = this.speaker.headBox();
    const gap = 4;
    const edge = 8;
    // On narrow phones there is ~140 px beside the head; never go narrower than that
    // (the bubble may then overlap the edge of his hair a little).
    const width = Math.max(SPEECH.minBubblePx, zone.right - edge - (head.right + gap));
    s.maxWidth = `${width}px`;
    s.top = `${Math.max(4, head.top - zone.top + head.height * 0.12)}px`;
    s.left = `${Math.min(head.right + gap, zone.right - edge - width) - zone.left}px`;
  }
}
