// Face list, fallbacks and mouth-flap settings (§5.3, §5.4).
// Pure data + pure helpers (tested in tests/faces.test.ts); the loader is view/mascot/faceArt.ts.

/** Expression names from §5.3. Each is a file `<name>.png` in assets/faces/real/. */
export type Expression =
  | 'neutral'
  | 'happy'
  | 'excited'
  | 'surprised'
  | 'giggle'
  | 'yuck'
  | 'worried'
  | 'sleepy';

export const EXPRESSIONS: readonly Expression[] = [
  'neutral',
  'happy',
  'excited',
  'surprised',
  'giggle',
  'yuck',
  'worried',
  'sleepy',
];

/**
 * §5.3 fallback table. `neutral` and `happy` are the required ones; if `happy` is missing
 * anyway it falls back to `neutral` (every chain ends at neutral).
 */
export const FALLBACK: Record<Expression, Expression | null> = {
  neutral: null,
  happy: 'neutral',
  excited: 'happy',
  surprised: 'neutral',
  giggle: 'happy',
  yuck: 'neutral',
  worried: 'neutral',
  sleepy: 'neutral',
};

/** name, its fallback, that one's fallback ... ending at neutral. */
export function fallbackChain(name: Expression): Expression[] {
  const chain: Expression[] = [];
  for (let e: Expression | null = name; e && !chain.includes(e); e = FALLBACK[e]) chain.push(e);
  return chain;
}

export type FaceSource = 'real' | 'placeholder';

export interface ResolvedFace {
  /** The file actually shown. */
  name: Expression;
  source: FaceSource;
}

/**
 * Which file to show for an expression: the first of its fallback chain found among the
 * real photos; if none of them exist, the same chain among the drawn placeholders.
 */
export function resolveFace(
  want: Expression,
  real: ReadonlySet<string>,
  placeholder: ReadonlySet<string>,
): ResolvedFace | null {
  const chain = fallbackChain(want);
  for (const name of chain) if (real.has(name)) return { name, source: 'real' };
  for (const name of chain) if (placeholder.has(name)) return { name, source: 'placeholder' };
  return null;
}

/**
 * Mouth flap (§5.4), as fractions of the 512 × 512 image (flapAngle in degrees).
 * The top piece (above mouthY) rotates up around (hingeX, mouthY); the dark mouth
 * interior spans mouthLeft..mouthRight.
 */
export interface MouthParams {
  mouthY: number;
  hingeX: number;
  mouthLeft: number;
  mouthRight: number;
  flapAngle: number;
}

export const MOUTH_DEFAULTS: MouthParams = {
  mouthY: 0.72,
  hingeX: 0.2,
  mouthLeft: 0.3,
  mouthRight: 0.7,
  flapAngle: 7,
};

/**
 * Per-face overrides for Lukas's photos. Paste the Face Tuner's output (?debug=1) here.
 * Only list what differs from MOUTH_DEFAULTS.
 */
export const REAL_OVERRIDES: Partial<Record<Expression, Partial<MouthParams>>> = {
  neutral: { mouthY: 0.778, hingeX: 0.25, mouthLeft: 0.385, mouthRight: 0.625 },
  happy: { mouthY: 0.768, hingeX: 0.25, mouthLeft: 0.375, mouthRight: 0.6 },
  excited: { mouthY: 0.764, hingeX: 0.25, mouthLeft: 0.37, mouthRight: 0.63 },
  surprised: { mouthY: 0.777, hingeX: 0.25, mouthLeft: 0.39, mouthRight: 0.585 },
  giggle: { mouthY: 0.748, hingeX: 0.25, mouthLeft: 0.37, mouthRight: 0.63 },
  yuck: { mouthY: 0.752, hingeX: 0.25, mouthLeft: 0.365, mouthRight: 0.6 },
  worried: { mouthY: 0.773, hingeX: 0.25, mouthLeft: 0.39, mouthRight: 0.61 },
  sleepy: { mouthY: 0.727, hingeX: 0.25, mouthLeft: 0.365, mouthRight: 0.6 },
};

/** Overrides for the drawn placeholders (mouth line drawn on the default 0.72; narrower mouths). */
const PH = { hingeX: 0.25, mouthLeft: 0.39, mouthRight: 0.61 };
export const PLACEHOLDER_OVERRIDES: Partial<Record<Expression, Partial<MouthParams>>> = {
  neutral: PH,
  happy: PH,
  excited: PH,
  surprised: PH,
  giggle: PH,
  yuck: PH,
  worried: PH,
  sleepy: PH,
};

export function mouthParams(face: ResolvedFace): MouthParams {
  const table = face.source === 'real' ? REAL_OVERRIDES : PLACEHOLDER_OVERRIDES;
  return { ...MOUTH_DEFAULTS, ...table[face.name] };
}

/** The Face Tuner's output: only the values that differ from the defaults, rounded. */
export function overrideFor(p: MouthParams): Partial<MouthParams> {
  const out: Partial<MouthParams> = {};
  for (const k of Object.keys(MOUTH_DEFAULTS) as (keyof MouthParams)[]) {
    const v = k === 'flapAngle' ? Math.round(p[k] * 10) / 10 : Math.round(p[k] * 1000) / 1000;
    if (v !== MOUTH_DEFAULTS[k]) out[k] = v;
  }
  return out;
}

/**
 * Where the 512 × 512 face image sits on the head, in the mascot's viewBox units
 * (head-local: the head slot's centre is 0, 0). Chosen so the chin lands where the M3
 * placeholder's chin was, which keeps the body geometry unchanged.
 */
export const FACE_BOX = {
  /** Side of the image square. A head (~62% of the image wide) is then ~92 wide, ~138 tall. */
  size: 148,
  x: -74,
  y: -90,
};

/** Image-space (fractions) anchors shared by every face, for blush and cosmetics. */
export const FACE_ANCHORS = {
  /** Eye line (glasses cosmetic). */
  eyeY: 0.48,
  /** Top of the head (hat cosmetic), chin, and the head's left edge (it is centred). */
  topY: 0.04,
  chinY: 0.95,
  headLeft: 0.19,
  /** Cheek blush centres: y, and distance from the middle. */
  cheekY: 0.64,
  cheekDX: 0.19,
  /** Blush radius. */
  cheekR: 0.075,
};
