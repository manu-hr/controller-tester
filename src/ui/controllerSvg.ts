// Inline SVG of the controller. Phase 2 copies the full markup from
// docs/assets/controller-layout.svg here. Each input is a <g class="k" data-k="...">.

/** Body outline from controller-layout.svg (viewBox 600x390). */
const BODY_PATH =
  'M150 92H450C520 92 560 124 575 192L594 300C601 346 570 372 534 357C504 344 480 304 455 284H145C120 304 96 344 66 357C30 372-1 346 6 300L25 192C40 124 80 92 150 92Z';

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
