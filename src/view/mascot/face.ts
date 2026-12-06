// Face (§5.3–5.4). M3: a simple drawn placeholder smiley.
// M4 replaces this with the photo face loader, sticker outline and mouth flap; keep the
// same small interface (el, setExpression, setMouthOpen, mouth) so mascot.ts stays as is.
import { MASCOT } from '../../config';
import { BODY_COLORS } from './body';

const SVG_NS = 'http://www.w3.org/2000/svg';

/** Expression names from §5.3. The placeholder draws neutral, happy and yuck; others fall back. */
export type Expression =
  | 'neutral'
  | 'happy'
  | 'excited'
  | 'surprised'
  | 'giggle'
  | 'yuck'
  | 'worried'
  | 'sleepy';

const DRAWN: Record<Expression, 'neutral' | 'happy' | 'yuck'> = {
  neutral: 'neutral',
  happy: 'happy',
  excited: 'happy',
  surprised: 'neutral',
  giggle: 'happy',
  yuck: 'yuck',
  worried: 'neutral',
  sleepy: 'neutral',
};

/** Drawn in head-local coordinates: centre (0, 0), radius MASCOT.headR. */
export class PlaceholderFace {
  readonly el: SVGGElement;
  /** Middle of the mouth, head-local. Bottles pour here. */
  readonly mouth = { x: 0, y: 21 };
  private expression: Expression = 'neutral';
  private open = 0;

  constructor() {
    const R = MASCOT.headR;
    const { skin, ink } = BODY_COLORS;
    this.el = document.createElementNS(SVG_NS, 'g');
    this.el.setAttribute('class', 'face face--placeholder');
    this.el.innerHTML = `
      <circle cy="5" r="${R + 6}" fill="rgba(58,46,63,0.16)"/>
      <circle r="${R + 6}" fill="#ffffff"/>
      <circle r="${R}" fill="${skin}"/>
      <path d="M${-R} -6 C${-R} ${-R - 14} ${R} ${-R - 14} ${R} -6 C${R * 0.6} -26 ${R * 0.2} -30 0 -26 C-12 -40 ${-R * 0.7} -24 ${-R} -6 Z" fill="#7A5236"/>
      <path d="M-6 ${-R + 2} q10 -14 20 -4" fill="none" stroke="#7A5236" stroke-width="6" stroke-linecap="round"/>
      <g class="eyes eyes--open">
        <circle cx="-17" cy="0" r="6.5" fill="${ink}"/>
        <circle cx="17" cy="0" r="6.5" fill="${ink}"/>
        <circle cx="-15" cy="-2.5" r="2.3" fill="#fff"/>
        <circle cx="19" cy="-2.5" r="2.3" fill="#fff"/>
      </g>
      <g class="eyes eyes--squint" fill="none" stroke="${ink}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">
        <path d="M-23 -6 L-13 0 L-23 6"/>
        <path d="M23 -6 L13 0 L23 6"/>
      </g>
      <path class="mouth mouth--neutral" d="M-10 17 Q0 27 10 17" fill="none" stroke="${ink}" stroke-width="4" stroke-linecap="round"/>
      <path class="mouth mouth--happy" d="M-12 15 Q0 33 12 15 Z" fill="#B83A4B" stroke="${ink}" stroke-width="3.5" stroke-linejoin="round"/>
      <path class="mouth mouth--yuck" d="M-12 21 q3 -5 6 0 t6 0 t6 0 t6 0" fill="none" stroke="${ink}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
      <g class="mouth mouth--open">
        <ellipse cx="0" cy="21" rx="9" ry="10" fill="#8E2C3C" stroke="${ink}" stroke-width="3.5"/>
        <ellipse cx="0" cy="26" rx="5.5" ry="3.5" fill="#F08A9C"/>
      </g>`;
    this.render();
  }

  setExpression(e: Expression): void {
    this.expression = e;
    this.render();
  }

  /** 0..1. The placeholder only has shut and open; M4 drives a hinged mouth flap. */
  setMouthOpen(v: number): void {
    this.open = v;
    this.render();
  }

  private render(): void {
    const drawn = DRAWN[this.expression];
    const open = this.open > 0.3;
    const show = (sel: string, on: boolean) =>
      this.el.querySelector(sel)?.setAttribute('visibility', on ? 'visible' : 'hidden');
    show('.eyes--open', drawn !== 'yuck');
    show('.eyes--squint', drawn === 'yuck');
    show('.mouth--neutral', !open && drawn === 'neutral');
    show('.mouth--happy', !open && drawn === 'happy');
    show('.mouth--yuck', !open && drawn === 'yuck');
    show('.mouth--open', open);
  }
}
