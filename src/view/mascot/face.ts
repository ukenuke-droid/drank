// Photo face (§5.1, §5.3, §5.4): expressions, sticker look, blush and the South Park mouth flap.
// Works the same for Lukas's photos and the drawn placeholder SVGs (both are 512 × 512 images).
import { FACE_LOOK } from '../../config';
import {
  EXPRESSIONS,
  FACE_ANCHORS,
  FACE_BOX,
  type Expression,
  type MouthParams,
} from '../../data/faces';
import { BAKE_PAD, FACE_PX, loadFace, type FaceArt } from './faceArt';

export type { Expression } from '../../data/faces';

const SVG_NS = 'http://www.w3.org/2000/svg';
const XLINK = 'http://www.w3.org/1999/xlink';
let nextUid = 0;

function el<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number> = {},
): SVGElementTagNameMap[K] {
  const e = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  return e;
}

function image(href: string, x: number, y: number, w: number, h: number): SVGImageElement {
  const img = el('image', { x, y, width: w, height: h, preserveAspectRatio: 'none' });
  img.setAttribute('href', href);
  img.setAttributeNS(XLINK, 'xlink:href', href); // older Safari
  return img;
}

/** Height of the gap at x (image px) when the flap is fully open. */
function gapAt(p: MouthParams, x: number): number {
  const H = p.hingeX * FACE_PX;
  return Math.max(0, (x - H) * Math.tan((p.flapAngle * Math.PI) / 180));
}

/**
 * One face file drawn as a flap-able sprite, in 512 image px (0..512 = the photo).
 * Back to front: a smear of the row at the mouth line (fills the gap at the cheeks so it
 * never shows the background), the dark mouth interior, the jaw piece (still), and the
 * top piece (hinged at hingeX, mouthY) with the cheek blush on it.
 */
export class FaceSprite {
  readonly el: SVGGElement;
  readonly art: FaceArt;
  params: MouthParams;
  private readonly uid: string;
  private top!: SVGGElement;
  private blush!: SVGGElement;
  private open = 0;
  private blushOpacity = 0.4;

  constructor(art: FaceArt, params: MouthParams = art.params) {
    this.art = art;
    this.params = { ...params };
    this.uid = `face${nextUid++}`;
    this.el = el('g', { class: 'face-sprite' });
    this.build();
  }

  setParams(p: MouthParams): void {
    this.params = { ...p };
    this.build();
  }

  /** 0..1 */
  setOpen(v: number): void {
    this.open = v;
    const p = this.params;
    this.top.setAttribute(
      'transform',
      `rotate(${(-p.flapAngle * v).toFixed(2)} ${p.hingeX * FACE_PX} ${p.mouthY * FACE_PX})`,
    );
  }

  setBlush(opacity: number): void {
    this.blushOpacity = opacity;
    this.blush.setAttribute('opacity', opacity.toFixed(2));
  }

  private build(): void {
    const p = this.params;
    const P = BAKE_PAD;
    const S = FACE_PX + 2 * P;
    const Y = p.mouthY * FACE_PX;
    const L = p.mouthLeft * FACE_PX;
    const R = p.mouthRight * FACE_PX;
    const maxGap = gapAt(p, FACE_PX + P) + 4;
    const id = this.uid;

    const defs = el('defs');
    const topClip = el('clipPath', { id: `${id}-top` });
    topClip.append(el('rect', { x: -P, y: -P, width: S, height: Y + P }));
    const jawClip = el('clipPath', { id: `${id}-jaw` });
    jawClip.append(el('rect', { x: -P, y: Y, width: S, height: FACE_PX + P - Y }));
    const grad = el('radialGradient', { id: `${id}-blush` });
    grad.append(
      el('stop', { offset: 0, 'stop-color': FACE_LOOK.blushColor, 'stop-opacity': 0.45 }),
      el('stop', { offset: 0.5, 'stop-color': FACE_LOOK.blushColor, 'stop-opacity': 0.22 }),
      el('stop', { offset: 1, 'stop-color': FACE_LOOK.blushColor, 'stop-opacity': 0 }),
    );
    defs.append(topClip, jawClip, grad);

    // Smear: the row just below the mouth line, stretched up over the widest gap.
    const [sc, sctx] = (() => {
      const c = document.createElement('canvas');
      c.width = S;
      c.height = Math.max(1, Math.ceil(maxGap));
      return [c, c.getContext('2d')!] as const;
    })();
    sctx.drawImage(this.art.canvas, 0, Math.round(Y + P + 1), S, 1, 0, 0, S, sc.height);
    const smear = image(sc.toDataURL(), -P, Y - sc.height + 1, S, sc.height);

    // Mouth interior: covers the widest gap between mouthLeft and mouthRight.
    const gL = gapAt(p, L) + 2;
    const gR = gapAt(p, R) + 2;
    const inside = el('path', {
      d:
        `M${L} ${Y + 3} L${R} ${Y + 3} Q${R + 8} ${Y - gR / 2} ${R} ${Y - gR} ` +
        `L${L} ${Y - gL} Q${L - 8} ${Y - gL / 2} ${L} ${Y + 3} Z`,
      fill: FACE_LOOK.mouthColor,
    });
    const mid = (L + R) / 2;
    const tongue = el('ellipse', {
      cx: mid + (R - L) * 0.08,
      cy: Y + 1,
      rx: (R - L) * 0.26,
      ry: Math.max(3, gapAt(p, mid) * 0.45),
      fill: FACE_LOOK.tongueColor,
    });
    const mouthClip = el('clipPath', { id: `${id}-mouth` });
    mouthClip.append(inside.cloneNode() as SVGPathElement);
    defs.append(mouthClip);
    tongue.setAttribute('clip-path', `url(#${id}-mouth)`);

    const jaw = image(this.art.url, -P, -P, S, S);
    jaw.setAttribute('clip-path', `url(#${id}-jaw)`);
    const topImg = image(this.art.url, -P, -P, S, S);
    topImg.setAttribute('clip-path', `url(#${id}-top)`);

    // Soft blush circles on the cheeks (ride on the top piece).
    this.blush = el('g', { class: 'face-blush' });
    const cy = FACE_ANCHORS.cheekY * FACE_PX;
    const r = FACE_ANCHORS.cheekR * FACE_PX;
    for (const dx of [-1, 1]) {
      this.blush.append(
        el('ellipse', {
          cx: FACE_PX / 2 + dx * FACE_ANCHORS.cheekDX * FACE_PX,
          cy,
          rx: r * 1.25,
          ry: r * 0.85,
          fill: `url(#${id}-blush)`,
        }),
      );
    }
    this.top = el('g', { class: 'face-top' });
    this.top.append(topImg, this.blush);

    this.el.replaceChildren(defs, smear, inside, tongue, jaw, this.top);
    this.setOpen(this.open);
    this.setBlush(this.blushOpacity);
  }
}

