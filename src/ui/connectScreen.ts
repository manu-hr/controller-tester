// "Press any button on your controller" screen shown before detection,
// plus the troubleshooting tips from docs/03-gamepad-api.md.
import { OUTLINE_SVG } from './controllerSvg';

const TIPS: readonly string[] = [
  '<strong>Use Chrome.</strong> Safari only recognises controllers macOS supports natively. Firefox works for many pads too.',
  '<strong>Switch the controller mode.</strong> Many pads have an XInput (Xbox style) and a DInput (generic) mode, usually set by a switch or by holding a button combination while turning it on. Check the manual. XInput usually gives the standard layout in Chrome.',
  '<strong>Try a USB-C cable first</strong>, then Bluetooth. For Bluetooth, pair it in System Settings &gt; Bluetooth.',
  '<strong>Click this page, then press a button.</strong> The tab must have focus.',
  '<strong>Check macOS sees it:</strong> System Settings &gt; Game Controllers lists recognised pads. Not being listed there is a clue, not proof.',
  '<strong>Unplug other controllers</strong> so the right one is picked.',
  '<strong>Open the page over http://localhost or https://</strong>, not as a file.',
];

export function createConnectScreen(): HTMLElement {
  const el = document.createElement('section');
  el.className = 'connect panel';
  el.setAttribute('aria-labelledby', 'connect-title');
  el.innerHTML = `
    ${OUTLINE_SVG}
    <h2 id="connect-title">Press any button on your controller</h2>
    <p class="muted">For privacy the browser only shows a controller after you press a button while this tab has focus.</p>
    <details class="tips">
      <summary>Not detected?</summary>
      <ol>${TIPS.map((t) => `<li>${t}</li>`).join('')}</ol>
    </details>`;
  return el;
}
