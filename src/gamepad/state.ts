// Pure logic, no DOM: turns frame snapshots into per-input state
// ('waiting' | 'pressed' | 'verified' | 'skipped'), applies the stick dead zone,
// tracks the "N of 19 verified" count and detects possible stick drift.
// Unit-tested in state.test.ts.
//
// Java comparison: this is the service layer. Plain functions in, plain values out,
// so it can be tested with fake snapshots and no browser.
import { INPUTS, type InputDef, type InputId } from './mapping';

/** One frame of controller input, copied out of the browser's Gamepad object. */
export interface Snapshot {
  buttons: readonly { pressed: boolean; value: number }[];
  axes: readonly number[];
}

export type InputStatus = 'waiting' | 'pressed' | 'verified' | 'skipped';

export interface InputReading {
  status: InputStatus;
  /** Buttons and triggers: 0..1 analog value. Sticks: raw magnitude 0..1. */
  value: number;
  /** Sticks only: offset after the dead zone, each -1..1 (y is down-positive). */
  x: number;
  y: number;
  /** False when the pad does not report this input (e.g. no Home button). */
  available: boolean;
}

export const DEAD_ZONE = 0.15;
export const ACTIVE_THRESHOLD = 0.5;

/** What the user has achieved so far. Immutable: functions return a new object when it changes. */
export interface Progress {
  verified: ReadonlySet<InputId>;
  skipped: ReadonlySet<InputId>;
}

export const EMPTY_PROGRESS: Progress = { verified: new Set(), skipped: new Set() };

export interface FrameResult {
  progress: Progress;
  readings: Record<InputId, InputReading>;
  verifiedCount: number;
  /** Inputs this pad has and that are not skipped (19, or 18 without Home). */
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

const MISSING: Raw = { available: false, active: false, value: 0, x: 0, y: 0 };

function read(def: InputDef, snap: Snapshot): Raw {
  if (def.kind === 'stick') {
    const rx = snap.axes[def.axes[0]];
    const ry = snap.axes[def.axes[1]];
    if (rx === undefined || ry === undefined) return MISSING;
    const mag = Math.min(1, Math.hypot(rx, ry));
    const { x, y } = applyDeadZone(rx, ry);
    return { available: true, active: mag > ACTIVE_THRESHOLD, value: mag, x, y };
  }
  const b = snap.buttons[def.index];
  if (!b) return MISSING;
  // Triggers count only past half-way; digital buttons also accept `pressed`.
  const active = def.kind === 'trigger' ? b.value > ACTIVE_THRESHOLD : b.pressed || b.value > ACTIVE_THRESHOLD;
  return { available: true, active, value: b.value, x: 0, y: 0 };
}

const withId = (set: ReadonlySet<InputId>, id: InputId): ReadonlySet<InputId> => new Set([...set, id]);
const withoutId = (set: ReadonlySet<InputId>, id: InputId): ReadonlySet<InputId> => {
  const next = new Set(set);
  next.delete(id);
  return next;
};

/**
 * Advance one frame. Pressed wins over verified while held.
 * Pressing a skipped input verifies it and removes the skip.
 */
export function step(prev: Progress, snap: Snapshot, inputs: readonly InputDef[] = INPUTS): FrameResult {
  let { verified, skipped } = prev;
  const readings = {} as Record<InputId, InputReading>;
  let total = 0;
  let verifiedCount = 0;

  for (const def of inputs) {
    const raw = read(def, snap);
    if (raw.active) {
      if (!verified.has(def.id)) verified = withId(verified, def.id);
      if (skipped.has(def.id)) skipped = withoutId(skipped, def.id);
    }
    const isVerified = verified.has(def.id);
    const isSkipped = skipped.has(def.id);
    const status: InputStatus = raw.active
      ? 'pressed'
      : isVerified
        ? 'verified'
        : isSkipped
          ? 'skipped'
          : 'waiting';
    readings[def.id] = { status, value: raw.value, x: raw.x, y: raw.y, available: raw.available };
    if (raw.available && !isSkipped) {
      total++;
      if (isVerified) verifiedCount++;
    }
  }

  const progress = verified === prev.verified && skipped === prev.skipped ? prev : { verified, skipped };
  return { progress, readings, verifiedCount, total };
}

/** Skip an input that is not verified yet (e.g. Home), or un-skip it. */
export function toggleSkip(p: Progress, id: InputId): Progress {
  if (p.verified.has(id)) return p;
  return {
    verified: p.verified,
    skipped: p.skipped.has(id) ? withoutId(p.skipped, id) : withId(p.skipped, id),
  };
}

// ---------- Stick drift ----------
// A stick that is not being touched should read inside the dead zone. If it sits
// steadily outside it (but below the "moved" threshold) for 2 seconds, it may be drifting.

export const DRIFT_MS = 2000;
/** How much the magnitude may wobble and still count as "the same resting position". */
export const DRIFT_WOBBLE = 0.05;

export type StickId = 'ls' | 'rs';

interface DriftEntry {
  since: number | null; // ms timestamp when the off-centre reading started
  anchor: number; // magnitude at that moment
}

export type DriftState = Readonly<Record<StickId, DriftEntry>>;

export const EMPTY_DRIFT: DriftState = {
  ls: { since: null, anchor: 0 },
  rs: { since: null, anchor: 0 },
};

/** Update drift timers from this frame's readings. `now` is in milliseconds. */
export function updateDrift(prev: DriftState, readings: Record<InputId, InputReading>, now: number): DriftState {
  const next = (id: StickId): DriftEntry => {
    const r = readings[id];
    const mag = r.available ? r.value : 0;
    const offCentre = mag > DEAD_ZONE && mag <= ACTIVE_THRESHOLD;
    if (!offCentre) return prev[id].since === null ? prev[id] : { since: null, anchor: 0 };
    const p = prev[id];
    if (p.since !== null && Math.abs(mag - p.anchor) <= DRIFT_WOBBLE) return p;
    return { since: now, anchor: mag };
  };
  const ls = next('ls');
  const rs = next('rs');
  return ls === prev.ls && rs === prev.rs ? prev : { ls, rs };
}

/** Sticks that have been steadily off-centre for at least DRIFT_MS. */
export function driftingSticks(state: DriftState, now: number): StickId[] {
  return (['ls', 'rs'] as const).filter((id) => {
    const since = state[id].since;
    return since !== null && now - since >= DRIFT_MS;
  });
}
