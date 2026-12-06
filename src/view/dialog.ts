// A small cute yes/no card (store "Buy for 60 😘?", settings "Reset all progress").
import { EASE_BACK, play } from './anim';

export interface DialogOptions {
  yes: string;
  no: string;
  /** Style the yes button as a warning (reset). */
  danger?: boolean;
  /** Optional smaller line under the question. */
  detail?: string;
}

/** Shows the card over everything; resolves true for yes, false for no / tapping outside. */
export function confirmDialog(question: string, o: DialogOptions): Promise<boolean> {
  return new Promise((resolve) => {
    const el = document.createElement('div');
    el.className = 'dialog';
    el.innerHTML = `
      <div class="dialog__card" role="dialog" aria-modal="true">
        <p class="dialog__q"></p>
        <p class="dialog__detail" hidden></p>
        <div class="dialog__buttons">
          <button class="btn" data-answer="no" type="button"></button>
          <button class="btn btn--primary${o.danger ? ' btn--danger' : ''}" data-answer="yes" type="button"></button>
        </div>
      </div>`;
    el.querySelector('.dialog__q')!.textContent = question;
    const detail = el.querySelector<HTMLElement>('.dialog__detail')!;
    if (o.detail) {
      detail.textContent = o.detail;
      detail.hidden = false;
    }
    el.querySelector('[data-answer="yes"]')!.textContent = o.yes;
    el.querySelector('[data-answer="no"]')!.textContent = o.no;
    let done = false;
    el.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      if (done) return;
      const t = e.target as Element;
      const answer = t.closest<HTMLElement>('[data-answer]')?.dataset.answer;
      if (!answer && t.closest('.dialog__card')) return;
      done = true;
      el.remove();
      resolve(answer === 'yes');
    });
    document.body.append(el);
    void play(el.querySelector('.dialog__card')!, [{ transform: 'scale(0.85)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], {
      duration: 200,
      easing: EASE_BACK,
    });
  });
}
