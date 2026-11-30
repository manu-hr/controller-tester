// Detects connect/disconnect and polls navigator.getGamepads() every frame.
// No DOM code here: only `window` events, timers and `navigator`.
//
// Java comparison: this is an input adapter. It owns the "driver" (navigator.getGamepads)
// and calls back into listeners, like an ApplicationEventPublisher with two event types.
import type { Snapshot } from './state';

/** What the status bar needs to know about a connected pad. */
export interface PadInfo {
  index: number;
  id: string;
  mapping: string; // "standard" or "" (non-standard)
  buttons: number;
  axes: number;
  /** True when the browser exposes rumble for this pad. */
  canRumble: boolean;
}

export interface WatcherListener {
  onConnect(pad: PadInfo): void;
  onDisconnect(): void;
  /** Called every animation frame (~60/s) while a pad is connected. */
  onFrame(snapshot: Snapshot): void;
}

/** Minimal shape of a Gamepad that we read. Lets tests pass plain objects. */
type PadLike = Pick<Gamepad, 'index' | 'id' | 'mapping' | 'buttons' | 'axes' | 'connected'> & {
  // Typed as always present, but missing in some browsers / for some pads.
  vibrationActuator?: GamepadHapticActuator | null;
};

export function toPadInfo(pad: PadLike): PadInfo {
  return {
    index: pad.index,
    id: pad.id,
    mapping: pad.mapping,
    buttons: pad.buttons.length,
    axes: pad.axes.length,
    canRumble: typeof pad.vibrationActuator?.playEffect === 'function',
  };
}

/** Copy the values we need, so the rest of the app never holds a live Gamepad. */
export function toSnapshot(pad: Pick<Gamepad, 'buttons' | 'axes'>): Snapshot {
  return {
    buttons: Array.from(pad.buttons, (b) => ({ pressed: b.pressed, value: b.value })),
    axes: Array.from(pad.axes),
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

export interface RumbleEffect {
  duration: number; // ms
  strong: number; // 0..1, low-frequency motor
  weak: number; // 0..1, high-frequency motor
}

/** The "Test rumble" effect from docs/03-gamepad-api.md. */
export const TEST_RUMBLE: RumbleEffect = { duration: 300, strong: 1, weak: 0.5 };

export interface Watcher {
  /** Dual rumble on the active pad. Resolves false if it could not play. */
  rumble(effect?: RumbleEffect): Promise<boolean>;
  /** Stop listening (like closing a resource). */
  stop(): void;
}

/** Starts watching. */
export function startWatcher(listener: WatcherListener): Watcher {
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

  // Poll, don't wait for events: Chrome only refreshes values in a fresh getGamepads() call.
  let raf = 0;
  const frame = (): void => {
    if (active !== null) {
      const pad = read()[active];
      if (pad?.connected) listener.onFrame(toSnapshot(pad));
    }
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);

  return {
    async rumble(effect = TEST_RUMBLE) {
      if (active === null) return false;
      const pad = read()[active] as PadLike | null | undefined;
      const actuator = pad?.vibrationActuator;
      if (typeof actuator?.playEffect !== 'function') return false;
      try {
        const result = await actuator.playEffect('dual-rumble', {
          duration: effect.duration,
          strongMagnitude: effect.strong,
          weakMagnitude: effect.weak,
        });
        return result === 'complete';
      } catch {
        return false; // e.g. effect type not supported by this pad
      }
    },
    stop() {
      window.removeEventListener('gamepadconnected', onConnected);
      window.removeEventListener('gamepaddisconnected', onDisconnected);
      window.clearInterval(timer);
      cancelAnimationFrame(raf);
    },
  };
}
