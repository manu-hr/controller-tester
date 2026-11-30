// Entry point: builds the page and wires the watcher -> state -> UI.
// Two views share one watcher: "Test" (checklist) and "Play" (duck game).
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
import { startWatcher, type PadInfo } from './gamepad/watcher';
import { createConnectScreen } from './ui/connectScreen';
import { createGameView } from './ui/gameView';
import { loadProgress, saveProgress } from './ui/session';
import { createTabs, type ViewName } from './ui/tabs';
import { createStage, createStatusBar } from './ui/testerView';

const app = document.querySelector<HTMLElement>('#app')!;
app.className = 'shell';
app.innerHTML = `
  <header class="intro">
    <h1>Controller check</h1>
    <p class="muted intro-text"></p>
  </header>`;

// Progress survives disconnects and reloads (for this tab); only Reset clears it.
let progress: Progress = loadProgress();
let drift: DriftState = EMPTY_DRIFT;
let lastSnapshot: Snapshot | null = null;
let pad: PadInfo | null = null;

function setProgress(next: Progress): void {
  if (next === progress) return;
  progress = next;
  saveProgress(progress);
}

/** Re-render after a click (Reset / Skip) without waiting for the next frame. */
function refresh(): void {
  stage.invalidate();
  if (lastSnapshot) updateTester(lastSnapshot);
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
const game = createGameView({
  onEvent(ev) {
    // Short, light buzz on a hit (only if the pad supports rumble).
    if (ev === 'hit' && pad?.canRumble) void watcher.rumble({ duration: 90, strong: 0.6, weak: 0.3 });
  },
});

const tabs = createTabs((view) => {
  if (view === 'play') game.resume();
  showView();
});
app.querySelector('.intro')!.append(tabs.el);
app.append(status.el, connect, stage.el, game.el);

/** Show the connect prompt while nothing is connected, otherwise the selected view. */
const INTRO: Record<ViewName, string> = {
  test: 'Press every input once. Each one turns green when it works.',
  play: 'Aim with the left stick, shoot with R2. 60 seconds per round.',
};
const introText = app.querySelector<HTMLElement>('.intro-text')!;

function showView(): void {
  const connected = pad !== null;
  const view: ViewName = tabs.current();
  introText.textContent = INTRO[view];
  connect.hidden = connected;
  stage.el.hidden = !connected || view !== 'test';
  game.el.hidden = !connected || view !== 'play';
}

function updateTester(snap: Snapshot): void {
  lastSnapshot = snap;
  const frame = step(progress, snap);
  setProgress(frame.progress);
  const now = performance.now();
  drift = updateDrift(drift, frame.readings, now);
  stage.render(frame, snap, driftingSticks(drift, now));
  status.setProgress(frame.verifiedCount, frame.total);
}

refresh();
status.showWaiting();
showView();
const watcher = startWatcher({
  onConnect(info) {
    pad = info;
    status.showConnected(info);
    stage.setPad(info);
    game.resume();
    showView();
  },
  onDisconnect() {
    pad = null;
    drift = EMPTY_DRIFT;
    status.showWaiting();
    showView(); // the game simply pauses: no frames arrive while disconnected
  },
  onFrame(snap) {
    if (tabs.current() === 'play') game.frame(snap, performance.now());
    else updateTester(snap);
  },
});
