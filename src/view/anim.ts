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
