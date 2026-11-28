// Status bar + controller diagram + input checklist + Reset button.
// Reads state from src/gamepad/state.ts and toggles .on / .ok classes.
// DOM is touched only when something changed since the last frame.
import { INPUTS, sourceLabel, type InputId } from '../gamepad/mapping';
import type { FrameResult, InputStatus } from '../gamepad/state';
import { describePad, type PadInfo } from '../gamepad/watcher';
import { CONTROLLER_SVG, KNOB_TRAVEL, TRIGGER_LVL } from './controllerSvg';

const CHIP_TEXT: Record<InputStatus, string> = { waiting: 'Waiting', pressed: 'Pressed', verified: 'OK' };

// ---------- Status bar ----------

export interface StatusBar {
  el: HTMLElement;
  showConnected(pad: PadInfo): void;
  showWaiting(): void;
  setProgress(verified: number, total: number): void;
}

export function createStatusBar(): StatusBar {
  const el = document.createElement('section');
  el.className = 'status panel';
  el.innerHTML = `
    <div class="status-line" role="status">
      <span class="dot" aria-hidden="true"></span>
      <span class="status-title"></span>
      <span class="status-name"></span>
      <span class="status-meta muted"></span>
    </div>
    <div class="progress">
      <div class="bar" role="progressbar" aria-label="Inputs verified" aria-valuemin="0">
        <span class="fill"></span>
      </div>
      <span class="count"></span>
    </div>`;

  const q = <T extends Element>(sel: string): T => el.querySelector<T>(sel)!;
  const title = q<HTMLElement>('.status-title');
  const name = q<HTMLElement>('.status-name');
  const meta = q<HTMLElement>('.status-meta');
  const bar = q<HTMLElement>('.bar');
  const fill = q<HTMLElement>('.fill');
  const count = q<HTMLElement>('.count');

  let lastProgress = '';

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
    setProgress(verified, total) {
      const key = `${verified}/${total}`;
      if (key === lastProgress) return;
      lastProgress = key;
      fill.style.width = `${total ? (verified / total) * 100 : 0}%`;
      bar.setAttribute('aria-valuemax', String(total));
      bar.setAttribute('aria-valuenow', String(verified));
      count.textContent = `${verified} of ${total} verified`;
    },
  };
}

// ---------- Diagram + checklist ----------

export interface Stage {
  el: HTMLElement;
  render(frame: FrameResult): void;
  /** Clear cached DOM state so the next render repaints everything. */
  invalidate(): void;
}

interface Row {
  el: HTMLElement;
  chip: HTMLElement;
  val: HTMLElement | null;
}

export function createStage(onReset: () => void): Stage {
  const el = document.createElement('div');
  el.className = 'stage';
  el.innerHTML = `
    <section class="panel diagram" aria-label="Controller diagram">
      <div class="pad">${CONTROLLER_SVG}</div>
      <ul class="legend" aria-label="Legend">
        <li><span class="sw" aria-hidden="true"></span>Waiting</li>
        <li class="on"><span class="sw" aria-hidden="true"></span>Pressed</li>
        <li class="ok"><span class="sw" aria-hidden="true"></span>Verified</li>
      </ul>
    </section>
    <section class="panel checklist" aria-labelledby="checklist-title">
      <h2 id="checklist-title">Input checklist</h2>
      <p class="done" role="status"></p>
      <ul class="rows"></ul>
      <button type="button" class="btn reset">Reset checklist</button>
    </section>`;

  const svg = el.querySelector<SVGSVGElement>('.pad-svg')!;
  const keys = new Map<InputId, Element>();
  svg.querySelectorAll('[data-k]').forEach((k) => keys.set(k.getAttribute('data-k') as InputId, k));
  const lvl = {
    l2: svg.querySelector<SVGRectElement>('[data-k="l2"] .lvl')!,
    r2: svg.querySelector<SVGRectElement>('[data-k="r2"] .lvl')!,
  };
  const knob = {
    ls: svg.querySelector<SVGCircleElement>('#kn-ls')!,
    rs: svg.querySelector<SVGCircleElement>('#kn-rs')!,
  };

  const list = el.querySelector<HTMLUListElement>('.rows')!;
  const rows = new Map<InputId, Row>();
  for (const def of INPUTS) {
    const li = document.createElement('li');
    li.className = 'row';
    li.dataset.k = def.id;
    li.innerHTML = `
      <span class="name">${def.label}</span>
      <span class="src muted">${sourceLabel(def)}</span>
      <span class="val muted"></span>
      <span class="chip">Waiting</span>`;
    list.append(li);
    rows.set(def.id, {
      el: li,
      chip: li.querySelector<HTMLElement>('.chip')!,
      val: def.kind === 'button' ? null : li.querySelector<HTMLElement>('.val'),
    });
  }

  const done = el.querySelector<HTMLElement>('.done')!;
  el.querySelector<HTMLButtonElement>('.reset')!.addEventListener('click', onReset);

  // Last values written to the DOM, keyed by id. Skips writes when nothing changed.
  const last = new Map<string, string>();
  const changed = (key: string, value: string): boolean => {
    if (last.get(key) === value) return false;
    last.set(key, value);
    return true;
  };

  return {
    el,
    invalidate: () => last.clear(),
    render(frame) {
      for (const def of INPUTS) {
        const r = frame.readings[def.id];
        const state = r.available ? r.status : 'na';
        if (changed(`s:${def.id}`, state)) {
          const k = keys.get(def.id);
          const row = rows.get(def.id)!;
          for (const node of [k, row.el]) {
            node?.classList.toggle('on', state === 'pressed');
            node?.classList.toggle('ok', state === 'verified');
            node?.classList.toggle('na', state === 'na');
          }
          row.chip.textContent = r.available ? CHIP_TEXT[r.status] : 'Not on this pad';
        }

        if (def.kind === 'trigger' && (def.id === 'l2' || def.id === 'r2')) {
          const pct = Math.round(r.value * 100);
          if (changed(`v:${def.id}`, String(pct))) {
            const h = (TRIGGER_LVL.height * pct) / 100;
            lvl[def.id].setAttribute('height', String(h));
            lvl[def.id].setAttribute('y', String(TRIGGER_LVL.bottom - h));
            rows.get(def.id)!.val!.textContent = `${pct}%`;
          }
        }

        if (def.kind === 'stick' && (def.id === 'ls' || def.id === 'rs')) {
          const dx = (r.x * KNOB_TRAVEL).toFixed(1);
          const dy = (r.y * KNOB_TRAVEL).toFixed(1);
          if (changed(`v:${def.id}`, `${dx},${dy}`)) {
            knob[def.id].setAttribute('transform', `translate(${dx} ${dy})`);
            rows.get(def.id)!.val!.textContent = `${r.x.toFixed(2)}, ${r.y.toFixed(2)}`;
          }
        }
      }

      const allDone = frame.total > 0 && frame.verifiedCount === frame.total;
      if (changed('done', String(allDone))) {
        done.textContent = allDone ? 'Controller looks good. Every input works.' : '';
        done.classList.toggle('show', allDone);
      }
    },
  };
}
