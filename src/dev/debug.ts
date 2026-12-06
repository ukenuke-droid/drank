// Debug tools, only with ?debug=1 (§11). M4: a small button that opens the Face Tuner.
// The other debug tools (jump to level, add 😘, fill him, show the solution) are not built yet.

export function installDebug(): void {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'debug-btn';
  btn.textContent = 'Face Tuner';
  btn.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    void import('./faceTuner').then((m) => m.openFaceTuner());
  });
  document.body.append(btn);
}
