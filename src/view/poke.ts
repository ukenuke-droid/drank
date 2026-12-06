// Poking Little Lukas's belly (§5.6). Pure (no DOM), so it is tested in tests/poke.test.ts.
// The mascot draws the squash (mascot.ts), sfx.ts plays the boing, game.ts wires it up.
import { POKE } from '../config';
import type { Trigger } from '../data/phrases';
import { clamp, lerp } from './anim';

export interface PokeLine {
  trigger: Extract<Trigger, 'poke' | 'pokeFull' | 'pokeSpam'>;
  /** 0..1 */
  chance: number;
  /** pokeSpam answers straight away, even inside the 6 s speech cooldown. */
  ignoreCooldown: boolean;
}

/** One per level: decides which line a poke may get (§5.5 poke / pokeFull / pokeSpam). */
export class PokeTracker {
  private recent: number[] = [];
  /** "100% for the first poke each level": true until a poke line has actually been said. */
  private firstPending = true;

  /** A poke happened at `now` (ms). `full` = he is full (fill 1). */
  poke(now: number, full: boolean): PokeLine {
    this.recent = this.recent.filter((t) => now - t < POKE.spamWindowMs);
    this.recent.push(now);
    if (this.recent.length >= POKE.spamCount) {
      this.recent = [];
      return { trigger: 'pokeSpam', chance: 1, ignoreCooldown: true };
    }
    if (full) return { trigger: 'pokeFull', chance: 0.6, ignoreCooldown: false };
    return { trigger: 'poke', chance: this.firstPending ? 1 : 0.6, ignoreCooldown: false };
  }

  /** Call when a poke line was really said (the cooldown can stop the first one). */
  said(trigger: PokeLine['trigger']): void {
    if (trigger === 'poke') this.firstPending = false;
  }
}

export interface Squash {
  sx: number;
  sy: number;
}

/** How long the jiggle lasts at this fill (fuller = slower). */
export function jiggleMs(fill: number): number {
  return lerp(POKE.jiggleMs[0], POKE.jiggleMs[1], clamp(fill, 0, 1));
}

/**
 * Belly squash `elapsed` ms after a poke at `fill` (0..1): starts at scaleX 1.08 / scaleY 0.94
 * (bigger when fuller), then springs back with a jiggle that dies away. 1/1 when done.
 */
export function pokeSquash(elapsed: number, fill: number, reducedMotion = false): Squash {
  const f = clamp(fill, 0, 1);
  const p = elapsed / jiggleMs(f);
  if (p < 0 || p >= 1) return { sx: 1, sy: 1 };
  const amp = lerp(1, POKE.ampFull, f) * (reducedMotion ? POKE.reducedMotionScale : 1);
  const s = amp * Math.exp(-3 * p) * (1 - p) * Math.cos(2 * Math.PI * POKE.jiggleCycles * p);
  return { sx: 1 + (POKE.squashX - 1) * s, sy: 1 + (POKE.squashY - 1) * s };
}
