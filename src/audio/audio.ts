// The one AudioContext (§2, §10). iOS only lets audio start inside a user gesture, so the
// context is created and resumed on the first touch (and resumed again on later touches if
// iOS suspended it, e.g. after a phone call). The game never depends on sound.

type AudioCtor = typeof AudioContext;

let ctx: AudioContext | null = null;

function ctor(): AudioCtor | undefined {
  if (typeof window === 'undefined') return undefined;
  return window.AudioContext ?? (window as unknown as { webkitAudioContext?: AudioCtor }).webkitAudioContext;
}

function wake(): void {
  const AC = ctor();
  if (!AC) return;
  try {
    if (!ctx) {
      ctx = new AC();
      // Older iOS needs a sound started inside the gesture to unlock: play one silent sample.
      const buf = ctx.createBuffer(1, 1, 22050);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      src.start(0);
    }
    if (ctx.state !== 'running') void ctx.resume().catch(() => undefined);
  } catch {
    ctx = null;
  }
}

/** Call once at boot. */
export function installAudioUnlock(): void {
  for (const type of ['pointerdown', 'touchend', 'keydown'] as const) {
    document.addEventListener(type, wake, { capture: true, passive: true });
  }
}

/** The running context, or null (not unlocked yet, unsupported, or suspended). */
export function audio(): AudioContext | null {
  return ctx && ctx.state === 'running' ? ctx : null;
}
