// Little Lukas: body + head + cosmetic slots, driven by one animation loop (§5.1, §5.2).
// Role for the game screen: `el` (hit target, `data-mascot`), setFill, refuse, mouthTarget,
// drinkStart / drinkEnd.
import { ANIM, MASCOT, MASCOT_NAME } from '../../config';
import { criticalDamping, Spring } from '../anim';
import type { PourTarget } from '../board';
import { bodyGeometry, BodyView, type BodyGeometry } from './body';
import { PlaceholderFace, type Expression } from './face';

const SVG_NS = 'http://www.w3.org/2000/svg';
const TAU = Math.PI * 2;
let nextUid = 0;

function g(cls: string): SVGGElement {
  const el = document.createElementNS(SVG_NS, 'g');
  el.setAttribute('class', cls);
  return el;
}

export interface MascotSlots {
  /** Head-local, centre (0, 0): the face (placeholder now, photo in M4). */
  face: SVGGElement;
  /** Under the chin, on the body's centre line (bow tie, scarf). */
  neck: SVGGElement;
  /** Head-local, origin on the eye line. */
  glasses: SVGGElement;
  /** Head-local, origin at the top of the head. */
  hat: SVGGElement;
}

export class Mascot {
  readonly el: SVGSVGElement;
  /** Anchor groups for cosmetics (M7) and the face (M4). Draw into them in local coordinates. */
  readonly slots: MascotSlots;

  private readonly body: BodyView;
  private readonly face: PlaceholderFace;
  private readonly sway: SVGGElement;
  private readonly torso: SVGGElement;
  private readonly neckPos: SVGGElement;
  private readonly headPos: SVGGElement;
  private readonly blush: SVGGElement;
  private readonly spring = new Spring(0, MASCOT.spring);
  private readonly reducedMotion: boolean;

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

  constructor(color: string) {
    const uid = `mascot${nextUid++}`;
    this.reducedMotion =
      typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

    this.el = document.createElementNS(SVG_NS, 'svg');
    this.el.setAttribute('viewBox', `0 0 ${MASCOT.viewBox} ${MASCOT.viewBox}`);
    this.el.setAttribute('class', 'mascot');
    this.el.setAttribute('role', 'img');
    this.el.setAttribute('aria-label', MASCOT_NAME);
    this.el.dataset.mascot = '1';

    // Back to front (§5.1): feet, arms, body with shirt, exposed belly, belly button,
    // neck cosmetic, head, glasses cosmetic, hat cosmetic.
    this.body = new BodyView(uid, color);
    this.face = new PlaceholderFace();
    this.sway = g('mascot__sway');
    this.torso = g('mascot__torso');
    this.torso.append(this.body.torso);
    this.neckPos = g('mascot__neck-pos');
    const neck = g('slot slot--neck');
    this.neckPos.append(neck);

    this.headPos = g('mascot__head-pos');
    const faceSlot = g('slot slot--face');
    faceSlot.append(this.face.el);
    this.blush = g('mascot__blush');
    this.blush.innerHTML = `
      <ellipse cx="-31" cy="13" rx="9.5" ry="6.5" fill="#F27DB5"/>
      <ellipse cx="31" cy="13" rx="9.5" ry="6.5" fill="#F27DB5"/>`;
    const glasses = g('slot slot--glasses');
    glasses.setAttribute('transform', 'translate(0 0)');
    const hat = g('slot slot--hat');
    hat.setAttribute('transform', `translate(0 ${-MASCOT.headR})`);
    this.headPos.append(faceSlot, this.blush, glasses, hat);

    this.sway.append(this.body.feet, this.torso, this.neckPos, this.headPos);
    this.el.append(this.body.shadow, this.sway);
    this.slots = { face: faceSlot, neck, glasses, hat };

    this.render(performance.now());
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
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

  /** A bottle is on its way to his mouth: happy face, mouth held open. */
  drinkStart(): void {
    this.drinking = true;
    this.setFace('happy');
    this.face.setMouthOpen(1);
  }

  drinkEnd(): void {
    this.drinking = false;
    this.face.setMouthOpen(0);
    this.setFace('neutral');
  }

  /** Wrong colour (§3.3): yuck face and a small head shake. */
  refuse(): Promise<void> {
    this.shakeAt = performance.now();
    this.setFace('yuck', ANIM.yuckMs);
    this.ensureLoop();
    return new Promise((res) => setTimeout(res, ANIM.refuseMs));
  }

  /** Where a bottle should pour into him (screen coordinates). */
  mouthTarget(): PourTarget {
    // The viewBox is fitted (meet) and centred inside the element box.
    const r = this.el.getBoundingClientRect();
    const vb = MASCOT.viewBox;
    const s = Math.min(r.width, r.height) / vb;
    const ox = r.x + (r.width - vb * s) / 2;
    const oy = r.y + (r.height - vb * s) / 2;
    const mx = this.geo.headCx + this.face.mouth.x;
    const my = this.geo.headCy + this.face.mouth.y;
    return { x: ox + mx * s, mouthY: oy + (my - 16) * s, landY: oy + (my + 2) * s };
  }

  private setFace(e: Expression, holdMs = 0): void {
    clearTimeout(this.faceTimer);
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
    const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    if (this.spring.step(dt)) this.dirty = true;
    this.render(now, dt);
    this.raf = requestAnimationFrame(this.frame);
  };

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
      ? 1 + M.boingAmp * Math.exp(-4 * bp) * Math.sin(bp * Math.PI * 2.5) * (1 - bp)
      : 1;
    if (this.dirty || boinging || bp < 1.2) {
      this.geo = bodyGeometry(this.spring.value);
      this.body.update(this.geo, buttonScale);
      this.blush.setAttribute('opacity', this.geo.blush.toFixed(2));
      this.dirty = false;
    }
    const geo = this.geo;
    const gy = M.groundY;

    // Idle breathing: scaleY 1.00 → 1.02 over 3 s, from the ground up.
    const breath = (M.breathScale * (1 - Math.cos((TAU * now) / M.breathMs))) / 2;
    this.torso.setAttribute(
      'transform',
      `translate(0 ${gy}) scale(1 ${(1 + breath).toFixed(4)}) translate(0 ${-gy})`,
    );
    const rise = breath * (gy - geo.top); // how far the top of the body moved up
    const bob = M.headBobPx * Math.sin((TAU * now) / M.breathMs - 0.9);

    // Refusal head shake: a few quick turns that die away, pivoting under the chin.
    const sp = (now - this.shakeAt) / ANIM.refuseMs;
    const shake = sp >= 0 && sp < 1 ? M.refuseDeg * Math.sin(sp * TAU * 2) * (1 - sp) : 0;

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
    this.sway.setAttribute('transform', `rotate(${sway.toFixed(3)} ${geo.cx} ${gy})`);
  }
}
