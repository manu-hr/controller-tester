// Remembers checklist progress for this browser tab (sessionStorage), so a reload
// or a hot reload during development does not lose it. Cleared when the tab closes.
// Storage can be blocked (private mode, settings), so every access is guarded.
import { INPUTS, type InputId } from '../gamepad/mapping';
import { EMPTY_PROGRESS, type Progress } from '../gamepad/state';

const KEY = 'controller-tester:progress';
const IDS: ReadonlySet<string> = new Set(INPUTS.map((d) => d.id));

const onlyKnown = (v: unknown): InputId[] =>
  Array.isArray(v) ? v.filter((x): x is InputId => typeof x === 'string' && IDS.has(x)) : [];

export function loadProgress(): Progress {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return EMPTY_PROGRESS;
    const data = JSON.parse(raw) as { verified?: unknown; skipped?: unknown };
    return { verified: new Set(onlyKnown(data.verified)), skipped: new Set(onlyKnown(data.skipped)) };
  } catch {
    return EMPTY_PROGRESS;
  }
}

export function saveProgress(p: Progress): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ verified: [...p.verified], skipped: [...p.skipped] }));
  } catch {
    // Storage unavailable: progress just won't survive a reload.
  }
}