/**
 * The face on the mascot's head (head-local coordinates, head centre 0, 0).
 * Interface kept from the M3 placeholder: el, setExpression, setMouthOpen, mouth.
 */
export class Face {
  readonly el: SVGGElement;
  private readonly sprites = new Map<Expression, FaceSprite>();
  private expression: Expression = 'neutral';
  private open = 0;
  private blush = 0.4;
  /** Resolves once every expression is loaded and baked. */
  readonly ready: Promise<void>;

  constructor() {
    const k = FACE_BOX.size / FACE_PX;
    this.el = el('g', {
      class: 'face',
      transform: `translate(${FACE_BOX.x} ${FACE_BOX.y}) scale(${k})`,
    });
    this.ready = Promise.all(
      EXPRESSIONS.map(async (e) => {
        const art = await loadFace(e);
        if (!art) return;
        // Expressions that fall back to the same file share one sprite.
        const same = [...this.sprites.values()].find((s) => s.art === art);
        const sprite = same ?? new FaceSprite(art);
        this.sprites.set(e, sprite);
        if (!same) {
          sprite.el.setAttribute('display', 'none');
          this.el.append(sprite.el);
        }
        this.render();
      }),
    ).then(() => undefined);
  }

  get current(): Expression {
    return this.expression;
  }

  setExpression(e: Expression): void {
    if (e === this.expression) return;
    this.expression = e;
    this.render();
  }

  /** 0..1 drives the hinged top piece. */
  setMouthOpen(v: number): void {
    if (v === this.open) return;
    this.open = v;
    this.sprite()?.setOpen(v);
  }

  /** Cheek blush opacity (0.4 → 0.8 with bellyT, §5.2). */
  setBlush(opacity: number): void {
    this.blush = opacity;
    this.sprite()?.setBlush(opacity);
  }

  /** Middle of the mouth, head-local. Bottles pour here. */
  get mouth(): { x: number; y: number } {
    const p = this.sprite()?.params;
    const fx = p ? (p.mouthLeft + p.mouthRight) / 2 : 0.5;
    const fy = p ? p.mouthY : 0.75;
    return this.toHead(fx, fy);
  }

  /**
   * The hinged top piece's rotation (head-local), so hats and glasses ride along with his
   * hair and eyes when the mouth flaps. '' when the mouth is shut.
   */
  topTransform(): string {
    const p = this.sprite()?.params;
    if (!p || !this.open) return '';
    const h = this.toHead(p.hingeX, p.mouthY);
    return `rotate(${(-p.flapAngle * this.open).toFixed(2)} ${h.x.toFixed(2)} ${h.y.toFixed(2)})`;
  }

  /** Image fractions → head-local units. */
  toHead(fx: number, fy: number): { x: number; y: number } {
    return { x: FACE_BOX.x + fx * FACE_BOX.size, y: FACE_BOX.y + fy * FACE_BOX.size };
  }

  private sprite(): FaceSprite | undefined {
    return this.sprites.get(this.expression) ?? this.sprites.get('neutral');
  }

  private render(): void {
    const show = this.sprite();
    for (const s of new Set(this.sprites.values())) {
      s.el.setAttribute('display', s === show ? 'inline' : 'none');
    }
    show?.setOpen(this.open);
    show?.setBlush(this.blush);
  }
}
