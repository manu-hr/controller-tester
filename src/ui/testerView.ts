// Status bar + controller diagram + input checklist + raw values panel.
// Reads state from src/gamepad/state.ts and toggles .on / .ok / .skip classes.
// DOM is touched only when something changed since the last frame.
import { INPUTS, sourceLabel, type InputId } from '../gamepad/mapping';
import type { FrameResult, InputStatus, Snapshot, StickId } from '../gamepad/state';
import { describePad, type PadInfo } from '../gamepad/watcher';
import { CONTROLLER_SVG, KNOB_TRAVEL, TRIGGER_LVL } from './controllerSvg';

const CHIP_TEXT: Record<InputStatus, string> = {
  waiting: 'Waiting',
  pressed: 'Pressed',
  verified: 'OK',
  skipped: 'Skipped',
};

const STICK_NAME: Record<StickId, string> = { ls: 'Left stick', rs: 'Right stick' };

/** Only inputs listed here get a Skip button (see 04-plan.md, Phase 3). */
const SKIPPABLE: ReadonlySet<InputId> = new Set<InputId>(['home']);

/** Small helper: remembers the last value per key so we only write to the DOM on change. */
function changeTracker() {
  const last = new Map<string, string>();
  return {
    changed(key: string, value: string): boolean {
      if (last.get(key) === value) return false;
      last.set(key, value);
      return true;
    },
    clear: () => last.clear(),
  };
}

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
    <p class="notice" hidden>
      Your controller isn't using the standard layout, so the diagram may not match.
      Try switching its mode (many pads have an XInput and a DInput mode), and use
      the raw values panel below to check every input.
    </p>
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
  const notice = q<HTMLElement>('.notice');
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
      notice.hidden = pad.mapping === 'standard';
    },
    showWaiting() {
      el.classList.remove('is-connected');
      title.textContent = 'No controller';
      name.textContent = 'Press any button';
      name.removeAttribute('title');
      meta.textContent = '';
      notice.hidden = true;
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

// ---------- Raw values panel ----------

interface RawPanel {
  el: HTMLElement;
  setOpen(open: boolean): void;
  render(snap: Snapshot): void;
}

function createRawPanel(): RawPanel {
  const el = document.createElement('section');
  el.className = 'panel raw';
  el.innerHTML = `
    <button type="button" class="btn raw-toggle" aria-expanded="false" aria-controls="raw-body">
      Show raw values
    </button>
    <div id="raw-body" class="raw-body" hidden>
      <p class="muted">Every value the browser reports, live. Buttons go 0 to 1, axes -1 to 1.</p>
      <h3>Buttons</h3><ul class="raw-grid raw-buttons"></ul>
      <h3>Axes</h3><ul class="raw-grid raw-axes"></ul>
    </div>`;

  const toggle = el.querySelector<HTMLButtonElement>('.raw-toggle')!;
  const body = el.querySelector<HTMLElement>('.raw-body')!;
  const btnList = el.querySelector<HTMLUListElement>('.raw-buttons')!;
  const axisList = el.querySelector<HTMLUListElement>('.raw-axes')!;
  let btnCells: HTMLElement[] = [];
  let axisCells: HTMLElement[] = [];
  const t = changeTracker();

  const build = (list: HTMLUListElement, prefix: string, n: number): HTMLElement[] => {
    list.replaceChildren();
    return Array.from({ length: n }, (_, i) => {
      const li = document.createElement('li');
      li.innerHTML = `<span class="muted">${prefix}${i}</span><span class="num"></span>`;
      list.append(li);
      return li;
    });
  };

  const setOpen = (open: boolean): void => {
    body.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    toggle.textContent = open ? 'Hide raw values' : 'Show raw values';
    t.clear();
  };
  toggle.addEventListener('click', () => setOpen(body.hidden));

  return {
    el,
    setOpen,
    render(snap) {
      if (body.hidden) return; // nothing to update when collapsed
      if (btnCells.length !== snap.buttons.length) btnCells = build(btnList, 'B', snap.buttons.length);
      if (axisCells.length !== snap.axes.length) axisCells = build(axisList, 'A', snap.axes.length);
      snap.buttons.forEach((b, i) => {
        const text = b.value.toFixed(2);
        const cell = btnCells[i];
        if (cell && t.changed(`b${i}`, `${text}${b.pressed}`)) {
          cell.lastElementChild!.textContent = text;
          cell.classList.toggle('on', b.pressed || b.value > 0.5);
        }
      });
      snap.axes.forEach((a, i) => {
        const text = (a >= 0 ? '+' : '') + a.toFixed(2);
        const cell = axisCells[i];
        if (cell && t.changed(`a${i}`, text)) {
          cell.lastElementChild!.textContent = text;
          cell.classList.toggle('on', Math.abs(a) > 0.5);
        }
      });
    },
  };
}

// ---------- Diagram + checklist ----------

export interface StageHandlers {
  onReset(): void;
  onSkip(id: InputId): void;
  onRumble(): Promise<boolean>;
}

export interface Stage {
  el: HTMLElement;
  /** Called on connect: rumble button visibility, raw panel default. */
  setPad(pad: PadInfo): void;
  render(frame: FrameResult, snap: Snapshot, drifting: readonly StickId[]): void;
  /** Clear cached DOM state so the next render repaints everything. */
  invalidate(): void;
}

interface Row {
  el: HTMLElement;
  chip: HTMLElement;
  val: HTMLElement | null;
  skip: HTMLButtonElement | null;
}

export function createStage(handlers: StageHandlers): Stage {
  const el = document.createElement('div');
  el.className = 'stage';
  el.innerHTML = `
    <section class="panel diagram" aria-label="Controller diagram">
      <div class="pad">${CONTROLLER_SVG}</div>
      <p class="hint" aria-live="polite" hidden></p>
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
      <div class="actions">
        <button type="button" class="btn reset">Reset checklist</button>
        <button type="button" class="btn rumble" hidden>Test rumble</button>
      </div>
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

    let skip: HTMLButtonElement | null = null;
    if (SKIPPABLE.has(def.id)) {
      skip = document.createElement('button');
      skip.type = 'button';
      skip.className = 'btn btn-small skip';
      skip.textContent = 'Skip';
      skip.setAttribute('aria-label', `Skip ${def.label}`);
      skip.addEventListener('click', () => handlers.onSkip(def.id));
      li.querySelector('.val')!.append(skip);
    }
    rows.set(def.id, {
      el: li,
      chip: li.querySelector<HTMLElement>('.chip')!,
      val: def.kind === 'button' ? null : li.querySelector<HTMLElement>('.val'),
      skip,
    });
  }

  const done = el.querySelector<HTMLElement>('.done')!;
  const hint = el.querySelector<HTMLElement>('.hint')!;
  el.querySelector<HTMLButtonElement>('.reset')!.addEventListener('click', handlers.onReset);

  const rumble = el.querySelector<HTMLButtonElement>('.rumble')!;
  rumble.addEventListener('click', async () => {
    rumble.disabled = true;
    const ok = await handlers.onRumble();
    rumble.disabled = false;
    if (!ok) {
      // The browser offered rumble but the pad did not play it: hide the button.
      rumble.hidden = true;
    }
  });

  const raw = createRawPanel();
  el.append(raw.el);

  const t = changeTracker();

  return {
    el,
    invalidate: t.clear,
    setPad(pad) {
      rumble.hidden = !pad.canRumble;
      // Non-standard pads: the diagram may be wrong, so open the raw numbers straight away.
      if (pad.mapping !== 'standard') raw.setOpen(true);
    },
    render(frame, snap, drifting) {
      for (const def of INPUTS) {
        const r = frame.readings[def.id];
        const row = rows.get(def.id)!;
        const state = r.available ? r.status : 'na';
        if (t.changed(`s:${def.id}`, state)) {
          const k = keys.get(def.id);
          for (const node of [k, row.el]) {
            node?.classList.toggle('on', state === 'pressed');
            node?.classList.toggle('ok', state === 'verified');
            node?.classList.toggle('skip', state === 'skipped');
            node?.classList.toggle('na', state === 'na');
          }
          row.chip.textContent = r.available ? CHIP_TEXT[r.status] : 'Not on this pad';
          if (row.skip) {
            row.skip.hidden = state !== 'waiting' && state !== 'skipped';
            row.skip.textContent = state === 'skipped' ? 'Undo' : 'Skip';
            row.skip.setAttribute('aria-label', `${state === 'skipped' ? 'Undo skip' : 'Skip'} ${def.label}`);
          }
        }

        if (def.id === 'l2' || def.id === 'r2') {
          const pct = Math.round(r.value * 100);
          if (t.changed(`v:${def.id}`, String(pct))) {
            const h = (TRIGGER_LVL.height * pct) / 100;
            lvl[def.id].setAttribute('height', String(h));
            lvl[def.id].setAttribute('y', String(TRIGGER_LVL.bottom - h));
            row.val!.textContent = `${pct}%`;
          }
        }

        if (def.id === 'ls' || def.id === 'rs') {
          const dx = (r.x * KNOB_TRAVEL).toFixed(1);
          const dy = (r.y * KNOB_TRAVEL).toFixed(1);
          if (t.changed(`v:${def.id}`, `${dx},${dy}`)) {
            knob[def.id].setAttribute('transform', `translate(${dx} ${dy})`);
            row.val!.textContent = `${r.x.toFixed(2)}, ${r.y.toFixed(2)}`;
          }
        }
      }

      if (t.changed('drift', drifting.join(','))) {
        hint.hidden = drifting.length === 0;
        hint.textContent = drifting.length
          ? `Possible drift: ${drifting.map((id) => STICK_NAME[id]).join(' and ')} ` +
            `${drifting.length > 1 ? 'read' : 'reads'} off-centre without being moved. ` +
            'If you are not touching it, it may need cleaning or calibration.'
          : '';
      }

      const allDone = frame.total > 0 && frame.verifiedCount === frame.total;
      if (t.changed('done', String(allDone))) {
        done.textContent = allDone ? 'Controller looks good. Every input works.' : '';
        done.classList.toggle('show', allDone);
      }

      raw.render(snap);
    },
  };
}
