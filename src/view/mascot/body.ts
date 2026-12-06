// Little Lukas's body, drawn in SVG so the belly can grow smoothly (§5.1, §5.2).
// `bodyGeometry` is pure (tested in tests/mascot.test.ts); `BodyView` draws it.
import { MASCOT } from '../../config';
import { clamp, lerp, progress } from '../anim';

const SVG_NS = 'http://www.w3.org/2000/svg';

export const BODY_COLORS = {
  skin: '#F8CDAA',
  ink: '#4A3A50',
  shoe: '#6A5872',
};

export type ButtonState = 'hidden' | 'innie' | 'outie';

/** Everything §5.2 drives from bellyT, in viewBox units. */
export interface BodyGeometry {
  /** bellyT clamped to 0..1 (the spring can overshoot a little past it). */
  t: number;
  cx: number;
  /** Body ellipse. */
  w: number;
  h: number;
  top: number;
  bottom: number;
  cy: number;
  /** Arm angle out from the body, degrees. */
  armDeg: number;
  /** Shoulder: distance from the middle, and y. */
  shoulderX: number;
  shoulderY: number;
  /** Feet centres: distance from the middle. */
  footX: number;
  /** Lowest point of the shirt hem (middle); the sides sit `hemDepth` higher. */
  hemY: number;
  hemDepth: number;
  button: ButtonState;
  buttonY: number;
  /** Outie radius (only used when button is 'outie'). */
  buttonR: number;
  blush: number;
  /** Head centre and the point under the chin (neck cosmetics anchor). */
  headCx: number;
  headCy: number;
  neckY: number;
}

export function bodyGeometry(bellyT: number): BodyGeometry {
  const M = MASCOT;
  // Sizes follow the spring's overshoot; the rest stays inside the table.
  const ts = clamp(bellyT, -0.2, 1.2);
  const t = clamp(bellyT, 0, 1);
  const w = lerp(M.bodyW[0], M.bodyW[1], ts);
  const h = lerp(M.bodyH[0], M.bodyH[1], ts);
  const bottom = M.bodyBottom + M.sitLowerPx * t;
  const top = bottom - h;
  const cy = bottom - h / 2;
  const shoulderY = top + h * M.shoulderAt;
  const k = (shoulderY - cy) / (h / 2);
  const shoulderX = (w / 2) * Math.sqrt(1 - k * k) * 0.86;

  // Shirt hem: covers everything until hemStart, then rides up to show the lower 30%.
  const hemK = progress(t, M.hemStart, 1);
  const hemBelow = 4; // a little past the bottom so no skin peeks out
  const hemY = bottom + hemBelow - (M.hemShowAtFull * h + hemBelow) * hemK;
  const buttonY = bottom - M.buttonAt * h;
  let button: ButtonState = 'hidden';
  if (hemY < buttonY - 2) button = t >= M.outieFrom ? 'outie' : 'innie';

  const headCy = top - M.headR + M.headOverlap;
  return {
    t,
    cx: M.centerX,
    w,
    h,
    top,
    bottom,
    cy,
    armDeg: lerp(M.armDeg[0], M.armDeg[1], ts),
    shoulderX,
    shoulderY,
    footX: lerp(M.footOffset[0], M.footOffset[1], t),
    hemY,
    hemDepth: M.hemCurve * h,
    button,
    buttonY,
    buttonR: lerp(M.outieR[0], M.outieR[1], progress(t, M.outieFrom, 1)),
    blush: lerp(M.blushOpacity[0], M.blushOpacity[1], t),
    headCx: M.centerX,
    headCy,
    neckY: headCy + M.headR,
  };
}

