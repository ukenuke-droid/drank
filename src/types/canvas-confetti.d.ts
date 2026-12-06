// Just the parts of canvas-confetti that Drank uses (no @types package; see HANDOFF M0/M6).
declare module 'canvas-confetti' {
  interface Options {
    particleCount?: number;
    angle?: number;
    spread?: number;
    startVelocity?: number;
    decay?: number;
    gravity?: number;
    drift?: number;
    ticks?: number;
    origin?: { x?: number; y?: number };
    colors?: string[];
    shapes?: string[];
    scalar?: number;
    zIndex?: number;
    disableForReducedMotion?: boolean;
  }
  interface CreateOptions {
    resize?: boolean;
    useWorker?: boolean;
    disableForReducedMotion?: boolean;
  }
  interface ConfettiFn {
    (options?: Options): Promise<null> | null;
    reset(): void;
  }
  interface Confetti extends ConfettiFn {
    create(canvas: HTMLCanvasElement, options?: CreateOptions): ConfettiFn;
  }
  const confetti: Confetti;
  export default confetti;
}
