// Face Tuner (§5.4), only with ?debug=1: shows each face large with a draggable mouth line,
// hinge point and mouth width, a "Test flap" button, and the override JSON to paste into
// src/data/faces.ts. Changes here only affect the tuner's preview.
import { playBlip } from '../audio/blips';
import { SPEECH } from '../config';
import {
  EXPRESSIONS,
  MOUTH_DEFAULTS,
  mouthParams,
  overrideFor,
  type Expression,
  type FaceSource,
  type MouthParams,
} from '../data/faces';
import { BAKE_PAD, FACE_PX, loadFile, resolve } from '../view/mascot/faceArt';
import { FaceSprite } from '../view/mascot/face';
import { typeSchedule } from '../view/speech';

const SVG_NS = 'http://www.w3.org/2000/svg';
const TEST_LINE = "Hi Vicky! I'm so thirsty for Lemon today!";

type Handle = 'line' | 'hinge' | 'left' | 'right';

function svgEl<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number> = {},
): SVGElementTagNameMap[K] {
  const e = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  return e;
}

/** Tuned values per file ("real/happy"), kept while the page is open. */
const edits = new Map<string, MouthParams>();

export function openFaceTuner(): void {
  if (document.querySelector('.tuner')) return;
  const root = document.createElement('div');
  root.className = 'tuner';
  root.innerHTML = `
    <div class="tuner__bar">
      <strong>Face Tuner</strong>
      <button type="button" class="tuner__close">Close</button>
    </div>
    <div class="tuner__faces"></div>
    <p class="tuner__file"></p>
    <div class="tuner__stage"></div>
    <div class="tuner__controls">
      <button type="button" data-t="flap">Test flap</button>
      <label>Open <input type="range" data-t="open" min="0" max="1" step="0.05" value="0"></label>
      <label>Angle <input type="range" data-t="angle" min="0" max="20" step="0.5"></label>
      <span data-t="angleVal"></span>
      <button type="button" data-t="reset">Reset</button>
    </div>
    <p class="tuner__help">Drag the red line (mouth), the blue dot (hinge) and the two green bars (mouth width). Paste the text below into <code>src/data/faces.ts</code>.</p>
    <textarea class="tuner__out" readonly rows="11" spellcheck="false"></textarea>`;
  document.body.append(root);
  // Keep taps inside the tuner away from the game underneath.
  root.addEventListener('pointerdown', (e) => e.stopPropagation());

  const q = <T extends Element>(sel: string) => root.querySelector(sel) as T;
  const facesRow = q<HTMLDivElement>('.tuner__faces');
  const fileLabel = q<HTMLParagraphElement>('.tuner__file');
  const stage = q<HTMLDivElement>('.tuner__stage');
  const out = q<HTMLTextAreaElement>('.tuner__out');
  const openInput = q<HTMLInputElement>('[data-t="open"]');
  const angleInput = q<HTMLInputElement>('[data-t="angle"]');
  const angleVal = q<HTMLSpanElement>('[data-t="angleVal"]');

  const P = BAKE_PAD;
  const svg = svgEl('svg', {
    viewBox: `${-P} ${-P} ${FACE_PX + 2 * P} ${FACE_PX + 2 * P}`,
    class: 'tuner__svg',
  });
  const spriteHost = svgEl('g');
  const overlay = svgEl('g', { class: 'tuner__overlay' });
  svg.append(spriteHost, overlay);
  stage.append(svg);

  let sprite: FaceSprite | null = null;
  let key = '';
  let source: FaceSource = 'real';
  let params: MouthParams = { ...MOUTH_DEFAULTS };
  let open = 0;
  let flapAt = -Infinity;
  let raf = 0;

  // Overlay: mouth line, mouth width bars, hinge.
  const lineHit = svgEl('line', { stroke: 'transparent', 'stroke-width': 28, 'data-h': 'line' });
  const line = svgEl('line', { stroke: '#ff2d55', 'stroke-width': 2.5, 'pointer-events': 'none' });
  const left = svgEl('rect', { width: 12, height: 56, rx: 4, fill: '#2ecc71', 'data-h': 'left' });
  const right = svgEl('rect', { width: 12, height: 56, rx: 4, fill: '#2ecc71', 'data-h': 'right' });
  const hinge = svgEl('circle', { r: 11, fill: '#3e7bfa', stroke: '#fff', 'stroke-width': 3, 'data-h': 'hinge' });
  overlay.append(lineHit, line, left, right, hinge);

  function drawOverlay(): void {
    const Y = params.mouthY * FACE_PX;
    for (const l of [line, lineHit]) {
      l.setAttribute('x1', String(-P));
      l.setAttribute('x2', String(FACE_PX + P));
      l.setAttribute('y1', String(Y));
      l.setAttribute('y2', String(Y));
    }
    left.setAttribute('x', String(params.mouthLeft * FACE_PX - 6));
    right.setAttribute('x', String(params.mouthRight * FACE_PX - 6));
    left.setAttribute('y', String(Y - 28));
    right.setAttribute('y', String(Y - 28));
    hinge.setAttribute('cx', String(params.hingeX * FACE_PX));
    hinge.setAttribute('cy', String(Y));
    angleInput.value = String(params.flapAngle);
    angleVal.textContent = `${params.flapAngle}°`;
  }

  function output(): void {
    const name = source === 'real' ? 'REAL_OVERRIDES' : 'PLACEHOLDER_OVERRIDES';
    const lines = [`export const ${name}: Partial<Record<Expression, Partial<MouthParams>>> = {`];
    for (const e of EXPRESSIONS) {
      const f = resolve(e);
      if (!f || f.source !== source || f.name !== e) continue; // only files that exist
      const p = edits.get(`${source}/${e}`) ?? mouthParams(f);
      const o = overrideFor(p);
      const body = Object.entries(o)
        .map(([k, v]) => `${k}: ${v}`)
        .join(', ');
      if (body) lines.push(`  ${e}: { ${body} },`);
    }
    lines.push('};');
    out.value = lines.join('\n');
  }

  function changed(): void {
    edits.set(key, { ...params });
    sprite?.setParams(params);
    drawOverlay();
    output();
  }

  async function select(e: Expression): Promise<void> {
    const f = resolve(e);
    for (const b of facesRow.querySelectorAll('button')) {
      b.classList.toggle('is-on', b.dataset.e === e);
    }
    if (!f) {
      fileLabel.textContent = 'No face file found.';
      return;
    }
    const art = await loadFile(f);
    if (!art) return;
    key = `${f.source}/${f.name}`;
    source = f.source;
    params = { ...(edits.get(key) ?? art.params) };
    fileLabel.textContent =
      `Showing ${f.name}.${f.source === 'real' ? 'png (photo)' : 'svg (placeholder)'}` +
      (f.name !== e ? ` — "${e}" falls back to it` : '');
    sprite = new FaceSprite(art, params);
    sprite.setOpen(open);
    sprite.setBlush(0.6);
    spriteHost.replaceChildren(sprite.el);
    drawOverlay();
    output();
  }

  for (const e of EXPRESSIONS) {
    const f = resolve(e);
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.e = e;
    b.textContent = e + (!f ? ' ✕' : f.name !== e ? ' →' : f.source === 'real' ? '' : ' (drawn)');
    b.addEventListener('click', () => void select(e));
    facesRow.append(b);
  }

  // Dragging.
  let drag: Handle | null = null;
  function toImage(ev: PointerEvent): { x: number; y: number } {
    const pt = svg.createSVGPoint();
    pt.x = ev.clientX;
    pt.y = ev.clientY;
    const m = svg.getScreenCTM();
    const p = m ? pt.matrixTransform(m.inverse()) : pt;
    const c = (v: number) => Math.min(1, Math.max(0, v / FACE_PX));
    return { x: c(p.x), y: c(p.y) };
  }
  svg.addEventListener('pointerdown', (ev) => {
    const h = (ev.target as Element).getAttribute('data-h') as Handle | null;
    if (!h) return;
    drag = h;
    svg.setPointerCapture(ev.pointerId);
    ev.preventDefault();
  });
  svg.addEventListener('pointermove', (ev) => {
    if (!drag) return;
    const p = toImage(ev);
    if (drag === 'line') params.mouthY = p.y;
    if (drag === 'hinge') params.hingeX = Math.min(p.x, params.mouthLeft);
    if (drag === 'left') params.mouthLeft = Math.min(Math.max(p.x, params.hingeX), params.mouthRight - 0.02);
    if (drag === 'right') params.mouthRight = Math.max(p.x, params.mouthLeft + 0.02);
    changed();
  });
  const endDrag = () => {
    drag = null;
  };
  svg.addEventListener('pointerup', endDrag);
  svg.addEventListener('pointercancel', endDrag);

  // Controls.
  openInput.addEventListener('input', () => {
    open = Number(openInput.value);
    sprite?.setOpen(open);
  });
  angleInput.addEventListener('input', () => {
    params.flapAngle = Number(angleInput.value);
    changed();
  });
  q<HTMLButtonElement>('[data-t="reset"]').addEventListener('click', () => {
    const f = sprite?.art.face;
    if (f) params = mouthParams(f);
    edits.delete(key);
    sprite?.setParams(params);
    drawOverlay();
    output();
  });
  q<HTMLButtonElement>('[data-t="flap"]').addEventListener('click', () => {
    // Same timing as real speech: a flap on every letter, easing shut over 70 ms.
    const { steps, total } = typeSchedule(TEST_LINE);
    const chars = [...TEST_LINE];
    for (const s of steps) {
      if (!s.letter) continue;
      setTimeout(() => {
        flapAt = performance.now();
        playBlip(chars[s.count - 1]);
      }, s.at);
    }
    const start = performance.now();
    cancelAnimationFrame(raf);
    const tick = (now: number) => {
      const fp = (now - flapAt) / SPEECH.flapCloseMs;
      const v = fp >= 0 && fp < 1 ? (1 - fp) * (1 - fp) : 0;
      sprite?.setOpen(Math.max(open, v));
      if (now - start < total + 200) raf = requestAnimationFrame(tick);
      else sprite?.setOpen(open);
    };
    raf = requestAnimationFrame(tick);
  });
  q<HTMLButtonElement>('.tuner__close').addEventListener('click', () => {
    cancelAnimationFrame(raf);
    root.remove();
  });

  void select('neutral');
}
