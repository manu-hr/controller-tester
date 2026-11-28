// Inline SVG of the controller, copied from docs/assets/controller-layout.svg.
// Each input is a <g class="k" data-k="...">; ids match src/gamepad/mapping.ts.
// L2/R2 contain a .lvl rect (height 32*value, y 52-32*value).
// Stick caps (#kn-ls / #kn-rs) move by translate(x*KNOB_TRAVEL, y*KNOB_TRAVEL).

export const KNOB_TRAVEL = 14;
export const TRIGGER_LVL = { bottom: 52, height: 32 } as const;

/** Body outline (viewBox 600x390). */
const BODY_PATH =
  'M150 92H450C520 92 560 124 575 192L594 300C601 346 570 372 534 357C504 344 480 304 455 284H145C120 304 96 344 66 357C30 372-1 346 6 300L25 192C40 124 80 92 150 92Z';

/** Full interactive diagram. */
export const CONTROLLER_SVG = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 390" role="img" aria-label="Controller diagram" class="pad-svg">
  <!-- Triggers (analog) -->
  <g class="k" data-k="l2"><rect x="110" y="14" width="96" height="44" rx="10"/><rect class="lvl" x="116" y="52" width="84" height="0" rx="4"/></g>
  <g class="k" data-k="r2"><rect x="394" y="14" width="96" height="44" rx="10"/><rect class="lvl" x="400" y="52" width="84" height="0" rx="4"/></g>
  <text x="158" y="10" text-anchor="middle">L2</text>
  <text x="442" y="10" text-anchor="middle">R2</text>

  <!-- Bumpers -->
  <g class="k" data-k="l1"><rect x="92" y="64" width="132" height="26" rx="10"/></g>
  <g class="k" data-k="r1"><rect x="376" y="64" width="132" height="26" rx="10"/></g>

  <!-- Body -->
  <path class="body" d="M150 92H450C520 92 560 124 575 192L594 300C601 346 570 372 534 357C504 344 480 304 455 284H145C120 304 96 344 66 357C30 372-1 346 6 300L25 192C40 124 80 92 150 92Z"/>

  <!-- D-pad -->
  <g class="k" data-k="du"><rect x="134" y="136" width="32" height="34" rx="6"/></g>
  <g class="k" data-k="dd"><rect x="134" y="192" width="32" height="34" rx="6"/></g>
  <g class="k" data-k="dl"><rect x="102" y="165" width="34" height="32" rx="6"/></g>
  <g class="k" data-k="dr"><rect x="164" y="165" width="34" height="32" rx="6"/></g>

  <!-- Face buttons, labelled by standard index (not brand symbols) -->
  <g class="k" data-k="s3"><circle cx="450" cy="140" r="19"/></g>
  <g class="k" data-k="s0"><circle cx="450" cy="222" r="19"/></g>
  <g class="k" data-k="s2"><circle cx="409" cy="181" r="19"/></g>
  <g class="k" data-k="s1"><circle cx="491" cy="181" r="19"/></g>
  <text x="450" y="145" text-anchor="middle">3</text>
  <text x="450" y="227" text-anchor="middle">0</text>
  <text x="409" y="186" text-anchor="middle">2</text>
  <text x="491" y="186" text-anchor="middle">1</text>

  <!-- Select / Start / Home -->
  <g class="k" data-k="sel"><rect x="240" y="140" width="34" height="16" rx="8"/></g>
  <g class="k" data-k="sta"><rect x="326" y="140" width="34" height="16" rx="8"/></g>
  <text x="257" y="176" text-anchor="middle">Select</text>
  <text x="343" y="176" text-anchor="middle">Start</text>
  <g class="k" data-k="home"><circle cx="300" cy="206" r="15"/></g>

  <!-- Sticks: outer ring = movement (ls/rs), inner knob = click (l3/r3) -->
  <g class="k" data-k="ls"><circle cx="220" cy="262" r="40"/></g>
  <g class="k" data-k="l3"><circle class="knob" id="kn-ls" cx="220" cy="262" r="24"/></g>
  <g class="k" data-k="rs"><circle cx="380" cy="262" r="40"/></g>
  <g class="k" data-k="r3"><circle class="knob" id="kn-rs" cx="380" cy="262" r="24"/></g>
</svg>`;

/** Outline-only controller for the connect screen (pulses via CSS). */
export const OUTLINE_SVG = `
<svg class="pad-outline" viewBox="0 0 600 390" aria-hidden="true" focusable="false">
  <rect x="110" y="14" width="96" height="44" rx="10"/>
  <rect x="394" y="14" width="96" height="44" rx="10"/>
  <rect x="92" y="64" width="132" height="26" rx="10"/>
  <rect x="376" y="64" width="132" height="26" rx="10"/>
  <path d="${BODY_PATH}"/>
  <circle cx="220" cy="262" r="40"/>
  <circle cx="380" cy="262" r="40"/>
</svg>`;
