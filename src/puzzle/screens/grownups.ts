// puzzle/screens/grownups.ts — the small "For grown-ups" panel (reset + privacy
// note). Mirrors the dino panel's reset (GRN-3) without its level/sound rows:
// puzzle mode has neither. Pure HTML + a delegated binder so it is testable
// without a DOM; only openGrownups touches `document`. Reset is the one
// destructive control and keeps its own confirm.

import { resetAll, type StorageLike } from '../progress';

export const PRIVACY_NOTE = 'Everything in Cup of IQ stays on this device — nothing is ever sent anywhere.';
export const RESET_CONFIRM = "Reset all puzzle progress on this device? This clears your streak and today's result.";

export interface GrownupsDeps {
  confirmReset(): boolean; // window.confirm in the app; injected for tests
  onReset(): void; // clear storage, then reload to a fresh state
}

export function renderGrownups(): string {
  return (
    `<div class="pz-panel" role="dialog" aria-modal="true" aria-labelledby="pz-grown-title">` +
    `<h2 id="pz-grown-title">For grown-ups</h2>` +
    `<p class="pz-mute">Reset clears your streak and today's result on this device, so today's round can be played again.</p>` +
    `<button type="button" class="pz-btn pz-danger" data-act="reset">Reset all progress</button>` +
    `<p class="pz-privacy">${PRIVACY_NOTE}</p>` +
    `<button type="button" class="pz-btn" data-act="close">Close</button>` +
    `</div>`
  );
}

// Paints the panel into `overlay` and wires one delegated handler: Close, a tap
// on the dimmed backdrop, and Reset (only after the confirm says yes).
export function bindGrownups(overlay: HTMLElement, deps: GrownupsDeps, close: () => void): void {
  overlay.innerHTML = renderGrownups();
  overlay.onclick = (e) => {
    const target = e.target as HTMLElement;
    if (target === overlay) {
      close();
      return;
    }
    const act = target.closest<HTMLElement>('[data-act]')?.dataset.act;
    if (act === 'close') close();
    else if (act === 'reset' && deps.confirmReset()) deps.onReset();
  };
}

// Reset = clear this mode's storage namespace (progress.resetAll), then reload.
// Private mode (null storage) still reloads: there is simply nothing to clear.
export function makeGrownupsDeps(
  storage: StorageLike | null,
  reload: () => void,
  ask: (message: string) => boolean,
): GrownupsDeps {
  return {
    confirmReset: () => ask(RESET_CONFIRM),
    onReset: () => {
      resetAll(storage);
      reload();
    },
  };
}

// The only DOM-touching piece (covered by the on-device checklist).
export function openGrownups(deps: GrownupsDeps, doc: Document = document): void {
  if (doc.querySelector('.pz-overlay')) return; // never stack two panels
  const opener = doc.activeElement as HTMLElement | null;
  const overlay = doc.createElement('div');
  overlay.className = 'pz-overlay';

  function onKey(e: KeyboardEvent): void {
    if (e.key === 'Escape') close();
  }
  function close(): void {
    doc.removeEventListener('keydown', onKey);
    overlay.remove();
    opener?.focus?.(); // hand focus back to the control that opened the panel
  }

  bindGrownups(overlay, deps, close);
  doc.addEventListener('keydown', onKey);
  doc.body.appendChild(overlay);
  overlay.querySelector<HTMLElement>('[data-act="close"]')?.focus();
}
