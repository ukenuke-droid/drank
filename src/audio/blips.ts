// Animal Crossing-style voice blips (§5.5): one short triangle blip per letter.
import { BLIP } from '../config';
import { audio } from './audio';

/** Letters blip; spaces, digits and punctuation don't. */
export function isBlipChar(ch: string): boolean {
  return /\p{L}/u.test(ch);
}

/**
 * Pitch for a letter: 440 Hz shifted by a fixed step per letter (charCode % 8 picks from
 * the semitone list), plus ±3% random. `rand` is 0..1.
 */
export function blipFrequency(ch: string, rand: number): number {
  const step = BLIP.semitones[ch.charCodeAt(0) % BLIP.semitones.length];
  const jitter = 1 + (rand * 2 - 1) * BLIP.jitter;
  return BLIP.baseHz * Math.pow(2, step / 12) * jitter;
}

/** Play one blip (silently does nothing until audio is unlocked). */
export function playBlip(ch: string): void {
  const ctx = audio();
  if (!ctx) return;
  const t = ctx.currentTime;
  const end = t + BLIP.durationMs / 1000;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.value = blipFrequency(ch, Math.random());
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(BLIP.gain, t + BLIP.attackMs / 1000);
  gain.gain.exponentialRampToValueAtTime(0.0001, end);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(end + 0.01);
}
