// Bottles (SVG) + select / pour / feed / illegal-move / complete animations (§6.3).
import { ANIM, LAYOUT } from '../config';
import { isComplete } from '../core/rules';
import type { LevelDef, LevelState } from '../core/types';
import type { Palette } from '../data/palettes';
import { EASE_BACK, EASE_IN_OUT, EASE_OUT, play } from './anim';

const SVG_NS = 'http://www.w3.org/2000/svg';

// Bottle drawing, in a 64 × 220 viewBox.
const VB_W = 64;
const VB_H = 220;
const UNIT_H = 44;
const WATER_BOTTOM = 206; // y of the bottom of unit 0 (the clip rounds it off)
const MOUTH_Y = 12;
/** Space under each bottle (the .bottle hit area's bottom padding in main.css). */
const BOTTOM_PAD = 6; // y of the mouth (rotation pivot while pouring)
const INNER_CLIP = 'M12 26 V182 A20 20 0 0 0 52 182 V26 Z';
const GLASS = 'M8 18 V182 A24 24 0 0 0 56 182 V18';

let uid = 0;

interface BottleView {
  hit: HTMLDivElement;
  svg: SVGSVGElement;
  water: SVGGElement;
  cap: SVGGElement;
  sparkle: SVGGElement;
  lift: Animation | null;
}

/** A point on screen where water lands. */
export interface PourTarget {
  /** x of the stream. */
  x: number;
  /** y where the source's mouth should sit. */
  mouthY: number;
  /** y where the stream ends (top of the water / bottom of the opening). */
  landY: number;
}

export class Board {
  readonly el: HTMLDivElement;
  private views: BottleView[] = [];
  private rows: HTMLDivElement[] = [];
  private readonly overlay: HTMLDivElement;
  private bottleW = 56;

  constructor(
    private def: LevelDef,
    private palette: Palette,
    overlay: HTMLDivElement,
  ) {
    this.overlay = overlay;
    this.el = document.createElement('div');
    this.el.className = 'board';
    this.build();
  }

  private build(): void {
    const n = this.def.bottles.length;
    const counts = n <= LAYOUT.maxPerRow ? [n] : [Math.ceil(n / 2), Math.floor(n / 2)];
    let i = 0;
    for (const count of counts) {
      const row = document.createElement('div');
      row.className = 'board__row';
      for (let k = 0; k < count; k++, i++) {
        const v = this.makeBottle(i);
        this.views.push(v);
        row.append(v.hit);
      }
      this.rows.push(row);
    }
    this.el.replaceChildren(...this.rows);
  }

