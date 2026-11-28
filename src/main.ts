// Entry point: builds the page and wires the watcher to the UI.
// Build order and acceptance criteria live in docs/04-plan.md.
import './styles/theme.css';
import './styles/app.css';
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

const status = createStatusBar();
const connect = createConnectScreen();
const stage = createStage();
app.append(status.el, connect, stage);

function showWaiting(): void {
  status.showWaiting();
  connect.hidden = false;
  stage.hidden = true;
}

showWaiting();
startWatcher({
  onConnect(pad) {
    status.showConnected(pad);
    connect.hidden = true;
    stage.hidden = false;
  },
  onDisconnect: showWaiting,
});
