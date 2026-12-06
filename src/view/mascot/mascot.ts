// Little Lukas: body + head + cosmetic slots, driven by one animation loop (§5.1, §5.2).
// Role for the game screen: `el` (hit target, `data-mascot`), setFill, refuse, mouthTarget,
// drinkStart / drinkEnd; for speech (M4): express, flap, headBox; M5: poke (belly hit area
// is the element with `data-belly`).
import { ANIM, MASCOT, MASCOT_NAME, POKE, SPEECH } from '../../config';
import { FACE_ANCHORS } from '../../data/faces';
import { criticalDamping, Spring } from '../anim';
import type { PourTarget } from '../board';
import { pokeSquash } from '../poke';
import { happyWobble } from '../wobble';
import { bodyGeometry, BodyView, type BodyGeometry } from './body';
import { drawCosmetics } from './cosmetics';
import { Face, type Expression } from './face';
import type { Equipped } from '../../data/catalog';

const SVG_NS = 'http://www.w3.org/2000/svg';
const TAU = Math.PI * 2;
let nextUid = 0;

function g(cls: string): SVGGElement {
  const el = document.createElementNS(SVG_NS, 'g');
  el.setAttribute('class', cls);
  return el;
}

export interface MascotSlots {
  /** Head-local, centre (0, 0): the photo face (see face.ts / data/faces.ts FACE_BOX). */
  face: SVGGElement;
  /** Under the chin, on the body's centre line (bow tie, scarf). */
  neck: SVGGElement;
  /** Head-local, origin on the photo's eye line (FACE_ANCHORS.eyeY). */
  glasses: SVGGElement;
  /** Head-local, origin at the top of the photo head (FACE_ANCHORS.topY). */
  hat: SVGGElement;
}

export class Mascot {
  readonly el: SVGSVGElement;
  /** Anchor groups for cosmetics (M7) and the face (M4). Draw into them in local coordinates. */
  readonly slots: MascotSlots;

  private readonly body: BodyView;
  private readonly face: Face;
  private readonly sway: SVGGElement;
  private readonly torso: SVGGElement;
  private readonly neckPos: SVGGElement;
  private readonly headPos: SVGGElement;
  /** Glasses + hat: they follow the face's hinged top piece. */
  private readonly headTop: SVGGElement;
  private headTopTransform = '';
  private readonly spring = new Spring(0, MASCOT.spring);
  private readonly reducedMotion: boolean;
  /** 1, or 0.5 with prefers-reduced-motion (smaller boing and head shake, §10). */
  private readonly motion: number;

  private fillTarget = 0;
  private geo: BodyGeometry = bodyGeometry(0);
  private dirty = true;
  private boingPending = false;
  private boingAt = -Infinity;
  private shakeAt = -Infinity;
  private swayAmp = 0;
  private last = 0;
  private raf = 0;
  private wasConnected = false;
  private expression: Expression = 'neutral';
  private drinking = false;
  private faceTimer = 0;
  /** Mouth sync: last letter time (mouthOpen jumps to 1 and eases back to 0). */
  private flapAt = -Infinity;
  /** Poke squash: when, and the fill at that moment (fuller = bigger, slower jiggle). */
  private pokeAt = -Infinity;
  private pokeFill = 0;
  private pokeTimer = 0;
  /** Level complete: happy wobble start time (§6.4). */
  private wobbleAt = -Infinity;

