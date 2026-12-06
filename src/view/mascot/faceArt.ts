// Face loader (§5.3) and the sticker bake (§5.1).
// Photos are picked up with import.meta.glob, so dropping a PNG into assets/faces/real/ and
// pushing is all it takes. Each face is baked once at load on an offscreen canvas: white
// sticker outline + soft drop shadow + the photo. No live SVG filters (slow on iOS).
import { FACE_LOOK } from '../../config';
import {
  EXPRESSIONS,
  FACE_BOX,
  mouthParams,
  resolveFace,
  type Expression,
  type MouthParams,
  type ResolvedFace,
} from '../../data/faces';

/** Faces are laid out in a 512 × 512 image space. */
export const FACE_PX = 512;

const realFiles = import.meta.glob('../../assets/faces/real/*.png', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;
const placeholderFiles = import.meta.glob('../../assets/faces/placeholder/*.svg', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

function byName(files: Record<string, string>): Map<string, string> {
  const m = new Map<string, string>();
  for (const [path, url] of Object.entries(files)) {
    const name = path.split('/').pop()!.replace(/\.[^.]+$/, '').toLowerCase();
    m.set(name, url);
  }
  return m;
}

export const REAL_FACES = byName(realFiles);
export const PLACEHOLDER_FACES = byName(placeholderFiles);
const realNames = new Set(REAL_FACES.keys());
const placeholderNames = new Set(PLACEHOLDER_FACES.keys());

/** Which file each expression shows (after the §5.3 fallbacks). */
export function resolve(want: Expression): ResolvedFace | null {
  return resolveFace(want, realNames, placeholderNames);
}

/** Image-space px of one viewBox unit. */
const PX_PER_UNIT = FACE_PX / FACE_BOX.size;
/** Room around the 512 image for the outline and the shadow. */
export const BAKE_PAD = Math.ceil(
  (FACE_LOOK.outline + FACE_LOOK.shadowBlur * 1.5 + FACE_LOOK.shadowY) * PX_PER_UNIT,
);

export interface FaceArt {
  face: ResolvedFace;
  /** Default mouth settings for this file (defaults + overrides). */
  params: MouthParams;
  /** The baked sticker: (512 + 2·BAKE_PAD)², the photo's (0, 0) at (BAKE_PAD, BAKE_PAD). */
  canvas: HTMLCanvasElement;
  /** Object URL of the baked canvas, for SVG <image>. */
  url: string;
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`face image failed: ${url}`));
    img.src = url;
  });
}

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

/** Sticker outline + shadow + photo, drawn once. */
export function bake(img: CanvasImageSource): HTMLCanvasElement {
  const P = BAKE_PAD;
  const S = FACE_PX + 2 * P;
  // Silhouette: the photo's alpha filled white.
  const [sil, sctx] = canvas(S, S);
  sctx.drawImage(img, P, P, FACE_PX, FACE_PX);
  sctx.globalCompositeOperation = 'source-in';
  sctx.fillStyle = '#ffffff';
  sctx.fillRect(0, 0, S, S);
  // Dilate it: stamp the silhouette around a few rings.
  const [dil, dctx] = canvas(S, S);
  const r = FACE_LOOK.outline * PX_PER_UNIT;
  for (const ring of [1, 0.66, 0.33]) {
    const steps = ring === 1 ? 32 : 16;
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      dctx.drawImage(sil, Math.cos(a) * r * ring, Math.sin(a) * r * ring);
    }
  }
  // Shadow under the white sticker, then the photo on top.
  const [out, ctx] = canvas(S, S);
  ctx.shadowColor = FACE_LOOK.shadowColor;
  ctx.shadowBlur = FACE_LOOK.shadowBlur * PX_PER_UNIT;
  ctx.shadowOffsetY = FACE_LOOK.shadowY * PX_PER_UNIT;
  ctx.drawImage(dil, 0, 0);
  ctx.shadowColor = 'transparent';
  ctx.drawImage(img, P, P, FACE_PX, FACE_PX);
  return out;
}

function toUrl(c: HTMLCanvasElement): Promise<string> {
  return new Promise((resolve) => {
    if (c.toBlob) {
      c.toBlob((b) => resolve(b ? URL.createObjectURL(b) : c.toDataURL()), 'image/png');
    } else resolve(c.toDataURL());
  });
}

const cache = new Map<string, Promise<FaceArt | null>>();

/** Load + bake one file (cached). */
export function loadFile(face: ResolvedFace): Promise<FaceArt | null> {
  const key = `${face.source}/${face.name}`;
  let p = cache.get(key);
  if (!p) {
    const url = (face.source === 'real' ? REAL_FACES : PLACEHOLDER_FACES).get(face.name);
    p = url
      ? loadImage(url)
          .then(async (img) => {
            const c = bake(img);
            return { face, params: mouthParams(face), canvas: c, url: await toUrl(c) };
          })
          .catch((err: unknown) => {
            console.warn(err);
            return null;
          })
      : Promise.resolve(null);
    cache.set(key, p);
  }
  return p;
}

/** The art for an expression, after the fallbacks. */
export function loadFace(want: Expression): Promise<FaceArt | null> {
  const face = resolve(want);
  return face ? loadFile(face) : Promise.resolve(null);
}

/** Start loading and baking every expression (call early at boot). */
export function preloadFaces(): Promise<unknown> {
  return Promise.all(EXPRESSIONS.map(loadFace));
}
