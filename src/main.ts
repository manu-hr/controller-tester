// Entry point: builds the page and wires the watcher -> state -> UI.
// Build order and acceptance criteria live in docs/04-plan.md.
import './styles/theme.css';
import './styles/app.css';
import { INPUTS } from './gamepad/mapping';
import { EMPTY, step, type Snapshot, type Verified } from './gamepad/state';
import { startWatcher } from './gamepad/watcher';
import { createConnectScreen } from './ui/connectScreen';
import { createStage, createStatusBar } from './ui/testerView';

const app = document.querySelector<HTMLElement>('#app')!;
app.className = 'shell';
app.innerHTML = `
  <header class="intro">
    <h1>Controller check</h1>
    <p class="muted">Press every input once. Each one turns green when it works.</p>
  </header>`;

// Progress survives disconnects; only Reset clears it.
let verified: Verified = EMPTY;
let lastSnapshot: Snapshot | null = null;

const status = createStatusBar();
const connect = createConnectScreen();
const stage = createStage(() => {
  verified = EMPTY;
  stage.invalidate();
  if (lastSnapshot) update(lastSnapshot);
  else status.setProgress(0, INPUTS.length);
});
app.append(status.el, connect, stage.el);

function update(snap: Snapshot): void {
  lastSnapshot = snap;
  const frame = step(verified, snap);
  verified = frame.verified;
  stage.render(frame);
  status.setProgress(frame.verifiedCount, frame.total);
}

function showWaiting(): void {
  status.showWaiting();
  connect.hidden = false;
  stage.el.hidden = true;
}

status.setProgress(0, INPUTS.length);
showWaiting();
startWatcher({
  onConnect(pad) {
    status.showConnected(pad);
    connect.hidden = true;
    stage.el.hidden = false;
  },
  onDisconnect: showWaiting,
  onFrame: update,
});