  private makeBottle(i: number): BottleView {
    const id = `b${uid++}`;
    const hit = document.createElement('div');
    hit.className = 'bottle';
    hit.dataset.bottle = String(i);
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${VB_W} ${VB_H}`);
    svg.setAttribute('class', 'bottle__svg');
    svg.innerHTML = `
      <defs><clipPath id="${id}"><path d="${INNER_CLIP}"/></clipPath></defs>
      <path d="${GLASS} Z" fill="rgba(255,255,255,0.45)"/>
      <g clip-path="url(#${id})"><g class="bottle__water"></g></g>
      <path d="M16 34 V170" stroke="rgba(255,255,255,0.7)" stroke-width="4" stroke-linecap="round" fill="none"/>
      <path d="${GLASS}" stroke="#ffffff" stroke-width="4" fill="none" stroke-linejoin="round"/>
      <path d="${GLASS}" stroke="rgba(58,46,63,0.35)" stroke-width="1.5" fill="none"/>
      <rect x="4" y="10" width="56" height="10" rx="5" fill="#ffffff" stroke="rgba(58,46,63,0.35)" stroke-width="1.5"/>
      <g class="bottle__cap" visibility="hidden">
        <rect x="6" y="0" width="52" height="18" rx="6" fill="#F27DB5" stroke="#ffffff" stroke-width="3"/>
        <rect x="14" y="4" width="14" height="4" rx="2" fill="rgba(255,255,255,0.6)"/>
      </g>
      <g class="bottle__sparkle" visibility="hidden">
        <path d="M32 -8 L36 4 L48 8 L36 12 L32 24 L28 12 L16 8 L28 4 Z" fill="#FFF6B0" stroke="#ffffff" stroke-width="1.5"/>
      </g>`;
    hit.append(svg);
    return {
      hit,
      svg,
      water: svg.querySelector('.bottle__water') as SVGGElement,
      cap: svg.querySelector('.bottle__cap') as SVGGElement,
      sparkle: svg.querySelector('.bottle__sparkle') as SVGGElement,
      lift: null,
    };
  }

  /** Bottle box metrics for a zone width: per-row count, gap, room for the lift. */
  private metrics(width: number): { perRow: number; gap: number; padTop: number; byWidth: number } {
    const perRow = Math.max(...this.rows.map((r) => r.childElementCount));
    const gap = Math.max(6, Math.min(16, width * 0.03));
    const padTop = ANIM.selectLiftPx + 8;
    const byWidth = (width - 32 - gap * (perRow - 1)) / perRow;
    return { perRow, gap, padTop, byWidth };
  }

  /** Height the bottles need at this width, with bottles as big as the width allows. */
  naturalHeight(width: number): number {
    const { padTop, byWidth } = this.metrics(width);
    const w = Math.max(24, Math.min(byWidth, LAYOUT.maxBottleWidth));
    return this.rows.length * ((w * VB_H) / VB_W + padTop + BOTTOM_PAD);
  }

  /** Size bottles to fit the board zone (§6.2: up to 6 per row; bottles scale to fit). */
  layout(width: number, height: number): void {
    const { gap, padTop, byWidth } = this.metrics(width);
    const rowH = height / this.rows.length - padTop - BOTTOM_PAD;
    const byHeight = (rowH * VB_W) / VB_H;
    this.bottleW = Math.max(24, Math.min(byWidth, byHeight, LAYOUT.maxBottleWidth));
    this.el.style.setProperty('--bottle-w', `${this.bottleW}px`);
    this.el.style.setProperty('--bottle-gap', `${gap}px`);
    this.el.style.setProperty('--bottle-pad', `${padTop}px`);
  }

  render(state: LevelState): void {
    state.bottles.forEach((_, i) => this.renderBottle(i, state));
  }

  renderBottle(i: number, state: LevelState): void {
    const v = this.views[i];
    const bottle = state.bottles[i];
    let html = '';
    bottle.forEach((c, k) => {
      const y = WATER_BOTTOM - (k + 1) * UNIT_H;
      // Overlap units by 1px so no seam shows between same-coloured layers.
      html += `<rect class="unit" x="0" y="${y - 0.5}" width="${VB_W}" height="${UNIT_H + 1}" fill="${this.hex(c)}"/>`;
    });
    v.water.innerHTML = html;
    const done = isComplete(bottle, this.def);
    v.cap.setAttribute('visibility', done ? 'visible' : 'hidden');
    v.hit.classList.toggle('is-complete', done);
  }

  hex(c: number): string {
    return this.palette.colors[c]?.hex ?? '#999';
  }

  // ---------- selection ----------

  setLifted(i: number, lifted: boolean): void {
    const v = this.views[i];
    if (!v) return;
    v.hit.classList.toggle('is-selected', lifted);
    const from = v.lift ? getComputedStyle(v.svg).transform : 'none';
    v.lift?.cancel();
    v.lift = v.svg.animate(
      [{ transform: from === 'none' ? 'translateY(0px)' : from }, { transform: `translateY(${lifted ? -ANIM.selectLiftPx : 0}px)` }],
      { duration: ANIM.selectMs, easing: EASE_OUT, fill: 'forwards' },
    );
    if (!lifted) {
      const a = v.lift;
      a.finished.then(() => {
        if (v.lift === a) {
          a.cancel();
          v.lift = null;
        }
      }, () => undefined);
    }
  }

  // ---------- geometry ----------

  /** Bottle box on screen, ignoring the lift. */
  private restRect(i: number): DOMRect {
    const v = this.views[i];
    const r = v.svg.getBoundingClientRect();
    if (!v.lift) return r;
    // Remove the current lift (translateY only) from the measured box.
    const m = new DOMMatrixReadOnly(getComputedStyle(v.svg).transform);
    return new DOMRect(r.x - m.e, r.y - m.f, r.width, r.height);
  }

  /** Where a pour into bottle `i` should aim, given its current fill. */
  pourTarget(i: number, fillAfter: number): PourTarget {
    const r = this.restRect(i);
    const s = r.height / VB_H;
    return {
      x: r.x + r.width / 2,
      mouthY: r.y - r.height * 0.08,
      landY: r.y + (WATER_BOTTOM - fillAfter * UNIT_H) * s,
    };
  }

  // ---------- animations ----------

  /**
   * Move bottle `from` so its mouth sits over `target`, tilt it, run a stream, call
   * `onStream` (which changes the state and re-renders), then return it.
   */
  async pourTo(
    from: number,
    target: PourTarget,
    color: string,
    count: number,
    opts: { moveMs: number; streamMs: number; returnMs: number; tiltDeg: number; arc: number },
    onStream: () => void,
  ): Promise<void> {
    const v = this.views[from];
    const r = this.restRect(from);
    const s = r.height / VB_H;
    const mouthX = r.x + r.width / 2;
    const mouthY = r.y + MOUTH_Y * s;
    // Tilt toward the target: clockwise when the target is to the right.
    const side = target.x >= mouthX ? 1 : -1;
    const angle = side * opts.tiltDeg;
    const dx = target.x - mouthX;
    const dy = target.mouthY - mouthY;
    const lift = v.lift ? -ANIM.selectLiftPx : 0;

    v.lift?.cancel();
    v.lift = null;
    v.hit.classList.remove('is-selected');
    v.hit.classList.add('is-moving');
    v.svg.style.transformOrigin = `50% ${(MOUTH_Y / VB_H) * 100}%`;

    const rest = `translate(0px, ${lift}px) rotate(0deg)`;
    const there = `translate(${dx}px, ${dy}px) rotate(${angle}deg)`;
    const go: Keyframe[] = [{ transform: rest }];
    if (opts.arc) {
      go.push({ transform: `translate(${dx * 0.5}px, ${Math.min(dy, 0) - opts.arc}px) rotate(${angle * 0.4}deg)`, offset: 0.55 });
    }
    go.push({ transform: there });
    await play(v.svg, go, { duration: opts.moveMs, easing: EASE_IN_OUT, fill: 'forwards' });

    // Stream from the mouth down to the landing point.
    const stream = document.createElement('div');
    stream.className = 'stream';
    const w = Math.max(4, r.width * 0.14);
    const h = Math.max(0, target.landY - target.mouthY);
    Object.assign(stream.style, {
      left: `${target.x - w / 2}px`,
      top: `${target.mouthY}px`,
      width: `${w}px`,
      height: `${h}px`,
      background: color,
    });
    this.overlay.append(stream);
    const third = opts.streamMs / 3;
    stream.animate([{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }], {
      duration: third,
      easing: EASE_OUT,
      fill: 'forwards',
    });
    // Source loses its top units while the stream runs.
    const units = Array.from(v.water.querySelectorAll<SVGRectElement>('.unit')).slice(-count);
    units.forEach((u) => {
      u.style.transformBox = 'fill-box';
      u.style.transformOrigin = '50% 0%';
      u.animate([{ transform: 'scaleY(1)' }, { transform: 'scaleY(0)' }], {
        duration: opts.streamMs,
        easing: 'linear',
        fill: 'forwards',
      });
    });
    onStream();
    await new Promise((res) => setTimeout(res, third * 2));
    stream.style.transformOrigin = '50% 100%';
    await play(stream, [{ transform: 'scaleY(1)' }, { transform: 'scaleY(0)' }], {
      duration: third,
      easing: 'ease-in',
      fill: 'forwards',
    });
    stream.remove();

    await play(v.svg, [{ transform: there }, { transform: 'translate(0px, 0px) rotate(0deg)' }], {
      duration: opts.returnMs,
      easing: EASE_IN_OUT,
    });
    v.svg.getAnimations().forEach((a) => a.cancel());
    v.hit.classList.remove('is-moving');
  }

  /** New units in bottle `i` (indices from..to-1) rise in from the bottom. */
  growUnits(i: number, fromIndex: number, ms: number): void {
    const units = Array.from(this.views[i].water.querySelectorAll<SVGRectElement>('.unit')).slice(fromIndex);
    units.forEach((u, k) => {
      u.style.transformBox = 'fill-box';
      u.style.transformOrigin = '50% 100%';
      u.animate([{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }], {
        duration: ms / units.length,
        delay: (k * ms) / units.length,
        easing: 'linear',
        fill: 'backwards',
      });
    });
  }

  /** Illegal move: the target shakes side to side. */
  shake(i: number): Promise<unknown> {
    const v = this.views[i];
    return play(
      v.svg,
      [
        { transform: 'translateX(0px)' },
        { transform: 'translateX(-6px)' },
        { transform: 'translateX(6px)' },
        { transform: 'translateX(-4px)' },
        { transform: 'translateX(3px)' },
        { transform: 'translateX(0px)' },
      ],
      { duration: ANIM.shakeMs, easing: 'linear', composite: 'add' },
    );
  }

  /** Bottle complete: cap drops on, sparkle. */
  playComplete(i: number): void {
    const v = this.views[i];
    v.cap.setAttribute('visibility', 'visible');
    v.cap.animate([{ transform: 'translateY(-40px)', opacity: 0 }, { transform: 'translateY(0px)', opacity: 1 }], {
      duration: ANIM.completeMs * 0.6,
      easing: EASE_BACK,
    });
    v.sparkle.setAttribute('visibility', 'visible');
    v.sparkle.style.transformBox = 'fill-box';
    v.sparkle.style.transformOrigin = '50% 50%';
    play(
      v.sparkle,
      [
        { transform: 'scale(0) rotate(0deg)', opacity: 1 },
        { transform: 'scale(1.3) rotate(45deg)', opacity: 1, offset: 0.6 },
        { transform: 'scale(0.2) rotate(90deg)', opacity: 0 },
      ],
      { duration: ANIM.completeMs, delay: ANIM.completeMs * 0.3, easing: 'ease-out', fill: 'backwards' },
    ).then(() => v.sparkle.setAttribute('visibility', 'hidden'));
  }
}
