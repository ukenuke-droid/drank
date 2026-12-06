// Tween helpers. Everything animates with transforms (Web Animations API).

/** Run a WAAPI animation and resolve when it ends (also when it is cancelled). */
export function play(
  el: Element,
  keyframes: Keyframe[],
  opts: KeyframeAnimationOptions,
): Promise<Animation> {
  const a = el.animate(keyframes, opts);
  return a.finished.then(
    () => a,
    () => a,
  );
}

export function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Ease with a small overshoot (springy). */
export const EASE_BACK = 'cubic-bezier(0.34, 1.56, 0.64, 1)';
export const EASE_OUT = 'cubic-bezier(0.22, 1, 0.36, 1)';
export const EASE_IN_OUT = 'cubic-bezier(0.65, 0, 0.35, 1)';

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Where v sits between a and b, clamped to 0..1. */
export function progress(v: number, a: number, b: number): number {
  return b === a ? (v >= b ? 1 : 0) : clamp((v - a) / (b - a), 0, 1);
}

export interface SpringOpts {
  /** Pull toward the target (1/s²). */
  stiffness: number;
  /** Velocity damping (1/s). Below 2·√stiffness it overshoots. */
  damping: number;
}

/** Critical damping for a stiffness: the fastest settle with no overshoot. */
export function criticalDamping(stiffness: number): number {
  return 2 * Math.sqrt(stiffness);
}

/**
 * A damped spring that follows a target value. Step it once per frame with the
 * elapsed time; it integrates in small fixed sub-steps so the result does not depend
 * on the frame rate.
 */
export class Spring {
  value: number;
  velocity = 0;
  target: number;
  opts: SpringOpts;

  constructor(value: number, opts: SpringOpts) {
    this.value = value;
    this.target = value;
    this.opts = { ...opts };
  }

  /** Jump straight to `v` and stop. */
  snap(v: number): void {
    this.value = v;
    this.target = v;
    this.velocity = 0;
  }

  get atRest(): boolean {
    return this.value === this.target && this.velocity === 0;
  }

  /** Advance by `dt` seconds. Returns true while it is still moving. */
  step(dt: number): boolean {
    if (this.atRest) return false;
    const h = 1 / 240;
    let left = Math.max(0, dt);
    while (left > 1e-9) {
      const s = Math.min(h, left);
      const a = this.opts.stiffness * (this.target - this.value) - this.opts.damping * this.velocity;
      this.velocity += a * s;
      this.value += this.velocity * s;
      left -= s;
    }
    if (Math.abs(this.target - this.value) < 1e-4 && Math.abs(this.velocity) < 1e-3) {
      this.value = this.target;
      this.velocity = 0;
      return false;
    }
    return true;
  }
}

/** prefers-reduced-motion (§10). Read live, so changing the iPhone setting applies at once. */
export function reducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}
