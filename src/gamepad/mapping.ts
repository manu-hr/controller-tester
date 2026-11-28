// Standard-mapping input table. See docs/03-gamepad-api.md for the indexes.
// Ids are shared with the SVG `data-k` attributes and the checklist rows.

export type InputId =
  | 's0' | 's1' | 's2' | 's3'
  | 'l1' | 'r1' | 'l2' | 'r2'
  | 'sel' | 'sta' | 'l3' | 'r3'
  | 'du' | 'dd' | 'dl' | 'dr'
  | 'home' | 'ls' | 'rs';

// A "discriminated union": `kind` tells TypeScript which other fields exist,
// a bit like a sealed interface with records in Java 17+.
export type InputDef =
  | { id: InputId; label: string; kind: 'button'; index: number }
  | { id: InputId; label: string; kind: 'trigger'; index: number }
  | { id: InputId; label: string; kind: 'stick'; axes: readonly [number, number] };

/** Checklist order: face, shoulders, centre, sticks clicks, d-pad, home, stick moves. */
export const INPUTS: readonly InputDef[] = [
  { id: 's0', label: 'Bottom face button', kind: 'button', index: 0 },
  { id: 's1', label: 'Right face button', kind: 'button', index: 1 },
  { id: 's2', label: 'Left face button', kind: 'button', index: 2 },
  { id: 's3', label: 'Top face button', kind: 'button', index: 3 },
  { id: 'l1', label: 'L1 bumper', kind: 'button', index: 4 },
  { id: 'r1', label: 'R1 bumper', kind: 'button', index: 5 },
  { id: 'l2', label: 'L2 trigger', kind: 'trigger', index: 6 },
  { id: 'r2', label: 'R2 trigger', kind: 'trigger', index: 7 },
  { id: 'sel', label: 'Select', kind: 'button', index: 8 },
  { id: 'sta', label: 'Start', kind: 'button', index: 9 },
  { id: 'l3', label: 'Left stick click', kind: 'button', index: 10 },
  { id: 'r3', label: 'Right stick click', kind: 'button', index: 11 },
  { id: 'du', label: 'D-pad up', kind: 'button', index: 12 },
  { id: 'dd', label: 'D-pad down', kind: 'button', index: 13 },
  { id: 'dl', label: 'D-pad left', kind: 'button', index: 14 },
  { id: 'dr', label: 'D-pad right', kind: 'button', index: 15 },
  { id: 'home', label: 'Home', kind: 'button', index: 16 },
  { id: 'ls', label: 'Left stick move', kind: 'stick', axes: [0, 1] },
  { id: 'rs', label: 'Right stick move', kind: 'stick', axes: [2, 3] },
];

/** Short source text for the checklist, e.g. "btn 6" or "axes 0/1". */
export function sourceLabel(def: InputDef): string {
  return def.kind === 'stick' ? `axes ${def.axes[0]}/${def.axes[1]}` : `btn ${def.index}`;
}
