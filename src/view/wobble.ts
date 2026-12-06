// Level complete timing (§6.4). Pure (no DOM), so it is tested in tests/economy.test.ts.
// mascot.ts draws the happy wobble; celebrate.ts runs the timeline.
import { CELEBRATE } from '../config';

const TAU = Math.PI * 2;

/**
 * Happy wobble at `ms` after it started: the belly sways side to side (two sways that die
 * away) with two small bounces. `deg` = rotation around his feet, `lift` = px up (viewBox).
 * Half size with prefers-reduced-motion (§10).
 */
export function happyWobble(ms: number, reduced: boolean): { deg: number; lift: number } {
  const p = ms / CELEBRATE.wobbleMs;
  if (!(p > 0 && p < 1)) return { deg: 0, lift: 0 };
  const k = reduced ? 0.5 : 1;
  const deg = k * CELEBRATE.wobbleDeg * Math.sin(2 * TAU * p) * (1 - p);
  const lift = k * CELEBRATE.wobbleBouncePx * Math.abs(Math.sin(TAU * p)) * (1 - 0.4 * p);
  return { deg: Math.round(deg * 1000) / 1000, lift: Math.round(lift * 1000) / 1000 };
}

/** When each reward chip starts flying, and when the buttons appear (ms after the banner). */
export function celebrationTimeline(chips: number): { chipAt: number[]; buttonsAt: number } {
  const chipAt = Array.from(
    { length: chips },
    (_, i) => CELEBRATE.rewardDelayMs + i * CELEBRATE.rewardStaggerMs,
  );
  const last = chipAt[chipAt.length - 1] ?? 0;
  return {
    chipAt,
    buttonsAt: last + CELEBRATE.rewardFlyMs + CELEBRATE.countUpMs + CELEBRATE.buttonsDelayMs,
  };
}
