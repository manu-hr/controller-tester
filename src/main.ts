// Entry point: builds the page and wires the watcher -> state -> UI.
// Build order and acceptance criteria live in docs/04-plan.md.
import './styles/theme.css';
import './styles/app.css';
import { INPUTS, type InputId } from './gamepad/mapping';
import {
  driftingSticks,
  EMPTY_DRIFT,
  EMPTY_PROGRESS,
  step,
  toggleSkip,
  updateDrift,
  type DriftState,
  type Progress,
  type Snapshot,
} from './gamepad/state';
import { startWatcher } from './gamepad/watcher';
import { createConnectScreen } from './ui/connectScreen';
import { loadProgress, saveProgress } from './ui/session';
import { createStage, createStatusBar } from './ui/testerView';

const app = document.querySelector<HTMLElement>('#app')!;
app.className = 'shell';
app.innerHTML = `
  <header class="intro">
    <h1>Controller check</h1>
    <p class="muted">Press every input once. Each one turns green when it works.</p>
  </header>`;

// Progress survives disconnects and reloads (for this tab); only Reset clears it.
let progress: Progress = loadProgress();
let drift: DriftState = EMPTY_DRIFT;
let lastSnapshot: Snapshot | null = null;

function setProgress(next: Progress): void {
  if (next === progress) return;
  progress = next;
  saveProgress(progress);
}

/** Re-render after a click (Reset / Skip) without waiting for the next frame. */
function refresh(): void {
  stage.invalidate();
  if (lastSnapshot) update(lastSnapshot);
  else status.setProgress(progress.verified.size, INPUTS.length - progress.skipped.size);
}

const status = createStatusBar();
const connect = createConnectScreen();
const stage = createStage({
  onReset() {
    setProgress(EMPTY_PROGRESS);
    drift = EMPTY_DRIFT;
    refresh();
  },
  onSkip(id: InputId) {
    setProgress(toggleSkip(progress, id));
    refresh();
  },
  onRumble: () => watcher.rumble(),
});
app.append(status.el, connect, stage.el);

function update(snap: Snapshot): void {
  lastSnapshot = snap;
  const frame = step(progress, snap);
  setProgress(frame.progress);
  const now = performance.now();
  drift = updateDrift(drift, frame.readings, now);
  stage.render(frame, snap, driftingSticks(drift, now));
  status.setProgress(frame.verifiedCount, frame.total);
}

function showWaiting(): void {
  status.showWaiting();
  connect.hidden = false;
  stage.el.hidden = true;
  drift = EMPTY_DRIFT;
}

refresh();
showWaiting();
const watcher = startWatcher({
  onConnect(pad) {
    status.showConnected(pad);
    stage.setPad(pad);
    connect.hidden = true;
    stage.el.hidden = false;
  },
  onDisconnect: showWaiting,
  onFrame: update,
});