  constructor(color: string) {
    const uid = `mascot${nextUid++}`;
    this.reducedMotion =
      typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.motion = this.reducedMotion ? 0.5 : 1;

    this.el = document.createElementNS(SVG_NS, 'svg');
    this.el.setAttribute('viewBox', `0 0 ${MASCOT.viewBox} ${MASCOT.viewBox}`);
    this.el.setAttribute('class', 'mascot');
    this.el.setAttribute('role', 'img');
    this.el.setAttribute('aria-label', MASCOT_NAME);
    this.el.dataset.mascot = '1';

    // Back to front (§5.1): feet, arms, body with shirt, exposed belly, belly button,
    // neck cosmetic, head, glasses cosmetic, hat cosmetic.
    this.body = new BodyView(uid, color);
    this.face = new Face();
    this.sway = g('mascot__sway');
    this.torso = g('mascot__torso');
    this.torso.append(this.body.torso);
    this.neckPos = g('mascot__neck-pos');
    const neck = g('slot slot--neck');
    this.neckPos.append(neck);

    this.headPos = g('mascot__head-pos');
    const faceSlot = g('slot slot--face');
    faceSlot.append(this.face.el);
    // The cheek blush is part of the face (it rides on the mouth flap's top piece).
    const glasses = g('slot slot--glasses');
    glasses.setAttribute('transform', `translate(0 ${this.face.toHead(0.5, FACE_ANCHORS.eyeY).y})`);
    const hat = g('slot slot--hat');
    hat.setAttribute('transform', `translate(0 ${this.face.toHead(0.5, FACE_ANCHORS.topY).y})`);
    this.headTop = g('mascot__head-top');
    this.headTop.append(glasses, hat);
    this.headPos.append(faceSlot, this.headTop);

    this.sway.append(this.body.feet, this.torso, this.neckPos, this.headPos);
    this.el.append(this.body.shadow, this.sway);
    this.slots = { face: faceSlot, neck, glasses, hat };

    this.render(performance.now());
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  /** Show these cosmetics (hat, glasses, neck); anything not listed is taken off. */
  setCosmetics(eq: Partial<Equipped>): void {
    drawCosmetics(this.slots, eq);
  }

  /** Current belly value (follows the fill with a spring). */
  get bellyT(): number {
    return this.spring.value;
  }

  /** fill = drunk / drinkUnits (0..1). Grows with a springy overshoot; shrinks plainly (undo). */
  setFill(t: number, animate = true): void {
    const prev = this.fillTarget;
    this.fillTarget = t;
    if (!animate) {
      this.spring.snap(t);
      this.boingPending = false;
      this.dirty = true;
      this.ensureLoop();
      return;
    }
    const growing = t > this.spring.value;
    this.spring.opts.damping = growing
      ? MASCOT.spring.damping
      : criticalDamping(MASCOT.spring.stiffness);
    this.spring.target = t;
    this.boingPending = t >= 1 && prev < 1;
    this.ensureLoop();
  }

  /** The shirt always shows the level's drink colour. */
  setShirtColor(hex: string): void {
    this.body.setColor(hex);
  }

  /** Resolves once every face is loaded and baked. */
  get ready(): Promise<void> {
    return this.face.ready;
  }

  /** A bottle is on its way to his mouth: happy face, mouth held open. */
  drinkStart(): void {
    this.drinking = true;
    this.setFace('happy');
    this.ensureLoop();
  }

  drinkEnd(): void {
    this.drinking = false;
    this.setFace('neutral');
  }

  /** Show an expression for a while (then back to neutral, or happy while drinking). */
  express(e: Expression, holdMs: number): void {
    this.setFace(e, holdMs);
  }

  /** Mouth sync (§5.5): open the mouth fully; it eases shut over SPEECH.flapCloseMs. */
  flap(): void {
    this.flapAt = performance.now();
    this.ensureLoop();
  }

  /** The head's box in screen coordinates (for the speech bubble). */
  headBox(): DOMRect {
    const tl = this.face.toHead(FACE_ANCHORS.headLeft, FACE_ANCHORS.topY);
    const br = this.face.toHead(1 - FACE_ANCHORS.headLeft, FACE_ANCHORS.chinY);
    const a = this.toScreen(this.geo.headCx + tl.x, this.geo.headCy + tl.y);
    const b = this.toScreen(this.geo.headCx + br.x, this.geo.headCy + br.y);
    return new DOMRect(a.x, a.y, b.x - a.x, b.y - a.y);
  }

  /**
   * Belly poked (§5.6): squash and jiggle (bigger and slower when fuller), surprised face for
   * 600 ms, then giggle for 1 s. Sound and speech are up to the caller.
   */
  poke(): void {
    this.pokeAt = performance.now();
    this.pokeFill = Math.min(1, Math.max(0, this.fillTarget));
    clearTimeout(this.pokeTimer);
    this.setFace('surprised');
    this.pokeTimer = window.setTimeout(() => {
      if (this.expression === 'surprised') this.setFace('giggle', POKE.giggleMs);
    }, POKE.surprisedMs);
    this.ensureLoop();
  }

  /**
   * Level complete (§6.4): excited face (held until the next level) and a happy wobble,
   * the belly swaying side to side with two small bounces.
   */
  celebrate(): void {
    this.wobbleAt = performance.now();
    this.setFace('excited');
    this.ensureLoop();
  }

  /** Wrong colour (§3.3): yuck face and a small head shake. */
  refuse(): Promise<void> {
    this.shakeAt = performance.now();
    this.setFace('yuck', ANIM.yuckMs);
    this.ensureLoop();
    return new Promise((res) => setTimeout(res, ANIM.refuseMs));
  }

  /** viewBox units → screen coordinates (ignores the small idle transforms). */
  private toScreen(x: number, y: number): { x: number; y: number; s: number } {
    // The viewBox is fitted (meet) and centred inside the element box.
    const r = this.el.getBoundingClientRect();
    const vb = MASCOT.viewBox;
    const s = Math.min(r.width, r.height) / vb;
    const ox = r.x + (r.width - vb * s) / 2;
    const oy = r.y + (r.height - vb * s) / 2;
    return { x: ox + x * s, y: oy + y * s, s };
  }

  /** Where a bottle should pour into him (screen coordinates). */
  mouthTarget(): PourTarget {
    const m = this.face.mouth;
    const p = this.toScreen(this.geo.headCx + m.x, this.geo.headCy + m.y);
    return { x: p.x, mouthY: p.y - 16 * p.s, landY: p.y + 2 * p.s };
  }

  private setFace(e: Expression, holdMs = 0): void {
    clearTimeout(this.faceTimer);
    if (e !== 'surprised') clearTimeout(this.pokeTimer);
    this.expression = e;
    this.face.setExpression(e);
    if (holdMs > 0) {
      this.faceTimer = window.setTimeout(() => {
        if (this.expression === e) this.setFace(this.drinking ? 'happy' : 'neutral');
      }, holdMs);
    }
  }

  private ensureLoop(): void {
    if (this.raf) return;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  private readonly frame = (now: number): void => {
    // Stop for good once the screen that held him is gone.
    if (this.el.isConnected) this.wasConnected = true;
    else if (this.wasConnected) {
      this.raf = 0;
      return;
    }
    // Performance (§6.3, M8): when only the slow breathing is moving, ~30 fps is plenty and
    // halves the work while he just stands there; anything lively runs every frame.
    if (this.calm(now) && now - this.last < MASCOT.calmFrameMs) {
      this.raf = requestAnimationFrame(this.frame);
      return;
    }
    const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    if (this.spring.step(dt)) this.dirty = true;
    this.render(now, dt);
    this.raf = requestAnimationFrame(this.frame);
  };

  /** Nothing but breathing and the head bob is moving right now. */
  private calm(now: number): boolean {
    const recent = Math.max(this.pokeAt, this.flapAt, this.shakeAt, this.wobbleAt, this.boingAt);
    return (
      !this.dirty &&
      this.spring.atRest &&
      !this.drinking &&
      !this.boingPending &&
      this.swayAmp === 0 &&
      this.fillTarget < 1 &&
      now - recent > 2500
    );
  }

  private render(now: number, dt = 0): void {
    const M = MASCOT;
    // Belly button "boing" once he is (nearly) full.
    if (this.boingPending && this.spring.value >= 0.97) {
      this.boingPending = false;
      this.boingAt = now;
    }
    const bp = (now - this.boingAt) / M.boingMs;
    const boinging = bp >= 0 && bp < 1;
    const buttonScale = boinging
      ? 1 + M.boingAmp * this.motion * Math.exp(-4 * bp) * Math.sin(bp * Math.PI * 2.5) * (1 - bp)
      : 1;
    if (this.dirty || boinging || bp < 1.2) {
      this.geo = bodyGeometry(this.spring.value);
      this.body.update(this.geo, buttonScale);
      this.face.setBlush(this.geo.blush);
      this.dirty = false;
    }
    const geo = this.geo;
    const gy = M.groundY;

    // Mouth: held open while drinking; otherwise each letter flaps it (§5.5 mouth sync).
    const fp = (now - this.flapAt) / SPEECH.flapCloseMs;
    const flap = fp >= 0 && fp < 1 ? (1 - fp) * (1 - fp) : 0;
    this.face.setMouthOpen(this.drinking ? 1 : Math.round(flap * 100) / 100);
    const top = this.face.topTransform();
    if (top !== this.headTopTransform) {
      this.headTopTransform = top;
      this.headTop.setAttribute('transform', top);
    }

    // Idle breathing: scaleY 1.00 → 1.02 over 3 s, from the ground up; times the poke squash.
    const breath = (M.breathScale * (1 - Math.cos((TAU * now) / M.breathMs))) / 2;
    const squash = pokeSquash(now - this.pokeAt, this.pokeFill, this.reducedMotion);
    const sy = (1 + breath) * squash.sy;
    this.torso.setAttribute(
      'transform',
      `translate(${geo.cx} ${gy}) scale(${squash.sx.toFixed(4)} ${sy.toFixed(4)}) translate(${-geo.cx} ${-gy})`,
    );
    const rise = (sy - 1) * (gy - geo.top); // how far the top of the body moved up
    const bob = M.headBobPx * Math.sin((TAU * now) / M.breathMs - 0.9);

    // Refusal head shake: a few quick turns that die away, pivoting under the chin.
    const sp = (now - this.shakeAt) / ANIM.refuseMs;
    const shake = sp >= 0 && sp < 1 ? M.refuseDeg * this.motion * Math.sin(sp * TAU * 2) * (1 - sp) : 0;

    this.headPos.setAttribute(
      'transform',
      `translate(${geo.headCx} ${(geo.headCy - rise + bob).toFixed(2)}) rotate(${shake.toFixed(2)} 0 ${M.headR * 0.8})`,
    );
    this.neckPos.setAttribute('transform', `translate(${geo.cx} ${(geo.neckY - rise).toFixed(2)})`);

    // Gentle sway while full (eases in and out; none with reduced motion).
    const swayOn = this.fillTarget >= 1 && !this.reducedMotion;
    this.swayAmp += ((swayOn ? 1 : 0) - this.swayAmp) * Math.min(1, dt * 1.5);
    if (this.swayAmp < 0.001 && !swayOn) this.swayAmp = 0;
    const sway = M.swayDeg * this.swayAmp * Math.sin((TAU * now) / M.swayMs);
    // Happy wobble (§6.4) on top of the sway, pivoting at his feet.
    const wob = happyWobble(now - this.wobbleAt, this.reducedMotion);
    this.sway.setAttribute(
      'transform',
      `translate(0 ${-wob.lift}) rotate(${(sway + wob.deg).toFixed(3)} ${geo.cx} ${gy})`,
    );
  }
}
