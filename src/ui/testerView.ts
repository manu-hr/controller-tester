// Status bar + controller diagram + input checklist + Reset button.
// Phase 1: status bar and an empty stage. Phase 2 adds the diagram and checklist.
import { describePad, type PadInfo } from '../gamepad/watcher';

export interface StatusBar {
  el: HTMLElement;
  showConnected(pad: PadInfo): void;
  showWaiting(): void;
}

export function createStatusBar(): StatusBar {
  const el = document.createElement('section');
  el.className = 'status panel';
  el.setAttribute('role', 'status'); // screen readers announce connect / disconnect
  el.innerHTML = `
    <span class="dot" aria-hidden="true"></span>
    <span class="status-title"></span>
    <span class="status-name"></span>
    <span class="status-meta muted"></span>`;

  const title = el.querySelector<HTMLElement>('.status-title')!;
  const name = el.querySelector<HTMLElement>('.status-name')!;
  const meta = el.querySelector<HTMLElement>('.status-meta')!;

  return {
    el,
    showConnected(pad) {
      el.classList.add('is-connected');
      title.textContent = 'Controller connected';
      name.textContent = pad.id;
      name.title = pad.id; // full name on hover when it is cut off
      meta.textContent = describePad(pad);
    },
    showWaiting() {
      el.classList.remove('is-connected');
      title.textContent = 'No controller';
      name.textContent = 'Press any button';
      name.removeAttribute('title');
      meta.textContent = '';
    },
  };
}

/** Placeholder stage until Phase 2 draws the diagram and checklist. */
export function createStage(): HTMLElement {
  const el = document.createElement('section');
  el.className = 'stage panel';
  el.innerHTML = `<p class="muted">Controller detected. The diagram and checklist arrive in Phase 2.</p>`;
  return el;
}
