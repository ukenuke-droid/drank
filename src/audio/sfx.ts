// Synthesized sound effects. M5: the poke "boing" (§5.6). The rest (pour, glug, pop, win
// jingle) comes in M8. Nothing here is ever the only way to show something (§10).
import { BOING } from '../config';
import { audio } from './audio';

/** Boing pitch at this fill (0..1): higher when empty, lower when full. */
export function boingHz(fill: number): number {
  const f = Math.min(1, Math.max(0, fill));
  return BOING.hz[0] + (BOING.hz[1] - BOING.hz[0]) * f;
}

/** A soft, round "boing": sine that springs up, wobbles and droops (silent until unlocked). */
export function playBoing(fill: number): void {
  const ctx = audio();
  if (!ctx) return;
  const f = Math.min(1, Math.max(0, fill));
  const hz = boingHz(f);
  const dur = (BOING.durationMs[0] + (BOING.durationMs[1] - BOING.durationMs[0]) * f) / 1000;
  const t = ctx.currentTime;
  const end = t + dur;

  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(hz * 0.7, t);
  osc.frequency.exponentialRampToValueAtTime(hz, t + 0.035);
  osc.frequency.exponentialRampToValueAtTime(hz * 0.62, end);

  // Wobble that dies away with the sound.
  const lfo = ctx.createOscillator();
  lfo.frequency.value = BOING.wobbleHz;
  const depth = ctx.createGain();
  depth.gain.setValueAtTime(hz * BOING.wobbleDepth, t);
  depth.gain.exponentialRampToValueAtTime(1, end);
  lfo.connect(depth).connect(osc.frequency);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(BOING.gain, t + BOING.attackMs / 1000);
  gain.gain.exponentialRampToValueAtTime(0.0001, end);
  osc.connect(gain).connect(ctx.destination);

  osc.start(t);
  lfo.start(t);
  osc.stop(end + 0.02);
  lfo.stop(end + 0.02);
}