/** Mix a hex colour toward black (amount 0..1). */
export function darken(hex: string, amount: number): string {
  const n = parseInt(hex.replace('#', ''), 16);
  const f = (v: number) => Math.round(v * (1 - amount));
  const r = f((n >> 16) & 255);
  const g = f((n >> 8) & 255);
  const b = f(n & 255);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

function set(el: Element, attrs: Record<string, string | number>): void {
  for (const k in attrs) el.setAttribute(k, String(attrs[k]));
}

const f1 = (v: number) => v.toFixed(1);

/**
 * Feet, arms, body with shirt, exposed belly and belly button (back to front, §5.1).
 * `feet` and `torso` are separate groups so breathing can scale the torso only.
 */
export class BodyView {
  readonly shadow: SVGEllipseElement;
  readonly feet: SVGGElement;
  readonly torso: SVGGElement;
  private readonly q: (sel: string) => SVGElement;

  constructor(uid: string, color: string) {
    const { skin, ink, shoe } = BODY_COLORS;
    const tmp = document.createElementNS(SVG_NS, 'g');
    tmp.innerHTML = `
      <ellipse class="b-shadow" fill="rgba(58,46,63,0.13)"/>
      <g class="b-feet">
        <g class="b-foot-l"><ellipse rx="17" ry="10" fill="${shoe}" stroke="${ink}" stroke-width="4"/><ellipse cx="-5" cy="-3" rx="6" ry="3" fill="rgba(255,255,255,0.3)"/></g>
        <g class="b-foot-r"><ellipse rx="17" ry="10" fill="${shoe}" stroke="${ink}" stroke-width="4"/><ellipse cx="5" cy="-3" rx="6" ry="3" fill="rgba(255,255,255,0.3)"/></g>
      </g>
      <g class="b-torso">
        <defs>
          <clipPath id="${uid}-shirt"><path class="b-clip-shirt"/></clipPath>
          <clipPath id="${uid}-belly"><path class="b-clip-belly"/></clipPath>
          <clipPath id="${uid}-body"><ellipse class="b-clip-body"/></clipPath>
        </defs>
        ${[-1, 1]
          .map(
            (s) => `
        <g class="b-arm-${s < 0 ? 'l' : 'r'}">
          <rect x="-10" y="-6" width="20" height="${MASCOT.armLen + 6}" rx="10" fill="${skin}" stroke="${ink}" stroke-width="4"/>
          <rect class="b-sleeve" x="-12.5" y="-12" width="25" height="26" rx="11" stroke="${ink}" stroke-width="4"/>
        </g>`,
          )
          .join('')}
        <ellipse class="b-skin" fill="${skin}"/>
        <g clip-path="url(#${uid}-shirt)">
          <ellipse class="b-shirt"/>
          <ellipse class="b-shirt-shine" fill="rgba(255,255,255,0.22)"/>
        </g>
        <path class="b-hem" fill="none" stroke-width="7" clip-path="url(#${uid}-body)"/>
        <g clip-path="url(#${uid}-belly)">
          <ellipse class="b-belly-shine" fill="rgba(255,255,255,0.35)"/>
          <g class="b-button">
            <path class="b-innie" d="M-5.5 -1 Q0 3.5 5.5 -1" fill="none" stroke="${ink}" stroke-width="2.6" stroke-linecap="round"/>
            <g class="b-outie">
              <circle class="b-outie-ball" fill="#F2B994" stroke="${ink}" stroke-width="2.4"/>
              <circle class="b-outie-shine" fill="rgba(255,255,255,0.85)"/>
            </g>
          </g>
        </g>
        <ellipse class="b-outline" fill="none" stroke="${ink}" stroke-width="4"/>
        <ellipse class="b-hit" data-belly="1" fill="#000" fill-opacity="0"/>
      </g>`;
    // Look elements up once: the groups are moved out of `tmp` into the mascot.
    const cache = new Map<string, SVGElement>();
    this.q = (sel) => {
      let el = cache.get(sel);
      if (!el) {
        el = tmp.querySelector(sel) as SVGElement;
        cache.set(sel, el);
      }
      return el;
    };
    for (const el of tmp.querySelectorAll('[class]')) {
      for (const c of el.classList) if (!cache.has(`.${c}`)) cache.set(`.${c}`, el as SVGElement);
    }
    this.shadow = this.q('.b-shadow') as SVGEllipseElement;
    this.feet = this.q('.b-feet') as SVGGElement;
    this.torso = this.q('.b-torso') as SVGGElement;
    this.setColor(color);
  }

  /** Shirt colour = the level's drink colour (§5.1). */
  setColor(hex: string): void {
    this.q('.b-shirt').setAttribute('fill', hex);
    this.q('.b-hem').setAttribute('stroke', darken(hex, 0.18));
    this.torso.querySelectorAll('.b-sleeve').forEach((s) => s.setAttribute('fill', hex));
  }

  update(g: BodyGeometry, buttonScale: number): void {
    const { cx, cy, w, h, bottom } = g;
    const rx = w / 2;
    const ry = h / 2;
    const ell = { cx: f1(cx), cy: f1(cy), rx: f1(rx), ry: f1(ry) };
    set(this.q('.b-skin'), ell);
    set(this.q('.b-shirt'), ell);
    set(this.q('.b-outline'), ell);
    set(this.q('.b-clip-body'), ell);
    // Poke hit area (§5.6): the belly, a little bigger than the body so it is easy to hit.
    set(this.q('.b-hit'), { ...ell, rx: f1(rx + 6), ry: f1(ry + 4) });
    set(this.q('.b-shirt-shine'), {
      cx: f1(cx - rx * 0.4),
      cy: f1(cy - ry * 0.38),
      rx: f1(rx * 0.32),
      ry: f1(ry * 0.2),
      transform: `rotate(-30 ${f1(cx - rx * 0.4)} ${f1(cy - ry * 0.38)})`,
    });

    // Hem curve: lowest in the middle (hemY), `hemDepth` higher at the sides.
    const x0 = cx - rx - 6;
    const x1 = cx + rx + 6;
    const side = g.hemY - g.hemDepth;
    const ctrl = g.hemY + g.hemDepth; // quadratic through hemY at the middle
    const curve = `${f1(x0)} ${f1(side)} Q${f1(cx)} ${f1(ctrl)} ${f1(x1)} ${f1(side)}`;
    const far = 40;
    this.q('.b-clip-shirt').setAttribute('d', `M${curve} V${f1(g.top - far)} H${f1(x0)} Z`);
    this.q('.b-clip-belly').setAttribute('d', `M${curve} V${f1(bottom + far)} H${f1(x0)} Z`);
    this.q('.b-hem').setAttribute('d', `M${curve}`);
    set(this.q('.b-belly-shine'), {
      cx: f1(cx),
      cy: f1(bottom - h * 0.1),
      rx: f1(rx * 0.5),
      ry: f1(h * 0.07),
    });

    // Belly button: hidden → innie arc → outie (radius 5 → 8, with a highlight).
    const btn = this.q('.b-button');
    btn.setAttribute('visibility', g.button === 'hidden' ? 'hidden' : 'visible');
    btn.setAttribute('transform', `translate(${f1(cx)} ${f1(g.buttonY)}) scale(${buttonScale.toFixed(3)})`);
    this.q('.b-innie').setAttribute('visibility', g.button === 'innie' ? 'inherit' : 'hidden');
    this.q('.b-outie').setAttribute('visibility', g.button === 'outie' ? 'inherit' : 'hidden');
    set(this.q('.b-outie-ball'), { r: f1(g.buttonR) });
    set(this.q('.b-outie-shine'), {
      cx: f1(-g.buttonR * 0.35),
      cy: f1(-g.buttonR * 0.35),
      r: f1(g.buttonR * 0.32),
    });

    // Arms (behind the body), rotated out from hanging straight down.
    for (const s of [-1, 1]) {
      this.q(s < 0 ? '.b-arm-l' : '.b-arm-r').setAttribute(
        'transform',
        `translate(${f1(cx + s * g.shoulderX)} ${f1(g.shoulderY)}) rotate(${f1(-s * g.armDeg)})`,
      );
    }

    // Feet: together → slightly apart.
    const footY = MASCOT.bodyBottom + 3;
    this.q('.b-foot-l').setAttribute('transform', `translate(${f1(cx - g.footX)} ${footY})`);
    this.q('.b-foot-r').setAttribute('transform', `translate(${f1(cx + g.footX)} ${footY})`);
    set(this.shadow, { cx: f1(cx), cy: MASCOT.groundY, rx: f1(Math.max(rx * 0.85, 48)), ry: 7 });
  }
}
