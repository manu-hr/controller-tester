// Pure logic, no DOM: turns frame snapshots into per-input state
// ('waiting' | 'pressed' | 'verified'), applies the stick dead zone,
// and tracks the "N of 19 verified" count. Unit-tested in state.test.ts.
//
// Java comparison: this is the service layer. Plain functions in, plain values out,
// so it can be tested with fake snapshots and no browser.
import { INPUTS, type InputDef, type InputId } from './mapping';

/** One frame of controller input, copied out of the browser's Gamepad object. */
export interface Snapshot {
  buttons: readonly { pressed: boolean; value: number }[];
  axes: readonly number[];
}

export type InputStatus = 'waiting' | 'pressed' | 'verified';

export interface InputReading {
  status: InputStatus;
  /** Buttons and triggers: 0..1 analog value. Sticks: magnitude 0..1. */
  value: number;
  /** Sticks only: offset after the dead zone, each -1..1 (y is down-positive). */
  x: number;
  y: number;
  /** False when the pad does not report this input (e.g. no Home button). */
  available: boolean;
}

export const DEAD_ZONE = 0.15;
export const ACTIVE_THRESHOLD = 0.5;

/** Ids that have worked at least once. Immutable: each step returns a new set when it changes. */
export type Verified = ReadonlySet<InputId>;

export interface FrameResult {
  verified: Verified;
  readings: Record<InputId, InputReading>;
  verifiedCount: number;
  /** Inputs this pad actually has (19, or 18 without Home). */
  total: number;
}

/**
 * Radial dead zone: anything within `dz` of centre is 0, the rest is rescaled
 * so the knob starts moving smoothly from the edge of the dead zone.
 */
export function applyDeadZone(x: number, y: number, dz = DEAD_ZONE): { x: number; y: number } {
  const mag = Math.hypot(x, y);
  if (mag <= dz) return { x: 0, y: 0 };
  const scaled = Math.min(1, (mag - dz) / (1 - dz));
  return { x: (x / mag) * scaled, y: (y / mag) * scaled };
}

interface Raw {
  available: boolean;
  active: boolean;
  value: number;
  x: number;
  y: number;
}

function read(def: InputDef, snap: Snapshot): Raw {
  if (def.kind === 'stick') {
    const rx = snap.axes[def.axes[0]];
    const ry = snap.axes[def.axes[1]];
    if (rx === undefined || ry === undefined) return { available: false, active: false, value: 0, x: 0, y: 0 };
    const mag = Math.min(1, Math.hypot(rx, ry));
    const { x, y } = applyDeadZone(rx, ry);
    return { available: true, active: mag > ACTIVE_THRESHOLD, value: mag, x, y };
  }
  const b = snap.buttons[def.index];
  if (!b) return { available: false, active: false, value: 0, x: 0, y: 0 };
  // Triggers count only past half-way; digital buttons also accept `pressed`.
  const active = def.kind === 'trigger' ? b.value > ACTIVE_THRESHOLD : b.pressed || b.value > ACTIVE_THRESHOLD;
  return { available: true, active, value: b.value, x: 0, y: 0 };
}

/** Advance one frame. Pressed wins over verified while held. */
export function step(prev: Verified, snap: Snapshot, inputs: readonly InputDef[] = INPUTS): FrameResult {
  let verified = prev;
  const readings = {} as Record<InputId, InputReading>;
  let total = 0;
  let verifiedCount = 0;

  for (const def of inputs) {
    const raw = read(def, snap);
    if (raw.active && !verified.has(def.id)) verified = new Set([...verified, def.id]);
    const isVerified = verified.has(def.id);
    const status: InputStatus = raw.active ? 'pressed' : isVerified ? 'verified' : 'waiting';
    readings[def.id] = { status, value: raw.value, x: raw.x, y: raw.y, available: raw.available };
    if (raw.available) {
      total++;
      if (isVerified) verifiedCount++;
    }
  }
  return { verified, readings, verifiedCount, total };
}

export const EMPTY: Verified = new Set();
