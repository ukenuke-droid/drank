// Little Lukas composition.
// M1: a plain placeholder jar in the drink colour that fills as he drinks.
// M3 replaces it with the SVG mascot (same role: hit target, mouth point, fill level).
import { ANIM, MASCOT_NAME } from '../../config';
import { EASE_BACK, EASE_IN_OUT, play } from '../anim';
import type { PourTarget } from '../board';

const SVG_NS = 'http://www.w3.org/2000/svg';

// Drawn in a 300 × 300 viewBox (same box the real mascot will use).
const JAR_TOP = 92; // top of the jar body
const JAR_BOTTOM = 280;
const MOUTH_Y = 70;

export class PlaceholderJar {
  readonly el: SVGSVGElement;
  private readonly fill: SVGRectElement;
  private readonly body: SVGGElement;
  private fillT = 0;

  constructor(color: string) {
    this.el = document.createElementNS(SVG_NS, 'svg');
    this.el.setAttribute('viewBox', '0 0 300 300');
    this.el.setAttribute('class', 'jar');
    this.el.setAttribute('role', 'img');
    this.el.setAttribute('aria-label', MASCOT_NAME);
    this.el.dataset.mascot = '1';
    this.el.innerHTML = `
      <defs><clipPath id="jar-clip"><rect x="86" y="${JAR_TOP + 4}" width="128" height="${JAR_BOTTOM - JAR_TOP - 8}" rx="34"/></clipPath></defs>
      <g class="jar__body">
        <ellipse cx="150" cy="288" rx="78" ry="9" fill="rgba(58,46,63,0.12)"/>
        <rect x="80" y="${JAR_TOP}" width="140" height="${JAR_BOTTOM - JAR_TOP}" rx="40" fill="${color}" fill-opacity="0.18" stroke="${color}" stroke-width="6"/>
        <g clip-path="url(#jar-clip)">
          <rect class="jar__fill" x="80" y="${JAR_TOP}" width="140" height="${JAR_BOTTOM - JAR_TOP}" fill="${color}"/>
        </g>
        <rect x="96" y="${MOUTH_Y}" width="108" height="26" rx="12" fill="#ffffff" stroke="${color}" stroke-width="6"/>
        <path d="M100 120 V230" stroke="rgba(255,255,255,0.75)" stroke-width="8" stroke-linecap="round"/>
        <circle cx="128" cy="168" r="8" fill="#3a2e3f"/>
        <circle cx="172" cy="168" r="8" fill="#3a2e3f"/>
        <circle cx="114" cy="188" r="10" fill="#F27DB5" opacity="0.55"/>
        <circle cx="186" cy="188" r="10" fill="#F27DB5" opacity="0.55"/>
        <path d="M134 190 Q150 206 166 190" stroke="#3a2e3f" stroke-width="6" fill="none" stroke-linecap="round"/>
      </g>`;
    this.fill = this.el.querySelector('.jar__fill') as SVGRectElement;
    this.body = this.el.querySelector('.jar__body') as SVGGElement;
    this.fill.style.transformBox = 'fill-box';
    this.fill.style.transformOrigin = '50% 100%';
    this.body.style.transformBox = 'fill-box';
    this.body.style.transformOrigin = '50% 100%';
    this.setFill(0, false);
  }

  /** 0..1 = drunk / drinkUnits. Grows with a little overshoot; shrinks plainly (undo). */
  setFill(t: number, animate = true): void {
    const from = this.fillT;
    this.fillT = t;
    this.fill.getAnimations().forEach((a) => a.cancel());
    this.fill.style.transform = `scaleY(${t})`;
    if (!animate || from === t) return;
    this.fill.animate([{ transform: `scaleY(${from})` }, { transform: `scaleY(${t})` }], {
      duration: ANIM.fillMs,
      easing: t > from ? EASE_BACK : EASE_IN_OUT,
    });
  }

  /** Refuses the wrong colour: small head shake. */
  refuse(): Promise<unknown> {
    return play(
      this.body,
      [
        { transform: 'rotate(0deg)' },
        { transform: 'rotate(-5deg)' },
        { transform: 'rotate(5deg)' },
        { transform: 'rotate(-3deg)' },
        { transform: 'rotate(0deg)' },
      ],
      { duration: ANIM.refuseMs, easing: 'linear' },
    );
  }

  /** Where a bottle should pour into him (screen coordinates). */
  mouthTarget(): PourTarget {
    // The viewBox is fitted (meet) and centred inside the element box.
    const r = this.el.getBoundingClientRect();
    const s = Math.min(r.width, r.height) / 300;
    const ox = r.x + (r.width - 300 * s) / 2;
    const oy = r.y + (r.height - 300 * s) / 2;
    return {
      x: ox + 150 * s,
      mouthY: oy + (MOUTH_Y - 46) * s,
      landY: oy + (MOUTH_Y + 30) * s,
    };
  }
}
