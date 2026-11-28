// Detects connect/disconnect. No DOM code here: only `window` events and `navigator`.
// Phase 2 adds the requestAnimationFrame loop that emits a snapshot per frame.
//
// Java comparison: this is an input adapter. It owns the "driver" (navigator.getGamepads)
// and calls back into listeners, like an ApplicationEventPublisher with two event types.

/** What the status bar needs to know about a connected pad. */
export interface PadInfo {
  index: number;
  id: string;
  mapping: string; // "standard" or "" (non-standard)
  buttons: number;
  axes: number;
}

export interface WatcherListener {
  onConnect(pad: PadInfo): void;
  onDisconnect(): void;
}

/** Minimal shape of a Gamepad that we read. Lets tests pass plain objects. */
type PadLike = Pick<Gamepad, 'index' | 'id' | 'mapping' | 'buttons' | 'axes' | 'connected'>;

export function toPadInfo(pad: PadLike): PadInfo {
  return {
    index: pad.index,
    id: pad.id,
    mapping: pad.mapping,
    buttons: pad.buttons.length,
    axes: pad.axes.length,
  };
}

/** Text for the status bar, e.g. "standard · 17 btn, 4 axes". */
export function describePad(pad: PadInfo): string {
  const mapping = pad.mapping === 'standard' ? 'standard' : 'non-standard';
  return `${mapping} · ${pad.buttons} btn, ${pad.axes} axes`;
}

/** First connected pad from a getGamepads() result, or null. */
export function firstConnected(pads: readonly (PadLike | null)[]): PadLike | null {
  return pads.find((p): p is PadLike => p !== null && p.connected) ?? null;
}

// While nothing is connected we also poll getGamepads(). The event alone is not always
// reliable (e.g. after a hot reload the pad is already unlocked, so no new event fires).
const IDLE_POLL_MS = 250;

/** Starts watching. Returns a stop function (like closing a resource). */
export function startWatcher(listener: WatcherListener): () => void {
  let active: number | null = null;

  const read = (): readonly (Gamepad | null)[] =>
    typeof navigator.getGamepads === 'function' ? navigator.getGamepads() : [];

  const connect = (pad: PadLike): void => {
    active = pad.index;
    listener.onConnect(toPadInfo(pad));
  };

  const check = (): void => {
    if (active !== null) return;
    const pad = firstConnected(read());
    if (pad) connect(pad);
  };

  const onConnected = (e: GamepadEvent): void => {
    if (active === null) connect(e.gamepad);
  };

  const onDisconnected = (e: GamepadEvent): void => {
    if (e.gamepad.index !== active) return;
    active = null;
    // Another pad still plugged in? Switch to it; otherwise go back to the prompt.
    const next = firstConnected(read());
    if (next) connect(next);
    else listener.onDisconnect();
  };

  window.addEventListener('gamepadconnected', onConnected);
  window.addEventListener('gamepaddisconnected', onDisconnected);
  const timer = window.setInterval(check, IDLE_POLL_MS);
  check(); // already unlocked in this tab?

  return () => {
    window.removeEventListener('gamepadconnected', onConnected);
    window.removeEventListener('gamepaddisconnected', onDisconnected);
    window.clearInterval(timer);
  };
}
