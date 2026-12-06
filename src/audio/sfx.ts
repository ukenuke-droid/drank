// Synthesized sound effects (§12 M8): pour, a soft glug when he drinks, the bottle-complete
// pop, the poke boing (§5.6) and the win jingle. All Web Audio, no files. Callers check the
// Sound effects switch; until the first touch unlocks audio every function silently does
// nothing. Sound never carries information on its own (§10): every sound has a visual twin.
import { BOING, SFX } from '../config';
import { audio } from './audio';

// --- pure helpers (tested) ----------------------------------------------------------------

/** Boing pitch at this fill (0..1): higher when empty, lower when full. */
export function boingHz(fill: number): number {
  const f = Math.min(1, Math.max(0, fill));
  return BOING.hz[0] + (BOING.hz[1] - BOING.hz[0]) * f;
}

/** MIDI note → Hz. */
export function midiHz(note: number): number {
  return 440 * Math.pow(2, (note - 69) / 12);
}

/** Bloops for a feed of `units` units: one per unit, at most SFX.glug.maxBloops. */
export function glugBloops(units: number): number {
  return Math.max(1, Math.min(SFX.glug.maxBloops, Math.round(units)));
}

/**
 * Pour sweep: the stream's band-pass rises as the target fills (an emptier bottle sounds
 * lower). `fillAfter` = units in the target after the pour (1..4).
 */
export function pourSweep(fillBefore: number, fillAfter: number, capacity = 4): [number, number] {
  const [lo, hi] = SFX.pour.sweepHz;
  const at = (n: number) => lo + (hi - lo) * Math.min(1, Math.max(0, n / capacity));
  return [at(fillBefore), at(fillAfter)];
}

// --- plumbing -------------------------------------------------------------------------------

let outCtx: AudioContext | null = null;
let outNode: AudioNode | null = null;
let noise: AudioBuffer | null = null;

/** One gentle compressor in front of the speakers, so overlapping sounds never clip. */
function out(ctx: AudioContext): AudioNode {
  if (outCtx !== ctx || !outNode) {
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.knee.value = 12;
    comp.ratio.value = 4;
    comp.attack.value = 0.003;
    comp.release.value = 0.15;
    comp.connect(ctx.destination);
    outCtx = ctx;
    outNode = comp;
    noise = null;
  }
  return outNode;
}

/** One second of white noise, made once. */
function noiseBuffer(ctx: AudioContext): AudioBuffer {
  if (!noise) {
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return noise;
}

/** A gain node with a soft attack → exponential release envelope. */
function envelope(ctx: AudioContext, t: number, peak: number, attack: number, dur: number): GainNode {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  return g;
}

/** A short sine "bloop" that chirps up (how a bubble sounds). */
function bloop(ctx: AudioContext, t: number, from: number, to: number, ms: number, peak: number, dest: AudioNode): void {
  const dur = ms / 1000;
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + dur * 0.8);
  const g = envelope(ctx, t, peak, 0.008, dur);
  osc.connect(g).connect(dest);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

/** A soft bell-ish note: sine + a quiet octave, quick attack, long decay. */
function bell(ctx: AudioContext, t: number, hz: number, ms: number, peak: number, dest: AudioNode): void {
  const dur = ms / 1000;
  for (const [mult, amp, type] of [
    [1, 1, 'triangle'],
    [2, 0.25, 'sine'],
  ] as const) {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = hz * mult;
    const g = envelope(ctx, t, peak * amp, 0.006, dur);
    osc.connect(g).connect(dest);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }
}

// --- the sounds ------------------------------------------------------------------------------

/**
 * Pour (bottle → bottle): a soft trickle for `ms`, rising in pitch as the target fills, with
 * one little bubble per unit poured.
 */
export function playPour(fillBefore: number, fillAfter: number, ms: number): void {
  const ctx = audio();
  if (!ctx) return;
  const P = SFX.pour;
  const t = ctx.currentTime;
  const dur = Math.max(0.12, ms / 1000);
  const dest = out(ctx);
  const [f0, f1] = pourSweep(fillBefore, fillAfter);

  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx);
  const band = ctx.createBiquadFilter();
  band.type = 'bandpass';
  band.Q.value = P.q;
  band.frequency.setValueAtTime(f0, t);
  band.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(P.gain, t + 0.04);
  g.gain.setValueAtTime(P.gain, t + dur * 0.7);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.08);
  src.connect(band).connect(g).connect(dest);
  src.start(t, Math.random() * 0.5);
  src.stop(t + dur + 0.1);

  const units = Math.max(1, fillAfter - fillBefore);
  for (let i = 0; i < units; i++) {
    const at = t + (dur * (i + 0.5)) / units;
    const hz = P.bubbleHz * Math.pow(1.12, fillBefore + i);
    bloop(ctx, at, hz, hz * 1.6, 70, P.bubbleGain, dest);
  }
}

/** He drinks `units` units: a few soft, round glugs (cute, never a gulp or anything bodily). */
export function playGlug(units: number): void {
  const ctx = audio();
  if (!ctx) return;
  const G = SFX.glug;
  const dest = out(ctx);
  // A low-pass keeps the bloops round and soft.
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 1400;
  lp.connect(dest);
  const t = ctx.currentTime;
  const n = glugBloops(units);
  for (let i = 0; i < n; i++) {
    const at = t + (i * (G.bloopMs + G.gapMs)) / 1000;
    // Each glug a touch higher: he is filling up.
    const from = G.hz[0] * Math.pow(1.08, i) * (0.97 + Math.random() * 0.06);
    bloop(ctx, at, from, G.hz[1] * Math.pow(1.08, i), G.bloopMs, G.gain, lp);
  }
}

/** Bottle complete: a light pop and a tiny two-note sparkle chime. */
export function playPop(): void {
  const ctx = audio();
  if (!ctx) return;
  const P = SFX.pop;
  const dest = out(ctx);
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(P.hz[0], t);
  osc.frequency.exponentialRampToValueAtTime(P.hz[1], t + P.ms / 1000);
  const g = envelope(ctx, t, P.gain, 0.002, P.ms / 1000);
  osc.connect(g).connect(dest);
  osc.start(t);
  osc.stop(t + P.ms / 1000 + 0.02);
  P.chimeHz.forEach((hz, i) => bell(ctx, t + 0.06 + i * 0.07, hz, P.chimeMs, P.chimeGain, dest));
}

/** Level complete: a bright little arpeggio up to a held chord (about 0.9 s). */
export function playWinJingle(): void {
  const ctx = audio();
  if (!ctx) return;
  const W = SFX.win;
  const dest = out(ctx);
  const t = ctx.currentTime + 0.02;
  for (const [note, at, ms] of W.notes) bell(ctx, t + at / 1000, midiHz(note), ms, W.gain, dest);
}

/** A soft, round "boing": sine that springs up, wobbles and droops (§5.6). */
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
  osc.connect(gain).connect(out(ctx));

  osc.start(t);
  lfo.start(t);
  osc.stop(end + 0.02);
  lfo.stop(end + 0.02);
}
